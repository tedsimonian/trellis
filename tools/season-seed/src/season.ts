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
 */
export const SEED = {
  /** Resolved against `data/`, exactly as `pnpm simulate --space` resolves it. */
  spaceFile: 'fixtures/minneapolis-app-seed.yaml',
  /** The first day of the committed recording, which is day one of the season. */
  firstDay: '2026-08-09',
} as const;
