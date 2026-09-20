import { DAY_MOVED_ON_HEADING, DAY_MOVED_ON_SENTENCE } from '../day/copy';
import {
  NO_NAME_HEADING,
  NO_NAME_SENTENCE,
  NO_SPACE_HEADING,
  NO_SPACE_SENTENCE,
  NO_WEEK_HEADING,
  NO_WEEK_SENTENCE,
} from './copy';
import { logFailure } from '../crash/log';
import type { FailureHue } from '../message/statements';

export type MissingAnswerCase = 'week' | 'space' | 'named' | 'job';

export interface MissingAnswerStatement {
  readonly heading: string;
  readonly sentence: string;
}

const STATEMENT_BY_ANSWER: Readonly<Record<MissingAnswerCase, MissingAnswerStatement>> = {
  week: { heading: NO_WEEK_HEADING, sentence: NO_WEEK_SENTENCE },
  space: { heading: NO_SPACE_HEADING, sentence: NO_SPACE_SENTENCE },
  named: { heading: NO_NAME_HEADING, sentence: NO_NAME_SENTENCE },
  job: { heading: DAY_MOVED_ON_HEADING, sentence: DAY_MOVED_ON_SENTENCE },
};

const HUE_BY_ANSWER: Readonly<Record<MissingAnswerCase, FailureHue>> = {
  week: 'late',
  space: 'late',
  named: 'late',
  job: 'rest',
};

export function statementForMissing(missing: MissingAnswerCase): MissingAnswerStatement {
  return STATEMENT_BY_ANSWER[missing];
}

export function hueForMissing(missing: MissingAnswerCase): FailureHue {
  return HUE_BY_ANSWER[missing];
}

const SCREEN_HAD_NOTHING_TO_DRAW = 'a pushed screen had nothing to draw';

const REASON_BY_ANSWER: Readonly<Record<MissingAnswerCase, string>> = {
  week: 'the season names no weekly band, so nothing on the screen could be sized',
  space: 'the identifier the screen was opened with names no space in this garden',
  named: 'the identifier the screen was opened with names nothing in that space',
  job: 'the day the app is holding has moved on from the job the screen was opened on',
};

export function noteMissingAnswer(missing: MissingAnswerCase): void {
  logFailure(SCREEN_HAD_NOTHING_TO_DRAW, REASON_BY_ANSWER[missing]);
}
