import { STATUS_KEYS, type StatusFixture } from './harness-garden';

/**
 * Which fixture garden the visual harness asked the app to stand on.
 *
 * Its own file because three stand-ins ask it. `use-garden.harness.ts` asks so
 * it can draw that garden, `use-season.harness.tsx` asks so the season under it
 * is the same one, and `use-clock.harness.ts` asks so the day the app thinks it
 * is is the day that garden is pinned to. None of the three is a decision: the
 * reading and the recognising are one question, and three copies of it would
 * eventually answer differently.
 *
 * **It also has to be its own file, and that is load bearing.** Under the
 * harness flag `use-garden.harness.ts` reaches `use-garden.ts`, which reaches
 * the clock, which resolves back to `use-clock.harness.ts`. A clock stand-in
 * that read the flag off the garden's own stand-in would close that ring and
 * take the flag's key through the temporal dead zone at module load. Nothing
 * here imports a stand-in, so there is no ring to close.
 *
 * Nothing in the app reaches this file. It is named only by files
 * `metro.config.js` resolves under `TRELLIS_VISUAL_HARNESS`, which is the same
 * standing `harness-garden.ts` beside it has, and
 * `apps/app/harness-inertness.test.ts` is the gate on that staying true.
 */

/**
 * Where the harness says which garden to draw.
 *
 * Device storage, because the harness already seeds device storage before it
 * loads a surface and clears it between surfaces. Read once per render rather
 * than kept in state: nothing changes it while the app is running.
 *
 * Not exported, because `harnessGardenAsked` below is the only thing that should
 * ever read it and the harness's own side restates the string in
 * `tools/visual-harness/src/app-web.ts` rather than importing it: that file runs
 * in Node and this one is bundled by Metro.
 */
const HARNESS_GARDEN_KEY = 'trellis.harness.garden.v1';

/**
 * The seven spaces `garden-scale.html` sorts into an index, which is rung two.
 *
 * There were eight until 3 September 2026, when the fixture was re-cut against
 * the design system's own cards instead of against the prototype's gardener.
 * `harness-garden.ts` says what each of the three garden-card fixtures draws.
 */
export const INDEX_GARDEN = 'index';

/**
 * The three spaces `garden-plot.html` draws, which is the smallest overview.
 *
 * It was named for the switcher row that card draws under them until
 * 11 September 2026. The app draws no such row from two spaces up any more, so
 * the fixture is named for what it is: a garden of three.
 */
export const THREE_SPACE_GARDEN = 'three-spaces';

/** The one space of fourteen containers `garden-scale.html` opens, which is rung three. */
export const ALLOTMENT_GARDEN = 'allotment';

/** The one space of twelve beds, which is the length the plain list has to hold. */
export const CROWDED_GARDEN = 'crowded';

/**
 * The one bed holding the one job the surfaces behind a card are reached from.
 *
 * `harness-garden.ts` says why it exists: the task detail view and the diary
 * entry a completion files are both reached by naming the job on the stage, and
 * the seeded season puts a different job there as the calendar moves.
 */
export const SOWING_GARDEN = 'sowing';

/**
 * The one bed holding one crop the calendar has not reached yet.
 *
 * The Garden tab's answer to a chip that reads `to plant`: the two dates the
 * engine is waiting on, said under the chip. Nothing in the app's own garden is
 * waiting on a sowing, because the seeded season is a week in August with
 * everything already growing, so this is the only way that sentence can be
 * photographed. See `harness-garden.ts`.
 */
export const WAITING_GARDEN = 'waiting';

/**
 * The one bed the rain is about to water, on a day with nothing else on it.
 *
 * The Tasks screen's quiet day, drawing the whole of the reason
 * `scenario-quiet-day.html` calls load-bearing: the rain half and the closing
 * half joined. Nothing in the app's own season can draw it, because the seeded
 * recording is a week of August whose rain never covers what a crop needs, so
 * this is the only way that sentence can be photographed. See
 * `harness-garden.ts`.
 */
