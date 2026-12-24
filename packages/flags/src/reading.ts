export interface FlagState {
  readonly on: boolean;
  readonly variant: string | null;
}

export type FlagReading = Readonly<Record<string, FlagState>>;

export const FLAG_OFF: FlagState = { on: false, variant: null };

export const EMPTY_READING: FlagReading = {};

/**
 * Reads one flag. A missing reading, or a key the evaluation did not return, stays off.
 */
function flagState(reading: FlagReading | null, key: string): FlagState {
  return reading?.[key] ?? FLAG_OFF;
}

/**
 * Reports whether a flag is on. Anything other than a recorded true stays off.
 */
export function flagIsOn(reading: FlagReading | null, key: string): boolean {
  return flagState(reading, key).on;
}

/**
 * Reads an experiment arm. Control, a missing flag, and an unloaded reading all answer null.
 */
export function flagVariant(reading: FlagReading | null, key: string): string | null {
  return flagState(reading, key).variant;
}

/**
 * Turns a PostHog flag value into the reading the app and the API share. A variant string is on.
 */
export function flagStateFrom(value: boolean | string | undefined): FlagState {
  if (value === true) return { on: true, variant: null };
  if (typeof value === 'string' && value !== '') return { on: true, variant: value };
  return FLAG_OFF;
}
