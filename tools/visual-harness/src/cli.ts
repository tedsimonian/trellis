import { mkdir } from 'node:fs/promises';
import { isAbsolute, join } from 'node:path';
import process from 'node:process';

import { argument, REPO_ROOT } from '@trellis/config';

import { captureAppDevice } from './app-device.js';
import { APP_PORT, captureAppWeb } from './app-web.js';
import { cardSurfaces, captureCards, CARDS_PORT } from './cards.js';
import * as chrome from './chrome.js';
import {
  anythingDrifted,
  compare,
  missingCaptures,
  missingReferences,
  runCouldNotDoItsJob,
  type Comparison,
  type CompareRequest,
  type Reference,
} from './compare.js';
import { referencedCards, REFERENCE_KINDS, type ReferenceKind } from './coverage.js';
import { DRAWN_FRAME, frameFrom, isTheme, THEMES, type Frame, type Theme } from './device.js';
import { DIVERGENCES } from './divergences.js';
import { drivable, unreachableReason } from './flow.js';
import { PINNED_FACE_PORT } from './pinned-face.js';
import { printComparison } from './print.js';
import { capturePrototype, PROTOTYPE_PORT } from './prototype.js';
import { writeReport } from './report.js';
import {
  APP_ROUTES,
  APP_SURFACES,
  PROTOTYPE_SURFACES,
  selectSurfaces,
  type AppRoute,
  type AppSurface,
} from './surfaces.js';
import { refuseCopyNobodyDraws } from './written-in.js';

/**
 * `pnpm shots cards`, `pnpm shots app` and `pnpm shots compare`: two commands
 * that write PNGs of the same surfaces at the same size into one directory, and
 * one that reads them back and says by how much they differ.
 *
 * `pnpm shots proto` is the retired third capture command; see
 * `DEFAULT_PROTOTYPE_DIR` for why it is still here.
 *
 * Every flag is a long flag with a value, which is the shape every other command
 * in this repository takes.
 */

/**
 * Where the prototype was pulled to.
 *
 * **The path is stale and there is nothing to replace it with.** It names a home
 * directory on the box this work ran on before 20 August 2026, and both local
 * copies of the prototype were lost in that move. Nothing here can be pulled
 * again either: the prototype is four files in a Claude Design project and only
 * the firstmate reaches it.
 *
 * It is kept rather than removed because `pnpm shots:proto` is still the command
 * that takes those pictures, and a machine that gains a pull will want a default
 * rather than a path pasted into every run. `--proto-dir` overrides it.
 * `../prototype-archive` holds the last pictures it produced.
 */
const DEFAULT_PROTOTYPE_DIR = '/home/tedsi/workspace/firstmate/data/trellis-app-prototype/pulled';

/** Where pictures go when nothing says otherwise. Ignored by git; see the README. */
const DEFAULT_OUTPUT_DIR = 'shots';

/**
 * Where the frozen pictures are, which is the side a comparison judges against.
 *
 * A photograph of every app surface, taken deliberately and checked in. It is
 * refreshed by `pnpm shots baseline` and by nothing else: a comparison that took
 * this side itself would be a comparison that re-baselined away whatever it was
 * about to find.
 */
const DEFAULT_BASELINE_DIR = 'tools/visual-harness/baseline';

