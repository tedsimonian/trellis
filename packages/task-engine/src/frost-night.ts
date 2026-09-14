import { weekdayName } from '@trellis/domain';

const TONIGHT = 0;

export function frostNightPhrase(nightsAway: number, night: Date): string {
  if (nightsAway <= TONIGHT) return 'tonight';
  return `on ${weekdayName(night)} night`;
}
