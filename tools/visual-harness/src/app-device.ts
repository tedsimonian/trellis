import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import process from 'node:process';
import { setTimeout as after } from 'node:timers/promises';

import { REPO_ROOT } from '@trellis/config';

import {
  ANDROID_COMPACT_WIDTH_MAX_DP,
  deviceLocked,
  deviceStates,
  displays,
  forceDeviceState,
  frameRecord,
  notInFront,
  panelInUse,
  phoneLocked,
  phoneModel,
  releaseDeviceState,
  screenInFront,
  screencap,
  theOnePhone,
  wakeScreen,
  type DeviceState,
  type FrameRecord,
  type PhoneDisplay,
} from './adb.js';
import {
  captureFileName,
  DEVICE_HEIGHT,
  DEVICE_WIDTH,
  type DeviceSide,
  type Theme,
} from './device.js';
import { appIdIn, flowFor, subjectsOf, unreachableReason } from './flow.js';
import { MaestroFailure, runFlow } from './maestro.js';
import { missedScreens, screensOf, type Screen } from './screens.js';
import type { AppSurface } from './surfaces.js';
import { formatDuration, formatSpans, startTrace } from './trace.js';

/**
 * The app side, the other way: the captain's own phone over Wi-Fi.
 *
 * Slower than the browser and it needs the phone awake, attached and on a build
 * that opens, but it is the only route that photographs what a gardener
 * actually sees. Where the browser proves layout and colour at one width, this
 * proves the real renderer, the real fonts, the real safe area, the real
 * density, and every width the handset actually has.
 *
 * **It has a keyboard now.** Until 14 August 2026 this was a camera and nothing
 * else: it photographed whatever was already on the phone and took the surface
 * name on trust, which meant its one real failure mode was a picture of the
 * wrong screen filed under the right name. It now drives the phone to the named
 * surface with Maestro and checks three things before the shutter, so a name is
 * a claim the route proves rather than a label a person typed.
 *
 * The blind camera is gone with it. A route that could photograph anything
 * under any name is not an instrument, and there is nothing it could reach that
 * this one cannot: the surfaces this route refuses are refused because the app
 * on a phone genuinely cannot be put into that state. `unreachableReason` in
 * `flow.ts` names every one of them.
 *
 * **Three checks, and the third is not about the picture being right.** Maestro
 * proves the surface arrived and the chrome under it is the surface's own. Then
 * this file asks the phone which package is in front, on which screen, and
 * refuses to open the shutter unless the answer is ours. A blind full-screen
 * capture takes a picture of whatever is open, and when this phone was first
 * measured for this route that was WhatsApp. The phone is borrowed, and the
 * harness photographs the app or it photographs nothing.
 */

/** Where the application identifier is declared, and where it is read from. */
const APP_CONFIG = join(REPO_ROOT, 'apps/app/app.config.ts');

/**
 * What a run writes about the pictures it took, beside them.
 *
 * One manifest rather than a file per picture. It names the handset once and
 * then every capture with the screen it came off, its density and its size in
 * both units, which is everything a comparison needs to lay a phone picture
 * beside a browser one and know what it is looking at.
 */
const MANIFEST_FILE = 'device-frames.json';

/** How the manifest is written, so a person can read it as well as a program. */
const JSON_INDENT = 2;

/**
 * How long the phone is given to change screens after its folded state is
 * forced, in milliseconds.
 *
 * Measured on the captain's handset on 14 August 2026: the window manager
 * reported the new panel within three seconds of `cmd device_state state`
 * returning. Generous rather than tight, because the cost is paid once per
 * screen for a whole run and a capture taken while the phone is still moving
 * between panels is a wasted run.
 */
const PANEL_SWITCH_MS = 3_000;

/**
 * The application identifier this machine's checkout declares.
 *
 * @returns The package a flow launches.
 */
function appId(): string {
  return appIdIn(readFileSync(APP_CONFIG, 'utf8'));
}