/** How the command explains itself. */
const USAGE = `
Usage:
  pnpm shots cards    [--surface <name,...>] [--theme light|dark] [--out <dir>] [--cards-port <n>] [--face-port <n>] [--list]
  pnpm shots proto    [--surface <name,...>] [--theme light|dark] [--out <dir>] [--proto-dir <dir>] [--proto-port <n>] [--face-port <n>] [--list]
  pnpm shots app      [--surface <name,...>] [--theme light|dark] [--out <dir>] [--frame <w>[x<h>],...] [--port <n>] [--face-port <n>] [--via web|device] [--serial <id>] [--list]
  pnpm shots compare  [--surface <name,...>] [--theme light|dark] [--out <dir>] [--width <n,...>] [--capture missing|all] [--reference cards|baseline] [--baseline <dir>] [--port <n>] [--cards-port <n>] [--face-port <n>] [--gate]
  pnpm shots baseline [--surface <name,...>] [--theme light|dark] [--baseline <dir>] [--port <n>] [--face-port <n>]

The two capture commands write <out>/<surface>.<theme>.<side>.png, in both
palettes unless --theme names one. --surface takes a comma separated list and
defaults to every surface the side has, and --via device defaults to every
surface a phone can be driven to.

Every browser capture writes a .txt of the same name beside each picture, holding
every word that screen was drawing when the shutter opened, one line per piece of
copy. A card's reading is scoped to the specimen, so it holds what that phone
drew and none of the design system's prose around it.
That is the half of a pair the pixels cannot answer for: a sentence swapped for
another sentence of about the same length moves no score far enough to fail. The
reading opens by naming the picture it was read off, so the two halves of one
capture cannot come apart afterwards; commit both or neither.

The two browser sides are captured at 412 by 812 at one pixel per CSS pixel, and
both are drawn in one pinned sans face served over --face-port, so that neither
side resolves a family name against whatever the capture machine has installed.
--frame photographs the app at other rectangles as well: 360,412,707,823x707
writes four sets, and every picture away from the drawn width carries it in its
name as surface@707.light.app.png. The height defaults to the drawn one, so a
rotated panel states both. The device side is captured at the phone's own size
and density, and writes device-frames.json beside the pictures saying what those
are.

compare judges every app surface against a reference half, at every width it
finds, and writes a contact sheet for each pair whose picture drifted and an
index.html beside them. A pair whose words differ has drifted whatever its
picture came to, and its changed lines are quoted rather than drawn. --capture
takes the pictures first: missing for the ones the output directory does not
hold, and all to retake every one of them whether it is there or not. A
comparison after a code change wants all, or a capture run of its own first.

--reference says which half, and the two are two questions rather than two
settings of one. cards is the default and is the design system's own drawings,
captured from the vendored copy in ../cards, so a green run means the app is
drawn as the card draws it. baseline is the frozen photograph of the app in
../baseline, so a green run means nothing has moved since that freeze and says
nothing at all about the design.

An app surface the cards have no counterpart for is reported as unreferenced,
with the reason it has none, rather than being dropped from the report or given
a reference it does not have. README.md carries that list and the register of
what was already wrong when the baseline pictures were frozen.

compare reports and does not gate. Drift is printed, drawn and counted, and does
not fail the command; --gate makes it fail. A run that could not do its job fails
either way, which is an unreadable register entry, a stale one, a pair whose
picture or words are missing, and a pair whose reading was not read off the
picture beside it.

baseline re-photographs the app into the checked-in baseline, which is what makes
every current rendering correct by definition. Read README.md before running it,
and commit every file it wrote rather than a subset: a reading and the picture it
names are one freeze.
tools/visual-harness/SURFACES.md names every surface.
`.trimStart();

/**
 * Reads `--surface a,b,c`.
 *
 * @returns The names asked for, empty when the flag was absent.
 */
function requestedSurfaces(): readonly string[] {
  const value = argument('surface');
  return value === undefined
    ? []
    : value
        .split(',')
        .map((name) => name.trim())
        .filter((name) => name.length > 0);
}

/**
 * Reads `--theme`.
 *
 * @returns The palettes to capture in.
 * @throws {Error} When the flag names something that is not a palette.
 */
function requestedThemes(): readonly Theme[] {
  const value = argument('theme');
  if (value === undefined) return THEMES;
  if (!isTheme(value)) throw new Error(`--theme takes ${THEMES.join(' or ')}, not ${value}.`);
  return [value];
}

/**
 * Reads a port flag, falling back to the side's own default.
 *
 * Two names rather than one, because `pnpm shots compare --capture` starts both
 * dev servers in one run and a single flag would hand them the same port.
 *
 * @param flag - Which flag to read.
 * @param fallback - The port this side uses when none is named.
 * @returns The port to use.
 * @throws {Error} When the flag is not a port number.
 */
