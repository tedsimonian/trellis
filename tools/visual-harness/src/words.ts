/**
 * The words on a screen, read as words rather than inferred from pixels.
 *
 * **This is the half of the comparison that can see a sentence swapped for
 * another sentence.** Structural similarity reads the local mean, the local
 * contrast and the correlation between two pictures, so it is about where the
 * blocks of type are rather than about which words are in them. That is
 * deliberate and it is the right measure for layout, and it leaves one whole
 * class of change invisible: a line replaced by another line of about the same
 * length in the same box moves neither mean far enough to fail a picture.
 *
 * Measured on 23 August 2026, against the frozen pictures of three changes that
 * had already merged:
 *
 * | Surface                | What changed                                            | Shape | Verdict |
 * | ---------------------- | ------------------------------------------------------- | ----- | ------- |
 * | `task-detail-expanded` | the whole reason sentence, replaced                     | 0.975 | matches |
 * | `day-heat`             | `Heat before Saturday` to `Heat, up to Saturday`        | 0.995 | matches |
 * | `day-late`             | `Still open, 1 day past` to `Still open, closed today`  | 0.996 | matches |
 *
 * All three cleared the 0.86 structural floor comfortably, so the run printed
 * "Nothing drifted" over a screen whose sentence had been completely replaced.
 *
 * **So the words are read off the page instead of being guessed at from the
 * picture.** The harness is already in a real browser driving the real app, and
 * it already knows which subtrees a person can read, because the readiness gate
 * asks the same question. Reading the text is that reading kept, rather than a
 * new instrument: what it compares is what was written, not what it looks like.
 * A frozen reading is checked in beside the frozen picture, so a copy change
 * arrives in a pull request as a text diff a person can read.
 *
 * What it can and cannot see is in `../README.md` under "What the words are, and
 * what they are blind to", and reading that before trusting a green run is the
 * point of it.
 */

import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';

/**
 * The page-side walk that decides what a person can read.
 *
 * Written once and inlined into both readings that need it, because two
 * definitions of "visible" is two answers to the question the whole gate rests
 * on. `readPage` in `chrome.ts` is the other one.
 *
 * **`document.body.innerText` is not this split.** This app's tab navigator
 * leaves the screen a gardener has stepped off mounted and marks it
 * `aria-hidden` without hiding it from the text layout, so the body's own text
 * carries both screens at once: measured on 2026-08-12 the Garden tab drew 667
 * characters and the body reported 926 of them. A reading satisfied by a screen
 * nobody is looking at is the one failure this harness must never have.
 *
 * The rule is the accessibility tree's, because that is the rule the app states:
 * an `aria-hidden` subtree, a subtree that is not displayed and a subtree that
 * is not visible are all out of sight, and so is everything inside them.
 *
 * A `noscript` is named as well, and it is the one thing here that is not read
 * off the computed style. Expo's own page carries "You need to enable
 * JavaScript to run this app." in one, and a browser running the app has
 * scripting on, so nobody ever reads it; Chrome nonetheless computes a display
 * for it that this walk took as visible, and it was the first line of every
 * reading until 23 August 2026.
 */
export const PAGE_SIDES = `
    const sidesOfThePage = () => {
      const visible = [];
      const buried = [];
      const walk = (node, hidden) => {
        for (const child of node.childNodes) {
          if (child.nodeType === Node.TEXT_NODE) {
            (hidden ? buried : visible).push(child.nodeValue);
            continue;
          }
          if (child.nodeType !== Node.ELEMENT_NODE) continue;
          const style = getComputedStyle(child);
          const gone =
            hidden ||
            child.localName === 'noscript' ||
            child.getAttribute('aria-hidden') === 'true' ||
            style.display === 'none' ||
            style.visibility === 'hidden';
          walk(child, gone);
        }
      };
      walk(document.body, false);
      return { visible, buried };
    };`;

/**
 * How the fragments the walk collects become the reading that is frozen.
 *
 * One line per text node, in document order, each trimmed, with the empty ones
 * dropped. React Native for the web puts a `Text` element's own string in a text
 * node of its own, so a line here is a piece of copy rather than an arbitrary
 * cut, which is what makes the diff of two readings name the sentence that
 * changed.
 *
 * Trimming is why this is not quite everything: a change that only adds or
 * removes space at the ends of a line is invisible here. The picture is what
 * sees that, since the words would have moved.
 */
const TIDY = `
    const tidyWords = (parts) =>
      parts.map((part) => part.trim()).filter((part) => part.length > 0).join('\\n');`;

