import { recognisedOn, type AppRoute, type AppSurface, type RecognisedBy } from './surfaces.js';
import {
  bindingNamed,
  bindingsWriting,
  copyByBinding,
  linesWrittenIn,
  moduleOnDisk,
  folded,
  whatEachScreenReaches,
  type ReachedFrom,
  type ReadModule,
} from './what-the-screen-reaches.js';

/**
 * Whether the screen a surface names still draws the line the harness waits on.
 *
 * The harness decides a screen is ready by waiting for a line it expects that
 * screen to draw. A line the app stopped drawing fails nothing: the wait runs
 * its whole deadline down and the run then blames the bundler, or worse, the
 * shutter opens late on a half-drawn screen and the picture that comes out looks
 * exactly like evidence. There is no emulator on this machine, so that picture
 * is the only thing anybody judges the app from, and every judgement made from
 * it is wrong in a way nobody can see.
 *
 * **Two checks that have to pass together, because each closes what the other
 * leaves open.**
 *
 * The first is the module. The catalogue names the one module a surface's line
 * is written in, and this asks that module alone, for a whole piece of the copy
 * it declares rather than anything inside one. The check before it looked for
 * the line anywhere in a union of thirteen files, so a line that had died on the
 * surface drawing it stayed alive as long as any of those files still held the
 * words, in a comment as readily as in a label.
 *
 * The second is the screen, and it is what this module was rewritten for.
 * Naming the module does not bind the line to the screen that draws it, because
 * a copy module is shared: `READ_IT_ONCE` is claimed by `city` and by
 * `onboarding-live` out of `onboarding/copy.ts`, so under the module check alone
 * City could stop drawing it entirely and the run would still start. The fault
 * of 12 September 2026 was the same shape, with `How many` written once in that
 * module and drawn by a counted field on the plant and by the counting screen
 * setting up: the field went, the constant stayed for the other screen, and the
 * module check would have passed it. So every surface names the binding that
 * draws its line, this walks the app's own import graph from there, and the
 * declaration that writes the line has to be one that screen can reach.
 * `what-the-screen-reaches.ts` is the walk and says how it reads the bundle.
 *
 * **What it catches is a line that moved to another screen, a line that moved
 * to another module, and a line that died with its own words.** What no static
 * read can catch is a line the screen assembles at run time or reads back off
 * the device, and those are declared: `statedRatherThanDrawn` names the test
 * that proves each of them, the check reads that test, and a surface claiming
 * the exception while the screen really does reach the line is refused.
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

export { linesWrittenIn, moduleOnDisk, type ReadModule } from './what-the-screen-reaches.js';

/** A module as this check reads it: its own text, and the copy each declaration writes. */
interface ModuleAsRead {
  /** The module's own text. */
  readonly source: string;
  /** The copy each of its top-level declarations writes, by the name it is declared under. */
  readonly copy: ReadonlyMap<string, readonly string[]>;
}

/** A module, or null where there is no such module. */
type ModuleOf = (module: string) => ModuleAsRead | null;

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
function readEachModuleOnce(read: ReadModule): ModuleOf {
  const parsed = new Map<string, ModuleAsRead | null>();
  return (module) => {
    const already = parsed.get(module);
    if (already !== undefined) return already;
    const source = read(module);
    const asRead = source === null ? null : { source, copy: copyByBinding(source) };
    parsed.set(module, asRead);
    return asRead;
  };
}

/** How a failure names each route, which is the words a run is refused in. */
const ROUTE_NAMED: Readonly<Record<AppRoute, string>> = {
  web: 'The browser route',
  device: 'The device route',
};

/**
 * How a failure opens, which is the line and the surface it is about.
 *
 * @param surface - The surface.
 * @param route - Which route the run is taking, since it is the one that waits.
 * @param line - The line, as the catalogue states it.
 * @returns The opening of every complaint about that claim.
 */
function waitingOn(surface: AppSurface, route: AppRoute, line: string): string {
  return `${ROUTE_NAMED[route]} waits on ${JSON.stringify(line)} to know ${surface.name} is on the screen`;
}

/**
 * Whether the copy a module declares holds a line anywhere in one piece.
 *
 * Only asked to tell two failures apart: a module that has stopped writing the
 * line at all, and one that writes it somewhere no declaration can be named
 * for, which is a line inside a statement rather than inside a constant.
 *
 * @param copy - The copy each of that module's declarations writes.
 * @param recognised - The line, and whether it is part of a piece or all of one.
 * @returns Whether the module says it at all.
 */
