import { tokens } from '@trellis/design-tokens';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { GARDEN_OUT_OF_REACH_HEADINGS } from '../../../../tools/visual-harness/src/surfaces';

import {
  GARDEN_NOT_READ,
  GARDEN_READ_CASES,
  GARDEN_READ_FAULTS,
  hueForReadFailure,
  noteGardenNotRead,
  readFailureCaseOf,
  retryIsOffered,
  statementForReadFailure,
  type GardenReadCase,
  type GardenReadFault,
} from './read-failure';

/**
 * What a gardener is told about a read that did not happen, and whether there is
 * anything to press.
 *
 * The claims here are about the tables. Which fault a real read actually meets is
 * proved against the real migrations in `comes-back-after-a-reinstall.test.ts`,
 * and what the card draws is proved on the mounted screen in
 * `screens/garden-out-of-reach-screen.test.tsx`, which is the split every rule in
 * this app keeps.
 */

/** Every fault, walked rather than listed again here. */
const FAULTS: readonly GardenReadFault[] = GARDEN_READ_FAULTS;

/** Every case, likewise. */
const CASES: readonly GardenReadCase[] = GARDEN_READ_CASES;

/** One watch on the log. */
type Warn = ReturnType<typeof watchTheLog>;

/** Stands the log down, so a line is read back here rather than printed. */
function watchTheLog(): { readonly mock: { readonly calls: readonly (readonly unknown[])[] } } {
  return vi.spyOn(console, 'warn').mockImplementation(() => undefined);
}

