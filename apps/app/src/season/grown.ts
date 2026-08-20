import { settledSpace } from '@trellis/task-engine';

import type { WireSeededSeason } from '../generated/seeded-season';

/**
 * A plant reaching its next stage because the days for it have passed, and a
 * tender plant reaching the end of its season because the frost has.
 *
 * Every curated record publishes a stage spine, and a stage after the first is
 * entered in one of three ways: a job the gardener answered, something they can
 * only know by looking at the plant, or a stretch of days since the stage before
 * it. The third needs nobody, and this is where the device honours it.
 *
 * **The engine already plans as though it will happen**, because `replaySeason`
 * advances a planting as it walks the days of the plan. So this is not what
 * decides the work: the day the gardener opens already holds the jobs the later
 * stage asks for. What it decides is what the garden says about itself, which is
 * the glyph on the Garden tab, and where the next rebuild starts counting from.
 * Leaving it out would draw a radish as a seedling in October and would have
 * every later rebuild re-plan the season from a stage the plant left weeks ago.
 *
 * **It is derived rather than accumulated**, which is `season/sown.ts`'s rule
 * and holds here for the same reason: the stage is recomputed from the two
 * fields the planting already carries, so a day replayed twice, or an app opened
 * after a fortnight away, reaches the same garden as a phone that was watched
 * every morning.
 *
 * **Only time moves a planting here.** A stage waiting on an observation is
 * where a spine stops today, and `stage.ts` in the engine names that wait rather
 * than filling it in. See `docs/design-requests/2026-08-20-asking-what-the-plant-looks-like.md`.
 *
 * **The first autumn frost is the other thing time settles.** A tender crop
 * still standing after it is over, and until 20 August 2026 nothing said so, so
 * the product went on asking a gardener to harvest and to shade a plant the
 * weather had already finished. That is `settledSpace` in the engine, beside the
 * growth, because both are facts about the day rather than about anybody; see
 * `packages/task-engine/src/end.ts`.
 *
 * A season stored before the engine walked the spine is the one case where the
 * plan really is behind the plants, and it fixes itself: `season/refresh.ts`
 * rebuilds on the same two events the clock reads, so the first foreground or
 * the first midnight replays the whole plan with the plants growing into it.
 *
 * Pure, and no React in it. `season/use-growth.ts` is the wiring.
 */

/**
 * The stored season with every plant where today has left it.
 *
 * The wire and not the drawn season, for the reason `withSowings` is on the
 * wire: the wire is what is written back to the device, and rebuilding one shape
 * from the other is how the drawn season and the stored one come to disagree.
 *
 * The same object back where nothing moved, which is the ordinary day: a plant
 * crosses a stage a handful of times in a season and the write is skipped on
 * every other morning.
 *
 * @param wire - The season as it is stored.
 * @param today - Today, as the phone's own calendar states it.
 * @returns The season, with its plants grown into it and the finished ones over.
 */
export function withGrowth(wire: WireSeededSeason, today: string): WireSeededSeason {
  const crops = new Map(Object.entries(wire.crops));
  const spaces = wire.spaces.map((space) => settledSpace(space, crops, wire.climate, today));
  return spaces.every((space, at) => space === wire.spaces[at]) ? wire : { ...wire, spaces };
}
