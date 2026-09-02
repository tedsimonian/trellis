import { readFileSync } from 'node:fs';
import path from 'node:path';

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
  it('answers for every fault there is, and answers a case the screen can draw', () => {
    // The point of the two levels: a fault added to the list has to be given a
    // case before this compiles, so a cause nobody has modelled cannot inherit
    // somebody else's sentence by falling through.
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
  it('says something different for each case', () => {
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

  it('says none of the words the voice rules ban', () => {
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
    // Read off the faults rather than off the cases, because a fault added to
    // the list and classified as `disagrees` has to inherit the missing control
    // too.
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

/**
 * The repository this app is one workspace of.
 *
 * Off this file's own place on the disk, the way `device-keys.test.ts` reaches
 * the app's source: `@trellis/config` is where `REPO_ROOT` lives and it is not a
 * dependency of `apps/app`, and making it one to read the documents below would
 * be a heavier bill than the reading is worth.
 */
const REPO_ROOT = path.join(import.meta.dirname, '..', '..', '..', '..');

/** The design request this branch is staged in. */
const DESIGN_REQUEST = 'docs/design-requests/2026-09-02-a-garden-read-that-is-our-fault.md';

/** How these documents write a small number, since none of them writes a digit. */
const NUMBER_WORDS: Readonly<Record<string, number>> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
};

/** A sentence in a document that states how long one of the lists here is. */
interface DocumentedCount {
  /** Which document, from the repository root. */
  readonly file: string;
  /** The list the number is a count of. */
  readonly of: readonly string[];
  /**
   * How that document writes it, capturing the number word alone.
   *
   * Read against every sentence in the file that matches it, never the first
   * alone. See `countsWritten`.
   */
  readonly written: RegExp;
}

/**
 * Every way a document outside this program states one of these counts.
 *
 * Deliberately the whole of it: every other sentence about these lists, in prose
 * and in a test name alike, says every or each and never a number, because a
 * list that grows falsifies a counted sentence in silence, and `read-failure.ts`
 * carries that rule. These are the exception because the fold from faults onto
 * cases is the shape of the change rather than an incidental figure, and no
 * document here is a program, so none of them can reach a list to derive it.
 *
 * A claim is a way of writing a count rather than one sentence, so each is read
 * against every sentence in its file that matches it.
 */
const DOCUMENTED_COUNTS: readonly DocumentedCount[] = [
  {
    file: 'AGENTS.md',
    of: GARDEN_READ_FAULTS,
    written: /says which of ([a-z]+) ways it failed/,
  },
  {
    file: 'AGENTS.md',
    of: GARDEN_READ_CASES,
    written: /a gardener is told one of ([a-z]+) things about it/,
  },
  {
    file: DESIGN_REQUEST,
    of: GARDEN_READ_FAULTS,
    written: /^([A-Za-z]+) faults, named where they happen/m,
  },
  {
    file: DESIGN_REQUEST,
    of: GARDEN_READ_CASES,
    written: /folded onto ([a-z]+) cases/,
  },
];

/**
 * The whole line the match sits on, which in this repository is the sentence.
 *
 * Markdown here is written one sentence per line, so the line is what has to
 * change and quoting it is what saves the next reader finding it.
 *
 * @param text - The whole document.
 * @param at - Where the match began.
 * @returns The sentence.
 */
function sentenceAround(text: string, at: number): string {
  const opened = text.lastIndexOf('\n', at) + 1;
  const closed = text.indexOf('\n', at);
  return text.slice(opened, closed === -1 ? undefined : closed).trim();
}

/** Where a document states one of these counts, as a reader would cite it. */
interface WrittenCount {
  /** The line it is on, so a failure can be walked straight to it. */
  readonly line: number;
  /** The number word as that sentence writes it. */
  readonly says: string;
  /** The whole sentence, which here is the whole line. */
  readonly sentence: string;
}

/**
 * Every place a document states one count, and never the first alone.
 *
 * **A first-match read is the defect this guard exists to close, made again by
 * the guard itself.** `exec` on a pattern carrying no global flag answers the
 * first match and stops, so a second sentence stating the same count is
 * invisible to it: the guard fails on the sentence it can see, somebody corrects
 * that one, the run goes green, and the sentence it never read goes on stating
 * the number the list has left behind. That is what a cross-reference in
 * `AGENTS.md` did, quoting the guarded heading with its digit in it and watched
 * by nothing.
 *
 * So the flag is put on here rather than left to each claim to remember, because
 * a claim written without it is narrow in a way nothing on the page shows.
 *
 * @param text - The whole document.
 * @param written - How a claim says that document states its count.
 * @returns Every mention, in the order the document makes them.
 */
function countsWritten(text: string, written: RegExp): readonly WrittenCount[] {
  const everywhere = new RegExp(written.source, `${written.flags.replace('g', '')}g`);

  return [...text.matchAll(everywhere)].map((found) => ({
    line: text.slice(0, found.index).split('\n').length,
    says: String(found[1]),
    sentence: sentenceAround(text, found.index),
  }));
}

/**
 * Every disagreement one claim's document has with the list that claim counts.
 *
 * A document that has stopped stating its count at all is one of them, because a
 * pattern that matches nothing passes for the wrong reason, and de-numbering a
 * sentence is exactly the change that leaves a claim pointed at one that has
 * gone.
 *
 * @param claim - A count, and where it is written down.
 * @returns One line per sentence that has to change, and none where all agree.
 */
function disagreementsWith(claim: DocumentedCount): readonly string[] {
  const text = readFileSync(path.join(REPO_ROOT, claim.file), 'utf8');
  const mentions = countsWritten(text, claim.written);

  if (mentions.length === 0) {
    return [
      `${claim.file} states no count where ${String(claim.written)} looks for one. ` +
        'Either the sentence moved, in which case move this claim with it, or it was ' +
        'de-numbered, in which case drop this claim.',
    ];
  }

  return mentions.flatMap((mention) => disagreementAt(claim, mention));
}

/**
 * What one of those sentences gets wrong, if it gets anything wrong.
 *
 * @param claim - A count, and the list it is a count of.
 * @param mention - Where that document states it.
 * @returns The line that has to change, or nothing where it already agrees.
 */
function disagreementAt(claim: DocumentedCount, mention: WrittenCount): readonly string[] {
  const held = NUMBER_WORDS[mention.says.toLowerCase()];
  const where = `${claim.file}:${String(mention.line)}`;

  if (held === undefined) {
    return [`${where} writes a number this test cannot read: "${mention.sentence}".`];
  }
  if (held === claim.of.length) {
    return [];
  }

  return [
    `${where} says ${mention.says} where the list holds ${String(claim.of.length)}. ` +
      `The sentence that has to change is: "${mention.sentence}".`,
  ];
}

/**
 * A count written down where no program can derive it.
 *
 * **The contract is the claim the sentence makes, not the text it makes it in.**
 * A document that writes down how many ways the read can fail is stating the
 * length of `GARDEN_READ_FAULTS`, and one more fault makes that sentence false
 * with nothing anywhere failing: it is prose, so no compiler reads it and every
 * earlier round of this branch found it by eye. So the sentence is read and its
 * number is compared against the list it counts.
 *
 * That is the shape this repository already uses for a figure quoted in prose.
 * `tools/simulator-figures` exists because nothing failed when the simulator and
 * the prose disagreed, `pnpm figures:check` fails when a quoted figure has moved
 * and names the sentence that has to change, and `arms.test.ts` reads each cited
 * file to prove the citation still points at a real sentence. `device-keys.ts`
 * has its own test read the app's source for the same reason. None of it is a
 * grep for a token: what is asserted is a number against a list, and the search
 * is only how the number is found.
 *
 * **It fails once, naming every sentence that has to change.** One that stopped
 * at the first would be answered one line at a time, and the line it had not
 * reached would go on stating the old number through a run that had just gone
 * green over it.
 */
describe('a count a document states', () => {
  it('agrees with the list it counts, wherever that document states it', () => {
    const wrong = DOCUMENTED_COUNTS.flatMap((claim) => disagreementsWith(claim));

    expect(
      wrong,
      'Every count of these lists is either guarded here or is not written as a number ' +
        `at all:\n${wrong.join('\n')}`,
    ).toStrictEqual([]);
  });
});

/**
 * How a PostgREST or a Postgres code is written, wherever one is written down.
 *
 * PostgREST's own are `PGRST` and a number, and Postgres's own are five
 * characters opening on the two-digit class. Neither is looked for inside its
 * backticks, because a code named in running prose is the same restatement as
 * one set in code font.
 */
const A_REFUSAL_CODE = /\bPGRST\d+\b|\b\d{2}[0-9A-Z]{3}\b/g;

/**
 * Every code that document names, as a reader would cite it.
 *
 * @param text - The whole document.
 * @returns One line per code named, and none where it names none.
 */
function codesNamedIn(text: string): readonly string[] {
  return [...text.matchAll(A_REFUSAL_CODE)].map((found) => {
    const line = text.slice(0, found.index).split('\n').length;

    return (
      `${DESIGN_REQUEST}:${String(line)} names ${found[0]}, which only ` +
      `REFUSES_THIS_READ_FOR_GOOD may. The sentence that has to change is: ` +
      `"${sentenceAround(text, found.index)}".`
    );
  });
}

/**
 * A list the code owns, restated in prose where nothing can check it.
 *
 * **This is the counted-sentence rule above said about a name rather than about
 * a number, and it is here because the same drift happened again in the same
 * pass.** `REFUSES_THIS_READ_FOR_GOOD` in `restore.ts` is the one place a
 * refusal's own codes are written down, and by the time anybody looked, three
 * places outside it had each written that list out again. One of them had it
 * wrong: the array holds the opening of PostgREST's own request-error family and
 * the prose named a single member of it, which is narrower than the code and
 * reads as the whole of it. Nothing failed, because prose is not a program.
 *
 * **A repository-wide form of this cannot hold, and that was measured rather
 * than preferred.** `AGENTS.md` names those same codes truthfully under "Only
 * the function's own answer may say the account judged a press", for a different
 * owner in `unit-preferences.ts`, and so do `docs/hosted-schema-drift.md` and
 * `docs/units-reach-the-account-2026-08-22.md`. A sweep over every document
 * would fail on all three over prose this surface has no business rewriting.
 *
 * So it is on the one document wholly about this surface, which is also the file
 * that drifted. After the de-naming it has no reason ever to name a code again,
 * and a third entry on that array changes nothing anywhere in prose.
 */
describe('a code a document names', () => {
  it('is left to the module that owns the list, wherever the design request could name one', () => {
    const text = readFileSync(path.join(REPO_ROOT, DESIGN_REQUEST), 'utf8');
    const named = codesNamedIn(text);

    expect(
      named,
      "A refusal's own codes live in REFUSES_THIS_READ_FOR_GOOD in restore.ts and " +
        'nowhere else. Say what puts a code on that list rather than which codes are ' +
        `on it:\n${named.join('\n')}`,
    ).toStrictEqual([]);
  });
});