function requestedPort(
  flag: 'port' | 'proto-port' | 'cards-port' | 'face-port',
  fallback: number,
): number {
  const value = argument(flag);
  if (value === undefined) return fallback;
  const port = Number(value);
  if (!Number.isInteger(port) || port <= 0) {
    throw new Error(`--${flag} takes a number, not ${value}.`);
  }
  return port;
}

/**
 * Reads `--out` and makes sure the directory exists.
 *
 * @returns The absolute directory pictures are written into.
 */
async function outputDirectory(): Promise<string> {
  return await madeDirectory(argument('out') ?? DEFAULT_OUTPUT_DIR);
}

/**
 * Resolves a directory against the repository and makes sure it is there.
 *
 * @param value - The path, absolute or relative to the repository root.
 * @returns The absolute path.
 */
async function madeDirectory(value: string): Promise<string> {
  const directory = isAbsolute(value) ? value : join(REPO_ROOT, value);
  await mkdir(directory, { recursive: true });
  return directory;
}

/**
 * Prints one side's catalogue.
 *
 * @param surfaces - The surfaces that side offers.
 * @param note - What else to say about each one, where a route has something to
 *   say. The device route names why it cannot reach a surface, which is the
 *   question a person reading this list on that route is asking.
 */
function listSurfaces<T extends { name: string; summary: string }>(
  surfaces: readonly T[],
  note?: (surface: T) => string,
): void {
  const width = Math.max(...surfaces.map((surface) => surface.name.length));
  for (const surface of surfaces) {
    const said = note === undefined ? '' : note(surface);
    process.stdout.write(`  ${surface.name.padEnd(width)}  ${surface.summary}${said}\n`);
  }
}

/**
 * Captures the prototype side.
 *
 * @param names - The surfaces to capture, defaulting to whatever `--surface` named.
 * @returns Every file that was written.
 */
async function runPrototype(
  names: readonly string[] = requestedSurfaces(),
): Promise<readonly string[]> {
  if (process.argv.includes('--list')) {
    listSurfaces([...PROTOTYPE_SURFACES]);
    return [];
  }
  return await capturePrototype({
    directory: argument('proto-dir') ?? DEFAULT_PROTOTYPE_DIR,
    surfaces: selectSurfaces(PROTOTYPE_SURFACES, names),
    themes: requestedThemes(),
    outputDirectory: await outputDirectory(),
    port: requestedPort('proto-port', PROTOTYPE_PORT),
    facePort: requestedPort('face-port', PINNED_FACE_PORT),
  });
}

/**
 * Captures the cards side, which is the design system's own drawing of a screen.
 *
 * Every catalogued surface the cards draw a specimen of, unless `--surface`
 * names some. A named surface the cards do not draw is simply not captured
 * rather than refused, because the same names run against the app side, where
 * every one of them is real.
 *
 * @param names - The surfaces to capture, defaulting to whatever `--surface` named.
 * @returns Every file that was written.
 */
async function runCards(
  names: readonly string[] = requestedSurfaces(),
): Promise<readonly string[]> {
  if (process.argv.includes('--list')) {
    listSurfaces([...cardSurfaces(referencedCards())]);
    return [];
  }
  const wanted = names.length === 0 ? referencedCards() : names;
  return await captureCards({
    surfaces: cardSurfaces(wanted),
    themes: requestedThemes(),
    outputDirectory: await outputDirectory(),
    port: requestedPort('cards-port', CARDS_PORT),
    facePort: requestedPort('face-port', PINNED_FACE_PORT),
  });
}

/**
 * Reads `--via`.
 *
 * @returns The route to take.
 * @throws {Error} When the flag names something that is not a route.
 */
function requestedRoute(): AppRoute {
  const value = argument('via') ?? APP_ROUTES[0];
  if (!(APP_ROUTES as readonly string[]).includes(value)) {
    throw new Error(`--via takes ${APP_ROUTES.join(' or ')}, not ${value}.`);
  }
  return value as AppRoute;
}

/**
 * The app surfaces a route offers when nothing names any.
 *
 * The whole catalogue on the browser, and on a phone the ones the app can
 * genuinely be put into, because the rest need a stand-in that only a browser
 * can reach. A run that named surfaces by hand still gets what it asked for and
 * is refused by name; see `refuseWhatCannotBeDriven` in `app-device.ts`.
 *
 * @param route - Which route the run is taking.
 * @returns The surfaces to capture when `--surface` was absent.
 */
