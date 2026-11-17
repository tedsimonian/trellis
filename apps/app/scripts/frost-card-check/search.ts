import { calendarDay, type CalendarDay } from '@trellis/domain';

import { SEEDED_SEASON } from '../../src/generated/seeded-season';
import type { WireSeededSeason } from '../../src/model/wire-season';
import { withGrowth } from '../../src/store/grown';
import { CARD_ANSWERS, type CardAnswer } from './answering';
import { type Breach, breachesIn, type Seen, takenBackUnjustly } from './breaches';
import { PLANTING_ID, visibleOn } from './cards';
import { dayAfter, type Reading, readingsFrom } from './readings';
import { Rebuilds, refreshed, sorted, wireHashOf } from './rebuilds';

const FIRST_DAY = calendarDay('2026-10-05');

const DAYS_WALKED = 3;

const LAST_DAY = dayAfter(FIRST_DAY, DAYS_WALKED - 1);

const PLANTING_STAGE = 'flowering';

export const FORECAST_MODES = ['any', 'daily'] as const;

export type ForecastMode = (typeof FORECAST_MODES)[number];

const MOST_REFRESHES_A_DAY: Readonly<Record<ForecastMode, number>> = { any: 2, daily: 1 };

interface State extends Seen {
  readonly refreshesToday: number;
}

export type Step =
  | { readonly kind: 'refresh'; readonly on: CalendarDay; readonly reading: Reading }
  | {
      readonly kind: 'answer';
      readonly on: CalendarDay;
      readonly night: CalendarDay;
      readonly answer: CardAnswer;
    }
  | { readonly kind: 'next-day'; readonly on: CalendarDay };

export interface Search {
  readonly states: number;
  readonly rebuilds: number;
  readonly paths: ReadonlyMap<Breach, readonly Step[]>;
}

function keyOf(state: State): string {
  return JSON.stringify([
    state.today,
    wireHashOf(state.wire),
    sorted(state.answered.entries()),
    sorted(state.said.entries()),
    sorted(state.shown.entries()),
    state.refreshesToday,
  ]);
}

function shownAfter(
  shown: ReadonlyMap<string, CalendarDay>,
  wire: WireSeededSeason,
  today: CalendarDay,
): ReadonlyMap<string, CalendarDay> {
  return new Map([
    ...shown,
    ...visibleOn(wire, today).map((card) => [card.id, card.night] as const),
  ]);
}

function saidAfter(
  said: ReadonlyMap<CalendarDay, 'clear' | 'frost'>,
  reading: Reading,
): ReadonlyMap<CalendarDay, 'clear' | 'frost'> {
  const next = new Map(said);
  for (const [night, answer] of reading) {
    if (answer === 'clear' || answer === 'frost') next.set(night, answer);
  }
  return next;
}

function startingState(): State {
  const wire: WireSeededSeason = {
    ...SEEDED_SEASON,
    spaces: SEEDED_SEASON.spaces.map((space) => ({
      ...space,
      plantings: space.plantings
        .filter((planting) => planting.id === PLANTING_ID)
        .map((planting) => ({ ...planting, current_stage_key: PLANTING_STAGE })),
    })),
  };
  return {
    today: FIRST_DAY,
    wire: refreshed(wire, FIRST_DAY, new Map(), new Set()),
    answered: new Map(),
    said: new Map(),
    shown: new Map(),
    refreshesToday: 0,
  };
}

function refreshes(state: State, mode: ForecastMode): Step[] {
  if (state.refreshesToday >= MOST_REFRESHES_A_DAY[mode]) return [];
  return readingsFrom(state.today, LAST_DAY)
    .filter((reading) => mode === 'any' || reading.get(state.today) !== 'absent')
    .map((reading) => ({ kind: 'refresh', on: state.today, reading }));
}

function answers(state: State): Step[] {
  return visibleOn(state.wire, state.today)
    .filter((card) => !state.answered.has(card.id))
    .flatMap((card) =>
      CARD_ANSWERS.map((answer): Step => ({
        kind: 'answer',
        on: state.today,
        night: card.night,
        answer,
      })),
    );
}

function stepsFrom(state: State, mode: ForecastMode): Step[] {
  const nextDay: Step[] = state.today < LAST_DAY ? [{ kind: 'next-day', on: state.today }] : [];
  return [...refreshes(state, mode), ...answers(state), ...nextDay];
}

function afterRefresh(state: State, reading: Reading, rebuilds: Rebuilds): State {
  const answered = new Set(state.answered.keys());
  const wire = rebuilds.refresh(state.wire, state.today, reading, answered);
  return {
    ...state,
    wire,
    said: saidAfter(state.said, reading),
    shown: shownAfter(state.shown, wire, state.today),
    refreshesToday: state.refreshesToday + 1,
  };
}

function afterAnswer(
  state: State,
  night: CalendarDay,
  answer: CardAnswer,
  rebuilds: Rebuilds,
): State {
  const card = visibleOn(state.wire, state.today).find(
    (one) => one.night === night && !state.answered.has(one.id),
  );
  if (card === undefined) return state;
  const answered = new Map([...state.answered, [card.id, card.night]]);
  const ids = new Set(answered.keys());
  const wire = rebuilds.answer(state.wire, state.today, card.id, answer, ids);
  return { ...state, wire, answered, shown: shownAfter(state.shown, wire, state.today) };
}

function afterNextDay(state: State): State {
  const today = dayAfter(state.today);
  const wire = withGrowth(state.wire, today, null);
  return {
    ...state,
    today,
    wire,
    shown: shownAfter(state.shown, wire, today),
    refreshesToday: 0,
  };
}

function after(state: State, step: Step, rebuilds: Rebuilds): State {
  switch (step.kind) {
    case 'refresh':
      return afterRefresh(state, step.reading, rebuilds);
    case 'answer':
      return afterAnswer(state, step.night, step.answer, rebuilds);
    case 'next-day':
      return afterNextDay(state);
  }
}

interface Visit {
  readonly state: State;
  readonly path: readonly Step[];
}

function record(
  paths: Map<Breach, readonly Step[]>,
  breaches: readonly Breach[],
  path: readonly Step[],
): void {
  for (const breach of breaches) if (!paths.has(breach)) paths.set(breach, path);
}

function successorsOf(
  visit: Visit,
  mode: ForecastMode,
  rebuilds: Rebuilds,
  paths: Map<Breach, readonly Step[]>,
): Visit[] {
  return stepsFrom(visit.state, mode).map((step) => {
    const next = after(visit.state, step, rebuilds);
    const path = [...visit.path, step];
    if (takenBackUnjustly(visit.state, next)) {
      record(paths, ['frost-card-taken-back-unjustly'], path);
    }
    return { state: next, path };
  });
}

export function search(mode: ForecastMode): Search {
  const rebuilds = new Rebuilds();
  const start = startingState();
  const seen = new Set([keyOf(start)]);
  const queue: Visit[] = [{ state: start, path: [] }];
  const paths = new Map<Breach, readonly Step[]>();
  for (const visit of queue) {
    record(paths, breachesIn(visit.state), visit.path);
    for (const next of successorsOf(visit, mode, rebuilds, paths)) {
      const key = keyOf(next.state);
      if (seen.has(key)) continue;
      seen.add(key);
      queue.push(next);
    }
  }
  return { states: seen.size, rebuilds: rebuilds.count, paths };
}
