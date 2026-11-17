import {
  endOfLastDay,
  HOURS_PER_DAY,
  MILLISECONDS_PER_HOUR,
  WINDOW_BOUNDS_BY_FAMILY,
  type TaskFamily,
} from '@trellis/domain';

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

export interface FamilyLimitedWindow {
  readonly start: Date;
  readonly end: Date;
  readonly clamped: boolean;
}

export function windowWithinFamilyLimits(
  family: TaskFamily,
  start: Date,
  requestedDays: number,
  familyLimitCloses: Date,
): FamilyLimitedWindow {
  const unclamped = windowFor(family, start, requestedDays);
  const familyLimitEnds = endOfLastDay(familyLimitCloses);
  if (unclamped.end.getTime() <= familyLimitEnds.getTime()) return { ...unclamped, clamped: false };
  return { start, end: familyLimitEnds, clamped: true };
}
