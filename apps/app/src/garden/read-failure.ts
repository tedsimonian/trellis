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
 * reads, and the cases cover every fault there is. `CASE_BY_FAULT` is the one
 * place the first becomes the second, so a fault added to the list is a row
 * there and a compile failure until somebody has said which case it reads as.
 *
 * It is `missing-answer.ts`'s own shape, said about a read rather than about a
 * pushed screen: a list is the declaration, the union is read off it, and every
 * table below is a `Record` over it so nothing can fall through into a
 * catch-all. What the gardener reads is in `copy.ts`, because that is the file
 * the folk-measure and hardcoded-unit gates already read for this subject, and
 * what a maintainer reads is here. See `log.ts`.
 *
 * **A sentence about either list below says every or each, and never a number.**
 * A list that grows falsifies every sentence that counted it, and nothing
 * anywhere fails when it does: it is prose, so no compiler reads it and no test
 * asks it anything. This branch corrected such a sentence in four separate
 * rounds before the rule was written down, and each round retyped a digit that
 * the next entry made stale again. So a count is derived where the reader can
 * reach the list, said without a number where it cannot, and asserted by a test
 * in the one place a number really carries the argument, which is every
 * document `read-failure.test.ts` reads. That is the shape
 * `tools/simulator-figures` already takes for a figure quoted in prose.
 */

/**
 * Every way reading a garden back can fail, at the grain the app can really tell
 * them apart at.
 *
 * **The two transport causes are one fault, and that collapse is deliberate
 * rather than an omission.** A dropped request and a request that ran out of
 * time come back from this client in one shape, at status 0 with an empty code,
 * because `PostgrestBuilder` catches both and answers a reply of its own.
 * Declaring two faults where the wire carries one would be declaring a fault
 * nothing can produce, and both read as the same case anyway.
 *
 * **`not_ready` is a fault of its own, and it is not those two splitting back
 * apart.** It is a reply the database itself wrote which names none of the
 * reasons a read may lose its control to: a schema cache that has not loaded, a
 * pooler that could not hand over a connection, a session the client refreshes
 * on its own, a table a migration has not reached, and every shape nobody here
 * has modelled. Folding those in with `refused` told a gardener that trying
 * again would never put it right, over trouble that had usually already passed,
 * and left them no control to clear it with.
 *
 * **Which codes those are is `REFUSES_THIS_READ_FOR_GOOD` in `restore.ts`, and
 * they are written down nowhere else.** That list is the whole of what a refusal
 * is and everything the database answers with outside it is this fault, so a
 * sentence anywhere else says what puts a code on the list rather than which
 * codes are on it, and adding one changes no prose at all. Restating it is what
 * drifted four ways inside a single review pass, which is the same failure the
 * counted sentences above already record and is why the guard in
 * `read-failure.test.ts` now covers a name as well as a number.
 */
