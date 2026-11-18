import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';

import { climateCellKey, guardFrostDates, loadClimateCells } from '@trellis/climate';
import { indexCropsBySlug, loadCropRecords } from '@trellis/crop-schema';
import {
  addDays,
  type CalendarDay,
  calendarDay,
  defaultUnitPreferences,
  differenceInDays,
  FORECAST_HORIZON_DAYS,
  type Forecast,
  forecastSchema,
  formatIsoDate,
  gardenSpaceSchema,
  parseIsoDate,
  readForecast,
  PASS_SAFETY_LIMITS,
  type Task,
} from '@trellis/domain';
import { runDay, settlingAnswer, synthesise, type PhoneAnswer } from '@trellis/task-engine';
import { SEASON_FIXTURE_DIR } from '@trellis/weather';

import { judgeTheDay } from './judge.js';
import { cancellationsToFile } from './cancellations.js';

const FIRST_DAY = calendarDay('2027-03-01');

const space = gardenSpaceSchema.parse({
  id: 'space-greenhouse',
  name: 'Small greenhouse',
  exposure: 'greenhouse',
  placement: 'greenhouse_interior',
  location: {
    label: 'Minneapolis, MN',
    latitude: 44.98,
    longitude: -93.26,
    timezone: 'America/Chicago',
    country: 'US',
    admin1: 'Minnesota',
    source: 'manual',
  },
  aspect_degrees: 180,
  sun_hours_estimate: 6,
  shade_level: 'none',
  grow_light: 'none',
  greenhouse: {
    structure: 'freestanding_polycarbonate',
    heating: 'none',
    ventilation: 'manual_vents_only',
    shading: 'none',
    thermometer: 'none',
    glazing_layers: 1,
    floor_area_m2: 6,
  },
  greenhouse_readings: [],
  containers: [
    {
      id: 'bench',
      kind: 'container',
      label: 'pots on the bench',
      depth_cm: 32,
      volume_l: 20,
      growing_medium: 'soilless_potting_mix',
      quantity: 3,
    },
  ],
  plantings: [
    {
      id: 'tomato',
      container_id: 'bench',
      crop_slug: 'cherry-tomato',
      quantity: 3,
      source: 'seed',
      status: 'active',
      current_stage_key: 'seedling',
      stage_entered_on: '2027-04-08',
      started_on: '2027-03-15',
      last_watered_on: '2027-04-14',
      planting_year_index: 1,
    },
  ],
});

const recording = forecastSchema.parse(
  JSON.parse(await readFile(path.join(SEASON_FIXTURE_DIR, '44.98_-93.26_2027-03-01.json'), 'utf8')),
);
const crops = indexCropsBySlug((await loadCropRecords()).records);
const measured = (await loadClimateCells()).get(
  climateCellKey(space.location.latitude, space.location.longitude),
);
assert.ok(measured);
const climate = guardFrostDates(measured).cell;
const units = defaultUnitPreferences(space.location.country);

type Issued = (date: CalendarDay) => Forecast;

interface Server {
  open: Task[];
  readonly released: Task[];
  readonly cancelled: Task[];
}

function nextDay(date: CalendarDay): CalendarDay {
  return formatIsoDate(addDays(parseIsoDate(date), 1));
}

function serverDay(
  server: Server,
  date: CalendarDay,
  issued: Issued,
  answers: readonly PhoneAnswer[],
): void {
  const at = parseIsoDate(date);
  const horizon = formatIsoDate(addDays(at, FORECAST_HORIZON_DAYS - 1));
  const forecast = readForecast(issued(date));
  const open = server.open.filter((task) => task.window_end.getTime() > at.getTime());
  const day = judgeTheDay(
    {
      at,
      today: date,
      units,
      space,
      crops,
      climate,
      forecast: { ...forecast, days: forecast.days.narrowedTo(date, horizon) },
      forecastReach: 'reaches_today',
      minutesAWeek: null,
      openTasks: open,
      recentlyReleased: [],
      answered: new Set(),
      unanswered: [],
      toldTooLate: new Set(),
      releasedToday: 0,
      releasedThisWeek: 0,
    },
    answers,
    [],
  );
  const released = day.validated.map((candidate) =>
    synthesise(candidate, at, { units, dateOrder: 'month_first' }),
  );
  const gone = new Set(
    cancellationsToFile(space, day.proposed, released).map((cancellation) => cancellation.task.id),
  );
  server.cancelled.push(...open.filter((task) => gone.has(task.id)));
  server.released.push(...released);
  server.open = [...open.filter((task) => !gone.has(task.id)), ...released];
}

const SPELL_DAYS = 3;

function aVentSpellRaised(): { readonly server: Server; readonly card: Task } {
  const server: Server = { open: [], released: [], cancelled: [] };
  for (let date = FIRST_DAY; date < '2027-10-01'; date = nextDay(date)) {
    serverDay(server, date, () => recording, []);
    const card = server.released.find(
      (task) =>
        task.template_id.startsWith('greenhouse.vent') &&
        formatIsoDate(task.created_at) === date &&
        differenceInDays(task.window_start, task.window_end) >= SPELL_DAYS,
    );
    if (card !== undefined) return { server, card };
  }
  assert.fail('the recording holds no hot spell of three days or more');
}

