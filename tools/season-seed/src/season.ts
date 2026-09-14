/**
 * The garden the phone app seeds itself with, and the week it is seeded for.
 *
 * Three files have to agree and this is where they are named together: the
 * space fixture, the weather recording for the same cell and first day, and the
 * plantings inside the fixture, which are dated around that day. Move one and
 * move all three, then regenerate.
 *
 * This is a placeholder for two things that do not exist yet. Onboarding builds
 * a gardener their own space and replays a season for it on the device, so a
 * gardener who has been through it never reads this artefact; the app still has
 * to open on something before anybody has.
 *
 * The replay itself moved into `@trellis/task-engine` when the phone gained a
 * second caller for it. One scheduler, two callers.
 *
 * **The recording has a fixed end and is deliberately not rolled forward.** A
 * forecast reaches `FORECAST_HORIZON_DAYS` and this plan reaches the autumn
 * frost, so from the eighth day the app has no weather for the day it is
 * drawing. Two of the three ways out are closed rather than unattractive.
 * Generating against today would make this artefact a function of the clock, so
 * `pnpm seed:check` would regenerate a different file every morning and fail in
 * continuous integration; it would also break the repository's own rule that
 * nothing reads the wall clock away from an edge. Stretching the recording to
 * cover the season would mean shipping days no forecast published, which is the
 * product inventing weather. So the third way is the one taken: the day's own
 * quiet strip states that the weather is out of date, which is what
 * `component-states.html` asks it to do, and the app draws no weather rather
 * than a stale one. `apps/app/src/notice.ts` holds that rule and
 * `apps/app/src/day/state.test.ts` drives it against this very artefact.
 *
 * Retaking it is two commands and one judgement. Record the week:
 *
 *     pnpm weather:record --latitude 44.98 --longitude -93.26 \
 *       --timezone America/Chicago --now <the new first day>
 *
 * then move `firstDay` below, move the fixture's planting dates by the same
 * number of days so the garden is the same garden, and run `pnpm seed:generate`.
 * The generated file states the week it covers in its own banner, so a reading
 * of that file or of its diff says how far it reaches.
 */
export const SEED = {
  /** Resolved against `data/`, exactly as `pnpm simulate:season --space` resolves it. */
  spaceFile: 'fixtures/minneapolis-app-seed.yaml',
  /** The first day of the committed recording, which is day one of the season. */
  firstDay: '2026-08-18',
} as const;
