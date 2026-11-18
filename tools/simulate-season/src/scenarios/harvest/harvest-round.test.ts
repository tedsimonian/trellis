import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';

import { indexCropsBySlug } from '@trellis/crop-schema';
import {
  addDays,
  calendarDay,
  type CalendarDay,
  FORECAST_HORIZON_DAYS,
  forecastSchema,
  formatIsoDate,
  type GardenSpace,
  minutesAWeekForTimeBudgetChoice,
  parseIsoDate,
  type Planting,
  readForecast,
  type Task,
  timeInvestmentForTimeBudgetChoice,
  weeklyJobAllowance,
} from '@trellis/domain';
import {
  loadGuardedCell,
  loadSpaceFiles,
  loadValidatedCrops,
  unitPreferencesFrom,
} from '@trellis/garden-loader';
import {
  heldAfter,
  heldEventsOf,
  heldKeysOf,
  NOTHING_HELD,
  plantingIdsWateredBy,
  replaySeason,
  runDay,
  type SeasonInput,
  synthesise,
  type SeededDay,
  weeklyBudgetRefusal,
  type HeldSince,
} from '@trellis/task-engine';
import { SEASON_FIXTURE_DIR } from '@trellis/weather';

import { simulateSeason } from '../../simulate.js';

const recording = forecastSchema.parse(
  JSON.parse(await readFile(path.join(SEASON_FIXTURE_DIR, '44.98_-93.26_2027-03-01.json'), 'utf8')),
);
const crops = indexCropsBySlug(await loadValidatedCrops());
const TEN_MINUTES = minutesAWeekForTimeBudgetChoice('ten_minutes');
const CAP = weeklyJobAllowance(TEN_MINUTES ?? 0);
const DAY = calendarDay('2027-07-20');

async function dayOn(
  space: GardenSpace,
  date: CalendarDay,
  options: {
    openTasks?: readonly Task[];
    cardsThisWeek?: readonly Task[];
    releasedThisWeek?: number;
    heldSince?: HeldSince;
  } = {},
) {
  const { cell: climate } = await loadGuardedCell(space, date);
  const reading = readForecast(recording);
  const last = formatIsoDate(addDays(parseIsoDate(date), FORECAST_HORIZON_DAYS - 1));
  return runDay({
    at: parseIsoDate(date),
    today: date,
    units: unitPreferencesFrom(space),
    space,
    crops,
    climate,
    forecast: { ...reading, days: reading.days.narrowedTo(date, last) },
    forecastReach: 'reaches_today',
    minutesAWeek: TEN_MINUTES,
    openTasks: options.openTasks ?? [],
    recentlyReleased: [],
    answered: new Set(),
    unanswered: [],
    toldTooLate: new Set(),
    releasedThisWeek: options.releasedThisWeek ?? 0,
    cardsThisWeek: options.cardsThisWeek ?? [],
    ...(options.heldSince === undefined ? {} : { heldSince: options.heldSince }),
  });
}

async function bedWith(slugs: readonly string[]): Promise<GardenSpace> {
  const [fixture] = await loadSpaceFiles(['fixtures/minneapolis-cherry-tomato-alone.yaml']);
  assert.ok(fixture);
  const [tomato] = fixture.plantings;
  assert.ok(tomato);
  const plantings: Planting[] = slugs.map((slug) => ({
    ...tomato,
    id: `planting-${slug}`,
    crop_slug: slug,
    status: 'active',
    current_stage_key: 'harvest',
    stage_entered_on: calendarDay('2027-07-01'),
    last_watered_on: DAY,
  }));
  return { ...fixture, plantings };
}

function harvests(day: Awaited<ReturnType<typeof dayOn>>) {
  return day.released.filter((one) => one.family === 'harvest');
}

