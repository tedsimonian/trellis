import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { REPO_ROOT } from '@trellis/config';

import { missingFrom } from './ready.js';
import { drawnSentencesOf, type AppSurface } from './surfaces.js';

/**
 * Whether the module a surface says writes its readiness copy still writes it.
 *
 * The harness decides a screen is ready by waiting for a line it expects that
 * screen to draw. A line the app stopped drawing fails nothing: the wait runs
 * its whole deadline down and the run then blames the bundler, or worse, the
 * shutter opens late on a half-drawn screen and the picture that comes out looks
 * exactly like evidence. There is no emulator on this machine, so that picture
 * is the only thing anybody judges the app from, and every judgement made from
 * it is wrong in a way nobody can see.
 *
 * **The check this replaces asked the wrong question.** It looked for the line
 * anywhere in a union of thirteen files, so a line that had died on the surface
 * that drew it stayed alive as long as any of those files still held the words,
 * in a comment as readily as in a label. `How many` was the label of a counted
 * field on the plant, written in `onboarding/copy.ts` because setting up asks
 * the same question; the field went and the words did not, so nothing failed.
 *
 * So the catalogue names the one module each surface's readiness copy is written
 * in, and this asks that module alone. A line that moved fails, a line that died
 * fails, and a line still exported by some module that draws a different screen
 * proves nothing about this one.
 */

/**
 * How a module is read, so a case can hand over a module rather than write one
 * to disk.
 *
 * @param path - The module, relative to the repository root.
 * @returns Its source, or null where there is no such file.
 */
export type ReadModule = (path: string) => string | null;

/** Reads a module off the working tree, which is what a real run asks. */
export const moduleOnDisk: ReadModule = (path) => {
  try {
    return readFileSync(join(REPO_ROOT, path), 'utf8');
  } catch {
    return null;
  }
};

/** What a walk of a module is in the middle of reading. */
type Reading = 'code' | 'line comment' | 'block comment' | "'" | '"' | '`';

/** The escapes worth resolving, which are the ones copy is written with. */
const ESCAPED: Readonly<Record<string, string>> = { n: '\n', t: '\t', r: '\r' };

/**
 * What a character before a `/` says about whether the `/` opens a regular
 * expression rather than dividing.
 *
 * A regular expression may hold a quote, so a walk that took one for division
 * would read the rest of the module as a string and vouch for whatever followed.
 * There is no way to tell the two apart without parsing the whole grammar, and
 * this is the same last-token heuristic every lightweight reader uses: after a
 * value a `/` divides, and after an operator or a bracket it opens a pattern.
 */
const BEFORE_A_PATTERN = new Set('(,=:[!&|?{};+-*%^~<>'.split(''));

/**
 * The words a `/` after one opens a regular expression rather than dividing.
 *
 * The character before `return /x/` is a letter, so the rule above would read it
 * as division and then take a quote inside the pattern for the start of a
 * string, which would carry the walk through the rest of the module. A keyword
 * is never a value, so a `/` after one cannot be dividing anything.
 */
const KEYWORD_BEFORE_A_PATTERN = new Set([
  'return',
  'typeof',
  'instanceof',
  'case',
  'in',
  'of',
  'do',
  'else',
  'yield',
  'await',
  'new',
  'delete',
  'void',
]);

/**
 * Every piece of copy a module writes, which is what it can be said to say.
 *
 * The string literals and nothing else. Comments are dropped because prose about
 * a label is not the label: `garden/copy.ts` says "How many characters stand in
 * the field" in a doc comment, and a check reading the file whole would let that
 * sentence vouch for a field the screen no longer draws. Identifiers are dropped
 * for the same reason a fold of case is safe here and not in the file at large: a
 * constant called `TEMPERATURE` is not the word `Temperature` on a row.
 *
 * A template is read as the pieces between its substitutions rather than whole,
 * so a line that only looks continuous because a slot was skipped over cannot
 * match. That is what lets a curated sentence such as the one a waiting plant
 * draws be recognised by the half in front of its first slot.
 *
 * @param source - The module's own text.
 * @returns Each literal, with the escapes a piece of copy carries resolved.
 */