/**
 * What a run has to be told before it touches the phone, when it named a
 * surface no phone can be put into.
 *
 * One message for all of them rather than one refusal per picture, because a
 * run that asked for the whole catalogue should learn what it cannot have
 * before it spends an hour on what it can.
 *
 * @param surfaces - The surfaces the run asked for.
 * @returns The refusal, or null when every one of them can be driven.
 */
export function whatCannotBeDriven(surfaces: readonly AppSurface[]): string | null {
  const refused = surfaces
    .map((surface) => ({ surface, why: unreachableReason(surface) }))
    .filter((entry): entry is { surface: AppSurface; why: string } => entry.why !== null);
  if (refused.length === 0) return null;
  const lines = refused.map((entry) => `  ${entry.surface.name}: ${entry.why}.`);
  return `${String(refused.length)} of the surfaces asked for cannot be driven on a phone.\n${lines.join('\n')}\nCapture them with the web route, or name only what this one can reach. \`pnpm shots:app --via device --list\` prints that list.`;
}

/**
 * What a run says about a screen before it photographs anything on it.
 *
 * The width is the half that matters now that the product is going responsive:
 * a picture of a 707dp screen is a picture of a layout the design system has
 * not drawn yet, and a reviewer has to know that before they read it as a
 * defect rather than as an absence.
 *
 * @param screen - The screen.
 * @returns The sentence.
 */
export function describeScreen(screen: Screen): string {
  const { display, widthDp } = screen;
  const heightDp = Math.round(display.pixels.height / (display.densityDpi / 160));
  const folded = screen.state === null ? 'the only screen' : `the ${screen.state.name} screen`;
  const wide =
    widthDp > ANDROID_COMPACT_WIDTH_MAX_DP
      ? ` Wider than Android's ${String(ANDROID_COMPACT_WIDTH_MAX_DP)}dp compact class, so this is not a phone layout at all.`
      : '';
  return `${folded}: ${String(display.pixels.width)} by ${String(display.pixels.height)} at ${String(display.densityDpi)}dpi, which is ${String(widthDp)} by ${String(heightDp)}dp. The design system draws ${String(DEVICE_WIDTH)} by ${String(DEVICE_HEIGHT)}dp.${wide}`;
}

/** One picture, and everything a comparison needs to know about its unit. */
interface Capture extends FrameRecord {
  /** The file it was written to, without a directory. */
  readonly file: string;
  /** The surface it is of. */
  readonly surface: string;
  /** The palette it is in. */
  readonly theme: Theme;
}

/** Everything a capture needs that is the same for every picture in a run. */
interface CaptureContext {
  /** The phone to drive. */
  readonly serial: string;
  /** The package a flow launches. */
  readonly appId: string;
  /** What the phone calls itself. */
  readonly model: string;
  /** Where the picture and the flow go. */
  readonly outputDirectory: string;
}

/** Where a run leaves the flow it generated, so a failure can be re-run by hand. */
function flowFileName(surface: AppSurface, theme: Theme, screen: Screen): string {
  return `${surface.name}.${theme}.${screen.side}.flow.yaml`;
}

/**
 * Photographs the phone, once it has proved the app is what is on it.
 *
 * @param serial - The phone.
 * @param packageName - The app, which has to be the window in front.
 * @returns The capture and the screen it came off.
 * @throws {Error} When the app is not in front on any screen.
 */
function shutter(serial: string, packageName: string): { png: Buffer; display: PhoneDisplay } {
  const display = screenInFront(serial, packageName);
  if (display === null) throw new Error(notInFront(packageName, serial));
  return { png: screencap(serial, display), display };
}

/**
 * Drives the phone to one surface in one palette and photographs it.
 *
 * The flow is written out beside the picture rather than into a temporary
 * directory, because a capture that fails is exactly when somebody wants to
 * read the script that drove it, and `maestro test` on that file replays the
 * whole thing with Maestro's own output on the terminal.
 *
 * @param surface - The surface to reach.
 * @param theme - The palette to draw it in.
 * @param screen - The screen the phone is currently on.
 * @param context - The phone, the package, the model and the directory.
 * @returns The picture, and what unit it is in.
 */
