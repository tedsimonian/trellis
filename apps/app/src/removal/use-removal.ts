import { useState } from 'react';

import { useAccount } from '../account';
import { deviceDateOf } from '../day/calendar';
import { bookRows } from '../diary/book';
import { logFailure } from '../log';
import { useRecord } from '../record/provider';
import { useClock } from '../use-clock';
import { useSeason, useSeasonStore } from '../use-season';

import { removalAsk, type Removal, type RemovalAsk } from './ask';
import { removalSteps } from './post-removal';
import { typedNameMatches, type TypedName } from './typed-name';
import { performRemoval, type RemovalSteps } from './write';

/**
 * The confirmation screen's own state: what it says, what it is doing, and what
 * did not happen.
 *
 * The three that matter are all facts about the act rather than about a control,
 * which is why they are held here and not inside the buttons: the failure is
 * said above them, the way back is drawn shut while the write is in the air, and
 * the route is only left once the account has answered.
 */

/** What the screen reads and the two things it can do. */
export interface RemovalHandle {
  /**
   * Everything the screen draws, or null where the season no longer holds the
   * thing.
   *
   * A race rather than a fault: this screen is pushed over a tab that goes on
   * rebuilding its own garden behind it, and another handset can archive the
   * same bed while it is open. The screen says so rather than drawing an ask
   * about nothing.
   */
  readonly ask: RemovalAsk | null;
  /** True while the account is being told, which is what the controls draw. */
  readonly working: boolean;
  /**
   * True where the last attempt wrote nothing at all.
   *
   * A boolean, because that is the one way this act can stop with the gardener
   * still standing in front of it: everything they had is exactly as it was, and
   * the control under the card is the retry. A deletion that took the account
   * and could not take the sign-in with it does not come back here, because by
   * then this screen has gone; see `RemovalOutcome` in `write.ts`.
   */
  readonly failed: boolean;
  /**
   * True while device storage has not answered yet.
   *
   * The frame it takes is the canvas and nothing else, which is the answer
   * `timeline-task-detail.html` settled for the same moment on the task detail
   * view: nothing is known yet, and a card saying the thing has gone would be a
   * claim about a garden nobody has read.
   */
  readonly reading: boolean;
  /**
   * What has been typed into the field, where this caller draws one.
   *
   * Empty on the three callers that ask for no typed name, which never draw the
   * field at all.
   */
  readonly typed: string;
  /** What typing into that field does. */
  readonly type: (next: string) => void;
  /**
   * Whether the typing step is up.
   *
   * The captain playtested the confirmation on 5 September 2026 and asked for
   * the field to be raised rather than drawn under the ask: "Instead let it be a
   * modal that pops up when they click delete my account." So the field is a
   * step of the act rather than a row of the screen, and this is the whole of
   * what says whether that step is standing.
   *
   * False for ever on the three callers that ask for no typed name, which act
   * on the first press exactly as they always have.
   */
  readonly typing: boolean;
  /**
   * What the act control on the screen does.
   *
   * **The branch is here rather than on the screen**, because which of the two
   * things a press does is a fact about the caller: a removal that asks for a
   * typed name raises the step that takes it, and one that does not runs the
   * act. So the screen draws one control with one handler and holds no rule
   * about which callers type.
   */
  readonly begin: () => void;
  /**
   * Puts that step away and gives the confirmation back, keeping what was typed.
   *
   * **It is one step back and never the way out of the flow**, which is the
   * whole of what separates it from `keep`. The step was made a step rather than
   * a sheet on `component-naming.html`'s own reasoning that "a scrim over a
   * half-typed name is not a way out, it is a way to lose it", and the phone's
   * own back gesture is at least as easy to make by accident as a scrim tap, so
   * answering it with `keep` would have lost the same half-typed name by the
   * other door. The gardener lands back on the ask with their words still in the
   * field, and the labelled *Keep my account* control is still the way out.
   *
   * Refused while the write is in the air, exactly as `keep` is: by then the act
   * has been sent and there is nothing left to go back to.
   */
  readonly stopTyping: () => void;
  /**
   * Whether the act may run at all.
   *
   * **It is a property of the removal rather than a drawing of one**, which is
   * why `act` reads it as well as the control: a screen that only greyed the
   * button out would be one press away from deleting an account on any surface
   * that came to draw it differently. True on the three callers that ask for no
   * typed name, because there is nothing there to hold the act back, and false
   * wherever there is no ask at all, because a removal nobody can be shown is
   * one nobody can answer for.
   */
  readonly armed: boolean;
  /** Does it, where the ask has been answered. */
  readonly act: () => void;
  /** Leaves everything exactly as it is. */
  readonly keep: () => void;
}

/**
 * The field's own state, and whether what is in it is the phrase.
 *
 * A hook of its own so the rule and the value it is read against cannot be held
 * apart: `typedNameMatches` is the whole of what makes the act reachable, and a
 * caller free to keep the value without asking the rule about it is a caller
 * free to arm the act by mistake.
 *
 * It is deliberately not cleared by anything. The one act that can leave the
 * gardener on this screen is a removal that wrote nothing at all, and asking
 * them to type the words again to retry would be the product punishing them for
 * being out of signal.
 *
 * @param asked - What this caller asks to be typed, or null where it asks for
 *        nothing.
 * @returns What is in the field, what typing does, and whether it matches.
 */
