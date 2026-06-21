# Dragon Palm Conformance Suite

A small, dependency-free test suite for the [Dragon Palm](https://github.com/0xe25f/dragon-palm)
fantasy 8-bit console. It runs entirely in Node — no browser, no build, no packages — and it
tests the **real emulator**, pulled in as a git submodule, never a copy.

The guiding idea matches the console's own: **the hardware is gospel.** A cartridge must not be
able to break the laws of the machine — it can't use opcodes that don't exist, address memory
outside the map, or invent capabilities just because JavaScript is technically able to. This
suite makes those laws executable.

## Running

```sh
git clone --recurse-submodules https://github.com/EdwardAThomson/dragon-palm-conformance
cd dragon-palm-conformance
node --test        # or: npm test
```

Already cloned without submodules? `git submodule update --init`.

## What it tests

The emulator under test is the pinned submodule in [`vendor/dragon-palm`](vendor/dragon-palm).
The harness extracts the CPU core from `index.html` as-is and runs the assembler via its real
CLI, so **nothing upstream is copied or modified** — the suite always reflects the canonical
hardware.

- **`assembler.test.js`** — every bundled cart reassembles to its committed `.dgc` byte-for-byte,
  plus number bases, `EQU`, `DB`/`DW`, label arithmetic, and error handling.
- **`cpu.test.js`** — each of the 11 opcodes in isolation.
- **`carts.test.js`** — runs each game headlessly with scripted input and asserts on the screen
  ("hold Up → the tennis paddle moves up"); golden VRAM hashes pin the full pipeline.
- **`conformance.test.js`** — the hardware laws, made executable:
  - only the 11 opcodes exist — undefined opcodes are inert 1-byte NOPs;
  - stores at/above `$4000` are ignored (no writing outside the writable range);
  - reads stay bounded and `$4000` reads input (no addressing beyond the map);
  - colour is 4-bit (`A & 15`); the screen is 128×128 (`DRW` rejects out-of-range coords).

  It also includes a **fidelity check** that proves the harness reproduces `index.html`'s own
  cart-loading and pixel-decode logic — so a green suite reflects the real console, not a
  lookalike.

## Headless cart execution

The harness can run any `.dgc` cart exactly as the console would:

```js
const {loadCartFile,run,pixelAt} = require('./tests/harness.js')
const game = loadCartFile('tennis.dgc')
run(game, 5, /* Up held */ 1)
pixelAt(game, 8, 60)   // => 6: the paddle moved up
```

`input` is a button bitmask or a `frame => bitmask` function; `pixelAt(x,y)` decodes the packed
4-bit VRAM; `vramHash()` fingerprints the whole screen.

## Testing a different build

To run the suite against a fork or a newer version, point the submodule at it:

```sh
git -C vendor/dragon-palm remote set-url origin <your-emulator-repo>
git -C vendor/dragon-palm fetch && git -C vendor/dragon-palm checkout <commit>
node --test
```

The suite asserts the documented hardware behaviour, so any faithful Dragon Palm emulator
should pass it.

## Licence

MIT.
