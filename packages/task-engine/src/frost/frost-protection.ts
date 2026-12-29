import {
  addDays,
  type CalendarDay,
  type ClimateCell,
  formatIsoDate,
  parseIsoDate,
  type Planting,
} from '@trellis/domain';

import { isAnAutumnNight, type KeptNights } from './autumn-end.js';
import type { TemplateId } from '../templates.js';

export const FROST_CHECK_TEMPLATE = 'observe.confirm.frost_check' satisfies TemplateId;

export const FROST_CHECK_DAYS = 3;

export const BRING_IN_TEMPLATE = 'frost.protect.bring_in' satisfies TemplateId;

export type FrostProtection = 'brought_in' | 'covered';

const PROTECTION_BY_TEMPLATE: Readonly<Record<string, FrostProtection>> = {
  [BRING_IN_TEMPLATE]: 'brought_in',
  'frost.protect.cover': 'covered',
  'frost.protect.cover_greenhouse': 'covered',
};

export function frostProtectionOf(templateId: string, saidCovered = false): FrostProtection | null {
  if (saidCovered && templateId === BRING_IN_TEMPLATE) return 'covered';
  return PROTECTION_BY_TEMPLATE[templateId] ?? null;
}

export function isFrostCheck(templateId: string): boolean {
  return templateId === FROST_CHECK_TEMPLATE;
}

/**
 * Gives the dates whose low a planting was protected from. A night runs into the next morning, so
 * one covered evening shields both dates the night touches.
 */
export function nightsKept(planting: Planting): KeptNights {
  const covered = planting.frost_nights_kept ?? [];
  const protectedNights = new Set([...covered, ...covered.map(dayAfter)]);
  const saidStillGrowingOn = planting.kept_growing_on;
  if (saidStillGrowingOn === undefined) return protectedNights;
  return { has: (night) => night < saidStillGrowingOn || protectedNights.has(night) };
}

function dayAfter(day: CalendarDay): CalendarDay {
  return formatIsoDate(addDays(parseIsoDate(day), 1));
}

function isRecorded(planting: Planting, night: CalendarDay): boolean {
  const { frost_nights_kept: covered = [], kept_growing_on: saidOn } = planting;
  return covered.includes(night) || (saidOn !== undefined && night < saidOn);
}

function withNight(nights: readonly CalendarDay[] | undefined, night: CalendarDay): CalendarDay[] {
  return [...(nights ?? []), night].sort();
}

function keepsTheNight(climate: ClimateCell, planting: Planting, night: CalendarDay): boolean {
  return (
    planting.status === 'active' && isAnAutumnNight(climate, night) && !isRecorded(planting, night)
  );
}

/**
 * Keeps an active planting through an autumn night the gardener protected it on. A bring-in is
 * trusted. A cover also leaves the night unchecked until the gardener says how the plant came
 * through.
 */
export function plantingAfterFrostProtection(
  climate: ClimateCell,
  planting: Planting,
  protection: FrostProtection,
  night: CalendarDay,
): Planting {
  if (!keepsTheNight(climate, planting, night)) return planting;
  const kept = { ...planting, frost_nights_kept: withNight(planting.frost_nights_kept, night) };
  if (protection === 'brought_in') return kept;
  return { ...kept, frost_cover_unchecked: withNight(planting.frost_cover_unchecked, night) };
}

export function plantingAfterFrostCheck(planting: Planting, on: CalendarDay): Planting {
  const unchecked = planting.frost_cover_unchecked;
  if (unchecked === undefined) return planting;
  const tonight = unchecked.filter((night) => night >= on);
  return tonight.length === unchecked.length
    ? planting
    : { ...planting, frost_cover_unchecked: tonight };
}

export function coveredNightToCheck(planting: Planting, today: CalendarDay): CalendarDay | null {
  const unchecked = planting.frost_cover_unchecked ?? [];
  const asked = unchecked.filter(
    (night) =>
      night < today && formatIsoDate(addDays(parseIsoDate(night), FROST_CHECK_DAYS)) >= today,
  );
  return asked.at(-1) ?? null;
}
