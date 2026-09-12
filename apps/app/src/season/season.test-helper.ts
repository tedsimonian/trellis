import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  TIME_INVESTMENT_BY_WEEKLY_BAND,
  minutesAWeekOf,
  weeklyReleaseCap,
  type GardenSpace,
  type Planting,
  type SupplyKind,
  type TaskFamily,
  type TimeInvestment,
} from '@trellis/domain';
import { EMPTY_HANDED_PICKINGS_BEFORE_ASKING, acquireRuleId } from '@trellis/task-engine';

import { SEEDED_SPACE } from '../garden/garden.test-helper';
import {
  SEEDED_SEASON,
  type WireCandidate,
  type WireSeededSeason,
} from '../generated/seeded-season';
import { sourceOf, startingStageFor } from '../onboarding/space';
import { repickedSeason, resownSeason } from './replan';

/**
 * A garden that has grown, built out of the one the app already carries.
 *
 * Two files rebuild a plan and both need the same second bed: the module that
 * does the rebuilding, and the store that holds what it produced. One fixture
 * rather than two, because two would drift and the second would quietly stop
 * being the case the first proves.
 */

/** The identity the second bed is given, which every per-space count is made on. */
export const SECOND_BED = 'space-second';

/**
 * A second bed, which is the seeded one again under its own identities.
 *
 * A copy rather than something hand-built, because the point of the fixture is
 * that the two beds want the same work at the same time: that is what makes one
 * shared week visible. Every id is rewritten, because a duplicate planting id
 * would let one bed's open task suppress the other's candidate and the run would
 * be measuring the wrong thing.
 *
 * @returns The bed.
 */
export function secondBed(): GardenSpace {
  return {
    ...SEEDED_SPACE,
    id: SECOND_BED,
    name: 'The second bed',
    containers: SEEDED_SPACE.containers.map((container) => ({
      ...container,
      id: `${SECOND_BED}-${container.id}`,
    })),
    plantings: SEEDED_SPACE.plantings.map((planting) => ({
      ...planting,
      id: `${SECOND_BED}-${planting.id}`,
      container_id: `${SECOND_BED}-${planting.container_id}`,
    })),
  };
}

/** Every crop either bed plants, which is the same set because it is the same bed. */
export function seededCrops(): ReadonlyMap<string, CropRecord> {
  return new Map(Object.entries(SEEDED_SEASON.crops));
}

/**
 * A date out of the committed season, derived rather than typed.
 *
 * The seeded season moves whenever its three source files move, and a date
 * written here would go stale silently: a `today` outside the season plans
 * nothing at all and every count that reads it would agree with itself at zero.
 *
 * @param index - Which of the season's days.
 * @returns Its calendar date.
 * @throws {Error} When the season is too short to have one.
 */
export function dayAt(index: number): string {
  const day = SEEDED_SEASON.days[index];
  if (day === undefined) throw new Error('The seeded season is too short for these tests.');
  return day.date;
}

/**
 * The week every rebuilt plan in these tests is built under.
 *
 * The widest band's own week, and it has to be. Under the two tighter bands the
 * seeded bed already wants more than the week holds, so the cap is spent in the
 * first day or two and a second bed finds nothing left to take: the plan cannot
 * move because it never had slack in it. `hour_plus` is the band where a week
 * holds more than one bed's opening days, which is where a second bed costs the
 * first one its own work. See `weeklyReleaseCap` for what a week buys.
 *
 * The band's own investment rather than three parts written out here, so a
 * fixture spends exactly the week setting up would have written for it.
 */
export const REPLAN_INVESTMENT: TimeInvestment = TIME_INVESTMENT_BY_WEEKLY_BAND.hour_plus;

/**
 * What that week buys, which is the count the cap really passes.
 *
 * Read off the curve rather than stated, so a test that expects a whole week's
 * work expects exactly the week and not a number that used to be it. The wire
 * carries what the gardener said and the planner reads minutes a week, so the
 * crossing is made here once rather than in each file that wants the count.
 */
export const REPLAN_JOBS_A_WEEK: number = weeklyReleaseCap(minutesAWeekOf(REPLAN_INVESTMENT));

/**
 * The plan a gardener is holding the moment they finish setting up.
 *
 * The committed garden with every planting chosen and nothing in the ground,
 * which is what both paths through the app write, replayed under a real weekly
 * band. It is the fixture the planting lifecycle is proved on, because the
 * committed artefact cannot be: three of its four plantings are hand-written
 * `active`, which is exactly why two walkthroughs missed that nothing in the
 * product ever made one.
 *
 * `startingStageFor` and `sourceOf` are called rather than copied, so a garden
 * built here cannot drift away from a garden built by the app.
 *
 * @returns The plan, before anything has gone into the ground.
 */
