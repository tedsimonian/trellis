import { endOfLastDay, WINDOW_BOUNDS_BY_FAMILY, type TaskFamily } from '@trellis/domain';

export const HOURS_PER_DAY = 24;

export const MILLISECONDS_PER_HOUR = 60 * 60 * 1000;

export function windowFor(
  family: TaskFamily,
  start: Date,
  requestedDays: number,
): { start: Date; end: Date } {
  const bounds = WINDOW_BOUNDS_BY_FAMILY[family];
  const requestedHours = requestedDays * HOURS_PER_DAY;
  const hours = Math.min(bounds.maxHours, Math.max(bounds.minHours, requestedHours));
  return { start, end: new Date(start.getTime() + hours * MILLISECONDS_PER_HOUR) };
}

export interface BandedWindow {
  readonly start: Date;
  readonly end: Date;
  readonly clamped: boolean;
}

export function windowWithinBand(
  family: TaskFamily,
  start: Date,
  requestedDays: number,
  bandCloses: Date,
): BandedWindow {
  const unclamped = windowFor(family, start, requestedDays);
  const bandEnds = endOfLastDay(bandCloses);
  if (unclamped.end.getTime() <= bandEnds.getTime()) return { ...unclamped, clamped: false };
  return { start, end: bandEnds, clamped: true };
}
