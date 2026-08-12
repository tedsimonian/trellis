import { mkdir } from 'node:fs/promises';
import { isAbsolute, join } from 'node:path';
import process from 'node:process';

import { argument, REPO_ROOT } from '@trellis/config';

import { captureAppDevice } from './app-device.js';
import { APP_PORT, captureAppWeb } from './app-web.js';
import * as chrome from './chrome.js';
import { isTheme, THEMES, type Theme } from './device.js';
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
  pnpm shots app    [--surface <name,...>] [--theme light|dark] [--out <dir>] [--port <n>] [--via web|device] [--list]

Writes <out>/<surface>.<theme>.<side>.png at 412 by 760, in both palettes unless
--theme names one. --surface takes a comma separated list and defaults to every
surface the side has. tools/visual-harness/SURFACES.md names them all.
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
 */
function listSurfaces(surfaces: readonly { name: string; summary: string }[]): void {
  const width = Math.max(...surfaces.map((surface) => surface.name.length));
  for (const surface of surfaces) {
    process.stdout.write(`  ${surface.name.padEnd(width)}  ${surface.summary}\n`);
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

/**
 * Captures one surface from the phone itself.
 *
 * The device route photographs whatever is already on screen rather than
 * driving anything, so the two flags name the picture rather than choosing it,
 * and asking for more than one of either would file several photographs of the
 * same screen under different names.
 *
 * @param surfaces - The surfaces asked for, of which there must be one.
 * @param themes - The palettes asked for, of which there must be one.
 * @param directory - Where the picture goes.
 * @returns The file that was written.
 * @throws {Error} When more than one of either was asked for.
 */
function runAppOnDevice(
  surfaces: readonly AppSurface[],
  themes: readonly Theme[],
  directory: string,
): readonly string[] {
  const [only] = surfaces;
  const [palette] = themes;
  if (surfaces.length !== 1 || only === undefined || palette === undefined) {
    throw new Error(
      'The device route photographs whatever is already on the phone, so it takes one --surface and one --theme.',
    );
  }
  return [captureAppDevice(only, palette, directory)];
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

/** Captures the app side, through the browser or through the phone. */
async function runApp(): Promise<readonly string[]> {
  if (process.argv.includes('--list')) {
    listSurfaces([...APP_SURFACES]);
    return [];
  }

  const surfaces = selectSurfaces(APP_SURFACES, requestedSurfaces());
  const themes = requestedThemes();
  const directory = await outputDirectory();

  if (requestedRoute() === 'device') return runAppOnDevice(surfaces, themes, directory);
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
