import { createHash } from 'node:crypto';

import type { CalendarDay } from '@trellis/domain';

import type { WireSeededSeason } from '../../src/model/wire-season';
import { withGrowth } from '../../src/store/grown';
import { withForecast } from '../../src/store/season-folds';
import { type CardAnswer, wireAfterAnswer } from './answering';
import { forecastOf, type Reading } from './readings';

const CANONICAL_SELF_CHECKS_A_DAY = 4;

function hashOf(value: unknown): string {
  return createHash('sha1').update(JSON.stringify(value)).digest('hex');
}

export function sorted<T>(values: Iterable<T>): T[] {
  return [...values].sort();
}

const wireHashes = new WeakMap<WireSeededSeason, string>();

export function wireHashOf(wire: WireSeededSeason): string {
  const known = wireHashes.get(wire);
  if (known !== undefined) return known;
  const hash = hashOf({ days: wire.days, forecast: wire.forecast.days, spaces: wire.spaces });
  wireHashes.set(wire, hash);
  return hash;
}

export function refreshed(
  wire: WireSeededSeason,
  today: CalendarDay,
  reading: Reading,
  answered: ReadonlySet<string>,
): WireSeededSeason {
  const forecast = { forecast: forecastOf(today, reading), awaySince: null };
  return withGrowth(withForecast(wire, forecast, { today, answered, sensorDays: [] }), today, null);
}

function canonicalOf(wire: WireSeededSeason, today: CalendarDay): WireSeededSeason {
  return {
    ...wire,
    days: wire.days.filter((day) => day.date <= today),
    forecast: { ...wire.forecast, days: wire.forecast.days.filter((row) => row.date < today) },
  };
}

interface CanonicalWire {
  readonly wire: WireSeededSeason;
  readonly hash: string;
}

export class Rebuilds {
  private readonly made = new Map<string, WireSeededSeason>();
  private readonly answers = new Map<string, WireSeededSeason>();
  private readonly canonical = new WeakMap<WireSeededSeason, Map<CalendarDay, CanonicalWire>>();
  private readonly checked = new Map<CalendarDay, number>();

  get count(): number {
    return this.made.size + this.answers.size;
  }

  refresh(
    wire: WireSeededSeason,
    today: CalendarDay,
    reading: Reading,
    answered: ReadonlySet<string>,
  ): WireSeededSeason {
    const canonical = this.canonicalOf(wire, today);
    const key = JSON.stringify([canonical.hash, sorted(reading.entries()), sorted(answered)]);
    const known = this.made.get(key);
    if (known !== undefined) return known;
    const made = refreshed(canonical.wire, today, reading, answered);
    this.selfCheck(today, made, () => refreshed(wire, today, reading, answered));
    this.made.set(key, made);
    return made;
  }

  answer(
    wire: WireSeededSeason,
    today: CalendarDay,
    taskId: string,
    answer: CardAnswer,
    answered: ReadonlySet<string>,
  ): WireSeededSeason {
    const key = JSON.stringify([wireHashOf(wire), today, taskId, answer, sorted(answered)]);
    const known = this.answers.get(key);
    if (known !== undefined) return known;
    const made = wireAfterAnswer(wire, taskId, answer, today, answered);
    this.answers.set(key, made);
    return made;
  }

  private canonicalOf(wire: WireSeededSeason, today: CalendarDay): CanonicalWire {
    const byDay = this.canonical.get(wire) ?? new Map<CalendarDay, CanonicalWire>();
    this.canonical.set(wire, byDay);
    const known = byDay.get(today);
    if (known !== undefined) return known;
    const prefix = canonicalOf(wire, today);
    const made = { wire: prefix, hash: `${today}:${wireHashOf(prefix)}` };
    byDay.set(today, made);
    return made;
  }

  private selfCheck(
    today: CalendarDay,
    made: WireSeededSeason,
    whole: () => WireSeededSeason,
  ): void {
    const done = this.checked.get(today) ?? 0;
    if (done >= CANONICAL_SELF_CHECKS_A_DAY) return;
    this.checked.set(today, done + 1);
    if (hashOf(whole()) !== hashOf(made)) {
      throw new Error(
        `A rebuild on ${today} read the plan or forecast rows from that day on, which this check leaves out to share rebuilds. Stop leaving them out in canonicalOf.`,
      );
    }
  }
}