await test('everything ready in a space is one harvest card', async () => {
  const space = await bedWith(['cherry-tomato', 'lettuce', 'kale']);
  const day = await dayOn(space, DAY);
  const [card, ...rest] = harvests(day);
  assert.ok(card);
  assert.deepEqual(rest, []);
  assert.deepEqual([...plantingIdsWateredBy(card)].sort(), [
    'planting-cherry-tomato',
    'planting-kale',
    'planting-lettuce',
  ]);
  assert.match(String(card.slot_values['plant_names']), /tomato/);
  assert.match(String(card.slot_values['plant_names']), /lettuce/);
  assert.match(String(card.slot_values['plant_names']), /kale/);
});

async function bedAt(
  stages: Readonly<Record<string, readonly [Planting['current_stage_key'], string]>>,
): Promise<GardenSpace> {
  const space = await bedWith(Object.keys(stages));
  return {
    ...space,
    plantings: space.plantings.map((planting) => {
      const [stage, entered] = stages[planting.crop_slug] ?? ['harvest', '2027-07-01'];
      return {
        ...planting,
        current_stage_key: stage,
        stage_entered_on: calendarDay(entered),
      };
    }),
  };
}

await test('a crop ready within 3 days joins the round, one further off does not', async () => {
  const space = await bedAt({
    'cherry-tomato': ['harvest', '2027-07-01'],
    lettuce: ['vegetative', '2027-07-06'],
    kale: ['vegetative', '2027-07-19'],
  });
  const [card, ...rest] = harvests(await dayOn(space, DAY));
  assert.ok(card);
  assert.deepEqual(rest, []);
  assert.deepEqual([...plantingIdsWateredBy(card)].sort(), [
    'planting-cherry-tomato',
    'planting-lettuce',
  ]);
});

await test('a crop past its shortest time to ripen waits for the ripeness question', async () => {
  const space = await bedAt({
    'cherry-tomato': ['harvest', '2027-07-01'],
    lettuce: ['vegetative', '2027-07-01'],
  });
  const [card, ...rest] = harvests(await dayOn(space, DAY));
  assert.ok(card);
  assert.deepEqual(rest, []);
  assert.deepEqual([...plantingIdsWateredBy(card)], ['planting-cherry-tomato']);
});

await test('a crop lifted whole stays off the round until it is ready', async () => {
  const space = await bedAt({
    'cherry-tomato': ['harvest', '2027-07-01'],
    radish: ['vegetative', '2027-07-12'],
  });
  const [card, ...rest] = harvests(await dayOn(space, DAY));
  assert.ok(card);
  assert.deepEqual(rest, []);
  assert.deepEqual([...plantingIdsWateredBy(card)], ['planting-cherry-tomato']);
});

await test('a crop lifted whole gets its own card beside the round', async () => {
  const day = await dayOn(await bedWith(['carrot', 'cherry-tomato', 'lettuce']), DAY);
  const lift = harvests(day).find((card) => card.template_id === 'harvest.lift');
  const round = harvests(day).find((card) => card.template_id === 'harvest.round');
  assert.ok(lift);
  assert.ok(round);
  assert.equal(harvests(day).length, 2);
  assert.deepEqual(plantingIdsWateredBy(lift), ['planting-carrot']);
  assert.deepEqual([...plantingIdsWateredBy(round)].sort(), [
    'planting-cherry-tomato',
    'planting-lettuce',
  ]);
});

await test('a crop cut whole is asked to be cut whole, not picked over', async () => {
  for (const slug of ['cabbage', 'sunflower']) {
    const space = await bedAt({ [slug]: ['harvest', '2027-07-18'] });
    const [card, ...rest] = harvests(await dayOn(space, DAY));
    assert.ok(card);
    assert.deepEqual(rest, []);
    assert.equal(card.template_id, 'harvest.cut_whole');
    assert.deepEqual(plantingIdsWateredBy(card), [`planting-${slug}`]);
  }
});

