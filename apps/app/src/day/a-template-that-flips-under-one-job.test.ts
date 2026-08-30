import type { TaskCandidate } from '@trellis/domain';
import { familyOf } from '@trellis/task-engine';
import { describe, expect, it } from 'vitest';

import { removalAsk } from '../removal/ask';
import { ROW_NAME } from '../removal/copy';
import { replannedSeason } from '../season/replan';
import { dayAt, raisedGarden, seededCrops } from '../season/season.test-helper';
import { seasonSheet } from '../season/sheet';
import { buildDay, jobKey, jobsOn } from './day';
import { candidateOf, localMorningOf, METRIC, seasonOf, taskOf } from './season.test-helper';
import { theDayStillCarries } from './still-carries';

/**
 * One job that changes the template it is written from while the gardener holds
 * it.
 *
 * Several families re-issue one piece of work under a second template as the day
 * changes around it, and `jobKey` was built on the template until 30 August 2026.
 * So the identity of the work changed overnight while the gardener went on
 * holding one job, and every surface that folds on that key said something
 * untrue: the season sheet drew a fortnight of hardening off as four rows, the
 * counted line under the day reported the run as work still held back while the
 * gardener was looking at that very card, the plan-moved line reported jobs as
 * moved that had not moved at all, the removal screen said taking one plant out
 * would cost four jobs when it costs one, and the task detail view told a
 * gardener the day had moved on from a card that day was still showing.
 *
 * `workGroupOf` in the catalogue is the one statement of which templates are one
 * job, and `isTheSameJob` in the engine reads the same statement, so the account
 * the device draws and the account the scheduled pass keeps cannot part company
 * over what a job is.
 *
 * The hardening-off run is the fixture throughout, because it is the flip that
 * is not a corner: a run walks four templates over a fortnight and flips on the
 * mornings of day 2, day 10 and day 13.
 */

/** The morning every reading below is taken at, on the first day of the run. */
const FIRST_MORNING = '2027-05-10';

/** The morning after it, which is when the run's own template first flips. */
const SECOND_MORNING = '2027-05-11';

/** The day the run is counting towards, which every card of it states. */
const PLANTING_OUT = '24 May';

/** One plant, so every card below is about the same piece of work. */
const PLANTING = 'planting-cherry-tomato';

/** The space that plant stands in, which the removal screen is asked about. */
const SEEDED_SPACE = 'space-minneapolis-app-seed';

/** The slots each template of the run needs, which differ across the run. */
const RUN_SLOTS: Readonly<Record<string, Readonly<Record<string, string | number>>>> = {
  'harden_off.first_day': {
    plant_name: 'cherry tomato',
    hardening_days: 14,
    planting_out_date: PLANTING_OUT,
  },
  'harden_off.sheltered': {
    plant_name: 'cherry tomato',
    hardening_day: 2,
    outdoor_hours: 2,
    planting_out_date: PLANTING_OUT,
  },
};

/**
 * One day of the run, written from the template that day's pass would pick.
 *
 * The spec helper picks a template from what a test says the job is about, and
 * what this file is about is the template itself, so the card is written from
 * the one named and given that template's own slots. Everything else about it is
 * the helper's.
 */
function runCard(id: string, date: string, templateId: string): TaskCandidate {
  const slots = RUN_SLOTS[templateId];
  if (slots === undefined) throw new Error(`No slots are written for ${templateId}.`);
  return {
    ...candidateOf({ id, from: date, to: nextDay(date), planting: PLANTING }),
    family: familyOf(templateId),
    template_id: templateId,
    slot_values: slots,
  };
}

