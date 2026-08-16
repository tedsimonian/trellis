import { access } from 'node:fs/promises';
import { join } from 'node:path';

import * as chrome from './chrome.js';
import { captureFileName, type Theme } from './device.js';
import { pinTextFace, servePinnedFace } from './pinned-face.js';
import { closeServer, LOOPBACK, serveDirectory } from './server.js';
import { prototypeStateFor, type PrototypeSurface } from './surfaces.js';

/**
 * The prototype side: the captain's clickable prototype, served from disk and
 * driven through its own state machine.
 *
 * The prototype is a Claude Design file. Its markup is bound to one React class
 * component whose state is the whole product's navigation, so the harness does
 * not click through the prototype to reach a surface. It sets the state that
 * surface is, which is both faster and the only way to reach the states whose
 * control is an operating system sheet.
 */

/** The prototype file itself, named exactly as the design tool exports it. */
const PROTOTYPE_FILE = 'Trellis App.dc.html';

/**
 * The four files the prototype needs beside it.
 *
 * The design file and its runtime come out of the design tool together. The two
 * stylesheets are separate files in the same design project, and a pull that
 * fetched only the design file leaves the prototype rendering as unstyled
 * markup rather than failing, which is why their presence is checked.
 */
const REQUIRED_FILES = [PROTOTYPE_FILE, 'support.js', 'ds-shared.css', 'trellis-app.css'];

/**
 * The port the prototype is served on.
 *
 * Fixed rather than random, so a browser left open from a previous run is
 * looking at the same address, and well away from the Expo ports the app side
 * uses.
 */
export const PROTOTYPE_PORT = 4321;

/**
 * How long the design runtime is given to fetch React and compile the file, in
 * milliseconds.
 *
 * The prototype loads React and Babel from a public CDN and compiles itself in
 * the browser, so its first paint waits on a network round trip rather than on
 * a parse.
 */
const RUNTIME_BOOT_TIMEOUT_MS = 30_000;

/** How often the harness looks to see whether the prototype has rendered, in milliseconds. */
const RUNTIME_POLL_MS = 250;

/**
 * How long the harness waits for a surface to settle, in milliseconds.
 *
 * `trellis-app.css` gives `.appsheet` a 300ms transform and `.scrim` a 280ms
 * fade, and they are the slowest things the prototype does. Waiting past the
 * longer of the two is what stops a capture catching the season sheet halfway
 * up.
 */
const TRANSITION_SETTLE_MS = 400;

/**
 * What the harness answers with when the prototype's component cannot be found.
 *
 * A sentinel rather than a thrown error, because the page throwing and the page
 * having nothing to find read the same from outside and only one of them is
 * worth retrying while the runtime boots.
 */
const NO_INSTANCE = 'no-instance';

/**
 * Wraps an action in the walk that finds the prototype's state machine.
 *
 * React puts a fiber on every host node it renders, so walking up from the
 * prototype's outermost element reaches the components that drew it. The design
 * runtime does not render the authored class itself: it renders a wrapper of
 * its own and hangs the authored instance off it as `logic`. Both are looked at,
 * the wrapper's `logic` first, so this keeps working if that ever changes.
 *
 * The instance is recognised by a `flow` field in its state rather than by its
 * class name, because the design tool calls every authored component
 * `Component`.
 *
 * @param action - Statements to run with `instance` in scope. Must return.
 * @returns A function expression to evaluate in the page.
 */
function withInstance(action: string): string {
  return `() => {
    const root = document.querySelector('.proto');
    if (!root) return ${JSON.stringify(NO_INSTANCE)};
    const key = Object.keys(root).find((name) => name.startsWith('__reactFiber$'));
    if (!key) return ${JSON.stringify(NO_INSTANCE)};
    let fiber = root[key];
    let instance = null;
    while (fiber) {
      const node = fiber.stateNode;
      const candidate = node && typeof node === 'object' ? (node.logic ?? node) : null;
      if (candidate && typeof candidate.setState === 'function' && candidate.state && 'flow' in candidate.state) {
        instance = candidate;
        break;
      }
      fiber = fiber.return;
    }
    if (!instance) return ${JSON.stringify(NO_INSTANCE)};
    ${action}
  }`;
}