await test('a card for a crop lifted whole does not hold the next round', async () => {
  const lifted = (await dayOn(await bedWith(['carrot']), DAY)).tasks;
  const day = await dayOn(
    await bedWith(['carrot', 'cherry-tomato', 'lettuce']),
    calendarDay('2027-07-21'),
    { openTasks: lifted, cardsThisWeek: lifted },
  );
  const [card, ...rest] = harvests(day);
  assert.ok(card);
  assert.deepEqual(rest, []);
  assert.equal(card.template_id, 'harvest.round');
  assert.deepEqual([...plantingIdsWateredBy(card)].sort(), [
    'planting-cherry-tomato',
    'planting-lettuce',
  ]);
});

await test('a crop ready within 3 days alone raises no harvest card', async () => {
  const space = await bedAt({ lettuce: ['vegetative', '2027-07-06'] });
  assert.deepEqual(harvests(await dayOn(space, DAY)), []);
});

await test('one crop ready keeps its own harvest card', async () => {
  const day = await dayOn(await bedWith(['lettuce']), DAY);
  const [card] = harvests(day);
  assert.ok(card);
  assert.equal(card.template_id, 'harvest.pick');
  assert.deepEqual(plantingIdsWateredBy(card), ['planting-lettuce']);
});

await test('a crop already on an open harvest card is not asked again, one that is new is', async () => {
  const first = await dayOn(await bedWith(['cherry-tomato', 'lettuce']), DAY);
  const second = await dayOn(
    await bedWith(['cherry-tomato', 'lettuce', 'kale']),
    calendarDay('2027-07-21'),
    { openTasks: first.tasks },
  );
  const [card, ...rest] = harvests(second);
  assert.ok(card);
  assert.deepEqual(rest, []);
  assert.deepEqual(plantingIdsWateredBy(card), ['planting-kale']);
  const third = await dayOn(
    await bedWith(['cherry-tomato', 'lettuce']),
    calendarDay('2027-07-21'),
    { openTasks: first.tasks },
  );
  assert.deepEqual(harvests(third), []);
});

await test('a crop picked from a ticked card waits 3 days for the next one', async () => {
  const space = await bedWith(['cherry-tomato', 'lettuce']);
  const picked = (await dayOn(space, DAY)).tasks;
  const after = async (days: number) =>
    harvests(
      await dayOn(space, calendarDay(formatIsoDate(addDays(parseIsoDate(DAY), days))), {
        cardsThisWeek: picked,
      }),
    );
  assert.deepEqual(await after(1), []);
  assert.deepEqual(await after(2), []);
  assert.equal((await after(3)).length, 1);
});

await test('a crop ripe the day after a picked card waits for the next round with the rest', async () => {
  const picked = (await dayOn(await bedWith(['cherry-tomato']), DAY)).tasks;
  const space = await bedWith(['cherry-tomato', 'lettuce']);
  const after = async (days: number) =>
    harvests(
      await dayOn(space, calendarDay(formatIsoDate(addDays(parseIsoDate(DAY), days))), {
        cardsThisWeek: picked,
      }),
    );
  assert.deepEqual(await after(1), []);
  assert.deepEqual(await after(2), []);
  const [card, ...rest] = await after(3);
  assert.ok(card);
  assert.deepEqual(rest, []);
  assert.deepEqual([...plantingIdsWateredBy(card)].sort(), [
    'planting-cherry-tomato',
    'planting-lettuce',
  ]);
});

await test('a harvest round counts as one job against the week', async () => {
  const space = await bedWith(['cherry-tomato', 'lettuce', 'kale']);
  const day = await dayOn(space, DAY, { releasedThisWeek: CAP - 1 });
  assert.equal(harvests(day).length, 1);
});

function held(since: CalendarDay): HeldSince {
  return new Map([['planting-cherry-tomato|harvest', since]]);
}

function daysBefore(days: number): CalendarDay {
  return calendarDay(formatIsoDate(addDays(parseIsoDate(DAY), -days)));
}

