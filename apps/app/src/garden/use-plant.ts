import type { HeldNote, Task, UnitPreferences } from '@trellis/domain';

import { deviceDateOf, instantOn } from '../day/calendar';
import { jobsOn } from '../day/day';
import { dayOf, type Season } from '../day/season';
import type { AnswerLog } from '../record/answers';
import { useRecord } from '../record/provider';
import { useClock } from '../use-clock';
import { useSeason, useSeasonStore } from '../use-season';
import { gardenOf, spaceNamed, type Garden } from './garden';
import { countAfterStep } from './group';
import { plantDetail, type PlantDetail } from './plant';

/**
 * One plant's screen, and the one thing it can change.
 *
 * The plant screen is a route rather than a state inside the Garden tab, which
 * is where it parts from the space under it: a space is what the tab is open on
 * and a gardener leaving for Tasks should find it again, and a plant is one step
 * further in and has a bar with a way back. So this hook is given the two
 * identifiers the route carries rather than holding any of its own.
 *
 * The wall clock is not read here either. It is the app's one clock, handed down
 * as an instant, which is the rule every surface in this app keeps.
 */

/** What the plant screen is given. */
export interface PlantHandle {
  /**
   * True until the answer log has landed, which is one frame.
   *
   * It is told apart from the plant being gone rather than folded into it,
   * because the two are drawn differently and one of the two drawings is a
   * failure card: a screen that answered them alike would flash `the plant has
   * gone` at every gardener who opened one. The Garden tab makes the same split
   * and draws the same bare canvas for the frame; see `GardenHandle.screen`.
   */
  readonly reading: boolean;
  /** The plant, or null where the garden no longer holds it. */
  readonly plant: PlantDetail | null;
  /**
   * The instant every window state on the screen is derived at.
   *
   * The one the app's own clock gave, placed inside the day being spoken for,
   * which is exactly what `GardenScreen.at` carries and for the same reason: the
   * jobs the screen lists are drawn as cards, and a card states how long is left
   * on its window.
   */
  readonly at: Date;
  /**
   * Moves how many plants stand in this group by one press of the counted field.
   *
   * The step and not the new total, because the count it is moving from is the
   * season's rather than the screen's: a second press landing in the same tick
   * would otherwise be worked out from the number the first press was drawn
   * with, and the two presses would count as one.
   */
  readonly count: (step: number) => void;
}

/**
 * What the day held back, which is what a waiting sowing's two dates are read
 * from.
 *
 * Empty where the plan does not reach the day at all, which is a plan that ran
 * out rather than a sowing with nothing to wait for; `waitingToSow` says nothing
 * about a crop it has no held note for, so the screen goes quiet rather than
 * inventing a window.
 *
 * @param season - The gardener's season.
 * @param shown - The day the screen speaks for.
 * @returns What that day held back.
 */
function heldOn(season: Season, shown: string): readonly HeldNote[] {
  return dayOf(season, shown)?.held ?? [];
}

/** The jobs open in one bed today, which is what the plant's own list is cut from. */
function tasksIn(jobs: readonly Task[], spaceId: string): readonly Task[] {
  return jobs.filter((task) => task.garden_space_id === spaceId);
}

/**
 * The screen, built from the day the gardener is standing in.
 *
 * @param garden - The garden, for the crop records behind the plant.
 * @param plantingId - Which plant the screen is about.
 * @param context - The bed, the day, the instant, the units and the answer log.
 * @returns The screen, or null where the garden no longer holds the plant.
 */
function detailOf(
  garden: Garden,
  plantingId: string,
  context: {
    readonly spaceId: string;
    readonly season: Season;
    readonly shown: string;
    readonly at: Date;
    readonly units: UnitPreferences;
    readonly log: AnswerLog;
  },
): PlantDetail | null {
  const space = spaceNamed(garden, context.spaceId);
  if (space === null) return null;
  const jobs = jobsOn({
    season: context.season,
    date: context.shown,
    today: context.shown,
    at: context.at,
    units: context.units,
    log: context.log,
  });
  return plantDetail(space, garden, plantingId, tasksIn(jobs, space.id), {
    shown: context.shown,
    held: heldOn(context.season, context.shown),
  });
}

/**
 * Follows one plant.
 *
 * @param spaceId - The bed it stands in, which the route carries.
 * @param plantingId - The plant, which the route carries too.
 * @param units - The gardener's two unit settings, which every figure is written in.
 * @returns The screen and the one way to change it.
 */
export function usePlant(
  spaceId: string,
  plantingId: string,
  units: UnitPreferences,
): PlantHandle {
  const season = useSeason();
  const garden = gardenOf(season);
  const clock = useClock();
  const shown = deviceDateOf(clock);
  const store = useSeasonStore();
  // The answer log, so a job the gardener has already dealt with is not still
  // asked for here. It lives above the tab bar for the reason every other reader
  // of it takes it from there: two copies would disagree the moment a job was
  // marked done on the other tab.
  const log = useRecord().log;
  const at = instantOn(shown, clock);

  const plant =
    log === null
      ? null
      : detailOf(garden, plantingId, { spaceId, season, shown, at, units, log });

  return {
    reading: log === null,
    plant,
    at,
    // The step is handed on rather than a total, so the fold happens where the
    // current count is. Two presses inside one tick are two plants; working the
    // total out here would work both of them out from the number this render was
    // drawn with and keep only the second.
    count: (step: number) => {
      store.setCount(spaceId, plantingId, (held) => countAfterStep(held, step));
    },
  };
}
