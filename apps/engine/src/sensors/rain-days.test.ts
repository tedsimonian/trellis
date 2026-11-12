import assert from 'node:assert/strict';
import { test } from 'node:test';

import { MILLISECONDS_PER_DAY } from '@trellis/domain';

import { foldRainDay, SLOT_MINUTES, type FoldedRainDay, type RainTotalSlot } from './rain-days.js';

const START = new Date('2026-11-10T07:00:00Z');
const WINDOW = { start: START, end: new Date(START.getTime() + MILLISECONDS_PER_DAY) };
const SLOT_MS = SLOT_MINUTES * 60_000;
const SLOTS_IN_DAY = MILLISECONDS_PER_DAY / SLOT_MS;

function totals(at: (slot: number) => number, from = 0, to = SLOTS_IN_DAY): RainTotalSlot[] {
  return Array.from({ length: to - from + 1 }, (_, index) => ({
    at: new Date(START.getTime() + (from + index) * SLOT_MS),
    totalMm: at(from + index),
  }));
}

function folded(slots: readonly RainTotalSlot[]): FoldedRainDay {
  const day = foldRainDay(slots, WINDOW);
  assert.ok(day !== null);
  return day;
}

await test('a full day is the closing total less the opening total', () => {
  const day = folded(totals((slot) => 100 + (slot >= 100 ? 4.5 : 0)));
  assert.equal(day.rainMm, 4.5);
  assert.equal(day.coverage, 1);
});

await test('a dry full day is zero rain with full coverage', () => {
  const day = folded(totals(() => 100));
  assert.equal(day.rainMm, 0);
  assert.equal(day.coverage, 1);
});

await test('a gauge offline half the day reads as half coverage', () => {
  const day = folded([
    ...totals(() => 100, 0, 143),
    ...totals(() => 103, SLOTS_IN_DAY, SLOTS_IN_DAY),
  ]);
  assert.ok(day.coverage < 0.6);
});

await test('a total that falls leaves the day unknown', () => {
  assert.equal(
    foldRainDay(
      totals((slot) => (slot < 100 ? 100 : 50)),
      WINDOW,
    ),
    null,
  );
});

await test('a day with no opening midnight is unknown', () => {
  assert.equal(
    foldRainDay(
      totals(() => 100, 30),
      WINDOW,
    ),
    null,
  );
});

await test('a negative or non-finite reading is dropped, not counted', () => {
  const slots = totals(() => 100);
  const dropped = [50, 60];
  const day = folded(
    slots.map((slot, index) =>
      dropped.includes(index) ? { at: slot.at, totalMm: index === 50 ? Number.NaN : -5 } : slot,
    ),
  );
  assert.equal(day.rainMm, 0);
  assert.ok(day.coverage < 1);
});

await test('a figure no weather makes is unknown', () => {
  assert.equal(
    foldRainDay(
      totals((slot) => (slot === SLOTS_IN_DAY ? 5000 : 0)),
      WINDOW,
    ),
    null,
  );
});
