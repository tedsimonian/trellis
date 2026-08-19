/**
 * A synchronous device storage for a phone, so the harness's flag reaches the
 * nine stand-ins that read one.
 *
 * `metro.config.js` resolves this file in place of `harness-device-storage.ts`
 * when the visual harness asks it to, and never otherwise. `index.ts` imports
 * that module first, which is what puts this store in place before the first
 * stand-in reads it; see the seam's own comment for why the order is the whole
 * of the mechanism.
 *
 * **It installs nothing where a real store already exists.** The browser route
 * seeds `window.localStorage` from outside the app and reloads onto it, so a
 * stub that overwrote it would empty every mark the harness had just written
 * and take all forty-eight web surfaces with it. The test is the property
 * rather than the platform: a store is either there or it is not.
 *
 * **Nothing is persisted, deliberately.** A state that survived a restart could
 * later be read as something the product chose rather than something a harness
 * run asked for, and a phone holding a stale mark is exactly the failure the
 * browser route avoids by clearing storage between surfaces.
 *
 * **One key is seeded and no more.** That is what makes eight of the nine
 * stand-ins answer precisely what the app would: each of them delegates to the
 * real module where its own mark is absent, so an empty store is a device
 * drawing itself. The ninth is the onboarding gate, and it has to be lifted
 * from inside the bundle because nothing outside the app can write here.
 */

/**
 * Where the harness says to skip the onboarding gate.
 *
 * `use-season.harness.tsx` states the key, and `harness-inertness.test.ts`
 * refuses the two copies drifting apart. It is restated rather than imported
 * because importing it would evaluate that stand-in's whole module graph, and
 * some of that graph reads storage on the way past: this file has to be the
 * first thing in the bundle that touches anything.
 */
const HARNESS_SEASON_KEY = 'trellis.harness.season.v1';

/** The one value that key takes, which `use-season.harness.tsx` also states. */
const SEEDED_SEASON = 'on';

/** Everything this run holds, which begins and ends in memory. */
const held = new Map<string, string>([[HARNESS_SEASON_KEY, SEEDED_SEASON]]);

/**
 * The whole `Storage` interface rather than the one method the stand-ins call.
 *
 * A partial store is a store the next stand-in written against the same browser
 * API falls through, and it would fall through into the `catch` that hides the
 * mistake. This one answers every question that interface asks.
 */
const harnessStorage: Storage = {
  get length(): number {
    return held.size;
  },
  clear: (): void => {
    held.clear();
  },
  getItem: (key: string): string | null => held.get(key) ?? null,
  key: (index: number): string | null => [...held.keys()][index] ?? null,
  removeItem: (key: string): void => {
    held.delete(key);
  },
  setItem: (key: string, value: string): void => {
    held.set(key, value);
  },
};

// Hermes has no such property at all, which is why the stand-ins reach it
// inside a `try`. `in` rather than a comparison against undefined, because the
// browser's own store is declared as always present and a phone's absence of it
// is a missing property rather than a null value.
if (!('localStorage' in globalThis)) {
  globalThis.localStorage = harnessStorage;
}