export function chosenGarden(): WireSeededSeason {
  const crops = seededCrops();
  const chosen: WireSeededSeason = {
    ...SEEDED_SEASON,
    timeInvestment: REPLAN_INVESTMENT,
    spaces: SEEDED_SEASON.spaces.map((space) => ({
      ...space,
      plantings: space.plantings.map((planting) => ({
        ...planting,
        status: 'planned' as const,
        current_stage_key: startingStageFor(sourceOf(crops.get(planting.crop_slug))),
        stage_entered_on: dayAt(0),
        started_on: undefined,
      })),
    })),
  };
  return resownSeason({
    wire: chosen,
    spaces: chosen.spaces,
    crops,
    forecast: chosen.forecast,
    today: dayAt(0),
    answered: new Set(),
  });
}

/**
 * One plant of the committed garden, raised under cover and waiting to go in.
 *
 * `seedling` is the stage both transplanted records put before `vegetative`,
 * which is entered by completing a `transplant`, so this is a plant that has
 * been raised and is waiting to be moved on.
 *
 * @param planting - The committed planting to restate.
 * @param daysDone - How much of the hardening-off run it has had.
 * @param on - The day it entered that stage.
 * @returns The planting.
 */
function raised(planting: Planting, daysDone: number, on: string): Planting {
  return {
    ...planting,
    status: 'active',
    source: 'seed',
    raised_under_cover: true,
    current_stage_key: 'seedling',
    stage_entered_on: on,
    started_on: on,
    hardening_off_days_done: daysDone,
    last_hardened_off_on: undefined,
  };
}

/**
 * The committed garden with its two transplanted crops standing ready to go in.
 *
 * The committed season cannot witness a planting-out claim and it is worth
 * saying why: it opens in the middle of August on a garden whose plants are
 * already at `fruiting` and `vegetative`, so it offers no planting-out job and
 * no day of a hardening-off run at all. What it does carry is two crops whose
 * records gate `vegetative` on a completed `transplant`, and this is those two
 * standing where a plant raised under cover stands.
 *
 * The radish is dropped, because its record has no planting-out stage at all and
 * a third plant spends the day's cap on work these fixtures are not about.
 *
 * @param daysDone - How much of the hardening-off run both plants have had. The
 *        whole run means the plants may go in; none of it means the run is the
 *        work on the day.
 * @returns The plan, rebuilt around them.
 */
export function raisedGarden(daysDone: number): WireSeededSeason {
  const garden: WireSeededSeason = {
    ...SEEDED_SEASON,
    timeInvestment: REPLAN_INVESTMENT,
    spaces: SEEDED_SEASON.spaces.map((space) => ({
      ...space,
      plantings: space.plantings
        .filter((planting) => planting.crop_slug !== 'radish')
        .map((planting) => raised(planting, daysDone, dayAt(0))),
    })),
  };
  return resownSeason({
    wire: garden,
    spaces: garden.spaces,
    crops: seededCrops(),
    forecast: garden.forecast,
    today: dayAt(0),
    answered: new Set(),
  });
}

/**
 * The committed garden with one of its crops standing at the stage it is taken
 * from, and the plan rebuilt around it.
 *
 * The committed season carries a harvest job for the basil and for nothing else,
 * because its radish opens at `seedling` in the middle of August. Radish is the
 * crop the whole ending is measured on, though: its record says `lift_whole`,
 * "the whole plant is pulled and the planting ends", and walkthrough 5 found one
 * being asked for seventeen times over 87 days. So this stands whichever crop a
 * case is about where a plant ready to be taken stands.
 *
 * Every other plant is dropped, so the day's cap is spent on the one crop the
 * cases are about rather than on a tomato that is not.
 *
 * @param cropSlug - Which of the garden's crops is standing ready.
 * @returns The plan, rebuilt around it.
 */