/**
 * How much of the reading one browser command carries, in characters.
 *
 * Measured on 23 August 2026 against `chrome-devtools-axi` 0.1.29: a result of
 * 8000 plain characters comes back whole and one of 9000 is cut, and a result of
 * 4000 characters that all have to be escaped comes back whole where 5000 is
 * cut. So the ceiling is on the encoded value and every character costs one or
 * two. Three thousand is under that ceiling even if every character of the
 * reading escapes, which no reading of a screen of prose comes near.
 *
 * `ELIDED` in `chrome.ts` is what catches a reading that grows past it anyway:
 * the bridge splices real newlines into the middle of what it cuts, so the
 * answer stops being the JSON the page produced.
 */
export const WORDS_CHUNK = 3000;

/** One slice of the page's own reading. */
export interface WordsSlice {
  /** How long the whole reading is, in characters. */
  readonly total: number;
  /** The slice that was asked for. */
  readonly chunk: string;
}

/**
 * The page-side function that reads one slice of the visible words.
 *
 * Sliced rather than read whole because the browser bridge will not carry a
 * long screen in one answer, and the total comes back with every slice so that
 * the reader knows when it has the whole of it and can say so when the page
 * moved underneath it.
 *
 * @param offset - Where the slice starts, in characters.
 * @param length - How long the slice is, in characters.
 * @returns The source of a function returning one slice and the whole length.
 */
export function visibleWordsSource(offset: number, length: number): string {
  return `() => {
${PAGE_SIDES}
${TIDY}
    const whole = tidyWords(sidesOfThePage().visible);
    return {
      total: whole.length,
      chunk: whole.slice(${String(offset)}, ${String(offset + length)}),
    };
  }`;
}

/** One line of a reading that is not in the other. */
export interface WordsChange {
  /** Whether the line left the screen or arrived on it. */
  readonly kind: 'gone' | 'new';
  /** The line itself. */
  readonly line: string;
}

/** What two readings of one surface came to. */
export interface WordsOutcome {
  /** Whether the two say exactly the same thing. */
  readonly same: boolean;
  /** Every line that differs, the ones that went before the ones that arrived. */
  readonly changed: readonly WordsChange[];
}

/**
 * Compares the words two sides drew.
 *
 * A longest common subsequence rather than a line-by-line walk, so that one
 * sentence added at the top of a screen is one change rather than every line
 * under it. The readings are tens of lines, so the quadratic table is measured
 * in microseconds and there is nothing to gain by being cleverer.
 *
 * @param reference - What the frozen picture's screen said.
 * @param app - What the screen just photographed says.
 * @returns Whether they agree, and every line that differs.
 */
export function compareWords(reference: string, app: string): WordsOutcome {
  if (reference === app) return { same: true, changed: [] };
  const was = linesOf(reference);
  const now = linesOf(app);
  const kept = commonLines(was, now);
  const changed: WordsChange[] = [
    ...was.filter((_, index) => !kept.was.has(index)).map((line) => oneChange('gone', line)),
    ...now.filter((_, index) => !kept.now.has(index)).map((line) => oneChange('new', line)),
  ];
  return { same: false, changed };
}

/**
 * One line of a difference.
 *
 * @param kind - Whether it went or arrived.
 * @param line - The line.
 * @returns The change.
 */
function oneChange(kind: 'gone' | 'new', line: string): WordsChange {
  return { kind, line };
}

/**
 * A reading, as lines.
 *
 * @param words - The reading.
 * @returns Its lines, with an empty reading answering no lines at all.
 */
function linesOf(words: string): readonly string[] {
  return words === '' ? [] : words.split('\n');
}

/** Which lines of each side the two have in common. */
interface CommonLines {
  /** The indices into the first side. */
  readonly was: ReadonlySet<number>;
  /** The indices into the second. */
  readonly now: ReadonlySet<number>;
}

/**
 * The longest run of lines both sides carry, in order.
 *
 * @param was - The first side's lines.
 * @param now - The second side's lines.
 * @returns Which indices of each are matched.
 */
function commonLines(was: readonly string[], now: readonly string[]): CommonLines {
  const table = lengthTable(was, now);
  const keptWas = new Set<number>();
  const keptNow = new Set<number>();
  let first = 0;
  let second = 0;
  while (first < was.length && second < now.length) {
    if (was[first] === now[second]) {
      keptWas.add(first);
      keptNow.add(second);
      first += 1;
      second += 1;
      continue;
    }
    if ((table[first + 1]?.[second] ?? 0) >= (table[first]?.[second + 1] ?? 0)) first += 1;
    else second += 1;
  }
  return { was: keptWas, now: keptNow };
}

/**
 * The longest-common-subsequence table for two runs of lines.
 *
 * @param was - The first side's lines.
 * @param now - The second side's lines.
 * @returns A table one wider and one taller than the two runs.
 */
