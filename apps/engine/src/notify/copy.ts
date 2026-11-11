import { formatMeasurement, type UnitPreferences } from '@trellis/domain';
import { frostNightPhrase } from '@trellis/task-engine';

export const NOTHING_TO_DO_TODAY = 'Nothing to do today';

export function tasksTodayTitle(count: number): string {
  return `${String(count)} ${count === 1 ? 'task' : 'tasks'} today`;
}

const ENDS_A_SENTENCE = /[.!?]$/;

export function namedTaskLine(headline: string, others: number): string {
  if (ENDS_A_SENTENCE.test(headline)) {
    return others > 0 ? `${headline} And ${String(others)} more.` : headline;
  }
  return others > 0 ? `${headline}, and ${String(others)} more.` : `${headline}.`;
}

const FIRST_SENTENCE = /^.*?[.!?](?=\s|$)/;

export function firstSentence(text: string): string {
  return FIRST_SENTENCE.exec(text)?.[0] ?? text;
}

export function nextTaskLine(day: string): string {
  return `Next task: ${day}.`;
}

export const TOMORROW = 'tomorrow';

export function moreAfterBody(others: number): string {
  return `Plus ${String(others)} more.`;
}

export function moreTodayLine(others: number): string {
  return `${String(others)} more for today.`;
}

export function lowThenMoreLine(low: string, others: number): string {
  return `Low of about ${low}. ${moreTodayLine(others)}`;
}

export function frostTitle(temperature: string, nightsAway: number, night: Date): string {
  return `Frost ${frostNightPhrase(nightsAway, night)}, low of ${temperature}`;
}

export function nightLow(minimumC: number, units: UnitPreferences): string {
  return formatMeasurement({ value: minimumC, unit: 'C' }, units);
}

export function bodyIfItFits(title: string, body: string): string | null {
  return fitsOneNotification(title, body) ? body : null;
}

const TITLE_AND_BODY_SEPARATOR = 1;

const NOTIFICATION_MAX_CHARS = 90;

function fitsOneNotification(title: string, body: string): boolean {
  return title.length + TITLE_AND_BODY_SEPARATOR + body.length <= NOTIFICATION_MAX_CHARS;
}
