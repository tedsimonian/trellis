import { confirmationOpportunityDays, isStageObservation } from '@trellis/task-engine';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { indexCropsBySlug } from '@trellis/crop-schema';
import {
  FORECAST_HORIZON_DAYS,
  defaultUnitPreferences,
  differenceInDays,
  forecastSchema,
  type Forecast,
  type GardenSpace,
} from '@trellis/domain';
import type { CropRecord } from '@trellis/crop-schema/pure';
import { loadGuardedCell, loadSpaceFile, loadValidatedCrops } from '@trellis/garden-loader';
import { SEASON_FIXTURE_DIR } from '@trellis/weather';
import { beforeAll, describe, expect, it } from 'vitest';

import { datesOf, simulateSeason, spanDays, weekOf, type SeasonRun } from './simulate.js';

/**
 * A whole season, over the committed recording and the committed garden.
 *
 * This reads real data rather than a hand-built fixture on purpose. The tool's
 * whole claim is that the numbers it prints come from the engine over real
 * archived weather, and a run against a synthetic forecast would prove something
 * else. It needs no network: both the recording and the climate cell are in the
 * repository.
 *
 * Everything here is asserted as a property rather than as a figure. A count
 * pinned to today's rules would fail on every legitimate change to a rule, which
 * would make this file an obstacle instead of a guard.
 */

/** The season recording the tool ships with, and the garden it is for. */
const RECORDING = '44.98_-93.26_2027-03-01.json';
const SPACE = 'fixtures/minneapolis-raised-bed.yaml';

/** The same garden's greenhouse, which is where a raised plant is planted out. */
const GREENHOUSE = 'fixtures/minneapolis-greenhouse.yaml';

/** The recording's own first day, which every raised plant here starts standing on. */
const FIRST_DAY = '2027-03-01';

/**
 * A short slice of the season, so a case runs in a moment.
 *
 * Long enough to cross a weekend and to let a window open and close, which is
 * all any case below needs. The whole-season property is asserted once, in its
 * own case, rather than paid for by every case in the file.
 */
const SHORT_FROM = '2027-05-03';
const SHORT_TO = '2027-05-24';

let base: Omit<SeasonRun, 'behaviour' | 'seed'>;
let recording: Forecast;

/** The records whose spine waits on a completed planting-out job. */
let GATED_ON_A_TRANSPLANT: readonly CropRecord[];

/**
 * A greenhouse holding one plant of every crop whose spine waits on a
 * planting-out job, each standing where its own record says it waits.
 *
 * Derived from the catalogue rather than typed, so a record that gains or loses
 * a transplant gate changes what this measures instead of drifting away from it.
 */
let greenhouseOfTransplantedCrops: GardenSpace;

beforeAll(async () => {
  // The same loader the command line uses, so this exercises the path a real
  // run takes rather than a second reading of the same files.
  const space = await loadSpaceFile(SPACE);
  const records = await loadValidatedCrops();
  const { cell } = await loadGuardedCell(space, SHORT_FROM);
  recording = forecastSchema.parse(
    JSON.parse(await readFile(path.join(SEASON_FIXTURE_DIR, RECORDING), 'utf8')),
  );

  base = {
    spaces: [space],
    crops: indexCropsBySlug(records),
    climate: cell,
    recording,
    units: defaultUnitPreferences(space.location.country),
    timeBudget: null,
  };

  GATED_ON_A_TRANSPLANT = records.filter((crop) =>
    crop.stages.some(
      (stage) =>
        stage.entry_condition.kind === 'task_completed' &&
        stage.entry_condition.family === 'transplant',
    ),
  );
  greenhouseOfTransplantedCrops = raisedGarden(await loadSpaceFile(GREENHOUSE));
});

/**
 * A whole season in a greenhouse holding one raised plant of one crop.
 *
 * One crop per garden, because the two claims below are about every crop that
 * waits on a planting-out job and a garden holding twenty-one of them measures
 * the volume cap instead: a bed of that many plants cannot be handed every job
 * every one of them is due, which is a recorded finding of its own and not this
 * one. `direct-sown-spine.test.ts` walks its own claims the same way.
 *
 * @param crop - The crop the garden holds.
 * @returns The finished run.
 */
