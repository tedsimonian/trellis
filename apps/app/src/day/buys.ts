import {
  diaryLines,
  formatAmountToBuy,
  type SlotValue,
  type Task,
  type UnitPreferences,
} from '@trellis/domain';
import { boughtTogetherKey, bundleSlots } from '@trellis/task-engine';

import type { Answers } from '../model/answer-log';
import { couldNotBeWritten } from '../model/drawn';
import { mediumCardWords, seedsCardWords, type BuyCardWords } from './copy';
import type { ListedDay } from './listing';

const MIN_BUYS_IN_A_CARD = 2;

const OPEN = 'open';

function stringSlot(task: Task, slot: string): string {
  const value = task.slot_values[slot];
  return typeof value === 'string' ? value : '';
}

function litresIn(buys: readonly Task[]): number | null {
  let total = 0;
  for (const buy of buys) {
    const litres = buy.slot_values['medium_volume'];
    if (typeof litres !== 'number') return null;
    total += litres;
  }
  return total;
}

function wordsFor(first: Task, buys: readonly Task[], units: UnitPreferences): BuyCardWords {
  const medium = stringSlot(first, 'medium_name');
  if (medium === '') {
    const names = new Set(buys.map((buy) => stringSlot(buy, 'plant_name')));
    return seedsCardWords([...names]);
  }
  const litres = litresIn(buys);
  const amount = litres === null ? null : formatAmountToBuy({ value: litres, unit: 'l' }, units);
  return mediumCardWords(medium, buys.length, amount);
}

function slotsOf(first: Task, buys: readonly Task[]): Readonly<Record<string, SlotValue>> {
  return { ...first.slot_values, ...bundleSlots(buys) };
}

function earliest(dates: readonly Date[]): Date {
  return new Date(Math.min(...dates.map((date) => date.getTime())));
}

function cardFor(first: Task, buys: readonly Task[], units: UnitPreferences): Task {
  const words = wordsFor(first, buys, units);
  return {
    ...first,
    ...diaryLines(null, null),
    headline: words.headline,
    card_body: words.body,
    instructions: words.body,
    slot_values: slotsOf(first, buys),
    window_start: earliest(buys.map((buy) => buy.window_start)),
    window_end: earliest(buys.map((buy) => buy.window_end)),
  };
}

function joinedWhenListed(listedToday: ListedDay | null): ReadonlySet<string> | null {
  if (listedToday === null || listedToday.tasks.length === 0) return null;
  return new Set(listedToday.tasks.flatMap((entry) => [entry.id, ...entry.joined]));
}

function sittingKeyOf(task: Task, answers: Answers): string | null {
  if (couldNotBeWritten(task)) return null;
  const together = boughtTogetherKey(task);
  return together === null ? null : `${together}|${answers[task.id] ?? OPEN}`;
}

function sittingsOf(ordered: readonly Task[], answers: Answers): readonly (readonly Task[])[] {
  const sittings = new Map<string, Task[]>();
  for (const task of ordered) {
    const key = sittingKeyOf(task, answers);
    if (key !== null) sittings.set(key, [...(sittings.get(key) ?? []), task]);
  }
  return [...sittings.values()];
}

function listedOfSitting(
  buys: readonly Task[],
  answers: Answers,
  listed: ReadonlySet<string> | null,
): readonly Task[] {
  if (listed === null) return buys;
  const wasListed = (buy: Task): boolean => listed.has(buy.id) || answers[buy.id] !== undefined;
  return buys.some(wasListed) ? buys.filter(wasListed) : buys;
}

function cardsAmong(
  ordered: readonly Task[],
  answers: Answers,
  listed: ReadonlySet<string> | null,
): ReadonlyMap<Task, readonly Task[]> {
  const several = sittingsOf(ordered, answers)
    .map((buys) => listedOfSitting(buys, answers, listed))
    .filter((buys) => buys.length >= MIN_BUYS_IN_A_CARD);
  return new Map(several.flatMap((buys) => (buys[0] === undefined ? [] : [[buys[0], buys]])));
}

export function withBuysBundled(
  ordered: readonly Task[],
  answers: Answers,
  units: UnitPreferences,
  listedToday: ListedDay | null,
): readonly Task[] {
  const cards = cardsAmong(ordered, answers, joinedWhenListed(listedToday));
  const folded = new Set([...cards.values()].flat());
  return ordered.flatMap((task) => {
    const buys = cards.get(task);
    if (buys !== undefined) return [cardFor(task, buys, units)];
    return folded.has(task) ? [] : [task];
  });
}
