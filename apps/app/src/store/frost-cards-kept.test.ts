import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  addDays,
  calendarDay,
  type CalendarDay,
  type Forecast,
  forecastDaySchema,
  formatIsoDate,
  lastUsableDate,
  parseIsoDate,
} from '@trellis/domain';

import { SEEDED_SEASON } from '../generated/seeded-season';
import type { AnswerRecord } from '../model/answer-log';
import { NO_ANSWERED_CARDS } from '../model/answered-cards';
import { seasonFromWire } from '../model/season';
import type { WireCandidate, WireSeededSeason } from '../model/wire-season';
import { withGrowth } from './grown';
import { pickingAnswersFrom } from './picking';
import { withForecast, withPicked, withWorked } from './season-folds';
import { workDoneFrom } from './worked';

const PLANTING_ID = 'planting-basil';

const FROST_FAMILY = 'frost.protect';

const FIRST_DAY = calendarDay('2026-10-05');

const SECOND_DAY = calendarDay('2026-10-06');

const THIRD_DAY = calendarDay('2026-10-07');

type Night = 'absent' | 'silent' | 'clear' | 'elevated' | 'high';

const FROSTY_LOW_C = -2;

const CLEAR_LOW_C = 12;

const MODELS_ASKED = 4;

const NEVER = 0;

const EVEN_ODDS = 0.5;

const CERTAIN = 1;

const ROWS: Readonly<Record<Exclude<Night, 'absent'>, object>> = {
  silent: { frost_probability: null, frost_band: null, frost_member_count: 0 },
  clear: {
    temperature_min_c: CLEAR_LOW_C,
    frost_probability: NEVER,
    frost_band: 'none',
    frost_member_count: MODELS_ASKED,
  },
  elevated: {
    temperature_min_c: FROSTY_LOW_C,
    frost_probability: EVEN_ODDS,
    frost_band: 'elevated',
    frost_member_count: MODELS_ASKED,
  },
  high: {
    temperature_min_c: FROSTY_LOW_C,
    frost_probability: CERTAIN,
    frost_band: 'high',
    frost_member_count: MODELS_ASKED,
  },
};

function rowFor(night: Exclude<Night, 'absent'>): object {
  const facts = ROWS[night];
  return night === 'silent' ? facts : { ...facts, night_ahead: facts };
}

/** Builds a forecast issued on `today`, every night clear unless `nights` says otherwise. */
function forecastOn(today: CalendarDay, nights: Readonly<Record<string, Night>>): Forecast {
  const days = SEEDED_SEASON.forecast.days.flatMap((seed, offset) => {
    const date = formatIsoDate(addDays(parseIsoDate(today), offset));
    const night = nights[date] ?? 'clear';
    return night === 'absent' ? [] : [forecastDaySchema.parse({ ...seed, date, ...rowFor(night) })];
  });
  return { ...SEEDED_SEASON.forecast, issued_at: `${today}T00:00:00.000Z`, days };
}

function startingGarden(): WireSeededSeason {
  return {
    ...SEEDED_SEASON,
    spaces: SEEDED_SEASON.spaces.map((space) => ({
      ...space,
      plantings: space.plantings
        .filter((planting) => planting.id === PLANTING_ID)
        .map((planting) => ({ ...planting, current_stage_key: 'flowering' })),
    })),
  };
}

interface TheDay {
  readonly today: CalendarDay;
  readonly answered: ReadonlySet<string>;
}

function refreshed(
  wire: WireSeededSeason,
  { today, answered }: TheDay,
  nights: Readonly<Record<string, Night>>,
): WireSeededSeason {
  const forecast = { forecast: forecastOn(today, nights), awaySince: null };
  return withGrowth(withForecast(wire, forecast, { today, answered, sensorDays: [] }), today, null);
}

function coveredOn(
  wire: WireSeededSeason,
  card: WireCandidate,
  { today, answered }: TheDay,
): WireSeededSeason {
  const log: AnswerRecord[] = [
    {
      answer: 'done',
      taskId: card.id,
      effectiveOn: today,
      answeredOn: today,
      occurredAt: `${today}T12:00:00.000Z`,
      source: 'just-now',
    },
  ];
  const context = { today, answered, sensorDays: [] };
  const worked = withWorked(
    wire,
    workDoneFrom(seasonFromWire(wire), log, NO_ANSWERED_CARDS),
    context,
  );
  const picked = pickingAnswersFrom(seasonFromWire(worked), log, NO_ANSWERED_CARDS);
  return withPicked(worked, picked, context);
}

function nightOf(candidate: WireCandidate): CalendarDay {
  return lastUsableDate({ window_end: new Date(candidate.window_end) });
}