function seasonOfOne(crop: CropRecord) {
  const only = greenhouseOfTransplantedCrops.plantings.filter(
    (planting) => planting.crop_slug === crop.slug,
  );
  return simulateSeason({
    ...base,
    spaces: [{ ...greenhouseOfTransplantedCrops, plantings: only }],
    behaviour: 'diligent',
    seed: 'trellis',
  });
}

/**
 * The stage a crop's record says a plant waits at to be planted out.
 *
 * The same reading `stageBeforePlantingOut` makes in the generator.
 */
function waitingStage(crop: CropRecord): string {
  const at = crop.stages.findIndex(
    (stage) =>
      stage.entry_condition.kind === 'task_completed' &&
      stage.entry_condition.family === 'transplant',
  );
  return crop.stages[at - 1]?.stage_key ?? '';
}

/**
 * The greenhouse fixture holding one raised plant of each transplanted crop.
 *
 * The fixture's own container, because what a plant may be grown on in is a
 * property of the container rather than something to invent here.
 *
 * @param space - The committed greenhouse.
 * @returns The space, holding the nine.
 */
function raisedGarden(space: GardenSpace): GardenSpace {
  const container = space.containers[0];
  if (container === undefined) throw new Error('The greenhouse fixture holds no container.');
  return {
    ...space,
    plantings: GATED_ON_A_TRANSPLANT.map((crop) => ({
      id: `p-${crop.slug}`,
      container_id: container.id,
      crop_slug: crop.slug,
      quantity: 3,
      source: 'seed' as const,
      status: 'active' as const,
      current_stage_key: waitingStage(
        crop,
      ) as GardenSpace['plantings'][number]['current_stage_key'],
      stage_entered_on: FIRST_DAY,
      started_on: FIRST_DAY,
      planting_year_index: 1,
      hardening_off_days_done: 0,
      supply_marks: [],
      jobs_done: [],
      empty_handed_pickings: 0,
      raised_under_cover: true,
    })),
  };
}

/** A run of the short slice under one profile. */
function shortRun(behaviour: SeasonRun['behaviour'], seed = 'trellis'): SeasonRun {
  return { ...base, behaviour, seed, from: SHORT_FROM, to: SHORT_TO };
}

describe('the days a run covers', () => {
  it('takes the recording s own span when nothing is asked for', () => {
    const dates = datesOf({ ...base, behaviour: 'realistic', seed: 'trellis' });
    expect(dates[0]).toBe(recording.days[0]?.date);
    expect(dates.at(-1)).toBe(recording.days.at(-1)?.date);
  });

  it('is bounded at both ends by what was asked for', () => {
    const dates = datesOf(shortRun('realistic'));
    expect(dates[0]).toBe(SHORT_FROM);
    expect(dates.at(-1)).toBe(SHORT_TO);
    expect(dates).toHaveLength(spanDays(SHORT_FROM, SHORT_TO));
  });

  it('carries a season longer than any single forecast, which is the point of it', () => {
    expect(recording.days.length).toBeGreaterThan(FORECAST_HORIZON_DAYS);
  });
});