export const GARDEN_READ_FAULTS = [
  /** The read stopped in front of the database, so nothing was asked of it. */
  'never_delivered',
  /** The database itself answered, and would not do the read. */
  'refused',
  /**
   * The database answered, and what it answered is not one of the named reasons
   * a read may lose its control to, so nothing here can say it will not clear.
   */
  'not_ready',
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
 * The things a gardener can be told, which are fewer than the faults.
 *
 * The split is what they can do about it, because that is the only thing the
 * difference is worth their attention for. Every one of them but `disagrees` is
 * worth a second press, and that is the one the press is withheld on. The way
 * off the screen is on every one of them and is not this list's to decide; see
 * `way-out.ts`.
 *
 * `not_yet` is a case of its own rather than either of its neighbours widened,
 * because
 * neither could take it without saying something false. `unreachable` says the
 * phone is out of range, which is the accusation this whole road exists to stop
 * making. `disagrees` says trying again will not put it right, which is more
 * than anything on this case knows.
 */
export const GARDEN_READ_CASES = ['unreachable', 'not_yet', 'disagrees', 'no_weather'] as const;

/** Which of them the screen is drawn for. */
export type GardenReadCase = (typeof GARDEN_READ_CASES)[number];

/**
 * Which case each fault reads as.
 *
 * A table rather than a chain, so a fault added to the list is a row here and a
 * compile failure rather than a fault that quietly inherits somebody else's
 * sentence.
 *
 * What a second press might get past is kept apart from what it cannot, and the
 * ones that keep it are then kept apart from each other by whose trouble it is.
 * A request that never arrived and a forecast that could not be fetched are both
 * a phone in a garden. A database that answered with anything but a named
 * refusal is ours, so it keeps the control and says nothing about range. A
 * refusal, rows this build cannot read and a read that answered with nothing are
 * all the same thing said differently: the database answered and the app cannot
 * use the answer, so the gardener is not the one who can put it right and must
 * not be asked to try.
 */
const CASE_BY_FAULT: Readonly<Record<GardenReadFault, GardenReadCase>> = {
  never_delivered: 'unreachable',
  refused: 'disagrees',
  not_ready: 'not_yet',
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
 * back into range really is what fixes it. The others are new, and every word of
 * them all is the design system's to settle. See
 * `docs/design-requests/2026-09-02-a-garden-read-that-is-our-fault.md`.
 */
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

/**
 * Which hue the card is ruled in.
 *
 * Every case takes the rust today, which is what `component-states.html` rules a
 * failure in and what the garden absences in `missing-answer.ts` already take. `disagrees` is the one with a case to answer, because it is the app
 * admitting it cannot show something rather than a thing the gardener can
 * outlast, and the slate axis `FailureHue` already carries exists for exactly
 * that reading. `not_yet` is asked beside it and is a third reading again: it is
 * the app's own trouble like `disagrees` and it passes like `unreachable`, so
 * neither answer settles it. Both are the design system's decision and not this
 * app's, so both are asked in the design request rather than settled here; the
 * axis is a table so that settling either is one value.
 */
const HUE_BY_CASE: Readonly<Record<GardenReadCase, FailureHue>> = {
  unreachable: 'late',
  not_yet: 'late',
  disagrees: 'late',
  no_weather: 'late',
};

/**
 * Whether the card carries the control that asks again.
 *
 * **This decides one control and says nothing about what else is on the
 * screen.** The distinction is worth stating first because this docblock did not
 * make it, and the next person to read it went on to cite the argument below as
 * a reason a gardener may be left with nothing at all. It is not: whether a
 * particular press could help and whether a gardener has anywhere to go are two
 * questions, and `way-out.ts` is where the second is answered. Every surface the
 * app draws in place of the four destinations carries a way off it, and on this
 * one that is the control that ends the session, drawn by the frame in
 * `ui/way-out.tsx` rather than by anything here.
 *
 * **A failure that is ours carries no retry, and that is settled.** It is the
 * rule `notice.ts` already keeps, where a refused answer "carries no action at
 * all ... so there is nothing to try again", read across to a read: pressing a
 * control that re-runs the same read against the same refusal cannot ever clear
 * it, and offering one is an invitation to keep pressing. A control that cannot
 * work is worse than no control. What `notice.ts` says that is true there and
 * was never true here is that the screen around it carries the way on: that
 * notice is a card on the day, with the four destinations under it.
 *
 * **That reads on a reason we have named and never on one we have not**, which
 * is why `disagrees` is the only case without the control rather than the
 * default for everything the database answered. `REFUSES_THIS_READ_FOR_GOOD` in
 * `restore.ts` is that list, and it is short on purpose: the control stays
 * unless something argues for taking it away.
 *
 * The others keep it because a second press might get past it. Where the trouble
 * is the gardener's own, the press is how somebody who has just walked back
 * indoors says so without closing the app; on `not_yet` the trouble is ours and
 * nothing here can say it will not have cleared, so the press is how they find
 * out.
 *
 * **Keeping it is not a promise that it works, and 13 September 2026 is the
 * reading that proves it.** The captain's own build met a deployed database
 * behind the repository's migrations, which answers `42703` for a column it does
 * not have; that is not a named refusal, so it reaches `not_yet` and keeps the
 * press, and every press met the same answer. The classification is unchanged,
 * and `restore.ts` carries the reasoning: what a named refusal claims is that
 * the request is wrong in this build, and this one is a column the server has
 * not got yet, which a deployment puts there. What changed is that the press is
 * no longer the only thing on the screen.
 */
const RETRY_BY_CASE: Readonly<Record<GardenReadCase, boolean>> = {
  unreachable: true,
  not_yet: true,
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
  not_ready: 'the database answered and named no reason this read cannot be made again',
  unreadable: 'the rows that came back do not make a garden this build can draw',
  nothing_there: 'a read answered with none of the rows a garden needs',
  no_forecast: 'the garden was read and the forecast was not',
};

/**
 * Records that a gardener with a garden was not shown it.
 *
 * The whole reason this exists rather than a bare `logFailure` call: the line
 * already carried the reason, which is prose written by whatever refused, and
 * nothing in it said which kind of failure that reason was about. So every fault
 * wrote one phrase and telling them apart meant reading the prose, which stops
 * working the day somebody rewords a message. The phrase is now the fault's own.
 * Every fault reaches this, including the ones the screen still offers a retry
 * for, because a fault that clears on its own is still a fault worth counting.
 *
 * @param fault - What actually went wrong.
 * @param reason - Why, in the words of whatever refused it.
 */
export function noteGardenNotRead(fault: GardenReadFault, reason: string): void {
  logFailure(GARDEN_NOT_READ, `${FAULT_PHRASE[fault]}: ${reason}`);
}
