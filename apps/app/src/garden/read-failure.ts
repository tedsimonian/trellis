import type { FailureHue } from '../missing-answer';
import { logFailure } from '../log';

import {
  COULD_NOT_CHECK_YOUR_WEATHER,
  COULD_NOT_OPEN_YOUR_GARDEN,
  COULD_NOT_REACH_YOUR_GARDEN,
  YOUR_GARDEN_IS_HERE_AND_THE_PLAN_IS_NOT,
  YOUR_GARDEN_IS_SAFE,
  YOUR_GARDEN_IS_UNTOUCHED,
} from './copy';

/**
 * What a gardener is told when their garden could not be read back, and whether
 * there is anything worth pressing.
 *
 * **One sentence stood for every way the read can fail until 2 September 2026,
 * and it blamed the gardener for most of them.** `restoreGarden` has always
 * worked out exactly why it could not answer and the log has always carried that
 * reason; what never left the hook was which kind of failure it was, and the
 * screen was told only that there had been one. So a gardener whose phone had
 * signed in against that same server seconds earlier, over a read that finished
 * in 491 ms, was told to come back when they were in range, and the one control
 * on the screen re-ran the same read against the same refusal for as long as they
 * were willing to press it. There is no correct number of presses, which is what
 * turned a database policy into an app nobody could open.
 *
 * **Two levels, and the reason there are two is that the app can see more than
 * the gardener needs to be told.** A fault is what actually went wrong, named
 * where it happens and never guessed at from a message. A case is what a gardener
 * reads, and three of them cover every fault there is. `CASE_BY_FAULT` is the one
 * place the first becomes the second, so a sixth fault is a row there and a
 * compile failure until somebody has said which of the three it reads as.
 *
 * It is `missing-answer.ts`'s own shape, said about a read rather than about a
 * pushed screen: a list is the declaration, the union is read off it, and every
 * table below is a `Record` over it so nothing can fall through into a
 * catch-all. What the gardener reads is in `copy.ts`, because that is the file
 * the folk-measure and hardcoded-unit gates already read for this subject, and
 * what a maintainer reads is here. See `log.ts`.
 */

/**
 * Every way reading a garden back can fail, at the grain the app can really tell
 * them apart at.
 *
 * Five rather than the six an investigation can enumerate, and the collapse is
 * deliberate rather than an omission: a dropped request and a request that ran
 * out of time come back from this client in one shape, at status 0 with an empty
 * code, because `PostgrestBuilder` catches both and answers a reply of its own.
 * Declaring two faults where the wire carries one would be declaring a fault
 * nothing can produce, and both read as the same case anyway.
 */
export const GARDEN_READ_FAULTS = [
  /** The read stopped in front of the database, so nothing was asked of it. */
  'never_delivered',
  /** The database itself answered, and would not do the read. */
  'refused',
  /** Rows came back that this build cannot turn into a garden. */
  'unreadable',
  /** A read succeeded and answered with none of the rows a garden needs. */
  'nothing_there',
  /** The garden was read and the sky could not be. */
  'no_forecast',
] as const;

/**
 * Which of them a read met.
 *
 * Every one of these is claimed at the point it happens rather than worked out
 * afterwards from a sentence: a message is prose written by whatever refused,
 * and reading a fault off it is a classification that stops classifying the day
 * somebody rewords an error.
 */
export type GardenReadFault = (typeof GARDEN_READ_FAULTS)[number];

/**
 * The three things a gardener can be told, which is fewer than the faults.
 *
 * The split is what they can do about it, because that is the only thing the
 * difference is worth their attention for. Waiting will clear the first and the
 * third and can never clear the second.
 */
export const GARDEN_READ_CASES = ['unreachable', 'disagrees', 'no_weather'] as const;

/** Which of them the screen is drawn for. */
export type GardenReadCase = (typeof GARDEN_READ_CASES)[number];

/**
 * Which case each fault reads as.
 *
 * A table rather than a chain, so a sixth fault is a row here and a compile
 * failure rather than a fault that quietly inherits somebody else's sentence.
 *
 * The two the gardener can outlast are apart from the three they cannot. A
 * request that never arrived and a forecast that could not be fetched are both a
 * phone in a garden, and both clear on their own. A refusal, rows this build
 * cannot read and a read that answered with nothing are all the same thing said
 * three ways: the database answered and the app cannot use the answer, so the
 * gardener is not the one who can put it right and must not be asked to try.
 */
const CASE_BY_FAULT: Readonly<Record<GardenReadFault, GardenReadCase>> = {
  never_delivered: 'unreachable',
  refused: 'disagrees',
  unreadable: 'disagrees',
  nothing_there: 'disagrees',
  no_forecast: 'no_weather',
};

/** What the ruled card says: the agent's own heading and the reason under it. */
export interface GardenReadStatement {
  readonly heading: string;
  readonly sentence: string;
}

/**
 * Which pair of sentences each case is stated in.
 *
 * `unreachable` keeps the pair the screen has always drawn, because that sentence
 * was never wrong about this case: the phone really is out of range and coming
 * back into range really is what fixes it. The other two are new, and every word
 * of all three is the design system's to settle. See
 * `docs/design-requests/2026-09-02-a-garden-read-that-is-our-fault.md`.
 */