export function linesWrittenIn(source: string): readonly string[] {
  const written: string[] = [];
  let reading: Reading = 'code';
  let piece = '';
  // How many `${` a template is inside, so the walk knows which `}` ends one.
  const templates: number[] = [];
  let lastMeaningful = '';
  let lastWord = '';

  for (let at = 0; at < source.length; at += 1) {
    const here = source[at] ?? '';
    const next = source[at + 1] ?? '';

    if (reading === 'line comment') {
      if (here === '\n') reading = 'code';
      continue;
    }
    if (reading === 'block comment') {
      if (here === '*' && next === '/') {
        reading = 'code';
        at += 1;
      }
      continue;
    }
    if (reading !== 'code') {
      if (here === '\\') {
        const escaped = source[at + 1] ?? '';
        piece += ESCAPED[escaped] ?? escaped;
        at += 1;
        continue;
      }
      if (here === reading) {
        written.push(piece);
        piece = '';
        reading = 'code';
        lastMeaningful = here;
        lastWord = '';
        continue;
      }
      if (reading === '`' && here === '$' && next === '{') {
        // A substitution ends the piece in front of it and the walk goes back to
        // reading code until its own brace closes.
        written.push(piece);
        piece = '';
        reading = 'code';
        templates.push(0);
        at += 1;
        continue;
      }
      piece += here;
      continue;
    }

    if (here === '/' && next === '/') {
      reading = 'line comment';
      at += 1;
      continue;
    }
    if (here === '/' && next === '*') {
      reading = 'block comment';
      at += 1;
      continue;
    }
    const opensAPattern =
      lastMeaningful === '' ||
      BEFORE_A_PATTERN.has(lastMeaningful) ||
      KEYWORD_BEFORE_A_PATTERN.has(lastWord);
    if (here === '/' && next !== '=' && opensAPattern) {
      // A regular expression, walked to its end so that a quote inside it is not
      // read as opening a string.
      at = endOfPattern(source, at);
      lastMeaningful = '/';
      lastWord = '';
      continue;
    }
    if (here === "'" || here === '"' || here === '`') {
      reading = here;
      continue;
    }
    const depth = templates.at(-1);
    if (depth !== undefined) {
      if (here === '{') templates[templates.length - 1] = depth + 1;
      else if (here === '}') {
        if (depth === 0) {
          templates.pop();
          reading = '`';
          continue;
        }
        templates[templates.length - 1] = depth - 1;
      }
    }
    if (/[\w$]/u.test(here)) lastWord += here;
    else if (!/\s/u.test(here)) lastWord = '';
    if (!/\s/u.test(here)) lastMeaningful = here;
  }

  if (piece !== '') written.push(piece);
  return written;
}

/**
 * Where a regular expression that opens at this `/` ends.
 *
 * @param source - The module's own text.
 * @param opened - Where the `/` is.
 * @returns The index of the closing `/`, or the last character where the pattern
 *   never closes.
 */
function endOfPattern(source: string, opened: number): number {
  let inClass = false;
  for (let at = opened + 1; at < source.length; at += 1) {
    const here = source[at];
    if (here === '\\') {
      at += 1;
      continue;
    }
    if (here === '\n') return at;
    if (here === '[') inClass = true;
    else if (here === ']') inClass = false;
    else if (here === '/' && !inClass) return at;
  }
  return source.length - 1;
}

/**
 * Whether a module writes a line a surface is recognised by.
 *
 * A line is looked for inside one piece of copy rather than across the module,
 * because copy joined end to end would say things no screen ever draws.
 *
 * `missingFrom` is what asks, so that the words a module is said to write and
 * the words a page is said to be drawing are one question folded one way. A
 * design system name comes back off the page as its own copy while the label is
 * drawn in capitals, and folding case is what lets a catalogue state the copy.
 *
 * @param source - The module's own text.
 * @param line - What the surface is recognised by.
 * @returns Whether one piece of its copy says it.
 */
