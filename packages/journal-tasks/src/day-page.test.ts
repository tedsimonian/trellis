import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  addDays,
  type CalendarDay,
  calendarDay,
  FIRST_DAY_OF_THE_YEAR,
  formatIsoDate,
  LAST_DAY_OF_A_COMMON_YEAR,
  parseIsoDate,
} from '@trellis/domain';

import { isFrostJob } from './job-history.js';
import {
  cellAt,
  gardenAfterAnswer,
  gardenAfterPage,
  MINNEAPOLIS,
  type Nights,
  openRows,
  type PageAsked,
  pageFor,
  SAMPLE_GARDEN,
} from './sample-journal.js';
import type { StoredGarden, StoredTask } from './stored-garden.js';

const ADDED_ON = calendarDay('2027-04-20');

const TWO_DAYS_BEFORE = '2027-05-30';

const DAY_BEFORE = '2027-05-31';

const NIGHT = '2027-06-01';

const DAY_AFTER = '2027-06-02';

const FROST: Nights = { [NIGHT]: 'frosty' };

const CLEAR: Nights = {};

function dayAfter(day: CalendarDay): CalendarDay {
  return formatIsoDate(addDays(parseIsoDate(day), 1));
}

/** Tends a garden from the day it was planted, doing every job on the day it is asked. */
function tendedUntil(garden: StoredGarden, until: string): StoredGarden {
  let tended = garden;
  for (let today = ADDED_ON; today < until; today = dayAfter(today)) {
    tended = gardenAfterPage(tended, { today });
    tended = gardenAfterAnswer(tended, 'done', (row) => row.local_date === today);
  }
  return tended;
}

const TENDED = tendedUntil(SAMPLE_GARDEN, TWO_DAYS_BEFORE);

const TOLD = gardenAfterPage(TENDED, { today: TWO_DAYS_BEFORE, nights: FROST });

function isFrostRow(row: StoredTask): boolean {
  return isFrostJob(row.candidate);
}

function frostPlants(garden: StoredGarden, today: string): readonly (string | null)[] {
  return openRows(garden, today)
    .filter(isFrostRow)
    .map((row) => row.candidate.planting_id)
    .sort();
}

function frostWording(garden: StoredGarden, asked: PageAsked): readonly string[] {
  return pageFor(garden, asked)
    .tasks.filter((task) => isFrostJob(task.candidate) && task.withdrawn_reason === null)
    .map((task) => `${task.wording}: ${task.card_body}`);
}

function withdrawnReasons(garden: StoredGarden, today: string): readonly (string | null)[] {
  return garden.tasks
    .filter((row) => isFrostRow(row) && row.local_date === today && row.withdrawn_reason !== null)
    .map((row) => row.withdrawn_reason);
}

void test('a new garden is told what to sow and water on its first day', () => {
  const page = pageFor(SAMPLE_GARDEN, { today: ADDED_ON });

  assert.deepEqual(
    page.tasks.filter((task) => task.plant_id === 'sweetcorn').map((task) => task.action_name),
    ['How to sow'],
  );
  assert.ok(page.tasks.some((task) => task.wording === 'Water the basil'));
  assert.deepEqual(page.withheld, []);
});

void test('a young plant is never thinned, because nobody said its pot is crowded', () => {
  const { tasks } = pageFor(SAMPLE_GARDEN, { today: ADDED_ON });
  assert.ok(!tasks.some((task) => task.candidate.family === 'thin'));
});

void test('a rerun of the same day plans the same rows and nothing more', () => {
  const again = gardenAfterPage(TOLD, { today: TWO_DAYS_BEFORE, nights: FROST });

  assert.deepEqual(again.tasks, TOLD.tasks);
});

void test('a frost puts the outdoor tender plants first on the page and leaves the indoor one out', () => {
  const { tasks } = pageFor(TENDED, { today: TWO_DAYS_BEFORE, nights: FROST });

  for (const { card_body: cardBody } of tasks.slice(0, 2)) {
    assert.match(cardBody, /^Frost is likely on Tuesday night/);
  }
  assert.deepEqual(frostPlants(TOLD, TWO_DAYS_BEFORE), ['corn', 'courgette']);
});

void test('a frost job stays through a forecast that says nothing, and says tonight on the night', () => {
  for (const nights of [
    'the_read_failed',
    { [NIGHT]: 'no_row' },
    { [NIGHT]: 'no_answer' },
  ] as const) {
    const next = gardenAfterPage(TOLD, { today: DAY_BEFORE, nights });
    assert.deepEqual(frostPlants(next, DAY_BEFORE), ['corn', 'courgette']);
    const [told] = frostWording(next, { today: NIGHT, nights });
    assert.match(told ?? '', /Frost is likely tonight/);
  }
});

void test('a clear night takes the frost job off the page, and silence after that does not bring it back', () => {
  const cleared = gardenAfterPage(TOLD, { today: DAY_BEFORE, nights: CLEAR });
  const silent = gardenAfterPage(cleared, { today: NIGHT, nights: 'the_read_failed' });

  assert.deepEqual(frostPlants(cleared, DAY_BEFORE), []);
  assert.deepEqual(withdrawnReasons(cleared, DAY_BEFORE), [
    'the_night_is_clear',
    'the_night_is_clear',
  ]);
  assert.deepEqual(frostPlants(silent, NIGHT), []);
});

