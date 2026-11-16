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

function listedIdsOf(listedToday: ListedDay | null): readonly string[] {
  return listedToday === null ? [] : listedToday.tasks.map((entry) => entry.id);
}

function answeredKeyOf(task: Task, answers: Answers): string | null {
  const answer = answers[task.id];
  const together = boughtTogetherKey(task);
  return answer === undefined || together === null ? null : `${together}|${answer}`;
}

function anchorsOf(
  ordered: readonly Task[],
  answers: Answers,
  listedIds: readonly string[],
): ReadonlyMap<string, string> {
  const byId = new Map(ordered.map((task) => [task.id, task]));
  const anchors = new Map<string, string>();
  for (const id of listedIds) {
    const task = byId.get(id);
    const answered = task === undefined ? null : answeredKeyOf(task, answers);
    if (answered === null) continue;
    anchors.set(id, id);
    anchors.set(answered, id);
  }
  return anchors;
}

function anchorOf(task: Task, answered: string, anchors: ReadonlyMap<string, string>): string {
  return anchors.get(task.id) ?? anchors.get(answered) ?? '';
}

function sittingKeyOf(
  task: Task,
  answers: Answers,
  anchors: ReadonlyMap<string, string>,
): string | null {
  const together = couldNotBeWritten(task) ? null : boughtTogetherKey(task);
  if (together === null) return null;
  const answered = answeredKeyOf(task, answers);
  if (answered === null) return `${together}|${OPEN}`;
  return `${answered}|${anchorOf(task, answered, anchors)}`;
}

function sittingsOf(
  ordered: readonly Task[],
  answers: Answers,
  anchors: ReadonlyMap<string, string>,
): readonly (readonly Task[])[] {
  const sittings = new Map<string, Task[]>();
  for (const task of ordered) {
    const key = sittingKeyOf(task, answers, anchors);
    if (key !== null) sittings.set(key, [...(sittings.get(key) ?? []), task]);
  }
  return [...sittings.values()];
}

function cardsAmong(
  ordered: readonly Task[],
  answers: Answers,
  anchors: ReadonlyMap<string, string>,
): ReadonlyMap<Task, readonly Task[]> {
  const several = sittingsOf(ordered, answers, anchors).filter(
    (buys) => buys.length >= MIN_BUYS_IN_A_CARD,
  );
  return new Map(several.flatMap((buys) => (buys[0] === undefined ? [] : [[buys[0], buys]])));
}

export function withBuysBundled(
  ordered: readonly Task[],
  answers: Answers,
  listedToday: ListedDay | null,
  context: CardContext,
): readonly Task[] {
  const listedIds = listedIdsOf(listedToday);
  const cards = cardsAmong(ordered, answers, anchorsOf(ordered, answers, listedIds));
  const listed = new Set(listedIds);
  const folded = new Set([...cards.values()].flat());
  return ordered.flatMap((task) => {
    const buys = cards.get(task);
    if (buys !== undefined) {
      return [cardFor(buys.find((buy) => listed.has(buy.id)) ?? task, buys, context)];
    }
    return folded.has(task) ? [] : [task];
  });
}