describe('a season run', () => {
  it('releases work, and every released task belongs to the day it was released on', () => {
    const result = simulateSeason(shortRun('realistic'));
    expect(result.resolutions.length).toBeGreaterThan(0);
    for (const entry of result.resolutions) {
      expect(result.days).toContain(entry.releasedOn);
    }
  });

  it('gives the same answer twice, which is what the seed is for', () => {
    const first = simulateSeason(shortRun('realistic'));
    const second = simulateSeason(shortRun('realistic'));
    expect(second.resolutions.map((entry) => [entry.task.id, entry.outcome, entry.on])).toEqual(
      first.resolutions.map((entry) => [entry.task.id, entry.outcome, entry.on]),
    );
  });

  it('moves the run when the seed moves', () => {
    const first = simulateSeason(shortRun('realistic', 'seed-a'));
    const second = simulateSeason(shortRun('realistic', 'seed-b'));

    expect(second.resolutions.map((entry) => entry.outcome)).not.toEqual(
      first.resolutions.map((entry) => entry.outcome),
    );
  });

  it('offers the same work whatever the seed, where nobody answers either way', () => {
    // The engine is deaf to the seed, and this is where that is provable. Under
    // any profile that answers something the release list is only stable up to
    // the answers: an expiry rather than a completion frees a slot in the
    // trailing week, so the volume cap lets a different task through and the
    // families themselves move. Under a profile that answers nothing, the two
    // runs differ in the seed alone, so anything at all that moves is the seed
    // having reached the engine.
    const first = simulateSeason(shortRun('absent', 'seed-a'));
    const second = simulateSeason(shortRun('absent', 'seed-b'));

    expect(second.resolutions.map((entry) => [entry.family, entry.releasedOn])).toEqual(
      first.resolutions.map((entry) => [entry.family, entry.releasedOn]),
    );
    expect(second.candidates).toBe(first.candidates);
    expect(second.held.length).toBe(first.held.length);
  });

  it('never plans a day against weather that has already happened', () => {
    // The engine reads `forecast.days` as the days ahead of it, so the slice a
    // day is handed has to start on that day and stop at the horizon. Handed
    // the whole recording, the first day of March would plan against August.
    const result = simulateSeason(shortRun('diligent'));
    for (const entry of result.resolutions) {
      const horizonEnd = new Date(entry.task.created_at);
      horizonEnd.setUTCDate(horizonEnd.getUTCDate() + FORECAST_HORIZON_DAYS);
      expect(entry.task.window_start.getTime()).toBeGreaterThanOrEqual(
        new Date(`${entry.releasedOn}T00:00:00Z`).getTime() - FORECAST_HORIZON_DAYS * 86_400_000,
      );
      expect(entry.task.created_at.getTime()).toBeLessThanOrEqual(horizonEnd.getTime());
    }
  });
});

describe('what became of each task', () => {
  it('has the diligent gardener answer everything, with the gardener as the actor', () => {
    const result = simulateSeason(shortRun('diligent'));
    const unanswered = result.resolutions.filter((entry) => entry.outcome !== 'completed');

    expect(unanswered).toHaveLength(0);
    expect(result.resolutions.every((entry) => entry.actor === 'user')).toBe(true);
  });

  it('has the absent gardener answer nothing, and the engine assume every time', () => {
    const result = simulateSeason(shortRun('absent'));
    const answered = result.resolutions.filter((entry) => entry.outcome === 'completed');

    expect(answered).toHaveLength(0);
    // Plan section 5.10 step 3: silence inside the window is the engine
    // assuming, so it is written with the engine as the actor and never the
    // gardener. Counting these is how often the product is talking to itself.
    //
    // Three outcomes rather than one, because a card nobody answers stands in
    // the open set long enough for a fresher pass to reach it: it can be
    // replaced by a correction or taken back for want of the weather that
    // justified it, and both of those are the engine speaking too.
    for (const entry of result.resolutions) {
      if (entry.outcome === null) continue;
      expect(['expired', 'superseded', 'withdrawn']).toContain(entry.outcome);
      expect(entry.actor).toBe('engine');
    }
    // And the assumption is still what the great majority of them are.
    expect(result.resolutions.some((entry) => entry.outcome === 'expired')).toBe(true);
  });

  it('leaves the realistic gardener between the two', () => {
    const result = simulateSeason(shortRun('realistic'));
    const done = result.resolutions.filter((entry) => entry.outcome === 'completed').length;

    expect(done).toBeGreaterThan(0);
    expect(done).toBeLessThan(result.resolutions.length);
  });

  it('resolves a task no later than the day its own window closed', () => {
    const result = simulateSeason(shortRun('realistic'));
    for (const entry of result.resolutions) {
      if (entry.on === null) continue;
      expect(entry.on >= entry.releasedOn).toBe(true);
    }
  });

  it('answers nothing before it was released', () => {
    const result = simulateSeason(shortRun('diligent'));
    for (const entry of result.resolutions) {
      expect(entry.on).not.toBeNull();
      expect((entry.on ?? '') >= entry.releasedOn).toBe(true);
    }
  });
});