/**
 * Hides the prototype's own chrome and squares its frame off against the
 * viewport.
 *
 * The prototype draws a phone on a desk: a toolbar, a note under it, and a
 * rounded black shell around the screen. None of that is the product and the
 * app side has no counterpart to any of it. Removing it leaves `.screen`
 * filling the viewport exactly, at which point a viewport capture is the same
 * rectangle an element capture would be, and the simpler one wins.
 *
 * **The phone's own two bars are the same thing one layer in, and they are
 * emptied rather than removed.** `.statusbar` holds a clock and three signal
 * glyphs and `.homebar` holds a 134 by 5 pill: that is a drawing of Android,
 * not of Trellis, and the app will never draw any of it, least of all now that
 * the captain has had it run full screen with both system bars hidden. So the
 * contents go and the two strips stay, at their own heights and their own
 * backgrounds, because those are layout: `.screen.tall` is 812 tall holding 34,
 * 754 and 24, and the app reserves the same 34 and 24 through `ui/screen-edges.ts`
 * and `safe-area.harness.tsx`.
 *
 * `visibility` and not `display`, for exactly that reason. Removing the clock
 * from the flow would let the strip collapse and move every row under it, which
 * is the artefact this is here to prevent rather than cause.
 *
 * Measured on 2026-08-14 over six pairs: emptying them moves a shape score by
 * about 0.009 and one point of drifted cells, which is nothing, and moves the
 * reported box from "rows 8 to 756", meaning the whole screen on every pair,
 * to a box that lands on the difference. The instrument is what this buys.
 *
 * Applied as a stylesheet rather than as inline styles so that it survives the
 * prototype re-rendering itself, which it does on every state change.
 */
const STRIP_CHROME = `() => {
  const id = 'trellis-visual-harness';
  if (!document.getElementById(id)) {
    const style = document.createElement('style');
    style.id = id;
    style.textContent = [
      '.proto-bar,.proto-note{display:none!important}',
      'html,body{margin:0!important;padding:0!important;background:none!important}',
      '.proto{min-height:0!important;padding:0!important;gap:0!important;display:block!important}',
      '.phone-shell{padding:0!important;background:none!important;box-shadow:none!important;border-radius:0!important}',
      '.screen{border-radius:0!important}',
      '.statusbar>*{visibility:hidden!important}',
      '.homebar i{visibility:hidden!important}',
    ].join('');
    document.head.appendChild(style);
  }
  return 'stripped';
}`;

/**
 * Checks the prototype directory holds everything the browser will ask for.
 *
 * Checked rather than left to a 404, because a missing stylesheet does not stop
 * the prototype rendering. It renders unstyled, and an unstyled picture
 * compared against the app is worse than no picture: it looks like an answer.
 *
 * @param directory - The directory the prototype was pulled into.
 * @throws {Error} When any of the four files is missing.
 */
export async function checkPrototypeDirectory(directory: string): Promise<void> {
  const missing: string[] = [];
  for (const file of REQUIRED_FILES) {
    try {
      await access(join(directory, file));
    } catch {
      missing.push(file);
    }
  }
  if (missing.length > 0) {
    throw new Error(
      `The prototype directory ${directory} is missing ${missing.join(', ')}.\n` +
        'All four files live in one Claude Design project. Fetch the missing ones with the\n' +
        'DesignSync read methods and write them there, or point --proto-dir somewhere that has them.',
    );
  }
}

/**
 * Waits until the design runtime has fetched React, compiled the file and
 * rendered it.
 *
 * @throws {Error} When it has not rendered within the deadline.
 */