function offeredBy(route: AppRoute): readonly AppSurface[] {
  return route === 'device' ? drivable(APP_SURFACES) : APP_SURFACES;
}

/**
 * One line about a surface a phone cannot be put into, for `--list`.
 *
 * @param surface - The surface.
 * @returns The note, or an empty string where the phone can reach it.
 */
function deviceNote(surface: AppSurface): string {
  const why = unreachableReason(surface);
  return why === null ? '' : `\n      Not on a phone: ${why}.`;
}

/**
 * Prints the app side's surfaces when `--list` was asked for.
 *
 * @param route - Which route was asked for, since the phone annotates the list.
 * @returns Whether it printed, which is whether the run is over.
 */
function listedApp(route: AppRoute): boolean {
  if (!process.argv.includes('--list')) return false;
  listSurfaces([...APP_SURFACES], route === 'device' ? deviceNote : undefined);
  return true;
}

/**
 * Which surfaces this run captures.
 *
 * @param route - Which route was asked for, since each offers a different set.
 * @param names - The surfaces asked for, empty when nothing named any.
 * @returns The surfaces, named or defaulted.
 */
function appSurfacesFor(route: AppRoute, names: readonly string[]): readonly AppSurface[] {
  return names.length === 0 ? offeredBy(route) : selectSurfaces(APP_SURFACES, names);
}

/**
 * Captures the app, through the browser or through the phone.
 *
 * @param names - The surfaces to capture, defaulting to whatever `--surface` named.
 * @param into - Where to write them, defaulting to the output directory. The
 *   baseline command passes the baseline directory, so that the frozen pictures
 *   are taken by the same code that takes the pictures they are compared with.
 * @returns Every file that was written.
 */
async function runApp(
  names: readonly string[] = requestedSurfaces(),
  into?: string,
): Promise<readonly string[]> {
  const route = requestedRoute();
  if (listedApp(route)) return [];
  refuseFrameOnDevice(route);

  const surfaces = appSurfacesFor(route, names);
  // Before the browser is started, because a surface waiting on copy nothing
  // draws any more does not fail: the wait runs its whole deadline down, or the
  // shutter opens late on a half-drawn screen and the picture is filed under the
  // name of the surface that never arrived. It asks both halves of the claim,
  // which are that the module still writes the line and that the screen the
  // surface names still reaches it. It reads the working tree, which is what a
  // browser run bundles and not what a phone has installed, so a phone run
  // passes through it untouched. See `written-in.ts`.
  refuseCopyNobodyDraws(surfaces, route);
  const themes = requestedThemes();
  const directory = into ?? (await outputDirectory());

  if (route === 'device') {
    return await captureAppDevice({
      surfaces,
      themes,
      outputDirectory: directory,
      serial: argument('serial'),
    });
  }
  return await captureAppWeb({
    surfaces,
    themes,
    frames: requestedFrames(),
    outputDirectory: directory,
    port: requestedPort('port', APP_PORT),
    facePort: requestedPort('face-port', PINNED_FACE_PORT),
  });
}

/**
 * Reads `--frame`, which is the rectangles the browser side photographs in.
 *
 * One frame unless the flag names more, and that one is the width the design
 * system draws. Both figures are taken rather than the width alone, because a
 * panel rotated is a different height too: the captain's unfolded phone is 707
 * by 823 stood up and 823 by 707 laid down, and a run that photographed the
 * second at the drawn height would be photographing a screen no phone has.
 *
 * The device route takes none of this. It photographs the panels a real handset
 * actually has, at their own size, so a frame asked for there is refused rather
 * than ignored.
 *
 * @returns The frames asked for.
 * @throws {Error} When the flag names something that is not a frame.
 */
function requestedFrames(): readonly Frame[] {
  const value = argument('frame');
  if (value === undefined) return [DRAWN_FRAME];
  return value.split(',').map(frameFrom);
}