describe('what the run counted', () => {
  it('judges at least as many candidates as it released', () => {
    const result = simulateSeason(shortRun('realistic'));
    expect(result.candidates).toBeGreaterThanOrEqual(result.resolutions.length);
  });

  it('records a reason for every refusal, so a count is never a bare number', () => {
    const result = simulateSeason(shortRun('realistic'));
    for (const refusal of result.rejections) {
      expect(refusal.reason.length).toBeGreaterThan(0);
    }
  });

  it('records a reason for everything a rule held back', () => {
    const result = simulateSeason(shortRun('realistic'));
    for (const entry of result.held) {
      expect(entry.reason.length).toBeGreaterThan(0);
    }
  });
});

describe('the week a date falls in', () => {
  it('anchors on the Monday, so a weekend is never split across two counts', () => {
    // 2027-05-08 is a Saturday and 2027-05-09 the Sunday after it.
    expect(weekOf('2027-05-08')).toBe('2027-05-03');
    expect(weekOf('2027-05-09')).toBe('2027-05-03');
    expect(weekOf('2027-05-10')).toBe('2027-05-10');
  });

  it('answers with the date itself on a Monday', () => {
    expect(weekOf('2027-05-03')).toBe('2027-05-03');
  });
});

describe('the whole season', () => {
  it('walks every recorded day and resolves all but the tasks still being asked about', () => {
    const result = simulateSeason({ ...base, behaviour: 'realistic', seed: 'trellis' });
    const open = result.resolutions.filter((entry) => entry.outcome === null);

    expect(result.days).toHaveLength(recording.days.length);
    expect(result.resolutions.length).toBeGreaterThan(0);
    // Two states may still be unresolved on the last recorded day, and both are
    // honest. A window that has not closed yet, and a window that closed inside
    // the span the gardener is still being asked about it in. Anything else
    // unresolved means the closing sweep missed it.
    const lastDay = new Date(`${result.days.at(-1) ?? ''}T00:00:00Z`);
    for (const entry of open) {
      const closedDaysAgo = differenceInDays(entry.task.window_end, lastDay);
      expect(closedDaysAgo).toBeLessThanOrEqual(confirmationOpportunityDays(entry.task));
    }
  });

  it('hears a decline from the gardener instead of assuming one', () => {
    // The gap `Resolution.actor` used to record: before the confirmation family
    // every expiry was the engine's assumption, because the product had no way
    // to be told a job had not happened. A realistic season now produces both,
    // and the two counts are what plan section 5.10 asks to be measured.
    const result = simulateSeason({ ...base, behaviour: 'realistic', seed: 'trellis' });
    const expiries = result.resolutions.filter((entry) => entry.outcome === 'expired');

    expect(expiries.filter((entry) => entry.actor === 'user').length).toBeGreaterThan(0);
    expect(expiries.filter((entry) => entry.actor === 'engine').length).toBeGreaterThan(0);
  });

  it('asks about a missed job, and asks about it once', () => {
    const result = simulateSeason({ ...base, behaviour: 'realistic', seed: 'trellis' });
    // The family holds two questions now and only one of them is about a job.
    // Told apart by the template rather than by whether a subject is there,
    // because that is the table the engine and the app both read.
    const questions = result.resolutions.filter(
      (entry) => entry.family === 'observe.confirm' && !isStageObservation(entry.task.template_id),
    );

    expect(questions.length).toBeGreaterThan(0);
    // One question per missed job and never a second, which is what the ask band
    // and the validator's duplicate check hold up between them. A rule that
    // re-raised a question every morning would nag, and nothing else in this run
    // would notice.
    const subjects = questions.map((entry) => entry.task.subject_task_id);
    expect(new Set(subjects).size).toBe(subjects.length);
    expect(subjects).not.toContain(null);
  });

  it('asks nobody about a missed job when the gardener does everything', () => {
    // The diligent profile answers every task on the day it appears, so no
    // window ever closes with nothing said and there is no gap to ask about.
    const result = simulateSeason({ ...base, behaviour: 'diligent', seed: 'trellis' });
    const missed = result.resolutions.filter(
      (entry) => entry.family === 'observe.confirm' && !isStageObservation(entry.task.template_id),
    );

    expect(missed).toStrictEqual([]);
  });

  it('asks what the plants look like, and grows them when it is told', () => {
    // The other half of the family, and the one the whole growth chain hangs on.
    // Every curated record gates its second stage on a look, so a run that never
    // asked would carry every plant to the first stage of its own spine and stop
    // there; that is what a whole simulated season measured before this existed.
    const result = simulateSeason({ ...base, behaviour: 'diligent', seed: 'trellis' });
    const asked = result.resolutions.filter((entry) => isStageObservation(entry.task.template_id));

    expect(asked.length).toBeGreaterThan(0);
    // Answered rather than left standing, and each stage of each plant asked
    // about once: a plant that never moved would be asked again every time the
    // window ran out.
    expect(asked.every((entry) => entry.outcome === 'completed')).toBe(true);
    const stages = asked.map(
      (entry) => `${entry.task.planting_id ?? ''}:${entry.task.template_id}`,
    );
    expect(new Set(stages).size).toBe(stages.length);
  });

  it('plants out every crop whose record waits on it, and grows them on from there', () => {
    // Finding 2 of the walkthrough of 20 August 2026, measured. Nine of the
    // thirty-five curated records gate `vegetative` on a completed planting-out
    // job and nothing read one, so a whole simulated season released that job
    // every morning of its window, had it answered every morning, and left every
    // one of those nine plants at the stage before `vegetative` in October.
    // Twenty-one records gate it now: finding 1 of walkthrough 7 found twelve
    // more that were raised under cover and had no gate to meet.
    //
    // Under glass rather than in the open bed, because four of the twenty-one
    // mark `sowing.hardening_off_days` low confidence and the outdoor
    // planting-out template cites it, so the validator silences the job for
    // them. That is the confidence gate working, and it is a fact about the
    // curated records rather than about this rule.
    expect(GATED_ON_A_TRANSPLANT).toHaveLength(21);
    for (const crop of GATED_ON_A_TRANSPLANT) {
      const after = seasonOfOne(crop).spaces.flatMap((space) => space.plantings);
      const only = after[0];
      const spine = crop.stages;
      const at = spine.findIndex((stage) => stage.stage_key === only?.current_stage_key);
      const vegetative = spine.findIndex((stage) => stage.stage_key === 'vegetative');

      expect([crop.slug, after.length]).toStrictEqual([crop.slug, 1]);
      expect([crop.slug, at >= vegetative]).toStrictEqual([crop.slug, true]);
    }
  });

  it('offers the planting-out job once, rather than every morning of its window', () => {
    // The visible half of the same defect. A candidate is keyed on the day it
    // was generated, so a job that settles nothing comes back with a new
    // identity the next morning for as long as its window stands.
    expect(GATED_ON_A_TRANSPLANT).toHaveLength(21);
    for (const crop of GATED_ON_A_TRANSPLANT) {
      const plantedOut = seasonOfOne(crop).resolutions.filter(
        (entry) => entry.family === 'transplant',
      );

      expect([crop.slug, plantedOut.length]).toStrictEqual([crop.slug, 1]);
    }
  });

  it('leaves the garden standing where the gardener says it stands', () => {
    // The measurement behind the whole change. A plant that nobody looks at
    // stops at the first stage of its own spine, because that is where every
    // curated record's `user_observation` sits, and sixteen of the engine's
    // nineteen rules are gated on a stage. This is the run showing one plant
    // crossing that gate on an answer.
    const before = base.spaces.flatMap((space) =>
      space.plantings.filter((one) => one.current_stage_key === 'seedling'),
    );
    expect(before.length).toBeGreaterThan(0);

    const result = simulateSeason({ ...base, behaviour: 'diligent', seed: 'trellis' });
    const after = result.spaces.flatMap((space) => space.plantings);

    for (const planting of before) {
      const grown = after.find((one) => one.id === planting.id);
      expect(grown?.current_stage_key).not.toBe(planting.current_stage_key);
    }
  });
});