function lengthTable(was: readonly string[], now: readonly string[]): number[][] {
  const table: number[][] = Array.from({ length: was.length + 1 }, () =>
    Array.from({ length: now.length + 1 }, () => 0),
  );
  for (let first = was.length - 1; first >= 0; first -= 1) {
    for (let second = now.length - 1; second >= 0; second -= 1) {
      const row = table[first];
      const next = table[first + 1];
      if (row === undefined || next === undefined) continue;
      row[second] =
        was[first] === now[second]
          ? (next[second + 1] ?? 0) + 1
          : Math.max(next[second] ?? 0, row[second + 1] ?? 0);
    }
  }
  return table;
}

/**
 * How many lines of a difference a run prints before it stops.
 *
 * A copy change is one or two lines and a screen rebuilt is all of them, and the
 * second does not need quoting to be understood. The count of what is left is
 * printed after it, so nothing is hidden.
 */
export const CHANGES_QUOTED = 6;

/**
 * What a words difference reads as, in one sentence.
 *
 * @param outcome - What the two readings came to.
 * @returns The sentence, or the empty string where they agree.
 */
export function describeWords(outcome: WordsOutcome): string {
  if (outcome.same) return '';
  const quoted = outcome.changed
    .slice(0, CHANGES_QUOTED)
    .map((change) => `${change.kind === 'gone' ? '-' : '+'} ${change.line}`);
  const rest = outcome.changed.length - quoted.length;
  const more = rest > 0 ? ` and ${String(rest)} more` : '';
  return `the words changed: ${quoted.join(' | ')}${more}`;
}

/**
 * What a reading names at its head, so that it cannot be read off one picture
 * and frozen beside another.
 *
 * **A reading and the picture beside it are two files, and two files can be
 * written at two different moments.** That is not a hypothetical: on 24 August
 * 2026 all 134 baseline readings were written sixteen commits after the pictures
 * they sit beside, so on every surface whose copy had moved inside those sixteen
 * commits the comparison read the new sentence against itself and reported the
 * pair as matching, with the old sentence still drawn in the picture. Four
 * surfaces were stale that way and the run printed "Nothing drifted".
 *
 * So a reading opens by naming the picture it was read off, and both readers
 * refuse a pair whose reading names anything else. The picture is named by the
 * digest of its own bytes rather than by a date or a commit, because those are
 * claims about when a file was written and this is a claim about which bytes
 * were on the screen when the words were read.
 */
const STAMP = 'picture sha256:';

/**
 * The head of a reading and the blank line under it.
 *
 * The blank line is what keeps the stamp out of the words: a reading is one line
 * per piece of copy and an empty line is never one of them, so the body starts
 * where the first blank line ends and no line of copy can be mistaken for a head
 * or a head for a line of copy.
 */
const STAMPED = new RegExp(`^${STAMP}([0-9a-f]{64})\\n\\n`);

/** A reading, and the picture it says it was read off. */
export interface Reading {
  /** The digest of the picture the words were read off. */
  readonly picture: string;
  /** The words themselves, one line per piece of copy. */
  readonly words: string;
}

/**
 * What a picture is named by, which is the digest of its own bytes.
 *
 * @param picture - The picture file's bytes.
 * @returns The digest, in lower-case hexadecimal.
 */
export function pictureNamedBy(picture: Uint8Array): string {
  return createHash('sha256').update(picture).digest('hex');
}

/**
 * Reads a frozen or fresh reading off the disk.
 *
 * @param path - Where it is.
 * @returns The reading, or null when there is none there or it names no picture.
 *   The two answer the same way on purpose: a reading written before this
 *   harness stamped one cannot say which picture it was read off, so it is no
 *   more use than an absent one and is taken again rather than trusted.
 */
export async function readReading(path: string): Promise<Reading | null> {
  let held = '';
  try {
    held = await readFile(path, 'utf8');
  } catch {
    return null;
  }
  const stamp = STAMPED.exec(held);
  if (stamp?.[1] === undefined) return null;
  return { picture: stamp[1], words: held.slice(stamp[0].length) };
}

/**
 * Writes a reading, naming the picture it was read off.
 *
 * The picture's bytes are read back off the disk rather than being carried here
 * from wherever it was drawn, so what the head names is what a later reader will
 * digest rather than what the writer believed it had written.
 *
 * @param path - Where the reading goes.
 * @param words - The reading.
 * @param picture - The bytes of the picture it was read off.
 */
export async function writeReading(
  path: string,
  words: string,
  picture: Uint8Array,
): Promise<void> {
  await writeFile(path, `${STAMP}${pictureNamedBy(picture)}\n\n${words}`, 'utf8');
}
