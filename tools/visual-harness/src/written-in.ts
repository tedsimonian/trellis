import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { REPO_ROOT } from '@trellis/config';
import ts from 'typescript';

import { recognisedOn, type AppRoute, type AppSurface, type RecognisedBy } from './surfaces.js';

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
 * in a comment as readily as in a label.
 *
 * So the catalogue names the one module each surface's readiness copy is written
 * in, and this asks that module alone. It asks it three ways narrower than the
 * union did: one file rather than thirteen, the copy that file declares rather
 * than its whole text, and a whole piece of that copy rather than anything
 * inside one.
 *
 * **What that catches is a line that moved and a line that died with its own
 * words. What it does not catch is a line another screen still needs**, and the
 * fault of 12 September 2026 is exactly that shape: `How many` was the label of
 * a counted field on the plant, written in `onboarding/copy.ts` because setting
 * up asks the same question, so `garden-plant` would have named that module, the
 * field went, `HOW_MANY` stayed behind for `onboarding-how-many`, and this check
 * would have passed it. The live instance in the catalogue is `READ_IT_ONCE`,
 * which recognises `city` and `onboarding-live` and is written in that same
 * module, so either screen could stop drawing it and the run would still start.
 * Closing that needs the claim bound to the screen that draws the line rather
 * than to the module that writes it, and this is not that.
 *
 * **This reads the working tree, so only the browser route is refused by it.**
 * A phone run photographs whatever build is installed on the handset, which is
 * a different artefact: a copy constant reworked on the branch would refuse a
 * run the phone would have completed, and an older build on the handset passes
 * this check and still spends its whole deadline. A device window is the
 * captain's own handset at a moment he chose, so a refusal that is not about the
 * phone costs something that is hard to repeat. The device claim stays in the
 * catalogue and stays under test, because `surfaces.test.ts` sweeps both routes
 * and a test is a statement about the checkout, which is the artefact it can
 * speak for.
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

/**
 * The name the parser files a module under, which nothing here reads.
 *
 * The source is handed over rather than opened by the parser, so this only has
 * to end in `.ts` for the module to be read as TypeScript.
 */
const PARSED_AS = 'a-module.ts';

/**
 * Every piece of copy a module writes, which is what it can be said to say.
 *
 * The string literals and nothing else, taken off the real TypeScript parser
 * rather than off a reader of this harness's own. Comments are dropped because
 * prose about a label is not the label: `garden/copy.ts` says "How many
 * characters stand in the field" in a doc comment, and a check reading the file
 * whole would let that sentence vouch for a field the screen no longer draws.
 * Identifiers are dropped for the same reason a fold of case is safe here and
 * not in the file at large: a constant called `TEMPERATURE` is not the word
 * `Temperature` on a row.
 *
 * A template is read as the pieces between its substitutions rather than whole,
 * so a line that only looks continuous because a slot was skipped over cannot
 * match. That is what lets a curated sentence such as the one a waiting plant
 * draws be recognised by the half in front of its first slot.
 *
 * @param source - The module's own text.
 * @returns Each literal, with the escapes a piece of copy carries resolved,
 *   which is what the parser hands back.
 */
export function linesWrittenIn(source: string): readonly string[] {
  const written: string[] = [];
  readTheCopy(
    ts.createSourceFile(PARSED_AS, source, ts.ScriptTarget.Latest, false, ts.ScriptKind.TS),
    written,
  );
  return written;
}

/**
 * The piece of copy a node is, where it is one.
 *
 * A template literal token is the text of one piece of a template: its head, one
 * of its middles, its tail, or the whole of a template with no substitution in
 * it at all.
 *
 * @param node - The node.
 * @returns Its text, or nothing where the node is not a literal.
 */
function copyIn(node: ts.Node): string | undefined {
  if (ts.isStringLiteral(node) || ts.isTemplateLiteralToken(node)) return node.text;
  return undefined;
}

/**
 * Walks a parsed module, collecting the copy it declares.
 *
 * @param node - The node to read, which starts as the module itself.
 * @param written - What has been collected, added to by this.
 */
function readTheCopy(node: ts.Node, written: string[]): void {
  const piece = copyIn(node);
  if (piece !== undefined) written.push(piece);
  ts.forEachChild(node, (child) => {
    readTheCopy(child, written);
  });
}

/**
 * A piece of copy and a line, folded so the two can be compared.
 *
 * Case, because a design system name comes back off the page as its own copy
 * while the label is drawn in capitals, and folding it is what lets a catalogue
 * state the copy. The ends, because a piece beside a template's slot carries the
 * space that separates it from the value.
 *
 * @param text - Either of them.
 * @returns It, folded.
 */
function folded(text: string): string {
  return text.trim().toLowerCase();
}

/**
 * Whether one piece of a module's copy is the whole of a line.
 *
 * The rule, and the reason it is the rule: a line looked for anywhere inside a
 * piece is vouched for by any longer literal that happens to hold the words, so
 * `what and how many` would stand in for the counting screen's `How many` after
 * that label had been deleted.
 *
 * @param pieces - The copy the module declares.
 * @param line - What the surface is recognised by.
 * @returns Whether one of them is it.
 */
function writtenWhole(pieces: readonly string[], line: string): boolean {
  const looked = folded(line);
  return pieces.some((piece) => folded(piece) === looked);
}

/**
 * Whether one piece of a module's copy holds a line inside it.
 *
 * The exception, for a surface that says it is recognised by part of a longer
 * sentence; `recognisedByPartOfALine` in `surfaces.ts` is where that is asked
 * for and argued for.
 *
 * @param pieces - The copy the module declares.
 * @param line - What the surface is recognised by.
 * @returns Whether one of them holds it.
 */