void test('a clear reading on the night itself leaves the cover on the page', () => {
  const waiting = gardenAfterPage(TOLD, { today: DAY_BEFORE, nights: FROST });
  const tonight = gardenAfterPage(waiting, { today: NIGHT, nights: CLEAR });

  assert.deepEqual(frostPlants(tonight, NIGHT), ['corn', 'courgette']);
});

void test('frost that comes back after a clear reading is asked about again the same day', () => {
  const cleared = gardenAfterPage(TOLD, { today: DAY_BEFORE, nights: CLEAR });
  const back = gardenAfterPage(cleared, { today: DAY_BEFORE, nights: FROST });
  const backOnTheNight = gardenAfterPage(cleared, { today: NIGHT, nights: FROST });

  assert.deepEqual(frostPlants(back, DAY_BEFORE), ['corn', 'courgette']);
  assert.deepEqual(frostPlants(backOnTheNight, NIGHT), ['corn', 'courgette']);
});

void test('when the frost moves, the gardener is told the new night', () => {
  const moved = { today: DAY_BEFORE, nights: { [DAY_AFTER]: 'frosty' } } as const;
  const [told] = frostWording(TOLD, moved);

  assert.match(told ?? '', /Frost is likely on Wednesday night/);
  assert.deepEqual(withdrawnReasons(gardenAfterPage(TOLD, moved), DAY_BEFORE), [
    'the_frost_moved',
    'the_frost_moved',
  ]);
});

void test('a finished cover is never asked again for that night', () => {
  const covered = gardenAfterAnswer(TOLD, 'done', isFrostRow);
  const dayBefore = gardenAfterPage(covered, { today: DAY_BEFORE, nights: FROST });
  const tonight = gardenAfterPage(dayBefore, { today: NIGHT, nights: FROST });

  assert.deepEqual(frostPlants(dayBefore, DAY_BEFORE), []);
  assert.deepEqual(frostPlants(tonight, NIGHT), []);
  assert.deepEqual(
    tonight.tasks.filter((row) => row.outcome === 'done' && isFrostRow(row)).length,
    2,
  );
});

void test('a cover marked done late, on an older page, comes off the page already showing', () => {
  const next = gardenAfterPage(TOLD, { today: DAY_BEFORE, nights: FROST });
  const late = gardenAfterAnswer(
    next,
    'done',
    (row) => isFrostRow(row) && row.local_date === TWO_DAYS_BEFORE,
  );
  const after = gardenAfterPage(late, { today: DAY_BEFORE, nights: FROST });

  assert.deepEqual(frostPlants(after, DAY_BEFORE), []);
});

for (const outcome of ['declined', 'not-today', 'not-yet'] as const) {
  void test(`a cover answered ${outcome} rests for the day and is back before the frost`, () => {
    const refused = gardenAfterAnswer(TOLD, outcome, isFrostRow);
    const sameDay = gardenAfterPage(refused, { today: TWO_DAYS_BEFORE, nights: FROST });
    const tonight = gardenAfterPage(sameDay, { today: NIGHT, nights: FROST });
    const refusedTonight = gardenAfterAnswer(tonight, outcome, isFrostRow);
    const askedAgain = gardenAfterPage(refusedTonight, { today: NIGHT, nights: FROST });

    assert.deepEqual(frostPlants(sameDay, TWO_DAYS_BEFORE), []);
    assert.deepEqual(frostPlants(tonight, NIGHT), ['corn', 'courgette']);
    assert.deepEqual(frostPlants(askedAgain, NIGHT), ['corn', 'courgette']);
  });
}

void test('a frost job is over once its night has passed', () => {
  const morningAfter = gardenAfterPage(TOLD, { today: DAY_AFTER, nights: 'the_read_failed' });

  assert.deepEqual(frostPlants(morningAfter, DAY_AFTER), []);
});

void test('a place with no frost in thirty years is never asked to cover', () => {
  const spread = (day: number) => ({
    p10_day_of_year: day,
    p50_day_of_year: day,
    p90_day_of_year: day,
  });
  const climate = {
    ...cellAt(MINNEAPOLIS),
    last_spring_frost: spread(FIRST_DAY_OF_THE_YEAR),
    first_autumn_frost: spread(LAST_DAY_OF_A_COMMON_YEAR),
  };

  assert.deepEqual(frostWording(TENDED, { today: TWO_DAYS_BEFORE, nights: FROST, climate }), []);
});

void test('a plant gets no job while a fact its advice rests on is missing', () => {
  const [corn, courgette, basil] = SAMPLE_GARDEN.plantings;
  assert.ok(corn !== undefined && courgette !== undefined && basil !== undefined);
  const page = pageFor(
    {
      ...SAMPLE_GARDEN,
      spaces: SAMPLE_GARDEN.spaces.map((space) =>
        space.id === 'kitchen' ? { ...space, setting: 'greenhouse' } : space,
      ),
      plantings: [
        { ...corn, plant_id: 'a-plant-with-no-record' },
        { ...courgette, started_as: null },
        basil,
      ],
    },
    { today: ADDED_ON },
  );

  assert.deepEqual(page.tasks, []);
  assert.deepEqual(
    page.withheld.map(({ because }) => because),
    [
      'the_plant_has_no_crop_record',
      'how_the_plant_started_is_not_known',
      'the_greenhouse_heating_is_not_known',
    ],
  );
});

void test('a garden with no place yet gets no jobs', () => {
  assert.deepEqual(
    pageFor({ ...SAMPLE_GARDEN, country_code: null }, { today: ADDED_ON }).tasks,
    [],
  );
});