async function capture(
  surface: AppSurface,
  theme: Theme,
  screen: Screen,
  context: CaptureContext,
): Promise<Capture> {
  const trace = startTrace();
  try {
    const flowFile = join(context.outputDirectory, flowFileName(surface, theme, screen));
    writeFileSync(flowFile, flowFor(surface, theme, context.appId, screen.widthDp));
    await trace.measure('drive', async () => Promise.resolve(runFlow(flowFile, context.serial)));

    const taken = await trace.measure('shutter', async () =>
      Promise.resolve(shutter(context.serial, context.appId)),
    );
    const file = captureFileName(surface.name, theme, screen.side);
    writeFileSync(join(context.outputDirectory, file), taken.png);
    return {
      ...frameRecord({
        serial: context.serial,
        model: context.model,
        display: taken.display,
        png: taken.png,
        drawnFor: { width: DEVICE_WIDTH, height: DEVICE_HEIGHT },
      }),
      file,
      surface: surface.name,
      theme,
    };
  } finally {
    process.stdout.write(
      `${surface.name}.${theme}.${screen.side}  ${formatDuration(trace.elapsed())}  ${formatSpans(trace.spans())}\n`,
    );
  }
}

/** One picture a garden had nothing to offer for, and what was missing. */
interface Skipped {
  /** The surface it would have been of. */
  readonly surface: string;
  /** The palette it would have been in. */
  readonly theme: Theme;
  /** The screen it would have come off. */
  readonly side: DeviceSide;
  /** What the phone never drew. */
  readonly why: string;
}

/** The word Maestro marks a command it stopped on with. */
const MAESTRO_FAILED = 'FAILED';

/**
 * The commands Maestro said it could not do.
 *
 * Maestro prints its whole tree with a mark against every command, so the
 * lines that carry the mark are the failure and everything else is a list of
 * things that worked. The selector is printed with the command, which is what
 * makes the line readable by name rather than by counting.
 *
 * @param output - Everything Maestro printed.
 * @returns Those lines, as one block.
 */
function failedCommands(output: string): string {
  return output
    .split('\n')
    .filter((line) => line.includes(MAESTRO_FAILED))
    .join('\n');
}

/**
 * Why this failure is the garden rather than the instrument, when it is.
 *
 * **A refusal is not the same thing as a run dying, and it used to be.** Three
 * surfaces are recognised by a job card and a quiet day draws none, which
 * `SURFACES.md` already says is correct rather than a defect. `tasks` is first
 * in the catalogue, so on the captain's own quiet garden the no-flags command
 * exited at the first surface and photographed none of the other seventeen.
 * Measured on 17 August 2026.
 *
 * So a flow that stopped looking for something only the gardener's own garden
 * can offer is a named skip, and everything else still ends the run: a flow
 * that arrived somewhere else fails on the chrome check, which names a
 * destination rather than a subject, and a picture that could not be written
 * never reaches this at all.
 *
 * @param surface - The surface that was being reached.
 * @param failure - Whatever the capture threw.
 * @returns What the phone never drew, or null when the instrument is what failed.
 */
export function notDrawnToday(surface: AppSurface, failure: unknown): string | null {
  if (!(failure instanceof MaestroFailure)) return null;
  const failed = failedCommands(failure.output);
  const absent = subjectsOf(surface).find((subject) => failed.includes(subject.pattern));
  return absent === undefined ? null : `nothing on the phone drew "${absent.words}"`;
}

/**
 * What a run says at the end about the pictures a garden had nothing for.
 *
 * The same shape `whatCannotBeDriven` prints at the start, because they are the
 * same kind of statement: this is what the run could not have, and why. A run
 * that quietly took fewer pictures than it was asked for would be the failure
 * this whole instrument exists to prevent.
 *
 * @param skipped - Every picture that was not taken.
 * @returns The report, or null when every picture asked for was taken.
 */