function holdsTheLine(pieces: readonly string[], line: string): boolean {
  const looked = folded(line);
  return pieces.some((piece) => folded(piece).includes(looked));
}

/**
 * Whether a module still writes the line a route waits on.
 *
 * @param pieces - The copy the module declares.
 * @param recognised - The line, and whether it is part of a piece or all of one.
 * @returns Whether it does.
 */
function saysTheLine(pieces: readonly string[], recognised: RecognisedBy): boolean {
  return recognised.partOfALine
    ? holdsTheLine(pieces, recognised.line)
    : writtenWhole(pieces, recognised.line);
}

/** The copy a module declares, or null where there is no such module. */
type CopyOf = (module: string) => readonly string[] | null;

/**
 * Reads and parses each module once, however many surfaces name it.
 *
 * Eleven modules carry every claim in the catalogue and three of them are named
 * by more than ten surfaces each, so a reader asked once per claim would open
 * and parse the largest of them sixteen times for one answer.
 *
 * @param read - How a module is read.
 * @returns A reader answering from what it has already parsed.
 */
function readEachModuleOnce(read: ReadModule): CopyOf {
  const parsed = new Map<string, readonly string[] | null>();
  return (module) => {
    const already = parsed.get(module);
    if (already !== undefined) return already;
    const source = read(module);
    const pieces = source === null ? null : linesWrittenIn(source);
    parsed.set(module, pieces);
    return pieces;
  };
}

/** How a failure names each route, which is the words a run is refused in. */
const ROUTE_NAMED: Readonly<Record<AppRoute, string>> = {
  web: 'The browser route',
  device: 'The device route',
};

/**
 * What is wrong with one claim a surface makes, where anything is.
 *
 * @param surface - The surface.
 * @param route - Which route the run is taking, since it is the one that waits.
 * @param recognised - The line it waits on, and where it says that is written.
 * @param copyOf - The copy a module declares.
 * @returns The complaint, or nothing where the module still writes the line.
 */
function complaintsAbout(
  surface: AppSurface,
  route: AppRoute,
  recognised: RecognisedBy,
  copyOf: CopyOf,
): readonly string[] {
  const pieces = copyOf(recognised.writtenIn);
  const line = JSON.stringify(recognised.line);
  if (pieces === null) {
    return [
      `${surface.name} says ${recognised.writtenIn} writes ${line}, and there is no such module.`,
    ];
  }
  if (saysTheLine(pieces, recognised)) return [];
  return [
    `${ROUTE_NAMED[route]} waits on ${line} to know ${surface.name} is on the screen, and ${recognised.writtenIn} does not write it. Either the line moved, and the surface has to name the module that writes it now, or the surface stopped drawing it, and it has to be recognised by a line the surface really draws.`,
  ];
}

/**
 * Every surface waiting on copy the module it names no longer writes.
 *
 * The route is asked for rather than swept, because the two routes wait on
 * different lines where a surface names one for a phone, and a run refused for a
 * line it never waits on stops work that was fine and teaches the next person to
 * route around the check. `surfaces.test.ts` is what sweeps both.
 *
 * @param surfaces - The surfaces a run will drive.
 * @param route - Which route it will drive them through.
 * @param read - How a module is read.
 * @returns One complaint per broken claim, naming the surface, the line and the
 *   module it expected. Empty where every surface's copy is still written where
 *   it says.
 */
export function waitingOnCopyNobodyWrites(
  surfaces: readonly AppSurface[],
  route: AppRoute,
  read: ReadModule = moduleOnDisk,
): readonly string[] {
  const copyOf = readEachModuleOnce(read);
  return surfaces.flatMap((surface) =>
    recognisedOn(surface, route).flatMap((recognised) =>
      complaintsAbout(surface, route, recognised, copyOf),
    ),
  );
}

/**
 * Refuses a browser run whose surfaces wait on copy nothing writes any more.
 *
 * Before the browser is started rather than after a wait has run out, because
 * the whole cost of this fault is that it is silent until a deadline has been
 * spent, and because a picture taken of a screen that never arrived is filed
 * under a name that says it did.
 *
 * It is the surfaces this run will drive rather than the whole catalogue: a run
 * of one surface is refused for that surface's own copy and not for somebody
 * else's. The whole catalogue is held by `surfaces.test.ts`, on both routes,
 * which runs in `pnpm test` and therefore on every pull request.
 *
 * **A phone run is never refused here**, and the route is taken rather than
 * assumed so that this is the one place that decides it. The browser bundles the
 * working tree, which is the artefact this reads; a phone draws whatever build
 * is installed on it, so the same reading would refuse a run the handset would
 * have completed and would pass one where the installed build is older than the
 * line. The module head argues that in full.
 *
 * @param surfaces - The surfaces the run will drive.
 * @param route - Which route it will drive them through.
 * @param read - How a module is read, which a case hands over.
 * @throws {Error} When a browser run waits on copy its module no longer writes.
 */
export function refuseCopyNobodyWrites(
  surfaces: readonly AppSurface[],
  route: AppRoute,
  read: ReadModule = moduleOnDisk,
): void {
  if (route === 'device') return;
  const broken = waitingOnCopyNobodyWrites(surfaces, route, read);
  if (broken.length === 0) return;
  throw new Error(
    `${broken.length === 1 ? 'A surface waits' : `${broken.length} surfaces wait`} on copy nothing writes any more, so the wait would run its whole deadline down and the picture would be of a screen that never arrived.\n${broken.map((one) => `  ${one}`).join('\n')}`,
  );
}
