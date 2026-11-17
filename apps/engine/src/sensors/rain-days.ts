import { MILLISECONDS_PER_MINUTE } from '@trellis/domain';

export const SLOT_MINUTES = 5;

const SLOT_MS = SLOT_MINUTES * MILLISECONDS_PER_MINUTE;

// No gauge reports a thousand millimetres in a day, so a figure past it is a fault and not weather.
const MAX_PLAUSIBLE_RAIN_MM_PER_DAY = 1000;

export interface RainTotalSlot {
  readonly at: Date;
  readonly totalMm: number;
}

export interface DayWindow {
  readonly start: Date;
  readonly end: Date;
}

export interface FoldedRainDay {
  readonly rainMm: number;
  readonly coverage: number;
}

function slotsWithin(slots: readonly RainTotalSlot[], window: DayWindow): readonly RainTotalSlot[] {
  return slots
    .filter(
      (slot) =>
        slot.at.getTime() >= window.start.getTime() && slot.at.getTime() <= window.end.getTime(),
    )
    .sort((left, right) => left.at.getTime() - right.at.getTime());
}

function isNear(slot: RainTotalSlot, instant: Date, within: number): boolean {
  return Math.abs(slot.at.getTime() - instant.getTime()) < within;
}

function neverFalls(slots: readonly RainTotalSlot[]): boolean {
  return slots.every((slot, index) => slot.totalMm >= (slots[index - 1]?.totalMm ?? 0));
}

function coverageOf(slots: readonly RainTotalSlot[], window: DayWindow): number {
  const expected = Math.round((window.end.getTime() - window.start.getTime()) / SLOT_MS);
  const held = new Set(
    slots
      .filter((slot) => slot.at.getTime() > window.start.getTime())
      .map((slot) => Math.ceil((slot.at.getTime() - window.start.getTime()) / SLOT_MS)),
  );
  return Math.min(1, held.size / expected);
}

function midnightsOf(
  inside: readonly RainTotalSlot[],
  window: DayWindow,
): { readonly opening: RainTotalSlot; readonly closing: RainTotalSlot } | null {
  const opening = inside.find((slot) => isNear(slot, window.start, SLOT_MS));
  const closing = inside.findLast((slot) => isNear(slot, window.end, SLOT_MS));
  if (opening === undefined || closing === undefined || opening === closing) return null;
  return { opening, closing };
}

function usable(slots: readonly RainTotalSlot[], window: DayWindow): readonly RainTotalSlot[] {
  return slotsWithin(
    slots.filter((slot) => Number.isFinite(slot.totalMm) && slot.totalMm >= 0),
    window,
  );
}

// The gauge reports a running total. A day's rain is the total at the day's closing midnight less the
// total at its opening one. A total that falls, or a missing midnight, leaves the day unknown.
export function foldRainDay(
  slots: readonly RainTotalSlot[],
  window: DayWindow,
): FoldedRainDay | null {
  const inside = usable(slots, window);
  const midnights = midnightsOf(inside, window);
  if (midnights === null || !neverFalls(inside)) return null;
  const rainMm = midnights.closing.totalMm - midnights.opening.totalMm;
  return rainMm > MAX_PLAUSIBLE_RAIN_MM_PER_DAY
    ? null
    : { rainMm, coverage: coverageOf(inside, window) };
}