await test('a job held back a week jumps the weekly budget, one held less does not', async () => {
  const space = await bedWith(['cherry-tomato', 'lettuce']);
  const full = { releasedThisWeek: CAP };
  assert.deepEqual(harvests(await dayOn(space, DAY, full)), []);
  const recent = await dayOn(space, DAY, {
    ...full,
    heldSince: held(daysBefore(6)),
  });
  assert.deepEqual(harvests(recent), []);
  const aWeek = await dayOn(space, DAY, {
    ...full,
    heldSince: held(daysBefore(7)),
  });
  assert.equal(harvests(aWeek).length, 1);
});

await test('a refusal for the weekly budget starts the clock and a release stops it', async () => {
  const space = await bedWith(['cherry-tomato']);
  const refused = await dayOn(space, DAY, { releasedThisWeek: CAP });
  const events = heldEventsOf(refused.judged);
  assert.ok(refused.judged.every((one) => one.status === 'rejected'));
  const started = heldAfter(NOTHING_HELD, events, DAY);
  assert.equal(started.get('planting-cherry-tomato|harvest'), DAY);
  const later = heldAfter(started, events, calendarDay('2027-07-23'));
  assert.equal(later.get('planting-cherry-tomato|harvest'), DAY);
  const released = await dayOn(space, calendarDay('2027-07-27'), { heldSince: started });
  const stopped = heldAfter(started, heldEventsOf(released.judged), calendarDay('2027-07-27'));
  assert.equal(stopped.size, 0);
});

await test('only a weekly budget refusal starts the clock', () => {
  const [one] = [
    {
      candidate: {
        id: 'a',
        garden_space_id: 's',
        planting_id: 'p',
        subject_task_id: null,
        family: 'harvest' as const,
        rule_id: 'harvest.pick',
        template_id: 'harvest.pick',
        slot_values: {},
        urgency: 3 as const,
        weather_dependent: false,
        window_start: new Date(),
        window_end: new Date(),
        justification: {
          crop_fields: [],
          crop_version: 1,
          weather_rows: [],
          observations: [],
          precondition: '',
        },
      },
      status: 'rejected' as const,
      reason: weeklyBudgetRefusal(2, 2),
    },
  ];
  assert.ok(one);
  assert.equal(heldAfter(NOTHING_HELD, heldEventsOf([one]), DAY).size, 1);
  assert.equal(
    heldAfter(NOTHING_HELD, heldEventsOf([{ ...one, reason: 'the pass cap is met' }]), DAY).size,
    0,
  );
});

async function seasonAt10Minutes(fixture: string, from: CalendarDay) {
  const spaces = await loadSpaceFiles([fixture]);
  const [account] = spaces;
  assert.ok(account);
  const { cell: climate } = await loadGuardedCell(account, from);
  return simulateSeason({
    spaces,
    crops,
    climate,
    recording,
    units: unitPreferencesFrom(account),
    timeBudget: 'ten_minutes',
    behaviour: 'diligent',
    seed: 'trellis',
    from,
    to: calendarDay('2027-09-30'),
  });
}

await test('at ten minutes a week the tomato is still told to harvest, one card a day', async () => {
  const { resolutions } = await seasonAt10Minutes(
    'fixtures/minneapolis-nine-crop-bed.yaml',
    calendarDay('2027-04-20'),
  );
  const pickedTomato = resolutions.filter(
    (entry) =>
      entry.family === 'harvest' &&
      plantingIdsWateredBy(entry.task).includes('planting-cherry-tomato'),
  );
  assert.ok(pickedTomato.length > 0);
  const perDay = new Map<string, number>();
  const pickings = resolutions.filter(
    (one) =>
      one.family === 'harvest' &&
      one.task.template_id !== 'harvest.lift' &&
      one.task.template_id !== 'harvest.cut_whole',
  );
  for (const entry of pickings) {
    const key = `${entry.task.garden_space_id}|${formatIsoDate(entry.task.created_at)}`;
    perDay.set(key, (perDay.get(key) ?? 0) + 1);
  }
  assert.ok([...perDay.values()].every((count) => count === 1));
});