function aSpellThatWavers(card: Task): Issued {
  const raised = formatIsoDate(card.created_at);
  const wavering = nextDay(raised);
  const dull = forecastSchema.parse({
    ...recording,
    days: recording.days.map((day) => (day.date > raised ? { ...day, sunshine_fraction: 0 } : day)),
  });
  return (date) => (date === wavering ? dull : recording);
}

function answerTo(card: Task, answer: PhoneAnswer['answer']): PhoneAnswer {
  const on = formatIsoDate(card.created_at);
  return {
    task_key: `phone-space:phone-tomato:greenhouse.vent:${on}`,
    answer,
    answered_on: on,
    occurred_at: new Date(card.created_at.getTime() + 43_200_000),
    card: {
      garden_space_id: card.garden_space_id,
      planting_id: card.planting_id,
      template_id: card.template_id,
      window_start: card.window_start,
      window_end: card.window_end,
    },
  };
}

function theSpellReplayed(answersTo: (card: Task) => readonly PhoneAnswer[]): {
  readonly card: Task;
  readonly server: Server;
} {
  const { server, card } = aVentSpellRaised();
  const issued = aSpellThatWavers(card);
  const last = formatIsoDate(addDays(card.window_end, -1));
  for (let date = nextDay(formatIsoDate(card.created_at)); date <= last; date = nextDay(date)) {
    serverDay(server, date, issued, answersTo(card));
  }
  return { card, server };
}

function ventsAfter(server: Server, card: Task): readonly Task[] {
  return server.released.filter(
    (task) =>
      task.template_id.startsWith('greenhouse.vent') &&
      task.created_at.getTime() > card.created_at.getTime(),
  );
}

await test('a vent task nobody answered is taken back when the spell wavers and asked again', () => {
  const { card, server } = theSpellReplayed(() => []);
  assert.ok(server.cancelled.some((task) => task.id === card.id));
  assert.ok(ventsAfter(server, card).length > 0);
});

await test('a vent task answered on the phone on its first day is asked once for the spell', () => {
  for (const answer of ['done', 'declined'] as const) {
    const { card, server } = theSpellReplayed((raised) => [answerTo(raised, answer)]);
    assert.ok(
      !server.cancelled.some((task) => task.id === card.id),
      `the ${answer} task was taken back`,
    );
    assert.deepEqual(ventsAfter(server, card), [], `the ${answer} task was asked again`);
  }
});

await test('a phone answer of not today leaves the vent task to the weather', () => {
  const { card, server } = theSpellReplayed((raised) => [answerTo(raised, 'not-today')]);
  assert.ok(server.cancelled.some((task) => task.id === card.id));
});

function aTaskOf(templateId: string): Task {
  return { ...aVentSpellRaised().card, template_id: templateId, planting_id: 'tomato' };
}

function anAnswerOn(task: Task, templateId: string, answer: PhoneAnswer['answer']): PhoneAnswer {
  return {
    ...answerTo(task, answer),
    card: { ...answerTo(task, answer).card, template_id: templateId },
  };
}

await test('a phone answer settles only a task for the same job', () => {
  const cover = aTaskOf('frost.protect.cover');
  assert.equal(
    settlingAnswer(space, cover, [anAnswerOn(cover, 'frost.protect.last_picking', 'declined')]),
    null,
  );
  assert.notEqual(
    settlingAnswer(space, cover, [anAnswerOn(cover, 'frost.protect.cover_greenhouse', 'done')]),
    null,
  );
  const pottingMix = aTaskOf('acquire.growing_medium');
  assert.equal(
    settlingAnswer(space, pottingMix, [anAnswerOn(pottingMix, 'acquire.seed', 'done')]),
    null,
  );
});

await test('answered tasks do not count toward the open task cap', () => {
  const filler = Array.from({ length: PASS_SAFETY_LIMITS.maxOpenPerSpace }, (_, index) => ({
    ...aTaskOf('acquire.seed'),
    id: `filler-${String(index)}`,
    weather_dependent: false,
  }));
  const dayWith = (date: CalendarDay, answered: ReadonlySet<string>) =>
    runDay({
      at: parseIsoDate(date),
      today: date,
      units,
      space,
      crops,
      climate,
      forecast: readForecast(recording),
      forecastReach: 'reaches_today',
      minutesAWeek: null,
      openTasks: filler.map((task) => ({ ...task, window_end: addDays(parseIsoDate(date), 30) })),
      recentlyReleased: [],
      answered,
      unanswered: [],
      toldTooLate: new Set(),
      releasedThisWeek: 0,
    });
  const allAnswered = new Set(filler.map((task) => task.id));
  const releasedOn = (date: CalendarDay, answered: ReadonlySet<string>) =>
    dayWith(date, answered).released.length;
  let date = FIRST_DAY;
  while (releasedOn(date, allAnswered) <= releasedOn(date, new Set()) && date < '2027-10-01') {
    date = nextDay(date);
  }
  assert.ok(releasedOn(date, allAnswered) > releasedOn(date, new Set()));
});

