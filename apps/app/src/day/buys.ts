import {
  diaryLines,
  formatAmountToBuy,
  type GardenSpace,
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

function plantersIn(buys: readonly Task[], spaces: readonly GardenSpace[]): number {
  const quantityOf = new Map(
    spaces.flatMap((space) =>
      space.plantings.map((planting) => [
        planting.id,
        space.containers.find((container) => container.id === planting.container_id)?.quantity,
      ]),
    ),
  );
  return buys.reduce(
    (sum, buy) =>
      sum + ((buy.planting_id === null ? undefined : quantityOf.get(buy.planting_id)) ?? 1),
    0,
  );
}

interface CardContext {
  readonly units: UnitPreferences;
  readonly spaces: readonly GardenSpace[];
}

function wordsFor(
  first: Task,
  buys: readonly Task[],
  { units, spaces }: CardContext,
): BuyCardWords {
  const medium = stringSlot(first, 'medium_name');
  if (medium === '') {
    const names = new Set(buys.map((buy) => stringSlot(buy, 'plant_name')));
    return seedsCardWords([...names]);
  }
  const litres = litresIn(buys);
  const amount = litres === null ? null : formatAmountToBuy({ value: litres, unit: 'l' }, units);
  return mediumCardWords(medium, plantersIn(buys, spaces), amount);
}

function slotsOf(first: Task, buys: readonly Task[]): Readonly<Record<string, SlotValue>> {
  return { ...first.slot_values, ...bundleSlots(buys) };
}

function earliest(dates: readonly Date[]): Date {
  return new Date(Math.min(...dates.map((date) => date.getTime())));
}

function cardFor(first: Task, buys: readonly Task[], context: CardContext): Task {
  const words = wordsFor(first, buys, context);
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

function listedIdsOf(listedToday: ListedDay | null): ReadonlySet<string> {
  return new Set(listedToday === null ? [] : listedToday.tasks.map((entry) => entry.id));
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

function cardsAmong(
  ordered: readonly Task[],
  answers: Answers,
): ReadonlyMap<Task, readonly Task[]> {
  const several = sittingsOf(ordered, answers).filter((buys) => buys.length >= MIN_BUYS_IN_A_CARD);
  return new Map(several.flatMap((buys) => (buys[0] === undefined ? [] : [[buys[0], buys]])));
}

export function withBuysBundled(
  ordered: readonly Task[],
  answers: Answers,
  listedToday: ListedDay | null,
  context: CardContext,
): readonly Task[] {
  const cards = cardsAmong(ordered, answers);
  const listed = listedIdsOf(listedToday);
  const folded = new Set([...cards.values()].flat());
  return ordered.flatMap((task) => {
    const buys = cards.get(task);
    if (buys !== undefined) {
      return [cardFor(buys.find((buy) => listed.has(buy.id)) ?? task, buys, context)];
    }
    return folded.has(task) ? [] : [task];
  });
}