export function writesTheLine(source: string, line: string): boolean {
  return linesWrittenIn(source).some((piece) => missingFrom([line], piece).length === 0);
}

/** One surface's readiness line, and the module it says writes it. */
interface Claim {
  /** Which route waits on it, in the words a failure names it by. */
  readonly route: 'the browser route' | 'the device route';
  /** The line itself. */
  readonly line: string;
  /** The module, relative to the repository root. */
  readonly module: string;
}

/**
 * Every claim a surface makes about where its readiness copy is written.
 *
 * Both routes, because both wait: the browser route waits on `drawnWhen` and the
 * device route on `drawnWhenOnDevice` where a surface names one, and a line that
 * died costs each of them the same whole run.
 *
 * @param surface - The surface.
 * @returns Its claims, which is one per line it is recognised by.
 */
function claimsOf(surface: AppSurface): readonly Claim[] {
  const browser = drawnSentencesOf(surface.drawnWhen).map((line): Claim => ({
    route: 'the browser route',
    line,
    module: surface.writtenIn,
  }));
  const onDevice = surface.drawnWhenOnDevice;
  if (onDevice === undefined) return browser;
  return [
    ...browser,
    { route: 'the device route', line: onDevice.line, module: onDevice.writtenIn },
  ];
}

/**
 * Every surface waiting on copy the module it names no longer writes.
 *
 * @param surfaces - The surfaces a run will drive.
 * @param read - How a module is read.
 * @returns One complaint per broken claim, naming the surface, the line and the
 *   module it expected. Empty where every surface's copy is still written where
 *   it says.
 */
export function waitingOnCopyNobodyWrites(
  surfaces: readonly AppSurface[],
  read: ReadModule,
): readonly string[] {
  return surfaces.flatMap((surface) =>
    claimsOf(surface).flatMap((claim) => {
      const source = read(claim.module);
      if (source === null) {
        return [
          `${surface.name} says ${claim.module} writes ${JSON.stringify(claim.line)}, and there is no such module.`,
        ];
      }
      if (writesTheLine(source, claim.line)) return [];
      return [
        `${surface.name} is what ${claim.route} waits on ${JSON.stringify(claim.line)} for, and ${claim.module} does not write it. Either the line moved, and the surface has to name the module that writes it now, or the surface stopped drawing it, and it has to be recognised by a line the surface really draws.`,
      ];
    }),
  );
}

/**
 * Refuses a run whose surfaces wait on copy nothing writes any more.
 *
 * Before the browser is started rather than after a wait has run out, because
 * the whole cost of this fault is that it is silent until a deadline has been
 * spent, and because a picture taken of a screen that never arrived is filed
 * under a name that says it did.
 *
 * It is the surfaces this run will drive rather than the whole catalogue: a run
 * of one surface is refused for that surface's own copy and not for somebody
 * else's. The whole catalogue is held by `surfaces.test.ts`, which runs in
 * `pnpm test` and therefore on every pull request.
 *
 * @param surfaces - The surfaces the run will drive.
 * @param read - How a module is read, which a case hands over.
 * @throws {Error} When any of them waits on copy its module no longer writes.
 */
export function refuseCopyNobodyWrites(
  surfaces: readonly AppSurface[],
  read: ReadModule = moduleOnDisk,
): void {
  const broken = waitingOnCopyNobodyWrites(surfaces, read);
  if (broken.length === 0) return;
  throw new Error(
    `${broken.length === 1 ? 'A surface waits' : `${broken.length} surfaces wait`} on copy nothing writes any more, so the wait would run its whole deadline down and the picture would be of a screen that never arrived.\n${broken.map((one) => `  ${one}`).join('\n')}`,
  );
}