await test('tasks answered on the phone do not count toward the server open task cap', () => {
  const seed = aTaskOf('acquire.seed');
  const fillerOn = (date: CalendarDay): readonly Task[] =>
    Array.from({ length: PASS_SAFETY_LIMITS.maxOpenPerSpace }, (_, index) => ({
      ...seed,
      id: `filler-${String(index)}`,
      weather_dependent: false,
      window_start: parseIsoDate(date),
      window_end: addDays(parseIsoDate(date), 30),
    }));
  const waterOn = (date: CalendarDay) => {
    const filler = fillerOn(date);
    return judgeTheDay(
      {
        at: parseIsoDate(date),
        today: date,
        units,
        space,
        crops,
        climate,
        forecast: readForecast(recording),
        forecastReach: 'reaches_today',
        minutesAWeek: null,
        openTasks: filler,
        recentlyReleased: [],
        answered: new Set(),
        unanswered: [],
        toldTooLate: new Set(),
        releasedToday: 0,
        releasedThisWeek: 0,
      },
      filler.map((task) => anAnswerOn(task, 'acquire.seed', 'done')),
      [],
    ).judged.find((judged) => judged.candidate.template_id.startsWith('water.'));
  };
  let date = FIRST_DAY;
  while (waterOn(date) === undefined && date < '2027-10-01') {
    date = nextDay(date);
  }
  assert.equal(waterOn(date)?.status, 'validated');
});

function plannedFromSeed(cropSlug: string) {
  return {
    id: cropSlug,
    container_id: 'bench',
    crop_slug: cropSlug,
    quantity: 1,
    source: 'seed',
    status: 'planned',
    current_stage_key: 'sown',
    stage_entered_on: '2027-03-01',
  };
}

await test('a vent task is not crowded out by supplies bought ahead when the pass is full', () => {
  const crowded = gardenSpaceSchema.parse({
    ...space,
    containers: [{ ...space.containers[0], quantity: 12 }],
    plantings: [
      {
        ...space.plantings[0],
        quantity: 1,
        current_stage_key: 'harvest',
        stage_entered_on: '2027-07-01',
        last_watered_on: '2027-07-14',
      },
      ...['lettuce', 'sweet-pepper', 'kale', 'mustard'].map(plannedFromSeed),
    ],
  });
  const date = calendarDay('2027-07-15');
  const day = judgeTheDay(
    {
      at: parseIsoDate(date),
      today: date,
      units,
      space: crowded,
      crops,
      climate,
      forecast: readForecast(recording),
      forecastReach: 'reaches_today',
      minutesAWeek: null,
      openTasks: [],
      recentlyReleased: [],
      answered: new Set(),
      unanswered: [],
      toldTooLate: new Set(),
      releasedToday: 0,
      releasedThisWeek: 0,
    },
    [],
    [],
  );
  const families = day.candidates.map((candidate) => candidate.template_id);
  assert.ok(families.some((id) => id.startsWith('greenhouse.vent')));
  assert.ok(families.filter((id) => id.startsWith('acquire.')).length >= 2);
  assert.ok(day.judged.some((judged) => judged.status === 'rejected'));
  assert.ok(day.validated.some((candidate) => candidate.template_id.startsWith('greenhouse.vent')));
});

await test('a still-worth-picking question answered on the phone frees the next harvest round', () => {
  const picking = gardenSpaceSchema.parse({
    ...space,
    plantings: [
      {
        ...space.plantings[0],
        id: 'lettuce',
        crop_slug: 'lettuce',
        current_stage_key: 'harvest',
        stage_entered_on: '2027-04-01',
      },
    ],
  });
  const contextOn = (date: CalendarDay, open: readonly Task[]) => ({
    at: parseIsoDate(date),
    today: date,
    units,
    space: picking,
    crops,
    climate,
    forecast: readForecast(recording),
    forecastReach: 'reaches_today' as const,
    minutesAWeek: null,
    openTasks: open,
    recentlyReleased: open,
    answered: new Set<string>(),
    unanswered: [],
    toldTooLate: new Set<string>(),
    releasedToday: 0,
    releasedThisWeek: 0,
  });
  const askedOn = calendarDay('2027-05-20');
  const asked = judgeTheDay(contextOn(askedOn, []), [], []).validated.find(
    (candidate) => candidate.family === 'end_of_life',
  );
  assert.ok(asked);
  const question = synthesise(asked, parseIsoDate(askedOn), { units, dateOrder: 'month_first' });
  const harvestsNextDay = (answers: readonly PhoneAnswer[]) =>
    judgeTheDay(contextOn(nextDay(askedOn), [question]), answers, []).candidates.filter(
      (candidate) => candidate.family === 'harvest',
    ).length;
  assert.equal(harvestsNextDay([]), 0);
  for (const answer of ['declined', 'not-yet'] as const) {
    assert.equal(harvestsNextDay([answerTo(question, answer)]), 1, `answered ${answer}`);
  }
});