/**
 * Stops a phone run being handed a rectangle it cannot take.
 *
 * @param route - Which app route was asked for.
 * @throws {Error} When a frame was asked for on the device route.
 */
function refuseFrameOnDevice(route: AppRoute): void {
  if (route !== 'device' || argument('frame') === undefined) return;
  throw new Error(
    '--frame is the browser side only. A phone is photographed at its own panels, which --via device discovers.',
  );
}

/**
 * Reads `--width`, which narrows a comparison to one or more widths.
 *
 * Empty means every width the output directory holds, which is what makes a
 * capture at a new width judged from the day it is taken rather than from the
 * day somebody remembers to name it here.
 *
 * @returns The widths asked for.
 * @throws {Error} When the flag names something that is not a width.
 */
function requestedWidths(): readonly number[] {
  const value = argument('width');
  if (value === undefined) return [];
  return value.split(',').map((each) => {
    const width = Number(each.trim());
    if (!Number.isInteger(width) || width <= 0) {
      throw new Error(`--width takes a number of pixels, not ${each}.`);
    }
    return width;
  });
}

/**
 * The flag that turns the comparison from a report into a gate.
 *
 * **Off by default, and that is a decision about the state of the product
 * rather than about the measure.** Every pair drifts today, so a comparison
 * that failed on drift would be a permanently red check on every pull request
 * in this repository, and a required check nobody can turn green blocks work
 * that has nothing to do with it. The full report is written and printed
 * either way; the exit code is the only thing this changes.
 *
 * Turning it back on is one word in
 * `.github/workflows/visual-comparison.yml`, and it is meant to be turned on:
 * the moment a surface is brought up to its drawing, gating is what stops it
 * drifting away again. Doing it per surface would need the register to carry a
 * fourth kind of entry, which is a design this branch deliberately does not
 * invent ahead of a reason.
 *
 * A run that could not do its job still fails whether or not this is passed;
 * see `runCouldNotDoItsJob`. Nothing here can make a skipped comparison pass.
 */
const GATING_FLAG = '--gate';

/**
 * Whether this run gates.
 *
 * @returns Whether drift should fail the command.
 */
function gating(): boolean {
  return process.argv.includes(GATING_FLAG);
}

/**
 * What `--capture` may ask for before a comparison.
 *
 * Only the app's own pictures, either way. The other side of a pair is the frozen
 * baseline, and a comparison that refreshed it would have nothing left to find.
 */
const CAPTURE_MODES = ['missing', 'all'] as const;

/**
 * Reads `--capture`.
 *
 * There is no mode that captures what is out of date, because nothing on the
 * disk can say that: the app's picture moves with the clock as well as with the
 * code, so a file newer than the source that drew it is no proof it is current.
 * `all` is the honest way to be sure.
 *
 * @returns What to capture first, or null when nothing was asked for.
 * @throws {Error} When the flag names something else.
 */
function requestedCapture(): (typeof CAPTURE_MODES)[number] | null {
  const value = argument('capture');
  if (value === undefined) return null;
  if (!(CAPTURE_MODES as readonly string[]).includes(value)) {
    throw new Error(`--capture takes ${CAPTURE_MODES.join(' or ')}, not ${value}.`);
  }
  return value as (typeof CAPTURE_MODES)[number];
}

/**
 * Reads `--reference`, which is what the app is judged against.
 *
 * The cards by default, because "does the app match what we designed" is the
 * question this comparison exists to answer. The frozen baseline is the other
 * question, which is whether anything moved since somebody last looked, and it
 * stays reachable by name.
 *
 * @returns Which half to judge against.
 * @throws {Error} When the flag names something that is not one.
 */
function requestedReferenceKind(): ReferenceKind {
  const value = argument('reference') ?? REFERENCE_KINDS[0];
  if (!(REFERENCE_KINDS as readonly string[]).includes(value)) {
    throw new Error(`--reference takes ${REFERENCE_KINDS.join(' or ')}, not ${value}.`);
  }
  return value as ReferenceKind;
}