function isFrostCard(candidate: WireCandidate): boolean {
  return candidate.family === FROST_FAMILY && candidate.planting_id === PLANTING_ID;
}

function shownOn(wire: WireSeededSeason, today: CalendarDay): readonly WireCandidate[] {
  return wire.days
    .filter((day) => day.date <= today)
    .flatMap((day) => day.released.filter(isFrostCard))
    .filter((card) => nightOf(card) >= today);
}

function cardFor(wire: WireSeededSeason, today: CalendarDay, night: CalendarDay): WireCandidate {
  const card = shownOn(wire, today).find((one) => nightOf(one) === night);
  assert.ok(card, `a frost card for the night of ${night} is on the list on ${today}`);
  return card;
}

void test('a card for a later frost stays through a silent refresh the next day', () => {
  const first = refreshed(
    startingGarden(),
    { today: FIRST_DAY, answered: new Set() },
    { [FIRST_DAY]: 'high', [THIRD_DAY]: 'high' },
  );
  const tonight = cardFor(first, FIRST_DAY, FIRST_DAY);
  const answered = new Set([tonight.id]);
  const covered = coveredOn(first, tonight, { today: FIRST_DAY, answered: answered });
  const nextDay = withGrowth(covered, SECOND_DAY, null);
  cardFor(nextDay, SECOND_DAY, THIRD_DAY);

  const silent = refreshed(
    nextDay,
    { today: SECOND_DAY, answered: answered },
    { [SECOND_DAY]: 'silent', [THIRD_DAY]: 'absent' },
  );
  cardFor(silent, SECOND_DAY, THIRD_DAY);
});

function answeredThenMoved(nightAfter: Night): {
  readonly answeredId: string;
  readonly moved: WireSeededSeason;
  readonly answered: ReadonlySet<string>;
} {
  const first = refreshed(
    startingGarden(),
    { today: FIRST_DAY, answered: new Set() },
    { [THIRD_DAY]: 'elevated' },
  );
  const card = cardFor(first, FIRST_DAY, THIRD_DAY);
  const answered = new Set([card.id]);
  const covered = coveredOn(first, card, { today: FIRST_DAY, answered: answered });
  const moved = refreshed(
    covered,
    { today: FIRST_DAY, answered: answered },
    { [SECOND_DAY]: nightAfter, [THIRD_DAY]: 'absent' },
  );
  return { answeredId: card.id, moved, answered };
}

function idsShownOn(wire: WireSeededSeason, today: CalendarDay): readonly string[] {
  return shownOn(wire, today).map((card) => card.id);
}

void test('a card made after an answer never carries the answered card id', () => {
  const { answeredId, moved } = answeredThenMoved('high');
  const remade = cardFor(moved, FIRST_DAY, SECOND_DAY);
  assert.notEqual(remade.id, answeredId);
  const ids = idsShownOn(moved, FIRST_DAY);
  assert.equal(new Set(ids).size, ids.length);
});

void test('a remade card whose frost firms up the same day is replaced, not lost', () => {
  const { answeredId, moved, answered } = answeredThenMoved('elevated');
  const light = cardFor(moved, FIRST_DAY, SECOND_DAY);

  const firmed = refreshed(
    moved,
    { today: FIRST_DAY, answered: answered },
    { [SECOND_DAY]: 'high', [THIRD_DAY]: 'absent' },
  );
  const hard = cardFor(firmed, FIRST_DAY, SECOND_DAY);
  assert.notEqual(hard.id, light.id);
  assert.notEqual(hard.id, answeredId);
  const ids = [
    ...idsShownOn(firmed, FIRST_DAY),
    ...firmed.days.flatMap((day) => day.withdrawn.map((card) => card.id)),
  ];
  assert.equal(new Set(ids).size, ids.length);
});

void test('a shown card for a later frost stays on the list when the frost moves earlier the same day', () => {
  const unanswered = new Set<string>();
  const first = refreshed(
    refreshed(startingGarden(), { today: FIRST_DAY, answered: unanswered }, {}),
    { today: FIRST_DAY, answered: unanswered },
    { [FIRST_DAY]: 'silent', [SECOND_DAY]: 'absent', [THIRD_DAY]: 'high' },
  );
  const shown = cardFor(first, FIRST_DAY, THIRD_DAY);

  const moved = refreshed(
    first,
    { today: FIRST_DAY, answered: unanswered },
    { [FIRST_DAY]: 'absent', [SECOND_DAY]: 'high', [THIRD_DAY]: 'high' },
  );
  assert.ok(shownOn(moved, FIRST_DAY).some((card) => card.id === shown.id));
});