export function whatTheGardenHadNothingFor(skipped: readonly Skipped[]): string | null {
  if (skipped.length === 0) return null;
  const lines = skipped.map((one) => `  ${one.surface}.${one.theme}.${one.side}: ${one.why}.`);
  return `${String(skipped.length)} of the pictures were not taken, because the garden on this phone is not drawing them today.\n${lines.join('\n')}\nThat is a true statement about the garden rather than a fault in the instrument, so the run carried on.`;
}

/** What one attempt at a picture produced. */
type Outcome = Capture | { readonly why: string };

/**
 * One picture, or the reason the garden had nothing to photograph.
 *
 * @param surface - The surface to reach.
 * @param theme - The palette to draw it in.
 * @param screen - The screen the phone is currently on.
 * @param context - The phone, the package, the model and the directory.
 * @returns The picture, or what the phone never drew.
 * @throws {Error} When the instrument is what failed.
 */
async function captureOrSkip(
  surface: AppSurface,
  theme: Theme,
  screen: Screen,
  context: CaptureContext,
): Promise<Outcome> {
  try {
    return await capture(surface, theme, screen, context);
  } catch (failure) {
    const why = notDrawnToday(surface, failure);
    if (why === null) throw failure;
    return { why };
  }
}

/**
 * Every screen this phone has, and the folded state that reaches each one.
 *
 * @param serial - The phone.
 * @returns The screens, in the order the phone reached them.
 */
async function screensOfPhone(serial: string): Promise<readonly Screen[]> {
  const found = await screensOf(displays(serial), deviceStates(serial), async (state) => {
    forceDeviceState(serial, state);
    await after(PANEL_SWITCH_MS);
    return panelInUse(serial);
  });
  const missed = missedScreens(found.missed);
  if (missed !== null) process.stdout.write(`${missed}\n`);
  return found.reached;
}

/** Where a run puts each outcome as it happens. */
interface Ledger {
  /** Called with each picture as it is taken. */
  readonly taken: (one: Capture) => void;
  /** Called with each picture the garden had nothing for. */
  readonly skipped: (one: Skipped) => void;
}

/** What one screen of one run is asked to photograph. */
interface Work {
  /** The surfaces to capture. */
  readonly surfaces: readonly AppSurface[];
  /** The palettes to capture each one in. */
  readonly themes: readonly Theme[];
  /** The phone, the package, the model and the directory. */
  readonly context: CaptureContext;
}

/**
 * Photographs one surface on one screen, in every palette asked for.
 *
 * **A garden is asked once and not once per palette.** Whether the day has a
 * job on it is a fact about the season rather than about the light, so a
 * surface the garden had nothing for is skipped in the other palettes without
 * driving the phone again. Each attempt costs between ninety seconds and five
 * minutes, and every one of them would find the same empty day.
 *
 * @param surface - The surface to reach.
 * @param screen - The screen the phone is currently on.
 * @param work - The palettes and the phone.
 * @param ledger - Where each outcome goes.
 */
async function captureSurface(
  surface: AppSurface,
  screen: Screen,
  work: Work,
  ledger: Ledger,
): Promise<void> {
  let nothingFor: string | null = null;
  for (const theme of work.themes) {
    const outcome: Outcome =
      nothingFor === null
        ? await captureOrSkip(surface, theme, screen, work.context)
        : { why: nothingFor };
    if (!('why' in outcome)) {
      ledger.taken(outcome);
      continue;
    }
    nothingFor = outcome.why;
    process.stdout.write(`${surface.name}.${theme}.${screen.side}  skipped: ${outcome.why}\n`);
    ledger.skipped({ surface: surface.name, theme, side: screen.side, why: outcome.why });
  }
}

