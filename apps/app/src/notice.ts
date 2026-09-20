import type { CalendarDay } from '@trellis/domain';
import type { Away } from './day/away';
import type { ComingBack } from './garden/coming-back';
import type { RestOffer } from './garden/offer-to-rest';
import type { WireReplan, WireReplanAdded } from './generated/seeded-season';

export type Notice =
  | { readonly kind: 'neverKnown' }
  | { readonly kind: 'offline'; readonly lastKnown: CalendarDay }
  | { readonly kind: 'stale'; readonly lastKnown: CalendarDay }
  | { readonly kind: 'failed' }
  | { readonly kind: 'refused'; readonly job: string }
  | {
      readonly kind: 'replanned';
      readonly movedJobs: number;
      readonly added: WireReplanAdded;
    }
  | { readonly kind: 'away'; readonly away: Away }
  | { readonly kind: 'offer'; readonly offer: RestOffer }
  | { readonly kind: 'comingBack'; readonly comingBack: ComingBack };

export type Reachability = 'reachable' | 'unreachable' | 'unknown';

export interface RestNotice {
  readonly offer: RestOffer | null;
  readonly comingBack: ComingBack | null;
}

export interface NoticeInput extends RestNotice {
  readonly today: CalendarDay;
  readonly lastKnown: CalendarDay | null;
  readonly reachability: Reachability;
  readonly saveFailed: boolean;
  readonly refusedJob: string | null;
  readonly replan: WireReplan | null;
  readonly away: Away | null;
}

export function noticeFor(input: NoticeInput): Notice | null {
  if (input.refusedJob !== null) return { kind: 'refused', job: input.refusedJob };
  if (input.saveFailed) return { kind: 'failed' };
  const away = input.away;
  if (away !== null) return { kind: 'away', away };
  const comingBack = input.comingBack;
  if (comingBack !== null) return { kind: 'comingBack', comingBack };
  const offer = input.offer;
  if (offer !== null) return { kind: 'offer', offer };
  return replanNotice(input) ?? freshnessNotice(input);
}

function replanNotice(input: NoticeInput): Notice | null {
  const replan = input.replan;
  if (replan === null || replan.movedJobs === 0) return null;
  return stillOwed(replan, input.today)
    ? { kind: 'replanned', movedJobs: replan.movedJobs, added: replan.added }
    : null;
}

function stillOwed(replan: WireReplan, today: CalendarDay): boolean {
  return replan.saidOn === null || replan.saidOn === today;
}

function freshnessNotice(input: NoticeInput): Notice | null {
  const lastKnown = input.lastKnown;
  if (lastKnown === null) return { kind: 'neverKnown' };
  if (input.reachability === 'unreachable') return { kind: 'offline', lastKnown };
  return lastKnown === input.today ? null : { kind: 'stale', lastKnown };
}