export const RESTING_GARDEN = 'resting';

/**
 * What a status garden is called, which is the status prefixed.
 *
 * One garden per status rather than one garden of six jobs, because the day
 * draws at most `renderRule.dayMaxCards` cards and a stack would bury whichever
 * status the order put last. `harness-garden.ts` says the rest.
 */
const STATUS_PREFIX = 'status-';

/**
 * A garden whose name is the whole of what the flag says.
 *
 * Exported because `HarnessGarden` is built out of it, and a public union that
 * names a private half is a type a caller cannot write down.
 */
export type PlainGarden =
  | typeof INDEX_GARDEN
  | typeof THREE_SPACE_GARDEN
  | typeof ALLOTMENT_GARDEN
  | typeof CROWDED_GARDEN
  | typeof SOWING_GARDEN
  | typeof WAITING_GARDEN
  | typeof RESTING_GARDEN;

/**
 * Which garden the harness is standing the app on.
 *
 * `tools/visual-harness/src/surfaces.ts` states the same union on its own side,
 * which is the catalogue rather than the runtime.
 */
export type HarnessGarden = PlainGarden | `status-${StatusFixture}`;

/**
 * The gardens whose name is the whole of what the flag says.
 *
 * A list rather than a chain of comparisons, so the next one is a row here and
 * the recognising below stays one decision.
 */
export const PLAIN_GARDENS: readonly PlainGarden[] = [
  INDEX_GARDEN,
  THREE_SPACE_GARDEN,
  ALLOTMENT_GARDEN,
  CROWDED_GARDEN,
  SOWING_GARDEN,
  WAITING_GARDEN,
  RESTING_GARDEN,
];

/**
 * Which status a name asks for, or null where it asks for something else.
 *
 * @param name - What the flag holds.
 * @returns The status, or null.
 */
export function statusAsked(name: string): StatusFixture | null {
  const status = name.startsWith(STATUS_PREFIX) ? name.slice(STATUS_PREFIX.length) : null;
  return STATUS_KEYS.find((known) => known === status) ?? null;
}

/**
 * Which fixture garden the harness asked for, or null for the app's own.
 *
 * `index`, `three-spaces` and `allotment` are the three gardens the design
 * system's own garden cards draw, one per rung of its ladder, `crowded` is
 * the one space of twelve beds the re-packing needs, `sowing` is the one bed
 * holding the one job the surfaces behind a card are reached from, `waiting` is
 * the one bed whose crop the calendar has not reached yet, and `resting` is the
 * one bed the rain is about to water; `harness-garden.ts` says what each is for.
 * Anything else is nothing, so a stale mark draws the real garden rather than a
 * garden nobody chose.
 *
 * `localStorage` and not `AsyncStorage`, because this is answered during the
 * first render and an asynchronous read would draw the real garden for a frame
 * first. It exists only on the web, which is the only place the harness runs.
 *
 * @returns The garden asked for, or null.
 */
export function harnessGardenAsked(): HarnessGarden | null {
  try {
    return harnessGardenNamed(globalThis.localStorage.getItem(HARNESS_GARDEN_KEY) ?? '');
  } catch {
    return null;
  }
}

/**
 * Which garden a stored name stands for, or null where it stands for none.
 *
 * Separate from the read above so the reading and the recognising are one thing
 * each. Anything unrecognised is nothing, so a stale mark draws the real garden
 * rather than a garden nobody chose.
 *
 * @param name - What the flag holds.
 * @returns The garden, or null.
 */
export function harnessGardenNamed(name: string): HarnessGarden | null {
  const plain = PLAIN_GARDENS.find((known) => known === name);
  if (plain !== undefined) return plain;
  const status = statusAsked(name);
  return status === null ? null : `${STATUS_PREFIX}${status}`;
}
