import type { CropRecord } from '@trellis/crop-schema/pure';
import type { GardenSpace, TaskCandidate } from '@trellis/domain';

import type { WireCandidate, WireSeededSeason } from '../generated/seeded-season';
import type { PlannedSeason } from '../onboarding/season-for';

/**
 * A plan the engine has just built, in the shape it is written down in.
 *
 * The same shape `tools/season-seed` writes and the same shape Supabase hands
 * over, which is what lets `seasonFromWire` be the one place any of the three
 * becomes a drawn season.
 *
 * Two flows build a first plan and both write it down through here: setting up,
 * which plans the garden a gardener has just described, and reading a garden
 * back, which plans the garden the database already holds. A second copy of
 * this would be a second answer to what a stored season carries.
 *
 * `season/replan.ts` is the other direction of the same idea and is deliberately
 * not this: it rebuilds a plan a season already has, so it starts from the wire
 * rather than producing one.
 */

/** Everything a written-down plan is assembled from. */
export interface PlannedWire {
  /** Every space the plan covers, in the order the gardener added them. */
  readonly spaces: readonly GardenSpace[];
  /** The curated record behind every crop any of them plants, keyed by slug. */
  readonly crops: ReadonlyMap<string, CropRecord>;
  /** What the engine released, day by day, and what it was planned against. */
  readonly planned: PlannedSeason;
}

/**
 * The plan, ready to store.
 *
 * The forecast comes off the plan rather than being passed beside it, because
 * `plannedSeason` carries the one it planned with and two copies could disagree
 * about which forecast a season was built on.
 *
 * @param input - The spaces, their crops and the plan.
 * @returns The season, ready to store.
 */
export function wireOf(input: PlannedWire): WireSeededSeason {
  const { planned } = input;
  return {
    spaces: input.spaces,
    crops: Object.fromEntries(input.crops),
    climate: planned.climate,
    climateWarning: planned.climateWarning,
    forecast: planned.forecast,
    timeInvestment: planned.timeInvestment,
    // Built once and never rebuilt, so there is nothing to say about what moved.
    replan: null,
    days: planned.season.days.map((day) => ({
      date: day.date,
      released: day.released.map(toWire),
      // Straight across. Every date a held reason carries is already a calendar
      // day, so there is nothing here for the wire to flatten or the reader to
      // revive.
      held: day.held,
      // Empty on a season planned once, because nothing has rebuilt it and only
      // a rebuild can take a card back.
      withdrawn: day.withdrawn.map(toWire),
    })),
  };
}

/** A candidate on its way into the shape the device stores. */
function toWire(candidate: TaskCandidate): WireCandidate {
  return {
    ...candidate,
    window_start: candidate.window_start.toISOString(),
    window_end: candidate.window_end.toISOString(),
  };
}