function saysTheLineSomewhere(
  copy: ReadonlyMap<string, readonly string[]>,
  recognised: RecognisedBy,
): boolean {
  return bindingsWriting(copy, recognised.line, recognised.partOfALine).length > 0;
}

/**
 * What is wrong with the module half of one claim, where anything is.
 *
 * @param surface - The surface.
 * @param route - Which route the run is taking.
 * @param recognised - The line it waits on, and where it says that is written.
 * @param moduleOf - How a module is read.
 * @returns The complaint, or nothing where the module still writes the line.
 */
function moduleComplaint(
  surface: AppSurface,
  route: AppRoute,
  recognised: RecognisedBy,
  moduleOf: ModuleOf,
): string | null {
  const asRead = moduleOf(recognised.writtenIn);
  const line = JSON.stringify(recognised.line);
  if (asRead === null) {
    return `${surface.name} says ${recognised.writtenIn} writes ${line}, and there is no such module.`;
  }
  if (saysTheLineSomewhere(asRead.copy, recognised)) return null;
  if (writesItSomewhere(asRead.source, recognised)) {
    return `${waitingOn(surface, route, recognised.line)}, and ${recognised.writtenIn} writes it outside any declaration that can be named, so nothing can say which screen draws it. Give the line a constant of its own.`;
  }
  return `${waitingOn(surface, route, recognised.line)}, and ${recognised.writtenIn} does not write it. Either the line moved, and the surface has to name the module that writes it now, or the surface stopped drawing it, and it has to be recognised by a line the surface really draws.`;
}

/**
 * Whether a module writes a line anywhere at all, inside a declaration or not.
 *
 * @param source - The module's own text.
 * @param recognised - The line, and whether it is part of a piece or all of one.
 * @returns Whether the module says it.
 */
function writesItSomewhere(source: string, recognised: RecognisedBy): boolean {
  const looked = folded(recognised.line);
  return linesWrittenIn(source).some((piece) =>
    recognised.partOfALine ? folded(piece).includes(looked) : folded(piece) === looked,
  );
}

/**
 * What is wrong with the screen half of one claim, where anything is.
 *
 * Asked only where the module half passed, because a line no module writes has
 * no declaration for a screen to reach and saying so twice would say nothing
 * twice.
 *
 * @param surface - The surface.
 * @param route - Which route the run is taking.
 * @param recognised - The line it waits on, and where it says that is written.
 * @param moduleOf - How a module is read.
 * @param reaches - What each binding of the app reaches.
 * @returns The complaint, or nothing where the screen still draws the line.
 */
function screenComplaint(
  surface: AppSurface,
  route: AppRoute,
  recognised: RecognisedBy,
  moduleOf: ModuleOf,
  reaches: ReachedFrom,
): string | null {
  const asRead = moduleOf(recognised.writtenIn);
  if (asRead === null) return null;
  const writing = bindingsWriting(asRead.copy, recognised.line, recognised.partOfALine);
  if (writing.length === 0) return null;
  const reached = reaches(surface.drawnBy);
  const drawn = writing.filter((name) =>
    reached.has(bindingNamed({ module: recognised.writtenIn, name })),
  );
  const written = writing.map((name) => bindingNamed({ module: recognised.writtenIn, name }));
  if (surface.statedRatherThanDrawn === undefined) {
    if (drawn.length > 0) return null;
    return `${waitingOn(surface, route, recognised.line)}, and ${bindingNamed(surface.drawnBy)} does not reach ${written.join(' or ')}, which is where that line is written. Either another screen draws it now, and this surface has to name that one, or this screen stopped drawing it. A line no screen can reach because it is assembled at run time says so with statedRatherThanDrawn.`;
  }
  if (drawn.length > 0) {
    return `${surface.name} says ${JSON.stringify(recognised.line)} is stated rather than drawn, and ${bindingNamed(surface.drawnBy)} reaches ${drawn.map((name) => bindingNamed({ module: recognised.writtenIn, name })).join(' and ')}, which writes it. Take statedRatherThanDrawn off and let the line be bound to the screen.`;
  }
  return proofComplaint(surface, recognised, surface.statedRatherThanDrawn, writing, moduleOf);
}