async function waitForRuntime(): Promise<void> {
  const deadline = Date.now() + RUNTIME_BOOT_TIMEOUT_MS;
  while (Date.now() < deadline) {
    if ((await chrome.evaluate<string>(withInstance("return 'ready';"))) !== NO_INSTANCE) return;
    await chrome.wait(RUNTIME_POLL_MS);
  }
  throw new Error(
    'The prototype never rendered. It loads React and Babel from a public CDN, so check this machine has network.',
  );
}

/**
 * Drives the prototype to one surface in one palette and photographs it.
 *
 * @param surface - The surface to reach.
 * @param theme - The palette to draw it in.
 * @param outputDirectory - Where the picture goes.
 * @returns The file that was written.
 * @throws {Error} When the prototype's component has gone.
 */
async function capture(
  surface: PrototypeSurface,
  theme: Theme,
  outputDirectory: string,
): Promise<string> {
  const applied = await chrome.evaluate<string>(
    withInstance(
      `instance.setTheme(${JSON.stringify(theme)});` +
        `instance.setState(${JSON.stringify(prototypeStateFor(surface))});` +
        `return 'set';`,
    ),
  );
  if (applied === NO_INSTANCE) {
    throw new Error(`The prototype's component was gone when ${surface.name} was asked for.`);
  }

  await chrome.wait(TRANSITION_SETTLE_MS);
  await chrome.evaluate(STRIP_CHROME);
  await chrome.resizeToDevice();

  const file = join(outputDirectory, captureFileName(surface.name, theme, 'proto'));
  await chrome.screenshot(file);
  return file;
}

/**
 * Photographs each surface in each palette, in that order.
 *
 * Its own function rather than a loop inside the one below, so that the servers
 * and the browser are the only thing that function is about.
 *
 * @param surfaces - The surfaces to capture.
 * @param themes - The palettes to capture each one in.
 * @param outputDirectory - Where the pictures go.
 * @returns Every file written, in the order it was written.
 */
async function captureEach(
  surfaces: readonly PrototypeSurface[],
  themes: readonly Theme[],
  outputDirectory: string,
): Promise<readonly string[]> {
  const written: string[] = [];
  for (const surface of surfaces) {
    for (const theme of themes) {
      written.push(await capture(surface, theme, outputDirectory));
    }
  }
  return written;
}

/**
 * Photographs a set of prototype surfaces in a set of palettes.
 *
 * @param options.directory - The directory the prototype was pulled into.
 * @param options.surfaces - The surfaces to capture.
 * @param options.themes - The palettes to capture each one in.
 * @param options.outputDirectory - Where the pictures go.
 * @param options.port - The port to serve the prototype on.
 * @param options.facePort - The port to serve the pinned text face on.
 * @returns Every file written, in the order it was written.
 */
export async function capturePrototype({
  directory,
  surfaces,
  themes,
  outputDirectory,
  port,
  facePort,
}: {
  readonly directory: string;
  readonly surfaces: readonly PrototypeSurface[];
  readonly themes: readonly Theme[];
  readonly outputDirectory: string;
  readonly port: number;
  readonly facePort: number;
}): Promise<readonly string[]> {
  await checkPrototypeDirectory(directory);

  const faceServer = await servePinnedFace(facePort);
  try {
    const server = await serveDirectory(directory, PROTOTYPE_FILE, port);
    try {
      await chrome.open(`http://${LOOPBACK}:${String(port)}/`);
      await waitForRuntime();
      // Once, and not once a surface. The prototype is a single page driven by
      // its own state and this run never navigates away from it, so the
      // stylesheet put on it here is on it for every picture that follows.
      await pinTextFace(facePort);
      return await captureEach(surfaces, themes, outputDirectory);
    } finally {
      await closeServer(server);
    }
  } finally {
    await closeServer(faceServer);
  }
}
