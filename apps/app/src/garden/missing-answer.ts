import { logFailure } from '../log';

import {
  NO_NAME_HEADING,
  NO_NAME_SENTENCE,
  NO_PURPOSE_HEADING,
  NO_PURPOSE_SENTENCE,
  NO_SPACE_HEADING,
  NO_SPACE_SENTENCE,
  NO_WEEK_HEADING,
  NO_WEEK_SENTENCE,
} from './copy';

/**
 * What a screen pushed over the Garden tab does when the answer it is drawn
 * from is not there.
 *
 * Four routes in `navigation.tsx` can be entered with nothing to draw, and three
 * of them answered `null` until 19 August 2026. A pushed screen that
 * renders nothing is worse than the empty fragment `MissingAnswer` was written
 * for at step 1c and step 7 of setting up, because the bar goes with it: no
 * heading, no words, no way back that is drawn anywhere, and nothing in the log
 * either. `AGENTS.md` already carried the rule from the first time this class
 * of defect was found, and this is that rule applied to a pushed screen.
 *
 * The decisions are here and the drawing is `screens/missing-answer-screen.tsx`,
 * which is the split every other surface in this app keeps. What the gardener
 * reads is in `garden/copy.ts`, because that is the file the folk-measure and
 * hardcoded-unit gates already read for this tab's prose. What a maintainer
 * reads is here instead: a log line is never gardener prose, so it stays out of
 * the copy module on purpose. See `log.ts`.
 */

/**
 * Every answer a pushed screen of the Garden stack could not be drawn without.
 *
 * The list is the declaration and the union is read off it, so a fourth absence
 * is one entry here and a compile failure in every table below that has not been
 * told about it.
 */
export const MISSING_GARDEN_ANSWERS = ['week', 'space', 'purpose', 'named'] as const;

/** Which of them a screen is missing. */
export type MissingGardenAnswer = (typeof MISSING_GARDEN_ANSWERS)[number];

/** What the ruled late card says: the agent's own heading and the reason under it. */
export interface MissingAnswerStatement {
  readonly heading: string;
  readonly sentence: string;
}

/**
 * Which pair of sentences each absence is stated in.
 *
 * A table rather than a chain, so a fourth absence is a row here and a compile
 * failure everywhere that has not been told about it.
 */
const STATEMENT_BY_ANSWER: Readonly<Record<MissingGardenAnswer, MissingAnswerStatement>> = {
  week: { heading: NO_WEEK_HEADING, sentence: NO_WEEK_SENTENCE },
  space: { heading: NO_SPACE_HEADING, sentence: NO_SPACE_SENTENCE },
  purpose: { heading: NO_PURPOSE_HEADING, sentence: NO_PURPOSE_SENTENCE },
  named: { heading: NO_NAME_HEADING, sentence: NO_NAME_SENTENCE },
};

/**
 * What the gardener is told.
 *
 * @param missing - Which answer is absent.
 * @returns The heading and the sentence under it.
 */
export function statementForMissing(missing: MissingGardenAnswer): MissingAnswerStatement {
  return STATEMENT_BY_ANSWER[missing];
}

/**
 * What did not happen, in the fixed phrase this caller owns.
 *
 * One phrase for all of them, because what a maintainer searches for is the
 * class of defect rather than the route: a screen was opened and had nothing to put
 * on it. Which one it was is the reason beside it.
 */
export const SCREEN_HAD_NOTHING_TO_DRAW = 'a screen over the garden had nothing to draw';

/**
 * Why it did not, in the words of whatever was absent.
 *
 * None of them carries an identifier or a name the gardener chose, for the
 * reason `log.ts` gives: a name they gave a bed is theirs rather than this
 * log's, and the absence is the same defect whichever space met it.
 */
const REASON_BY_ANSWER: Readonly<Record<MissingGardenAnswer, string>> = {
  week: 'the season names no weekly band, so nothing on the screen could be sized',
  space: 'the identifier the screen was opened with names no space in this garden',
  purpose: 'the space names no purpose, so there was no answer on the screen to change',
  named: 'the identifier the screen was opened with names nothing in that space',
};

/**
 * Records that a screen was opened with nothing to draw.
 *
 * The whole reason this module exists rather than a bare early return: the
 * defect was invisible for as long as it was silent, and a card in the
 * gardener's own words never carries the reason behind it.
 *
 * @param missing - Which answer was absent.
 */
export function noteMissingAnswer(missing: MissingGardenAnswer): void {
  logFailure(SCREEN_HAD_NOTHING_TO_DRAW, REASON_BY_ANSWER[missing]);
}