/**
 * Puts the phone on one screen and photographs every surface asked for on it.
 *
 * The screen is the outer loop and not the inner one, because folding the phone
 * is the expensive move and it recreates the activity underneath: doing it per
 * picture rather than per screen would pay for it forty times over.
 *
 * @param screen - The screen to work on.
 * @param work - The surfaces, the palettes and the phone.
 * @param ledger - Where each outcome goes, so a run that fails part way through
 *   still leaves a manifest describing what it did take.
 */
async function captureOnScreen(screen: Screen, work: Work, ledger: Ledger): Promise<void> {
  if (screen.state !== null) {
    forceDeviceState(work.context.serial, screen.state);
    await after(PANEL_SWITCH_MS);
  }
  process.stdout.write(`${describeScreen(screen)}\n`);
  for (const surface of work.surfaces) {
    await captureSurface(surface, screen, work, ledger);
  }
}

/**
 * Photographs a set of app surfaces on every screen the phone has, in a set of
 * palettes.
 *
 * @param options.surfaces - The surfaces to capture.
 * @param options.themes - The palettes to capture each one in.
 * @param options.outputDirectory - Where the pictures go.
 * @param options.serial - The phone the command line named, if it named one.
 * @returns Every file written, in the order it was written.
 */
export async function captureAppDevice({
  surfaces,
  themes,
  outputDirectory,
  serial,
}: {
  readonly surfaces: readonly AppSurface[];
  readonly themes: readonly Theme[];
  readonly outputDirectory: string;
  readonly serial: string | undefined;
}): Promise<readonly string[]> {
  const refused = whatCannotBeDriven(surfaces);
  if (refused !== null) throw new Error(refused);

  const phone = theOnePhone(serial);
  // A dozing phone reports no active panel and photographs black, so the screen
  // is woken first. A locked one is where this stops: see `phoneLocked`.
  wakeScreen(phone);
  if (deviceLocked(phone)) throw new Error(phoneLocked(phone));

  const context: CaptureContext = {
    serial: phone,
    appId: appId(),
    model: phoneModel(phone),
    outputDirectory,
  };
  const taken: Capture[] = [];
  const skipped: Skipped[] = [];
  const ledger: Ledger = {
    taken: (one) => {
      taken.push(one);
      writeManifest(outputDirectory, phone, context.model, taken);
    },
    skipped: (one) => skipped.push(one),
  };

  process.stdout.write(`${context.model} (${phone})\n`);
  try {
    for (const screen of await screensOfPhone(phone)) {
      await captureOnScreen(screen, { surfaces, themes, context }, ledger);
    }
  } finally {
    // The folded state outlives this process, so the phone gets its own hinge
    // back whether the run finished or failed. Leaving a handset believing it is
    // shut is not a state a person would think to look for.
    releaseDeviceState(phone);
    // Said whether the run finished or failed, because a run that stopped part
    // way through still had to leave out whatever it had already left out.
    const nothingFor = whatTheGardenHadNothingFor(skipped);
    if (nothingFor !== null) process.stdout.write(`${nothingFor}\n`);
  }
  return taken.map((one) => join(outputDirectory, one.file));
}

/**
 * Writes the manifest that says what unit each picture is in.
 *
 * Rewritten after every capture rather than once at the end, so a run that
 * fails on its thirtieth picture still describes the twenty-nine it took.
 *
 * @param outputDirectory - Where the pictures went.
 * @param serial - The phone.
 * @param model - What it calls itself.
 * @param taken - Every picture so far.
 */
function writeManifest(
  outputDirectory: string,
  serial: string,
  model: string,
  taken: readonly Capture[],
): void {
  const manifest = {
    phone: { serial, model },
    drawnFor: { width: DEVICE_WIDTH, height: DEVICE_HEIGHT },
    captures: taken,
  };
  writeFileSync(
    join(outputDirectory, MANIFEST_FILE),
    `${JSON.stringify(manifest, null, JSON_INDENT)}\n`,
  );
}

export type { Capture, DeviceState, Skipped };
