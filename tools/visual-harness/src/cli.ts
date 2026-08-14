import { mkdir } from 'node:fs/promises';
import { isAbsolute, join } from 'node:path';
import process from 'node:process';

import { argument, REPO_ROOT } from '@trellis/config';

import { captureAppDevice } from './app-device.js';
import { APP_PORT, captureAppWeb } from './app-web.js';
import * as chrome from './chrome.js';
import { isTheme, THEMES, type Theme } from './device.js';
import { drivable, unreachableReason } from './flow.js';
import { capturePrototype, PROTOTYPE_PORT } from './prototype.js';
import { APP_SURFACES, PROTOTYPE_SURFACES, selectSurfaces, type AppSurface } from './surfaces.js';

/**
 * `pnpm shots proto` and `pnpm shots app`: one command a side, each writing PNGs
 * of the same surfaces at the same size into the same directory.
 *
 * Every flag is a long flag with a value, which is the shape every other command
 * in this repository takes.
 */

/**
 * Where the prototype was pulled to on this machine.
 *
 * A default rather than a required flag, because there is one prototype and one
 * machine it is pulled onto, and a command that needs a path pasted into it is a
 * command nobody runs. `--proto-dir` overrides it anywhere else.
 */
const DEFAULT_PROTOTYPE_DIR = '/home/tedsi/workspace/firstmate/data/trellis-app-prototype/pulled';

/** Where pictures go when nothing says otherwise. Ignored by git; see the README. */
const DEFAULT_OUTPUT_DIR = 'shots';

/** How the command explains itself. */
const USAGE = `
Usage:
  pnpm shots proto  [--surface <name,...>] [--theme light|dark] [--out <dir>] [--proto-dir <dir>] [--port <n>] [--list]
  pnpm shots app    [--surface <name,...>] [--theme light|dark] [--out <dir>] [--port <n>] [--via web|device] [--serial <id>] [--list]

Writes <out>/<surface>.<theme>.<side>.png, in both palettes unless --theme names
one. --surface takes a comma separated list and defaults to every surface the
side has, and --via device defaults to every surface a phone can be driven to.
tools/visual-harness/SURFACES.md names them all.

The two browser sides are captured at 412 by 760 at one pixel per CSS pixel. The
device side is captured at the phone's own size and density, and writes
device-frames.json beside the pictures saying what those are.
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
 * Reads `--port`, falling back to the side's own default.
 *
 * @param fallback - The port this side uses when none is named.
 * @returns The port to use.
 * @throws {Error} When the flag is not a port number.
 */
function requestedPort(fallback: number): number {
  const value = argument('port');
  if (value === undefined) return fallback;
  const port = Number(value);
  if (!Number.isInteger(port) || port <= 0) throw new Error(`--port takes a number, not ${value}.`);
  return port;
}

/**
 * Reads `--out` and makes sure the directory exists.
 *
 * @returns The absolute directory pictures are written into.
 */
async function outputDirectory(): Promise<string> {
  const value = argument('out') ?? DEFAULT_OUTPUT_DIR;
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

/** Captures the prototype side. */
async function runPrototype(): Promise<readonly string[]> {
  if (process.argv.includes('--list')) {
    listSurfaces([...PROTOTYPE_SURFACES]);
    return [];
  }
  return await capturePrototype({
    directory: argument('proto-dir') ?? DEFAULT_PROTOTYPE_DIR,
    surfaces: selectSurfaces(PROTOTYPE_SURFACES, requestedSurfaces()),
    themes: requestedThemes(),
    outputDirectory: await outputDirectory(),
    port: requestedPort(PROTOTYPE_PORT),
  });
}

/** The two ways a picture of the app can be taken. */
const APP_ROUTES = ['web', 'device'] as const;

/** One of them. */
type AppRoute = (typeof APP_ROUTES)[number];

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
 * @returns The surfaces, named or defaulted.
 */
function appSurfacesFor(route: AppRoute): readonly AppSurface[] {
  const asked = requestedSurfaces();
  return asked.length === 0 ? offeredBy(route) : selectSurfaces(APP_SURFACES, asked);
}

/** Captures the app side, through the browser or through the phone. */
async function runApp(): Promise<readonly string[]> {
  const route = requestedRoute();
  if (listedApp(route)) return [];

  const surfaces = appSurfacesFor(route);
  const themes = requestedThemes();
  const directory = await outputDirectory();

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
    outputDirectory: directory,
    port: requestedPort(APP_PORT),
  });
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

/** The two sides a run can photograph. */
const SIDES = ['proto', 'app'] as const;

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
  await chrome.stop();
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
    report(side === 'proto' ? await runPrototype() : await runApp());
  } catch (failure) {
    process.stderr.write(`${explain(failure)}\n`);
    process.exitCode = 1;
  } finally {
    await closeTheBrowser();
  }
}

await main();