await test('at ten minutes a week a greenhouse tomato is still planted out', async () => {
  const { resolutions } = await seasonAt10Minutes(
    'fixtures/minneapolis-nine-crop-greenhouse.yaml',
    calendarDay('2027-03-01'),
  );
  assert.ok(
    resolutions.some(
      (entry) =>
        entry.family === 'transplant' && entry.task.planting_id === 'planting-cherry-tomato',
    ),
  );
});

interface Jump {
  readonly key: string;
  readonly since: CalendarDay;
  readonly on: CalendarDay;
}

function firstJump(days: readonly SeededDay[]): Jump | undefined {
  const since = new Map<string, CalendarDay>();
  for (const day of days) {
    for (const candidate of day.released) {
      for (const key of heldKeysOf(candidate, candidate.family)) {
        const from = since.get(key);
        if (from !== undefined && from <= daysBeforeOn(day.date, 7)) {
          return { key, since: from, on: day.date };
        }
        since.delete(key);
      }
    }
    for (const key of day.heldByBudget) if (!since.has(key)) since.set(key, day.date);
  }
  return undefined;
}

function daysBeforeOn(date: CalendarDay, days: number): CalendarDay {
  return calendarDay(formatIsoDate(addDays(parseIsoDate(date), -days)));
}

function releasesOn(days: readonly SeededDay[], date: CalendarDay, key: string): boolean {
  return days.some(
    (day) =>
      day.date === date &&
      day.released.some((candidate) => heldKeysOf(candidate, candidate.family).includes(key)),
  );
}

await test('a rebuild partway through a hold still jumps the job on the same day', async () => {
  const spaces = await loadSpaceFiles(['fixtures/minneapolis-nine-crop-greenhouse.yaml']);
  const [account] = spaces;
  assert.ok(account);
  const from = calendarDay('2027-03-01');
  const { cell: climate } = await loadGuardedCell(account, from);
  const input: SeasonInput = {
    spaces,
    crops,
    climate,
    forecast: readForecast(recording),
    from,
    timeInvestment: timeInvestmentForTimeBudgetChoice('ten_minutes'),
  };
  const whole = replaySeason(input);
  const jump = firstJump(whole.days);
  assert.ok(jump);
  const midway = daysBeforeOn(jump.on, 3);
  assert.ok(midway > jump.since);
  const rebuilt = replaySeason({
    ...input,
    from: midway,
    carried: whole.days.filter((day) => day.date < midway),
  });
  assert.ok(releasesOn(rebuilt.days, jump.on, jump.key));
});

await test('a long harvest round names its first crops in the headline', async () => {
  const space = await bedWith([
    'cherry-tomato',
    'lettuce',
    'kale',
    'swiss-chard',
    'spinach',
    'parsley',
    'basil',
  ]);
  const [card] = harvests(await dayOn(space, DAY));
  assert.ok(card);
  assert.match(String(card.slot_values['plant_names']), /^cherry tomato, .+ and \d+ more$/);
  assert.equal(
    card.slot_values['plant_names_body'],
    'cherry tomato, lettuce, kale, swiss chard and 3 more',
  );
});

await test('a harvest card saved before its body named the crops still shows', async () => {
  const space = await bedWith(['cherry-tomato', 'lettuce', 'kale']);
  const [card] = harvests(await dayOn(space, DAY));
  assert.ok(card);
  const stored = Object.fromEntries(
    Object.entries(card.slot_values).filter(([name]) => name !== 'plant_names_body'),
  );
  const task = synthesise({ ...card, slot_values: stored }, parseIsoDate(DAY), {
    units: unitPreferencesFrom(space),
    dateOrder: 'month_first',
  });
  assert.equal(
    task.card_body,
    "Take what's ready from the cherry tomato, lettuce and kale. Leave the rest to keep growing.",
  );
});