/**
 * Where the reference side's pictures are.
 *
 * The cards are photographed into the output directory beside the app, because
 * the two carry different sides in their own names and so cannot be mistaken
 * for each other; the frozen baseline is a directory of its own that
 * `--baseline` moves.
 *
 * @param kind - Which half is being judged against.
 * @param directory - The output directory, which is where the cards land.
 * @returns The reference.
 */
async function referenceFor(kind: ReferenceKind, directory: string): Promise<Reference> {
  if (kind === 'cards') return { kind, directory };
  return { kind, directory: await madeDirectory(argument('baseline') ?? DEFAULT_BASELINE_DIR) };
}

/**
 * Takes the reference half, where this harness is the one that photographs it.
 *
 * The frozen baseline is never taken here, because it is a picture of an older
 * app rather than of anything a run can draw again; see `DEFAULT_BASELINE_DIR`.
 *
 * @param mode - What to capture.
 * @param request - What the comparison is about to read.
 */
async function captureTheReference(
  mode: (typeof CAPTURE_MODES)[number],
  request: CompareRequest,
): Promise<void> {
  if (request.reference.kind !== 'cards') return;
  if (mode === 'all') {
    await runCards();
    return;
  }
  const references = await missingReferences(request);
  if (references.length > 0) await runCards(references);
}

/**
 * Takes the app's own half.
 *
 * @param mode - What to capture.
 * @param request - What the comparison is about to read.
 */
async function captureTheApp(
  mode: (typeof CAPTURE_MODES)[number],
  request: CompareRequest,
): Promise<void> {
  if (mode === 'all') {
    await runApp();
    return;
  }
  const absent = await missingCaptures(request);
  if (absent.length > 0) await runApp(absent);
}

/**
 * Takes the pictures a comparison is about to read, where any were asked for.
 *
 * The reference first and the app after it, because the two halves each start a
 * server of their own and a run that took them the other way about would be
 * judging today's app against whichever cards happened to be on the disk.
 *
 * @param mode - What to capture, or null to capture nothing.
 * @param request - What the comparison is about to read.
 */
async function captureBeforeComparing(
  mode: (typeof CAPTURE_MODES)[number] | null,
  request: CompareRequest,
): Promise<void> {
  if (mode === null) return;
  await captureTheReference(mode, request);
  await captureTheApp(mode, request);
}

/**
 * Whether a comparison should fail the command that ran it.
 *
 * Two questions, and keeping them apart is the whole of the switch. A run that
 * could not do its job fails always, because that is the instrument or the work
 * rather than the app. Drift fails only where the run was asked to gate.
 *
 * @param comparison - The run.
 * @param gate - Whether drift fails this run.
 * @returns Whether to exit non-zero.
 */
function shouldFail(comparison: Comparison, gate: boolean): boolean {
  return runCouldNotDoItsJob(comparison) || (gate && anythingDrifted(comparison));
}

/**
 * Reads the pictures back and says by how much the two sides differ.
 *
 * @returns Nothing to report: the comparison prints its own account.
 */
async function runCompare(): Promise<readonly string[]> {
  const gate = gating();
  const directory = await outputDirectory();
  const request: CompareRequest = {
    directory,
    reference: await referenceFor(requestedReferenceKind(), directory),
    surfaces: requestedSurfaces(),
    themes: requestedThemes(),
    widths: requestedWidths(),
    register: DIVERGENCES,
  };
  await captureBeforeComparing(requestedCapture(), request);
  const comparison = await compare(request);
  printComparison(comparison, await writeReport(directory, comparison, gate), gate);
  if (shouldFail(comparison, gate)) process.exitCode = 1;
  return [];
}

/**
 * Re-photographs the app into the checked-in baseline.
 *
 * This is the command that makes every current rendering correct by definition,
 * so it is the one to think before running. It writes the same file names a
 * capture writes, into the baseline directory rather than the output one, which
 * is what lets a comparison read one of each and lay them over each other.
 *
 * Every surface unless `--surface` names some, because a baseline holding half
 * the app is a comparison that skips half the app.
 *
 * @returns Every file it wrote.
 */
async function runBaseline(): Promise<readonly string[]> {
  refuseAFrozenPictureTheComparisonCannotRead();
  const directory = await madeDirectory(argument('baseline') ?? DEFAULT_BASELINE_DIR);
  return await runApp(undefined, directory);
}

