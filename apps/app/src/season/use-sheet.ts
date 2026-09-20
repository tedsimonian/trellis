import type { UnitPreferences } from '@trellis/domain';

import { useClock } from '../device/use-clock';
import { deviceDateOf, instantOn } from '../model/calendar';
import { useRecord } from '../record/provider';
import { useSeason } from '../store/season';
import { seasonSheet, type SeasonSheet } from './sheet';

export function useSeasonSheet(units: UnitPreferences): SeasonSheet | null {
  const season = useSeason();
  const clock = useClock();
  const log = useRecord().log;
  if (log === null) return null;
  const today = deviceDateOf(clock);
  return seasonSheet({ season, date: today, at: instantOn(today, clock), units, log });
}
