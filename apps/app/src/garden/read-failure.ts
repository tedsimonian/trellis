import type { FailureHue } from '../missing-answer';
import { logFailure } from '../log';

import {
  COULD_NOT_CHECK_YOUR_WEATHER,
  COULD_NOT_OPEN_YOUR_GARDEN,
  COULD_NOT_OPEN_YOUR_GARDEN_JUST_NOW,
  COULD_NOT_REACH_YOUR_GARDEN,
  YOUR_GARDEN_IS_HERE_AND_THE_PLAN_IS_NOT,
  YOUR_GARDEN_IS_SAFE,
  YOUR_GARDEN_IS_SAFE_AND_WORTH_ASKING_AGAIN,
  YOUR_GARDEN_IS_UNTOUCHED,
} from './copy';

// A dropped request and one that timed out both come back from `@supabase/supabase-js` at status 0
// with an empty code, because `PostgrestBuilder` catches both and answers a reply of its own.
export type GardenReadFault =
  'never_delivered' | 'refused' | 'not_ready' | 'unreadable' | 'nothing_there' | 'no_forecast';

export type GardenReadCase = 'unreachable' | 'not_yet' | 'disagrees' | 'no_weather';

const CASE_BY_FAULT: Readonly<Record<GardenReadFault, GardenReadCase>> = {
  never_delivered: 'unreachable',
  refused: 'disagrees',
  not_ready: 'not_yet',
  unreadable: 'disagrees',
  nothing_there: 'disagrees',
  no_forecast: 'no_weather',
};

export interface GardenReadStatement {
  readonly heading: string;
  readonly sentence: string;
}

const STATEMENT_BY_CASE: Readonly<Record<GardenReadCase, GardenReadStatement>> = {
  unreachable: { heading: COULD_NOT_REACH_YOUR_GARDEN, sentence: YOUR_GARDEN_IS_SAFE },
  not_yet: {
    heading: COULD_NOT_OPEN_YOUR_GARDEN_JUST_NOW,
    sentence: YOUR_GARDEN_IS_SAFE_AND_WORTH_ASKING_AGAIN,
  },
  disagrees: { heading: COULD_NOT_OPEN_YOUR_GARDEN, sentence: YOUR_GARDEN_IS_UNTOUCHED },
  no_weather: {
    heading: COULD_NOT_CHECK_YOUR_WEATHER,
    sentence: YOUR_GARDEN_IS_HERE_AND_THE_PLAN_IS_NOT,
  },
};

const HUE_BY_CASE: Readonly<Record<GardenReadCase, FailureHue>> = {
  unreachable: 'late',
  not_yet: 'late',
  disagrees: 'late',
  no_weather: 'late',
};

const RETRY_BY_CASE: Readonly<Record<GardenReadCase, boolean>> = {
  unreachable: true,
  not_yet: true,
  disagrees: false,
  no_weather: true,
};

export function statementForReadFailure(failure: GardenReadCase): GardenReadStatement {
  return STATEMENT_BY_CASE[failure];
}

export function hueForReadFailure(failure: GardenReadCase): FailureHue {
  return HUE_BY_CASE[failure];
}

export function retryIsOffered(failure: GardenReadCase): boolean {
  return RETRY_BY_CASE[failure];
}

export function readFailureCaseOf(fault: GardenReadFault): GardenReadCase {
  return CASE_BY_FAULT[fault];
}

const GARDEN_NOT_READ = 'the garden could not be read back';

const FAULT_PHRASE: Readonly<Record<GardenReadFault, string>> = {
  never_delivered: 'the read never reached the database',
  refused: 'the database refused the read',
  not_ready: 'the database answered and named no reason this read cannot be made again',
  unreadable: 'the rows that came back do not make a garden this build can draw',
  nothing_there: 'a read answered with none of the rows a garden needs',
  no_forecast: 'the garden was read and the forecast was not',
};

export function noteGardenNotRead(fault: GardenReadFault, reason: string): void {
  logFailure(GARDEN_NOT_READ, `${FAULT_PHRASE[fault]}: ${reason}`);
}