/**
 * Stops the baseline being filled with pictures no comparison will ever open.
 *
 * A comparison reads one file name out of two directories, at the widths the
 * output directory holds. A phone picture carries the panel's width and density
 * in its name and a framed capture carries its width after an `@`, so either one
 * lands in the baseline under a name the fresh side will never be written under.
 * It would sit there looking like coverage and be read by nothing.
 *
 * @throws {Error} When the run asked for a phone or another rectangle.
 */
function refuseAFrozenPictureTheComparisonCannotRead(): void {
  if (requestedRoute() !== 'web') {
    throw new Error(
      'The baseline is the browser side only. A phone picture is taken at the panel own width and density, so there is no fresh picture of the same name to lay it over.',
    );
  }
  if (argument('frame') !== undefined) {
    throw new Error(
      'The baseline holds the drawn width and nothing else, so --frame has nothing to freeze. Capture another rectangle with pnpm shots app and judge it with pnpm shots compare --width.',
    );
  }
}

/**
 * Prints what a run wrote.
 *
 * @param written - Every file, in the order it was written.
 */
function report(written: readonly string[]): void {
  for (const file of written) process.stdout.write(`${file}\n`);
  if (written.length > 0) process.stdout.write(`${String(written.length)} pictures.\n`);
}

/** The five things a run can be asked to do. */
const SIDES = ['cards', 'proto', 'app', 'compare', 'baseline'] as const;

/**
 * Reads the one positional argument.
 *
 * @returns Which side was named, or null when it was neither.
 */
function requestedSide(): (typeof SIDES)[number] | null {
  const side = process.argv[2] ?? '';
  return (SIDES as readonly string[]).includes(side) ? (side as (typeof SIDES)[number]) : null;
}

/**
 * A failure, in the sentence the person who ran this has to act on.
 *
 * A run that fails prints what went wrong and nothing else. Until 2026-08-12 it
 * printed a Node stack trace with the real complaint buried in a quoted field of
 * it, and the reader's first job was to find the one line that said anything.
 * Everything this harness throws is already written to be read, and the browser
 * puts its own complaint on the output of the command that failed.
 *
 * @param failure - Whatever the run threw.
 * @returns What to print.
 */
function explain(failure: unknown): string {
  const said = failure instanceof Error ? failure.message : String(failure);
  const printed = chrome.commandOutput(failure).trim();
  return printed.length === 0 ? said : `${said}\n${printed}`;
}

/**
 * Closes the browser this run opened.
 *
 * The browser is this harness's, not the person's, so it is always closed again
 * whether the run finished or failed. A listing never opened one.
 */
async function closeTheBrowser(): Promise<void> {
  if (process.argv.includes('--list')) return;
  if (requestedSide() === 'compare' && argument('capture') === undefined) return;
  await chrome.stop();
}

/**
 * What each side runs, one entry per side.
 *
 * A total record rather than a run of comparisons, so a sixth side added to
 * `SIDES` fails to compile until it has a runner, where a chain of `if`s would
 * have handed it whichever one the last line happened to return.
 */
const RUNNERS: Readonly<Record<(typeof SIDES)[number], () => Promise<readonly string[]>>> = {
  cards: runCards,
  proto: runPrototype,
  app: runApp,
  compare: runCompare,
  baseline: runBaseline,
};

/**
 * Runs whichever of the five was named.
 *
 * @param side - Which one.
 * @returns Every file it wrote, for the run to report.
 */
async function runSide(side: (typeof SIDES)[number]): Promise<readonly string[]> {
  return await RUNNERS[side]();
}

/** Runs whichever side was named. */
async function main(): Promise<void> {
  const side = requestedSide();
  if (side === null) {
    process.stdout.write(USAGE);
    process.exitCode = 1;
    return;
  }

  try {
    report(await runSide(side));
  } catch (failure) {
    process.stderr.write(`${explain(failure)}\n`);
    process.exitCode = 1;
  } finally {
    await closeTheBrowser();
  }
}

await main();
