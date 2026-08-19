/**
 * The device storage the visual harness's stand-ins read, which a shipped build
 * neither has nor wants.
 *
 * Nine of the eleven stand-ins under `src/` ask `globalThis.localStorage` which
 * state to draw, synchronously, while their own module body runs, because each
 * is answered on the first frame and an asynchronous read would draw the real
 * module for a frame first. A browser has that store; Hermes has none, so on a
 * phone every one of those reads throws and every `catch` runs. Seven of the
 * nine then delegate exactly, which is the contract each of them states, so the
 * harness's flag reaches none of them and the whole device route can photograph
 * only what a shipped app happens to be standing on.
 *
 * `harness-device-storage.harness.ts` beside this file is the store that closes
 * that, and `metro.config.js` swaps it in under `TRELLIS_VISUAL_HARNESS` alone.
 * **This file is what every other build gets, and it installs nothing.** A
 * synthetic `localStorage` on a released app's global object is a browser API
 * that something later feature-detects and believes, and the stand-ins it would
 * be answering are not in that bundle at all.
 *
 * It is imported first in `index.ts` and nowhere else. A stand-in reads storage
 * while it is being imported, and imports evaluate in order, so anything above
 * that line wins the race and anything below it loses.
 * `harness-inertness.test.ts` holds both halves of that.
 */

export {};
