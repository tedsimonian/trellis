import type { CalendarDay } from '@trellis/domain';

import type { WireSeededSeason } from '../../src/model/wire-season';
import { type FrostCard, isStillGrowing, releasedBy, takenBackIn, visibleOn } from './cards';
import { answerIn } from './readings';

export const BREACHES = [
  'answered-card-taken-back',
  'answered-card-asked-again',
  'frost-card-taken-back-unjustly',
  'frost-card-dropped',
] as const;

export type Breach = (typeof BREACHES)[number];

export interface Seen {
  readonly today: CalendarDay;
  readonly wire: WireSeededSeason;
  readonly answered: ReadonlyMap<string, CalendarDay>;
  readonly said: ReadonlyMap<CalendarDay, 'clear' | 'frost'>;
  readonly shown: ReadonlyMap<string, CalendarDay>;
}

function idsOf(cards: readonly FrostCard[]): ReadonlySet<string> {
  return new Set(cards.map((card) => card.id));
}

function answeredTakenBack(seen: Seen): boolean {
  const takenBack = idsOf(takenBackIn(seen.wire));
  return [...seen.answered.keys()].some((id) => takenBack.has(id));
}

function answeredAskedAgain(seen: Seen): boolean {
  const released = idsOf(releasedBy(seen.wire, seen.today));
  const standing = [...seen.answered].filter(([id]) => released.has(id));
  const nights = new Set(standing.map(([, night]) => night));
  return visibleOn(seen.wire, seen.today).some(
    (card) => nights.has(card.night) && !seen.answered.has(card.id),
  );
}

function shownCardDropped(seen: Seen): boolean {
  if (!isStillGrowing(seen.wire)) return false;
  const kept = new Set([
    ...idsOf(releasedBy(seen.wire, seen.today)),
    ...idsOf(takenBackIn(seen.wire)),
  ]);
  return [...seen.shown].some(
    ([id, night]) => night >= seen.today && !kept.has(id) && seen.said.get(night) !== 'clear',
  );
}

export function breachesIn(seen: Seen): Breach[] {
  const found: [Breach, boolean][] = [
    ['answered-card-taken-back', answeredTakenBack(seen)],
    ['answered-card-asked-again', answeredAskedAgain(seen)],
    ['frost-card-dropped', shownCardDropped(seen)],
  ];
  return found.filter(([, breaks]) => breaks).map(([breach]) => breach);
}

export function takenBackUnjustly(before: Seen, after: Seen): boolean {
  if (!isStillGrowing(after.wire)) return false;
  const already = idsOf(takenBackIn(before.wire));
  const standing = visibleOn(after.wire, after.today);
  return takenBackIn(after.wire)
    .filter((card) => !already.has(card.id))
    .some(
      (card) =>
        card.night >= after.today &&
        answerIn(after.wire.forecast, card.night) !== 'clear' &&
        !standing.some((other) => other.id !== card.id),
    );
}
