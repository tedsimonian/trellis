import type { CalendarDay } from '@trellis/domain';
import type { Away } from './away';
import type { ComingBack } from './coming-back';
import type { RestOffer } from './rest-offer';
import type { WireReplan, WireReplanAdded } from '../generated/seeded-season';

export type WeatherNotice =
  | { readonly kind: 'neverKnown' }
  | { readonly kind: 'offline'; readonly lastKnown: CalendarDay }
  | { readonly kind: 'stale'; readonly lastKnown: CalendarDay };

export type Notice =
  | WeatherNotice
  | { readonly kind: 'failed' }
  | { readonly kind: 'refused'; readonly job: string }
  | {
      readonly kind: 'replanned';
      readonly movedJobs: number;
      readonly added: WireReplanAdded;
    }
  | { readonly kind: 'away'; readonly away: Away; readonly weather: WeatherNotice | null };

export type RestAsk =
  | { readonly kind: 'offer'; readonly offer: RestOffer }
  | { readonly kind: 'comingBack'; readonly comingBack: ComingBack };

export type Reachability = 'reachable' | 'unreachable' | 'unknown';

export interface RestNotice {
  readonly offer: RestOffer | null;
  readonly comingBack: ComingBack | null;
}

export interface NoticeInput {
  readonly today: CalendarDay;
  readonly lastKnown: CalendarDay | null;
  readonly reachability: Reachability;
  readonly saveFailed: boolean;
  readonly refusedJob: string | null;
  readonly replan: WireReplan | null;
  readonly away: Away | null;
}

export function noticeFor(input: NoticeInput): Notice | null {
  return problemNotice(input) ?? awayNotice(input) ?? replanNotice(input) ?? weatherNotice(input);
}

function problemNotice(input: NoticeInput): Notice | null {
  if (input.refusedJob !== null) return { kind: 'refused', job: input.refusedJob };
  return input.saveFailed ? { kind: 'failed' } : null;
}

function awayNotice(input: NoticeInput): Notice | null {
  const away = input.away;
  return away === null ? null : { kind: 'away', away, weather: weatherNotice(input) };
}

export function restAskFor(rest: RestNotice): RestAsk | null {
  if (rest.comingBack !== null) return { kind: 'comingBack', comingBack: rest.comingBack };
  if (rest.offer !== null) return { kind: 'offer', offer: rest.offer };
  return null;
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

function weatherNotice(input: NoticeInput): WeatherNotice | null {
  const lastKnown = input.lastKnown;
  if (lastKnown === null) return { kind: 'neverKnown' };
  if (input.reachability === 'unreachable') return { kind: 'offline', lastKnown };
  return lastKnown === input.today ? null : { kind: 'stale', lastKnown };
}
