import { DAY_MOVED_ON_HEADING, DAY_MOVED_ON_SENTENCE } from './day/copy';
import {
  NO_NAME_HEADING,
  NO_NAME_SENTENCE,
  NO_PURPOSE_HEADING,
  NO_PURPOSE_SENTENCE,
  NO_SPACE_HEADING,
  NO_SPACE_SENTENCE,
  NO_WEEK_HEADING,
  NO_WEEK_SENTENCE,
} from './garden/copy';
import { logFailure } from './log';

/**
 * What a screen pushed over a tab does when the answer it is drawn from is not
 * there.
 *
 * Four routes in `navigation.tsx` can be entered with nothing to draw, and three
 * of them answered `null` until 19 August 2026. A pushed screen that renders
 * nothing is worse than the empty fragment the `MissingAnswer` component in
 * `ui/onboarding.tsx` was written for at step 1c and step 6 of setting up,
 * because the bar goes with it: no heading, no words, no way back that is drawn
 * anywhere, and nothing in the log either. `AGENTS.md` already carried the rule
 * from the first time this class of defect was found, and this is that rule
 * applied to a pushed screen.
 *
 * **It sat under `garden/` until 23 August 2026, and it is app level now
 * because the Tasks stack has the same shape.** The task detail view is a
 * pushed screen over one job, and the app's one clock rebuilds the day under it
 * on two events by design, so the job the screen was opened on can leave the day
 * with nothing answered and nothing to close the screen with. That is the fifth
 * absence below, and giving it a near-copy of this module in `day/` is how two
 * readings of one rule come to disagree.
 *
 * The decisions are here and the drawing is `screens/missing-answer-screen.tsx`,
 * which is the split every other surface in this app keeps. What the gardener
 * reads is in `garden/copy.ts` and `day/copy.ts`, because those are the files
 * the folk-measure and hardcoded-unit gates already read for each tab's prose.
 * What a maintainer reads is here instead: a log line is never gardener prose,
 * so it stays out of the copy modules on purpose. See `log.ts`.
 */

/**
 * Every answer a pushed screen could not be drawn without.
 *
 * The list is the declaration and the union is read off it, so a sixth absence
 * is one entry here and a compile failure in every table below that has not been
 * told about it.
 */
export const MISSING_ANSWERS = ['week', 'space', 'purpose', 'named', 'job'] as const;

/**
 * Which of them a screen is missing.
 *
 * A case rather than an answer, and the word is the design record's own:
 * `timeline-task-detail.html` settles the hue by saying the card reads it off
 * the case, the way the status line reads its hue off its status. The set is
 * the reasons there is no answer to show rather than answers that went missing,
 * which is also what keeps it apart from the `MissingAnswer` component in
 * `ui/onboarding.tsx`.
 */
export type MissingAnswerCase = (typeof MISSING_ANSWERS)[number];

/** What the ruled card says: the agent's own heading and the reason under it. */
export interface MissingAnswerStatement {
  readonly heading: string;
  readonly sentence: string;
}

/**
 * Which pair of sentences each absence is stated in.
 *
 * A table rather than a chain, so a sixth absence is a row here and a compile
 * failure everywhere that has not been told about it.
 */
const STATEMENT_BY_ANSWER: Readonly<Record<MissingAnswerCase, MissingAnswerStatement>> = {
  week: { heading: NO_WEEK_HEADING, sentence: NO_WEEK_SENTENCE },
  space: { heading: NO_SPACE_HEADING, sentence: NO_SPACE_SENTENCE },
  purpose: { heading: NO_PURPOSE_HEADING, sentence: NO_PURPOSE_SENTENCE },
  named: { heading: NO_NAME_HEADING, sentence: NO_NAME_SENTENCE },
  job: { heading: DAY_MOVED_ON_HEADING, sentence: DAY_MOVED_ON_SENTENCE },
};

/**
 * Which hue the ruled card is drawn in.
 *
 * Two, and never a third until the system draws one, which is the same rule
 * `BandHue` in `band.ts` keeps. `late` is the rust `component-states.html` rules
 * a failure card in, and `rest` is the slate the status palette already spends
 * on the unconfirmed status. A hue axis rather than a second card, because both
 * drawings are the same component with the same heading, the same sentence and
 * the same absent action, and the only thing that differs is what the rule down
 * the side is saying.
 */
export type FailureHue = 'late' | 'rest';

/**
 * Which hue each absence takes.
 *
 * The four garden absences are the app admitting it cannot show the gardener
 * something they asked for, so they take the rust of a failure. A day moving on
 * is not a failure: nothing went wrong, time passed, and the record is intact.
 * `timeline-task-detail.html` settles that it takes the unconfirmed status's
 * slate instead, which is the hue this system already spends on a gap in the
 * record rather than on a job going wrong. So the card reads its hue off the
 * case exactly as the status line reads its hue off its status.
 */
const HUE_BY_ANSWER: Readonly<Record<MissingAnswerCase, FailureHue>> = {
  week: 'late',
  space: 'late',
  purpose: 'late',
  named: 'late',
  job: 'rest',
};

/**
 * What the gardener is told.
 *
 * @param missing - Which answer is absent.
 * @returns The heading and the sentence under it.
 */
export function statementForMissing(missing: MissingAnswerCase): MissingAnswerStatement {
  return STATEMENT_BY_ANSWER[missing];
}

/**
 * Which hue the card is ruled in.
 *
 * @param missing - Which answer is absent.
 * @returns The hue.
 */
export function hueForMissing(missing: MissingAnswerCase): FailureHue {
  return HUE_BY_ANSWER[missing];
}

/**
 * What did not happen, in the fixed phrase this caller owns.
 *
 * One phrase for all of them, because what a maintainer searches for is the
 * class of defect rather than the route: a screen was opened and had nothing to put
 * on it. Which one it was is the reason beside it.
 */
export const SCREEN_HAD_NOTHING_TO_DRAW = 'a pushed screen had nothing to draw';

/**
 * Why it did not, in the words of whatever was absent.
 *
 * None of them carries an identifier or a name the gardener chose, for the
 * reason `log.ts` gives: a name they gave a bed is theirs rather than this
 * log's, and the absence is the same defect whichever space met it.
 */
const REASON_BY_ANSWER: Readonly<Record<MissingAnswerCase, string>> = {
  week: 'the season names no weekly band, so nothing on the screen could be sized',
  space: 'the identifier the screen was opened with names no space in this garden',
  purpose: 'the space names no purpose, so there was no answer on the screen to change',
  named: 'the identifier the screen was opened with names nothing in that space',
  job: 'the day the app is holding has moved on from the job the screen was opened on',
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
export function noteMissingAnswer(missing: MissingAnswerCase): void {
  logFailure(SCREEN_HAD_NOTHING_TO_DRAW, REASON_BY_ANSWER[missing]);
}