/**
 * What is wrong with the proof a stated line stands on, where anything is.
 *
 * @param surface - The surface.
 * @param recognised - The line it waits on.
 * @param provenBy - The test it says proves the line.
 * @param writing - The declarations that write the line.
 * @param moduleOf - How a module is read, which reads the test too.
 * @returns The complaint, or nothing where the test still names the declaration.
 */
function proofComplaint(
  surface: AppSurface,
  recognised: RecognisedBy,
  provenBy: string,
  writing: readonly string[],
  moduleOf: ModuleOf,
): string | null {
  const asRead = moduleOf(provenBy);
  if (asRead === null) {
    return `${surface.name} says ${JSON.stringify(recognised.line)} is proven by ${provenBy}, and there is no such module.`;
  }
  const named = namesMentioned(asRead.source);
  if (writing.some((name) => named.has(name))) return null;
  return `${surface.name} says ${JSON.stringify(recognised.line)} is proven by ${provenBy}, and that module never names ${writing.join(' or ')}, which is what writes the line. Name the test that really holds it.`;
}

/** Every word a module writes that could be a name, which is what a test naming one shows. */
const A_NAME = /[A-Za-z_$][A-Za-z0-9_$]*/gu;

/**
 * The names a module mentions, read as words rather than parsed.
 *
 * The question a proof is held to is whether the test names the declaration it
 * proves, and a word is enough to answer it: a test that has stopped mentioning
 * the constant is not proving it, however the mention is written.
 *
 * @param source - The module's own text.
 * @returns Every word in it that is shaped like a name.
 */
function namesMentioned(source: string): ReadonlySet<string> {
  return new Set(source.match(A_NAME) ?? []);
}

/**
 * What is wrong with one claim a surface makes, where anything is.
 *
 * @param surface - The surface.
 * @param route - Which route the run is taking, since it is the one that waits.
 * @param recognised - The line it waits on, and where it says that is written.
 * @param moduleOf - How a module is read.
 * @param reaches - What each binding of the app reaches.
 * @returns The complaints, which is at most one about the module and one about
 *   the screen.
 */
function complaintsAbout(
  surface: AppSurface,
  route: AppRoute,
  recognised: RecognisedBy,
  moduleOf: ModuleOf,
  reaches: ReachedFrom,
): readonly string[] {
  return [
    moduleComplaint(surface, route, recognised, moduleOf),
    screenComplaint(surface, route, recognised, moduleOf, reaches),
  ].filter((complaint): complaint is string => complaint !== null);
}

/**
 * Every surface waiting on copy the screen it names no longer draws.
 *
 * The route is asked for rather than swept, because the two routes wait on
 * different lines where a surface names one for a phone, and a run refused for a
 * line it never waits on stops work that was fine and teaches the next person to
 * route around the check. `surfaces.test.ts` is what sweeps both.
 *
 * @param surfaces - The surfaces a run will drive.
 * @param route - Which route it will drive them through.
 * @param read - How a module is read.
 * @returns One complaint per broken claim, naming the surface, the line, the
 *   module it expected and the screen it expected to reach it from. Empty where
 *   every surface's copy is still written where it says and still drawn by the
 *   screen it names.
 */
export function waitingOnCopyNobodyDraws(
  surfaces: readonly AppSurface[],
  route: AppRoute,
  read: ReadModule = moduleOnDisk,
): readonly string[] {
  const moduleOf = readEachModuleOnce(read);
  const reaches = whatEachScreenReaches(read);
  return surfaces.flatMap((surface) =>
    recognisedOn(surface, route).flatMap((recognised) =>
      complaintsAbout(surface, route, recognised, moduleOf, reaches),
    ),
  );
}

/**
 * Refuses a browser run whose surfaces wait on copy nothing draws any more.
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
 * @throws {Error} When a browser run waits on copy its screen no longer draws.
 */
export function refuseCopyNobodyDraws(
  surfaces: readonly AppSurface[],
  route: AppRoute,
  read: ReadModule = moduleOnDisk,
): void {
  if (route === 'device') return;
  const broken = waitingOnCopyNobodyDraws(surfaces, route, read);
  if (broken.length === 0) return;
  throw new Error(
    `${broken.length === 1 ? 'A surface waits' : `${broken.length} surfaces wait`} on copy nothing draws any more, so the wait would run its whole deadline down and the picture would be of a screen that never arrived.\n${broken.map((one) => `  ${one}`).join('\n')}`,
  );
}