export function gardenStandingAtHarvest(cropSlug: string): WireSeededSeason {
  const garden: WireSeededSeason = {
    ...SEEDED_SEASON,
    timeInvestment: REPLAN_INVESTMENT,
    spaces: SEEDED_SEASON.spaces.map((space) => ({
      ...space,
      plantings: space.plantings
        .filter((planting) => planting.crop_slug === cropSlug && planting.status === 'active')
        .map((planting) => ({
          ...planting,
          current_stage_key: 'harvest' as const,
          stage_entered_on: dayAt(0),
          started_on: dayAt(0),
        })),
    })),
  };
  return resownSeason({
    wire: garden,
    spaces: garden.spaces,
    crops: seededCrops(),
    forecast: garden.forecast,
    today: dayAt(0),
    answered: new Set(),
  });
}

/**
 * The same garden, where the gardener has been out for it and found nothing.
 *
 * The run is the threshold itself rather than a number written here, so a
 * captain who moves `EMPTY_HANDED_PICKINGS_BEFORE_ASKING` moves this fixture
 * with it. It is written onto the plant rather than folded out of an answer log
 * because it is a fact the account carries: a gardener who reinstalled reads it
 * back off `plantings.empty_handed_pickings` exactly like this.
 *
 * @param cropSlug - Which of the garden's crops nobody has managed to pick.
 * @returns The plan, rebuilt around it, which is the plan that asks.
 */
export function gardenNobodyHasPicked(cropSlug: string): WireSeededSeason {
  const standing = gardenStandingAtHarvest(cropSlug);
  const asked: WireSeededSeason = {
    ...standing,
    spaces: standing.spaces.map((space) => ({
      ...space,
      plantings: space.plantings.map((planting) => ({
        ...planting,
        empty_handed_pickings: EMPTY_HANDED_PICKINGS_BEFORE_ASKING,
      })),
    })),
  };
  return repickedSeason({
    wire: asked,
    spaces: asked.spaces,
    crops: seededCrops(),
    forecast: asked.forecast,
    today: dayAt(0),
    answered: new Set(),
  });
}

/**
 * The first sowing job a plan offers.
 *
 * Read off the plan rather than typed, because the three files behind the
 * committed season move together and an identifier written down here would go
 * stale in silence.
 *
 * @param wire - The plan.
 * @returns The job.
 * @throws {Error} When the plan offers none, which would make every claim about
 *         a seed going in vacuous rather than false.
 */
export function firstSowingJob(wire: WireSeededSeason): WireCandidate {
  return firstJobOf(wire, 'sow.direct');
}

/**
 * The first job of one family a plan offers.
 *
 * Read off the plan rather than typed, for the reason the sowing job above is:
 * the three files behind the committed season move together.
 *
 * @param wire - The plan.
 * @param family - Which family of work.
 * @returns The job.
 * @throws {Error} When the plan offers none, which would make every claim about
 *         that family vacuous rather than false.
 */
export function firstJobOf(wire: WireSeededSeason, family: TaskFamily): WireCandidate {
  const job = wire.days.flatMap((day) => day.released).find((one) => one.family === family);
  if (job === undefined) throw new Error(`This plan offers no ${family} job.`);
  return job;
}

/**
 * The first job a plan offers asking the gardener to get hold of something.
 *
 * Read off the plan rather than typed, for the reason the sowing job above is:
 * the three files behind the committed season move together.
 *
 * @param wire - The plan.
 * @param supply - Which kind of thing, as its rule identifier names it.
 * @returns The job.
 * @throws {Error} When the plan offers none, which would make every claim about
 *         marking one off vacuous rather than false.
 */
export function firstAcquireJob(wire: WireSeededSeason, supply: SupplyKind): WireCandidate {
  const job = wire.days
    .flatMap((day) => day.released)
    .find((candidate) => candidate.rule_id === acquireRuleId(supply));
  if (job === undefined) throw new Error(`This plan offers no ${supply} job.`);
  return job;
}

/**
 * Every day a plan offers one job, which is what a re-raising job is counted by.
 *
 * The same piece of work released on many mornings is many candidates, because
 * the engine keys one on the day it was generated. That is exactly the shape of
 * the defect a mark closes, so it is counted here rather than restated in each
 * test.
 *
 * @param wire - The plan.
 * @param jobId - Any one candidate of that job, which names the work.
 * @returns The dates it is offered on.
 */
export function daysOffering(wire: WireSeededSeason, jobId: string): readonly string[] {
  const named = wire.days.flatMap((day) => day.released).find((one) => one.id === jobId);
  if (named === undefined) return [];
  return wire.days
    .filter((day) =>
      day.released.some(
        (one) => one.rule_id === named.rule_id && one.planting_id === named.planting_id,
      ),
    )
    .map((day) => day.date);
}