function useTypedName(asked: TypedName | null): {
  readonly value: string;
  readonly type: (next: string) => void;
  readonly armed: boolean;
} {
  const [value, setValue] = useState('');
  return { value, type: setValue, armed: typedNameMatches(asked, value) };
}

/**
 * How many entries the gardener's book holds.
 *
 * Counted off `bookRows`, which is the one place in the product that decides
 * what an entry is, rather than counted again here: the account's row says
 * *Diary entries*, and two definitions of that would let the figure on this
 * screen disagree with the book the gardener can open.
 *
 * Only the account asks, because it is the one caller whose diary really goes,
 * and only the account pays for it: the book is folded over the whole season.
 *
 * @param rows - Whatever `bookRows` returned.
 * @returns The count.
 */
function entriesIn(rows: readonly { readonly kind: string }[]): number {
  return rows.filter((row) => row.kind === 'entry' || row.kind === 'failure').length;
}

/**
 * Follows one removal from the ask to the account's answer.
 *
 * **The write is awaited and never queued**, which is the one place in the
 * product an answer does not go to the device first.
 * `component-confirm-destructive.html` states why: a deletion that stands on the
 * phone and has not reached the account is a garden that comes back on the next
 * handset, and a gardener who watched their bed disappear would meet it again.
 * So the season is folded after the account said yes, and a failure leaves both
 * copies exactly where they were.
 *
 * @param removal - What the route was opened about.
 * @param onDone - What closing the screen does. Called on the way back and on a
 *        removal that happened, and not on one that did not.
 * @param steps - The four calls, which the real screen never passes.
 * @returns The screen, and the two things it can do.
 */
export function useRemoval(
  removal: Removal,
  onDone: () => void,
  steps: RemovalSteps = removalSteps,
): RemovalHandle {
  const season = useSeason();
  const store = useSeasonStore();
  const record = useRecord();
  const clock = useClock();
  const { units } = useAccount();
  const [working, setWorking] = useState(false);
  const [failed, setFailed] = useState(false);
  const [typing, setTyping] = useState(false);
  const today = deviceDateOf(clock);
  const log = record.log;

  const entries =
    removal.kind === 'account' && log !== null
      ? entriesIn(bookRows(season, log, today, units.preferences))
      : 0;
  const ask =
    log === null ? null : removalAsk({ season, log, today, removal, diaryEntries: entries });
  const typed = useTypedName(ask === null ? null : ask.typedName);
  const armed = ask !== null && typed.armed;

  const run = async (): Promise<void> => {
    setWorking(true);
    setFailed(false);
    // The garden the thing stands in, because naming it to the account is the
    // first half of every removal but the account's; see `takeOneThingOut` in
    // `write.ts`. It is read here rather than reached for down there for the
    // reason every other call is: this hook is where the season already is, and
    // the rule stays drivable with nothing behind it.
    const outcome = await performRemoval(
      steps,
      removal,
      { spaces: season.spaces, cellKey: season.climate.cell_key },
      clock.toISOString(),
    );
    if (outcome.kind === 'failed') {
      // No code reaches the surface, per `component-states.html`: the card says
      // the thing is still here in the gardener's own words and the reason is
      // read in the log. Without this nobody, maintainer included, could tell a
      // refused connection from a refused session.
      logFailure('removal', outcome.reason);
      setWorking(false);
      setFailed(true);
      return;
    }
    // The reason half of everything the act could not finish. The sentence half
    // was left on the way through, because ending the session replaces this
    // screen before anything written here could be read; see `deleteAccount` in
    // `write.ts` and `sign-in/landing-note.ts`. Every reason is written and not
    // only the first, because an act that could not finish twice is two things
    // a maintainer has to be able to read.
    for (const reason of outcome.unfinished) logFailure('removal', reason);
    // The account is not folded here. Deleting it ends the session in the same
    // act and lets this handset go with it, so there is no season left to take
    // a space out of. See `deleteAccount` in `write.ts`.
    if (removal.kind !== 'account') store.remove(removal, today);
    setWorking(false);
    onDone();
  };

  return {
    ask,
    working,
    failed,
    reading: log === null,
    typed: typed.value,
    type: typed.type,
    typing,
    // The one press that means two things, and the caller decides which. It is
    // never a second door onto the act: a caller that asks for a typed name
    // reaches `run` only through `act`, which refuses while the words do not
    // match.
    begin: () => {
      if (working || ask === null) return;
      if (ask.typedName === null) {
        void run();
        return;
      }
      setTyping(true);
    },
    // One step back rather than the way out, so a gesture made by accident
    // costs the step and never the words typed into it. The value is held by
    // `useTypedName` above this screen, so putting the step away does not
    // unmount it and raising it again finds the field exactly as it was.
    stopTyping: () => {
      if (!working) setTyping(false);
    },
    armed,
    // Refused rather than merely drawn shut, so a surface that came to draw the
    // control differently could not reach the act with the field unanswered, or
    // send a second one behind a write that is already in the air. The control
    // draws both of those today and neither of them is the control's to decide.
    act: () => {
      if (!armed || working) return;
      void run();
    },
    // Shut while the write is in the air, which is what the controls draw. It is
    // the one control in the product where a press mid-act would be answering a
    // question that has already been sent.
    keep: () => {
      if (!working) onDone();
    },
  };
}
