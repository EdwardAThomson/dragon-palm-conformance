// Hardware conformance — the "the hardware is gospel" laws, made executable.
// A cart must not be able to break the laws of the machine, no matter what the
// host language is technically capable of. Each test below pins one law as the
// reference emulator enforces it.
//
// Plus a fidelity check: the harness reproduces index.html's OWN cart-loading
// and pixel decode, so a passing suite reflects the real console — not a copy.
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {DragonPalmCore,loadCart,pixelAt,html}=require('./harness.js')

function cpu(bytes=[]){const c=new DragonPalmCore();c.RAM.set(bytes,0);c.boot=0;return c}

test('LAW: only the 11 opcodes exist — undefined opcodes are inert 1-byte NOPs',()=>{
  for(const op of [0,12,13,99,200,255]){
    const c=cpu([op]);c.A=3;c.X=4;c.Y=5
    const vram=Uint8Array.from(c.RAM)
    c.step()
    assert.equal(c.PC,1,`opcode ${op} advances PC by exactly 1`)
    assert.equal(c.A,3);assert.equal(c.X,4);assert.equal(c.Y,5)
    assert.deepEqual(c.RAM,vram,`opcode ${op} must touch no memory`)
  }
})

test('LAW: a cart cannot write outside the writable range — stores >= $4000 are ignored',()=>{
  for(let addr=0x4000;addr<=0xFFFF;addr+=0x111){
    const c=cpu([3,addr&255,addr>>8]);c.A=0xAB
    const before=Uint8Array.from(c.RAM)
    c.step()
    assert.deepEqual(c.RAM,before,`STA [$${addr.toString(16)}] must be ignored`)
  }
})

test('LAW: a cart cannot address beyond the map — reads stay bounded; $4000 reads input',()=>{
  const inp=cpu([2,0x00,0x40]);inp.input=0x5A;inp.step()
  assert.equal(inp.A,0x5A,'[$4000] reads the input register')
  for(let addr=0;addr<=0xFFFF;addr+=0x101){
    const d=cpu([2,addr&255,addr>>8]);d.input=0x77
    assert.doesNotThrow(()=>d.step(),`read [$${addr.toString(16)}] must stay in bounds`)
    assert.ok(d.A>=0&&d.A<=255,'a byte is always a byte')
  }
})

test('LAW: colour is 4-bit — DRW uses only A & 15',()=>{
  for(let a=0;a<256;a++){
    const c=cpu([8]);c.X=0;c.Y=0;c.A=a;c.step()
    assert.equal(pixelAt(c,0,0),a&15,`A=${a} draws colour ${a&15}`)
  }
})

test('LAW: the screen is 128x128 — DRW rejects any out-of-range coordinate',()=>{
  for(const [x,y] of [[128,0],[0,128],[200,200],[255,255],[128,127]]){
    const c=cpu([8]);c.X=x;c.Y=y;c.A=5;c.step()
    for(let i=8192;i<16384;i++)assert.equal(c.RAM[i],0,`DRW ${x},${y} must draw nothing`)
  }
})

test('FIDELITY: loadCart() matches index.html cold()',()=>{
  const cold=new Function('C','cart',html.match(/let cold=\(\)=>\{(.*)\}\r?\nlet key/)[1])
  let s=0x1234567;const rnd=n=>((s=(Math.imul(s,1103515245)+12345)&0x7fffffff)>>>0)%n
  for(let t=0;t<50;t++){
    const cart=new Uint8Array(8192).map(()=>rnd(256))
    const b=new DragonPalmCore();cold(b,cart)
    const h=loadCart(cart)
    assert.deepEqual(h.RAM,b.RAM)
    assert.equal(h.A,b.A);assert.equal(h.X,b.X);assert.equal(h.Y,b.Y);assert.equal(h.PC,b.PC)
    assert.equal(Boolean(h.boot),Boolean(b.boot))
  }
})

test('FIDELITY: pixelAt()+palette matches index.html render',()=>{
  const P=eval(html.match(/new Uint32Array\(\[0xff000000[^\]]*\]\)/)[0])
  const decode=new Function('C','D','P',html.match(/for\(let i=8192,j=0;i<16384;i\+\+\)\{[\s\S]*?\}/)[0])
  let s=0x55aa55;const rnd=n=>((s=(Math.imul(s,1103515245)+12345)&0x7fffffff)>>>0)%n
  for(let t=0;t<20;t++){
    const c=new DragonPalmCore();for(let i=8192;i<16384;i++)c.RAM[i]=rnd(256)
    const D=new Uint32Array(128*128);decode(c,D,P)
    for(let y=0;y<128;y++)for(let x=0;x<128;x++)
      assert.equal(D[y*128+x],P[pixelAt(c,x,y)])
  }
})