/** Whatever that watch was handed. */
function lines(warn: Warn): readonly string[] {
  return warn.mock.calls.map((made) => String(made[0]));
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('which case a fault reads as', () => {
  it('answers for every fault there is, and answers one of the four', () => {
    // The point of the two levels: a fault added to the list has to be given a
    // case before this compiles, so a seventh cause cannot inherit somebody
    // else's sentence by falling through.
    for (const fault of FAULTS) {
      expect(CASES).toContain(readFailureCaseOf(fault));
    }
  });

  it('keeps what a second press might get past apart from what it cannot', () => {
    // The whole of the defect in one assertion. A phone out of range and a
    // forecast that could not be fetched both clear on their own, and a database
    // that answered without naming a refusal may have cleared by the next press.
    // A named refusal, rows this build cannot read and a read that answered with
    // nothing are all the app admitting it cannot use what the database said,
    // and no amount of pressing changes any of them.
    expect(readFailureCaseOf('never_delivered')).toBe('unreachable');
    expect(readFailureCaseOf('no_forecast')).toBe('no_weather');
    expect(readFailureCaseOf('not_ready')).toBe('not_yet');
    expect(readFailureCaseOf('refused')).toBe('disagrees');
    expect(readFailureCaseOf('unreadable')).toBe('disagrees');
    expect(readFailureCaseOf('nothing_there')).toBe('disagrees');
  });
});

describe('what the gardener reads', () => {
  it('says something different for each of the four', () => {
    const headings = CASES.map((failure) => statementForReadFailure(failure).heading);
    const sentences = CASES.map((failure) => statementForReadFailure(failure).sentence);

    expect(new Set(headings).size).toBe(CASES.length);
    expect(new Set(sentences).size).toBe(CASES.length);
  });

  it('never tells a gardener a fault at our end is about where they are standing', () => {
    // The sentence that was drawn for every one of these until 2 September 2026.
    // It is true of a phone out of range, and it was false of the read the
    // captain met, which finished in 491 ms against a server the same phone had
    // signed in to seconds earlier.
    //
    // Read off the control rather than off a list of cases, which is what ties
    // the two halves of the fix together: a case the gardener cannot clear by
    // waiting must not be told that waiting is what clears it. The weather case
    // keeps the phrase and keeps the control, because there being back in range
    // really is what fetches a forecast.
    for (const failure of CASES) {
      if (retryIsOffered(failure)) continue;
      expect(statementForReadFailure(failure).sentence).not.toContain('back in range');
    }
  });

  it('never says it about the case that is ours and keeps the control either', () => {
    // The one case the reading above cannot reach, because it keeps the control
    // and so is skipped by it. A schema cache that has not loaded, a pooler with
    // no connection, a session the client has yet to refresh and a table a
    // migration has not reached are all trouble at our end, so range is exactly
    // as false about them as it was about the refusal, and the press being worth
    // making is not a licence to borrow the sentence that blames the gardener's
    // own location for it.
    const statement = statementForReadFailure('not_yet');

    expect(retryIsOffered('not_yet')).toBe(true);
    expect(statement.sentence).not.toContain('back in range');
    expect(statement.sentence).not.toContain('range');
  });

  it('never tells the case that keeps the control that trying again will not help', () => {
    // The other direction of the same mistake, which is what folding it in with
    // the refusal did: it read "trying again today will not put it right" over
    // trouble that had usually already passed.
    expect(statementForReadFailure('not_yet').sentence).not.toContain('will not put it right');
  });

  it('says outright that waiting is not the answer where there is no control', () => {
    // A gardener reading a bare statement has to be told why there is nothing to
    // press, rather than left to work it out from an absence.
    for (const failure of CASES) {
      if (retryIsOffered(failure)) continue;
      expect(statementForReadFailure(failure).sentence).toContain('will not put it right');
    }
  });

  it('stays inside the length the card is drawn at', () => {
    for (const failure of CASES) {
      const { heading, sentence } = statementForReadFailure(failure);
      expect(heading.length).toBeLessThanOrEqual(tokens.renderRule.taskHeadlineMaxChars);
      expect(sentence.length).toBeLessThanOrEqual(tokens.renderRule.cardBodyMaxChars);
    }
  });

  it('says none of the three words the voice rules ban', () => {
    for (const failure of CASES) {
      const said =
        `${statementForReadFailure(failure).heading} ${statementForReadFailure(failure).sentence}`.toLowerCase();
      for (const banned of ['error', 'invalid', 'failed']) {
        expect(said).not.toContain(banned);
      }
    }
  });
});

describe('whether there is anything to press', () => {
  it('offers nothing at all where waiting cannot clear it', () => {
    // Settled rather than open. Pressing re-runs the same read against the same
    // refusal, so there is no correct number of presses, and a control that
    // cannot work turns a dead end into an invitation to keep pressing.
    expect(retryIsOffered('disagrees')).toBe(false);
  });

  it('keeps it where waiting really is the answer', () => {
    expect(retryIsOffered('unreachable')).toBe(true);
    expect(retryIsOffered('no_weather')).toBe(true);
    // Ours as well, and the press is how a gardener finds out it has passed.
    expect(retryIsOffered('not_yet')).toBe(true);
  });

  it('offers nothing for any fault that reads as a disagreement', () => {
    // Read off the faults rather than off the cases, because a seventh fault
    // classified as `disagrees` has to inherit the missing control too.
    for (const fault of FAULTS) {
      if (readFailureCaseOf(fault) !== 'disagrees') continue;
      expect(retryIsOffered(readFailureCaseOf(fault))).toBe(false);
    }
  });
});

describe('which hue the card is ruled in', () => {
  it('answers for every case, and answers one the card can draw', () => {
    for (const failure of CASES) {
      expect(['late', 'rest']).toContain(hueForReadFailure(failure));
    }
  });
});

describe('what a maintainer is left with', () => {
  it('writes the reason down for every fault, including the ones that keep the retry', () => {
    // The whole of the second half of the defect. `restoreGarden` worked the
    // reason out for every one of these and `use-restore.ts` read the kind and
    // dropped it, so the one occurrence anybody has seen had nothing in
    // `adb logcat` that could tell one fault from another.
    for (const fault of FAULTS) {
      const warn = watchTheLog();

      noteGardenNotRead(fault, `why ${fault} happened`);

      expect(lines(warn)).toHaveLength(1);
      expect(lines(warn)[0]).toContain(`why ${fault} happened`);
      vi.restoreAllMocks();
    }
  });

  it('names which fault it was, because the reason alone does not', () => {
    // "no signal" read off a phone that had signal is exactly as blind as saying
    // nothing, so the fault is stated in front of whatever refused.
    const said = new Set<string>();
    for (const fault of FAULTS) {
      const warn = watchTheLog();
      noteGardenNotRead(fault, 'the same reason every time');
      said.add(String(lines(warn)[0]));
      vi.restoreAllMocks();
    }

    expect(said.size).toBe(FAULTS.length);
  });

  it('opens every line with the one phrase a maintainer searches for', () => {
    const warn = watchTheLog();

    noteGardenNotRead('refused', 'permission denied');

    expect(lines(warn)[0]).toContain(GARDEN_NOT_READ);
  });
});

describe('the headings the visual harness watches for', () => {
  it('are the headings this file states, in the order the cases are declared', () => {
    // The harness restates these rather than importing them, because the app is
    // bundled by Metro and the harness is run by Node, and nothing anywhere held
    // the two lists in step. `ready.ts` gives up on a surface the moment one of
    // them is on the screen, so a heading reworded on one side alone stops that
    // signal recognising the very screen it exists to recognise, and the capture
    // then runs its whole ten-minute deadline down and reports the bundler,
    // which is the 18 August 2026 failure that signal was written for.
    //
    // The claim is made from this side rather than in the harness's own suite
    // because `apps/app` carries no `"type": "module"`, so importing one of its
    // modules into a `NodeNext` program fails to compile every file it reaches.
    // `surfaces.ts` imports nothing at all, so reading it from here costs the
    // app one dependency-free data file and costs the harness nothing.
    expect(GARDEN_OUT_OF_REACH_HEADINGS).toStrictEqual(
      CASES.map((one) => statementForReadFailure(one).heading),
    );
  });
});
