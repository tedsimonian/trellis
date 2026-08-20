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
} from '@trellis/domain';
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
});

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
    for (const entry of result.resolutions) {
      if (entry.outcome === null) continue;
      expect(entry.outcome).toBe('expired');
      expect(entry.actor).toBe('engine');
    }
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