const STATEMENT_BY_CASE: Readonly<Record<GardenReadCase, GardenReadStatement>> = {
  unreachable: { heading: COULD_NOT_REACH_YOUR_GARDEN, sentence: YOUR_GARDEN_IS_SAFE },
  disagrees: { heading: COULD_NOT_OPEN_YOUR_GARDEN, sentence: YOUR_GARDEN_IS_UNTOUCHED },
  no_weather: {
    heading: COULD_NOT_CHECK_YOUR_WEATHER,
    sentence: YOUR_GARDEN_IS_HERE_AND_THE_PLAN_IS_NOT,
  },
};

/**
 * Which hue the card is ruled in.
 *
 * All three take the rust today, which is what `component-states.html` rules a
 * failure in and what the four garden absences in `missing-answer.ts` already
 * take. `disagrees` is the one with a case to answer, because it is the app
 * admitting it cannot show something rather than a thing the gardener can
 * outlast, and the slate axis `FailureHue` already carries exists for exactly
 * that reading. Which of the two it should be is the design system's decision
 * and not this app's, so it is asked in the design request rather than settled
 * here; the axis is a table so that settling it is one value.
 */
const HUE_BY_CASE: Readonly<Record<GardenReadCase, FailureHue>> = {
  unreachable: 'late',
  disagrees: 'late',
  no_weather: 'late',
};

/**
 * Whether the card carries the control that asks again.
 *
 * **A failure that is ours carries no retry, and that is settled.** It is the
 * rule `notice.ts` already keeps, where a refused answer "carries no action at
 * all ... so there is nothing to try again", read across to a read: pressing a
 * control that re-runs the same read against the same refusal cannot ever clear
 * it, and offering one turns a dead end a gardener could walk away from into an
 * invitation to keep pressing. A control that cannot work is worse than no
 * control.
 *
 * The two that keep it keep it because waiting really is the fix and the press is
 * how a gardener who has just walked back indoors says so without closing the
 * app.
 */
const RETRY_BY_CASE: Readonly<Record<GardenReadCase, boolean>> = {
  unreachable: true,
  disagrees: false,
  no_weather: true,
};

/**
 * What a gardener reads about a read that did not happen.
 *
 * @param failure - Which case it is.
 * @returns The heading and the sentence under it.
 */
export function statementForReadFailure(failure: GardenReadCase): GardenReadStatement {
  return STATEMENT_BY_CASE[failure];
}

/**
 * Which hue the card is ruled in.
 *
 * @param failure - Which case it is.
 * @returns The hue.
 */
export function hueForReadFailure(failure: GardenReadCase): FailureHue {
  return HUE_BY_CASE[failure];
}

/**
 * Whether pressing again could ever help.
 *
 * @param failure - Which case it is.
 * @returns True where the screen offers the control.
 */
export function retryIsOffered(failure: GardenReadCase): boolean {
  return RETRY_BY_CASE[failure];
}

/**
 * What the gardener is told about a fault.
 *
 * The one place a fault becomes a case, so nothing outside this module ever has
 * to know that there are more faults than sentences.
 *
 * @param fault - What actually went wrong.
 * @returns The case it reads as.
 */
export function readFailureCaseOf(fault: GardenReadFault): GardenReadCase {
  return CASE_BY_FAULT[fault];
}

/**
 * What did not happen, in the fixed phrase this caller owns.
 *
 * One phrase for all of them, in the shape `SCREEN_HAD_NOTHING_TO_DRAW` takes,
 * because what a maintainer searches for is the class of defect rather than the
 * fault: a gardener who has a garden was not shown it. Which fault it was is the
 * line beside it.
 */
export const GARDEN_NOT_READ = 'the garden could not be read back';

/**
 * What each fault is called in a log, which is never what a gardener reads.
 *
 * The reason a read throws is prose written by whatever refused, and on a
 * transport failure it is prose written by the network stack. So the fault is
 * stated in front of it: the reason alone was what a maintainer had on
 * 1 September 2026, and "no signal" read off a phone that had signal is exactly
 * as blind as saying nothing.
 */
const FAULT_PHRASE: Readonly<Record<GardenReadFault, string>> = {
  never_delivered: 'the read never reached the database',
  refused: 'the database refused the read',
  unreadable: 'the rows that came back do not make a garden this build can draw',
  nothing_there: 'a read answered with none of the rows a garden needs',
  no_forecast: 'the garden was read and the forecast was not',
};

/**
 * Records that a gardener with a garden was not shown it.
 *
 * The whole reason this exists rather than a bare `logFailure` call: the line
 * already carried the reason, which is prose written by whatever refused, and
 * nothing in it said which kind of failure that reason was about. So five faults
 * wrote one phrase and telling them apart meant reading the prose, which stops
 * working the day somebody rewords a message. The phrase is now the fault's own.
 * Every fault reaches this, including the two the screen still offers a retry
 * for, because a fault that clears on its own is still a fault worth counting.
 *
 * @param fault - What actually went wrong.
 * @param reason - Why, in the words of whatever refused it.
 */
export function noteGardenNotRead(fault: GardenReadFault, reason: string): void {
  logFailure(GARDEN_NOT_READ, `${FAULT_PHRASE[fault]}: ${reason}`);
}