/** The day after a `YYYY-MM-DD` day, which is where a one-day window ends. */
function nextDay(date: string): string {
  const next = new Date(`${date}T00:00:00.000Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  return next.toISOString().slice(0, 'YYYY-MM-DD'.length);
}

/** A season holding the first two mornings of one run, written from two templates. */
function seasonOverTheFlip() {
  return seasonOf([
    {
      date: FIRST_MORNING,
      released: [runCard('run-day-1', FIRST_MORNING, 'harden_off.first_day')],
    },
    {
      date: SECOND_MORNING,
      released: [runCard('run-day-2', SECOND_MORNING, 'harden_off.sheltered')],
    },
  ]);
}

describe('what tells one job from another', () => {
  it('reads the same key for two templates of one run', () => {
    const first = taskOf({ id: 'a', from: FIRST_MORNING, to: SECOND_MORNING, planting: PLANTING });

    expect(jobKey({ ...first, template_id: 'harden_off.first_day' })).toBe(
      jobKey({ ...first, template_id: 'harden_off.overnight' }),
    );
    expect(jobKey({ ...first, template_id: 'acquire.seed' })).toBe(
      jobKey({ ...first, template_id: 'acquire.seed.sowing_open' }),
    );
    expect(jobKey({ ...first, template_id: 'water.outdoor.dry_spell' })).toBe(
      jobKey({ ...first, template_id: 'water.outdoor.keep_it_even' }),
    );
    expect(jobKey({ ...first, template_id: 'end_of_life.is_it_finished.nothing_to_pick' })).toBe(
      jobKey({ ...first, template_id: 'end_of_life.is_it_finished' }),
    );
  });

  it('keeps the seed and the fill two jobs about one plant', () => {
    // The boundary `familyOf` cannot hold: both are `acquire`, both are about one
    // planting on one morning, and they are two trips to the garden centre.
    const card = taskOf({ id: 'a', from: FIRST_MORNING, to: SECOND_MORNING, planting: PLANTING });

    expect(jobKey({ ...card, template_id: 'acquire.seed' })).not.toBe(
      jobKey({ ...card, template_id: 'acquire.growing_medium' }),
    );
  });
});

describe('the season sheet', () => {
  it('draws a hardening-off run as one row', () => {
    // A run is one thing the gardener is doing over a fortnight, which is the
    // same reading the sheet already takes of a watering job issued every
    // morning. Four rows saying "harden off the cherry tomato" is the sheet
    // reporting the templates rather than the work.
    const sheet = seasonSheet({
      season: seasonOverTheFlip(),
      date: FIRST_MORNING,
      at: localMorningOf(FIRST_MORNING),
      units: METRIC,
      log: [],
    });
    const rows = sheet.groups.flatMap((group) => group.rows);

    expect(rows).toHaveLength(1);
    // And the row it draws is the run, keyed on the work rather than on either
    // of the two templates it is written from.
    expect(rows[0]?.id).toBe(
      jobKey({
        planting_id: PLANTING,
        garden_space_id: SEEDED_SPACE,
        template_id: 'harden_off.overnight',
      }),
    );
  });
});

describe('the counted line under the day', () => {
  it('does not count a run the day is already showing', () => {
    // The line says how much the season is still holding beyond today, counted
    // as jobs and never as rows, and what is on the screen is taken out of it.
    // Tomorrow's card of the run is written from the next template, so keyed on
    // the template the line said the season was holding one more job back while
    // the gardener was looking at that very job.
    const stack = buildDay(
      seasonOverTheFlip(),
      FIRST_MORNING,
      localMorningOf(FIRST_MORNING),
      METRIC,
      [],
    );

    expect(stack?.tasks).toHaveLength(1);
    expect(stack?.heldBack).toBe(0);
  });
});

describe('the plan-moved line', () => {
  it('reports nothing moved when only the template flipped', () => {
    // A gardener who answers day one of the run and then adds a bed: the run's
    // card is written from the next template of the run and sits on exactly the
    // day and the window it sat on. Keyed on the template it read as two jobs
    // gone and two arrived, and the day told them their plan had moved to fit
    // the new bed in when it had not moved at all.
    const before = raisedGarden(0);
    const after = replannedSeason({
      wire: before,
      spaces: raisedGarden(1).spaces,
      crops: seededCrops(),
      forecast: before.forecast,
      today: dayAt(0),
      answered: new Set(),
      added: { noun: 'space', count: 1 },
    });

    expect(after.days[0]?.released.map((card) => card.template_id)).toContain(
      'harden_off.sheltered',
    );
    expect(before.days[0]?.released.map((card) => card.template_id)).toContain(
      'harden_off.first_day',
    );
    expect(after.replan?.movedJobs).toBe(0);
  });
});

describe('what taking a plant out costs', () => {
  it('counts a hardening-off run as one job', () => {
    // The removal screen folds on the same key, for the same reason: a watering
    // job re-issued every morning is one job and not ninety. Counted per
    // template a run cost the gardener one job for every template it is written
    // from, so taking one plant out read as more work lost than it is.
    const ask = removalAsk({
      season: seasonOverTheFlip(),
      log: [],
      today: FIRST_MORNING,
      removal: { kind: 'planting', spaceId: SEEDED_SPACE, plantingId: PLANTING },
      diaryEntries: 0,
    });
    const jobs = ask?.rows.find((row) => row.name === ROW_NAME.jobs);

    expect(jobs?.answer.map((run) => run.text).join('')).toBe('1');
  });
});

describe('the task detail view', () => {
  it('goes on carrying a card whose template flipped overnight', () => {
    // The reported consequence. The view is pushed over the day and the day is
    // rebuilt when the phone comes back to the gardener's hand or its calendar
    // turns over, so a card left open across midnight is read against the next
    // morning's day. Keyed on the template, that morning's run card was a
    // different job and the screen said "the day I am holding now does not carry
    // it" over a day that was handing the gardener exactly that run.
    const season = seasonOverTheFlip();
    const openJobs = jobsOn({
      season,
      date: SECOND_MORNING,
      today: SECOND_MORNING,
      at: localMorningOf(SECOND_MORNING),
      units: METRIC,
      log: [],
    });

    const carried = theDayStillCarries(season, openJobs, 'run-day-1');

    expect(carried?.template_id).toBe('harden_off.sheltered');
  });
});
