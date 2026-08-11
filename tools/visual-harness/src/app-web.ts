import { spawn, type ChildProcess } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import process from 'node:process';

import { REPO_ROOT } from '@trellis/config';
import { tokens } from '@trellis/design-tokens';

import * as chrome from './chrome.js';
import { captureFileName, type Theme } from './device.js';
import { LOOPBACK, portAnswers } from './server.js';
import type { AppSurface } from './surfaces.js';

/**
 * The app side: the real Expo app, bundled by Metro for the browser.
 *
 * This is the cheap half of the comparison and the honest limits of it are
 * written down in the README. In short: react-native-web draws the app's own
 * components with the app's own tokens, so what a picture proves is layout,
 * colour, type and copy. It is not a phone, so it proves nothing about native
 * behaviour, and Google sign-in cannot run in a browser at all, so everything
 * behind the session is reached with a stub session rather than by signing in.
 */

/** The app package, which is where every Expo command has to run. */
const APP_DIR = join(REPO_ROOT, 'apps/app');

/**
 * The port the Expo web server is started on.
 *
 * Expo's own default web port, so that a server a person already started by
 * hand is the one this harness finds and reuses rather than a second one it
 * starts beside it.
 */
export const APP_PORT = 19_006;

/**
 * The environment variable that links the fixture garden into the app's bundle.
 *
 * Read by `apps/app/metro.config.js`, and set here and nowhere else. A dev
 * server somebody started by hand does not carry it, which is why a run that
 * reuses one refuses the surfaces that need it rather than photographing the
 * wrong garden.
 */
const HARNESS_FLAG = 'TRELLIS_VISUAL_HARNESS';

/** Where the app reads which garden to draw. `use-garden.harness.ts` states the key. */
const HARNESS_GARDEN_KEY = 'trellis.harness.garden.v1';

/**
 * How long the Expo dev server is given to start listening, in milliseconds.
 *
 * Metro's cold start is the slow part, and on a first run it is also resolving
 * the whole workspace.
 */
const SERVER_START_TIMEOUT_MS = 180_000;

/** How often the harness looks to see whether the dev server is up, in milliseconds. */
const SERVER_POLL_MS = 500;

/**
 * How long the app is given to bundle and paint after a navigation, in
 * milliseconds.
 *
 * The first navigation of a run pays for a cold web bundle; the rest are a
 * reload of a bundle Metro already has. Ten minutes rather than five, because a
 * cold bundle of this app measured over eight on a loaded machine on 2026-08-11
 * and the run failed saying the app had never drawn, which reads as a bundling
 * failure and was not one. The ceiling is there to name a real failure rather
 * than to pace anything, so it is set well clear of a slow machine.
 */
const RENDER_TIMEOUT_MS = 600_000;

/** How often the harness looks to see whether the app has painted, in milliseconds. */
const RENDER_POLL_MS = 500;

/**
 * How long a step is given to settle, in milliseconds.
 *
 * The tab bar has no transition of its own, but a step can now open the season
 * sheet, which does. So a step waits out the longest motion the design system
 * states and then some: a picture taken part way through an animation is a
 * difference the harness caused rather than one the app has.
 */
const SETTLE_MARGIN_MS = 300;

/** The longest motion the system states, plus that margin. */
const STEP_SETTLE_MS = tokens.motion.duration.settle + SETTLE_MARGIN_MS;

/**
 * When the stub session expires, as a Unix timestamp in seconds.
 *
 * A fixed instant far enough ahead that it never arrives, rather than one
 * computed from the clock, so two runs of this harness seed byte-identical
 * storage. 4 102 444 800 is 2100-01-01T00:00:00Z.
 */
const STUB_SESSION_EXPIRY_SECONDS = 4_102_444_800;

/** Who the stub session says is signed in. Obviously not a person, on purpose. */
const STUB_USER = {
  id: '00000000-0000-4000-8000-000000000000',
  email: 'harness@trellis.invalid',
  name: 'Visual harness',
} as const;

/**
 * The Supabase storage key rule, restated from `supabase-js`.
 *
 * `SupabaseClient` builds its default key as `sb-<first label of the host>-auth-token`,
 * and the harness has to write to exactly that key for the app to find a
 * session there. The address is read from the app's own manifest rather than
 * from the environment file, so this cannot drift from what the running app
 * asked for.
 *
 * @param supabaseUrl - The address the app was built with.
 * @returns The key the app's Supabase client reads its session from.
 */
function sessionStorageKey(supabaseUrl: string): string {
  const [projectRef] = new URL(supabaseUrl).hostname.split('.');
  return `sb-${projectRef ?? ''}-auth-token`;
}

/**
 * Encodes one part of a JSON Web Token.
 *
 * @param value - The header or the payload.
 * @returns Its base64url encoding, without padding.
 */
function base64Url(value: unknown): string {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}

/**
 * A token shaped like the one Supabase would have issued.
 *
 * Shaped rather than signed. Nothing verifies it, because no screen behind the
 * tab bar makes a request: the season the app opens on is a module generated at
 * build time. It has to parse as a JWT all the same, because the client decodes
 * the access token on its way out of storage.
 *
 * @returns The stub access token.
 */
function stubAccessToken(): string {
  const header = base64Url({ alg: 'HS256', typ: 'JWT' });
  const payload = base64Url({
    sub: STUB_USER.id,
    email: STUB_USER.email,
    aud: 'authenticated',
    role: 'authenticated',
    exp: STUB_SESSION_EXPIRY_SECONDS,
    iat: 0,
  });
  return `${header}.${payload}.trellis-visual-harness`;
}

/**
 * The session the harness writes into device storage.
 *
 * @returns The session, in the shape `supabase-js` stores.
 */
function stubSession(): unknown {
  return {
    access_token: stubAccessToken(),
    token_type: 'bearer',
    expires_in: STUB_SESSION_EXPIRY_SECONDS,
    expires_at: STUB_SESSION_EXPIRY_SECONDS,
    refresh_token: 'trellis-visual-harness',
    user: {
      id: STUB_USER.id,
      aud: 'authenticated',
      role: 'authenticated',
      email: STUB_USER.email,
      app_metadata: { provider: 'google', providers: ['google'] },
      user_metadata: { email: STUB_USER.email, full_name: STUB_USER.name },
      identities: [],
      created_at: '2026-01-01T00:00:00.000Z',
      updated_at: '2026-01-01T00:00:00.000Z',
    },
  };
}

/**
 * Reads the address the running app was built with, out of its own manifest.
 *
 * The dev server answers a request that is not a browser with the Expo
 * manifest, which carries the validated public environment the app config
 * published. Derived rather than parsed out of the environment file, because
 * the file and the running server can disagree and the server is the one the
 * pictures come from.
 *
 * @param port - The port the dev server is on.
 * @returns The Supabase address the app carries.
 * @throws {Error} When the manifest does not carry one.
 */
async function readSupabaseUrl(port: number): Promise<string> {
  const response = await fetch(`http://${LOOPBACK}:${String(port)}/`, {
    headers: { 'expo-platform': 'android', accept: 'application/json' },
  });
  const manifest = (await response.json()) as {
    extra?: { expoClient?: { extra?: { publicEnv?: Record<string, string> } } };
  };
  const url = manifest.extra?.expoClient?.extra?.publicEnv?.['EXPO_PUBLIC_SUPABASE_URL'];
  if (url === undefined) {
    throw new Error('The Expo manifest carried no EXPO_PUBLIC_SUPABASE_URL. Check the root .env.');
  }
  return url;
}

/**
 * Reads which checkout a running dev server is serving.
 *
 * Two worktrees of this repository run the same app under the same name on the
 * same default port, so answering on the port is no evidence at all that the
 * server belongs here. On 2026-08-11 a run reused a neighbouring worktree's
 * server and photographed its app: no error anywhere, and every picture wrong.
 * The manifest carries the absolute project root, which settles it.
 *
 * @param port - The port the dev server is on.
 * @returns The `apps/app` directory it is serving, or an empty string when the
 *   manifest does not say.
 */
async function readProjectRoot(port: number): Promise<string> {
  const response = await fetch(`http://${LOOPBACK}:${String(port)}/`, {
    headers: { 'expo-platform': 'android', accept: 'application/json' },
  });
  const manifest = (await response.json()) as {
    extra?: { expoClient?: { _internal?: { projectRoot?: string } } };
  };
  return manifest.extra?.expoClient?._internal?.projectRoot ?? '';
}

/** Waits until something answers on a port, or gives up. */
async function waitForPort(port: number, timeoutMs: number): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await portAnswers(port)) return;
    await new Promise((next) => setTimeout(next, SERVER_POLL_MS));
  }
  throw new Error(`Nothing came up on port ${String(port)}. See the Expo output above.`);
}

/**
 * Where the dev server this harness starts keeps its bundler cache.
 *
 * Under the checkout rather than beside every other one, and made before the
 * server is started because Metro does not create it.
 *
 * @returns The directory.
 */
function cacheDirectory(): string {
  const directory = join(REPO_ROOT, 'node_modules/.cache/visual-harness-metro');
  mkdirSync(directory, { recursive: true });
  return directory;
}

/** A dev server this harness started, and therefore has to stop. */
export interface StartedServer {
  readonly process: ChildProcess | null;
}

/**
 * Starts the Expo web dev server, or reuses the one already answering.
 *
 * Never a second server on a port that already answers: a run that finds one
 * uses it and leaves it running afterwards, because it belongs to whoever
 * started it.
 *
 * @param port - The port to use.
 * @returns The process to stop later, or null when an existing server was reused.
 */
export async function startAppServer(port: number): Promise<StartedServer> {
  if (await portAnswers(port)) {
    const serving = await readProjectRoot(port);
    if (serving !== APP_DIR) {
      throw new Error(
        `Port ${String(port)} is serving ${serving}, not ${APP_DIR}. That is another checkout's app, and photographing it would file its screens under this one's name. Pass --port, or stop that server.`,
      );
    }
    process.stdout.write(`Reusing the dev server already on port ${String(port)}.\n`);
    return { process: null };
  }

  const child = spawn('pnpm', ['exec', 'expo', 'start', '--web', '--port', String(port)], {
    cwd: APP_DIR,
    // Expo rewrites `tsconfig.json` on start, stripping every comment in it.
    // This is the flag that stops it, and it is not optional: the app's
    // tsconfig explains four decisions in comments that a screenshot run must
    // not delete.
    env: {
      ...process.env,
      EXPO_NO_TYPESCRIPT_SETUP: '1',
      CI: '1',
      // Links the harness's fixture garden into the bundle. Which garden a
      // surface actually draws is still decided per surface, in device storage;
      // this only makes the fixture reachable. `apps/app/metro.config.js` reads
      // it and `apps/app/src/garden/harness-garden.ts` says why it exists.
      [HARNESS_FLAG]: '1',
      // Metro's own cache store sits in the system temporary directory, which
      // every checkout on this machine shares. Two of them bundling the same
      // app from different sources then read each other's entries, and the app
      // comes up built against another checkout's environment: the session is
      // written under a key its Supabase client never reads, and the run
      // photographs the sign-in screen. A directory of its own is the same cure
      // the browser session name got, applied to the bundler.
      TMPDIR: cacheDirectory(),
    },
    detached: true,
    stdio: 'ignore',
  });
  child.unref();

  await waitForPort(port, SERVER_START_TIMEOUT_MS);
  return { process: child };
}

/**
 * Stops a dev server this harness started, and leaves alone one it did not.
 *
 * @param started - What `startAppServer` returned.
 */
export function stopAppServer(started: StartedServer): void {
  const child = started.process;
  if (child?.pid === undefined) return;
  try {
    // The negative pid is the process group. Expo starts Metro as a child, and
    // killing only the parent leaves the bundler holding the port.
    process.kill(-child.pid);
  } catch {
    // It had already gone, which is the state this call wanted anyway.
  }
}

/** A page with nothing on it, which is how a running app is ended. */
const BLANK_PAGE = 'about:blank';

/**
 * Puts device storage into the state a surface needs, then reloads onto it.
 *
 * Everything is cleared first. Device storage on the web is `localStorage`, and
 * a run that inherited the marks and answers of the run before it would not be
 * repeatable.
 *
 * The app is ended between the write and the reload, by way of a blank page.
 * The instance whose storage was just rewritten is still running, and its auth
 * client keeps its own view of the session and writes that view back; the
 * second picture of a run then found the seeded session gone and the app on the
 * sign-in screen. Ending the instance first is what makes the seed hold.
 *
 * @param url - The app's address.
 * @param storageKey - Where the app's Supabase client keeps its session.
 * @param theme - The palette to force.
 * @param signedIn - Whether to seed the stub session.
 */
async function seedStorage(
  url: string,
  storageKey: string,
  theme: Theme,
  surface: AppSurface,
): Promise<void> {
  const session = surface.signedIn ? JSON.stringify(stubSession()) : null;
  const fixture = surface.fixtureGarden === true ? 'on' : null;
  await navigate(url);
  await chrome.evaluate(`() => {
    window.localStorage.clear();
    window.localStorage.setItem('trellis.theme-choice.v1', ${JSON.stringify(theme)});
    const session = ${JSON.stringify(session)};
    if (session !== null) window.localStorage.setItem(${JSON.stringify(storageKey)}, session);
    const fixture = ${JSON.stringify(fixture)};
    if (fixture !== null) window.localStorage.setItem(${JSON.stringify(HARNESS_GARDEN_KEY)}, fixture);
    return 'seeded';
  }`);
  await navigate(BLANK_PAGE);
  await navigate(url);
}

/**
 * How many times a navigation is asked for before the run is called failed.
 *
 * More than one, because a navigation that waits on a cold Metro bundle can be
 * abandoned by the browser before Metro answers, and asking again is the cure.
 */
const NAVIGATION_ATTEMPTS = 6;

/**
 * Navigates, and does not return until the browser really is on the page.
 *
 * The check is the point, and it is not defensive programming. The browser
 * abandons a navigation it finds slow, reports nothing, and leaves the previous
 * page in the tab. Everything after that reads a page from somewhere else: the
 * seed is written into the storage of whatever origin was still loaded, the
 * wait for the app's first paint passes against stale text, and the picture is
 * of a screen the run never drove to. On 2026-08-11 that produced pictures of
 * the prototype filed as the app, and a picture of the sign-in screen filed as
 * the season sheet. A comparison harness that can do that is worse than none.
 *
 * @param target - Where to go.
 * @throws {Error} When the browser is still somewhere else after every attempt.
 */
async function navigate(target: string): Promise<void> {
  for (let attempt = 0; attempt < NAVIGATION_ATTEMPTS; attempt += 1) {
    await chrome.open(target);
    const here = await chrome.evaluate<string>('() => window.location.href');
    if (here.startsWith(target)) return;
  }
  throw new Error(`The browser never reached ${target}. It is still on another page.`);
}

/**
 * Whether this text is on the page, ignoring case.
 *
 * Without case, because `innerText` reports text as it is drawn and the tab bar
 * draws its labels in capitals.
 *
 * @param needle - The text to look for.
 * @returns Whether the page is drawing it.
 */
async function pageSays(needle: string): Promise<boolean> {
  return await chrome.evaluate<boolean>(
    `() => document.body.innerText.toLowerCase().includes(${JSON.stringify(needle.toLowerCase())})`,
  );
}

/** How a wait for a surface ended. */
type Arrival = 'drawn' | 'signed-out';

/**
 * Waits until the app has painted something the surface is recognised by.
 *
 * A surface behind the session is watched for the sign-in screen as well, and
 * that is not a nicety. The session is seeded under a key derived from the
 * address the app was built with, so an app running a bundle built against a
 * different address reads a different key, finds nothing, and draws sign-in.
 * Waiting the full deadline out and then blaming the bundler sent an afternoon
 * after the wrong cause on 2026-08-11: the bundle was fine and Metro's cache
 * was holding one built with the example environment. So the sign-in screen
 * ends the wait rather than running it down.
 *
 * @param needle - Text that is on the surface and nowhere before it.
 * @param signedIn - Whether the surface is behind the session.
 * @returns What the app has drawn, or null while it has drawn neither.
 */
async function arrivalNow(needle: string, signedIn: boolean): Promise<Arrival | null> {
  if (await pageSays(needle)) return 'drawn';
  if (!signedIn) return null;
  return (await pageSays(SIGNED_OUT_TEXT)) ? 'signed-out' : null;
}

/**
 * Waits for one of those two answers, or gives up.
 *
 * @param needle - Text that is on the surface and nowhere before it.
 * @param signedIn - Whether the surface is behind the session.
 * @returns What the app drew.
 * @throws {Error} When the app never draws at all.
 */
async function waitForText(needle: string, signedIn: boolean): Promise<Arrival> {
  const deadline = Date.now() + RENDER_TIMEOUT_MS;
  while (Date.now() < deadline) {
    const arrival = await arrivalNow(needle, signedIn);
    if (arrival !== null) return arrival;
    await chrome.wait(RENDER_POLL_MS);
  }
  const drawn = await chrome.evaluate<string>('() => document.body.innerText.slice(0, 300)');
  throw new Error(
    `The app never drew ${needle}. It drew: ${drawn}\nCheck the Expo output for a bundling failure.`,
  );
}

/**
 * What the app draws once it is back where every run starts.
 *
 * Both are text that one screen says and no other does. The tab bar's own
 * labels were here until 2026-08-11, and `Tasks` is drawn by the tab bar on
 * every signed-in screen, so the gate passed on whatever screen happened to be
 * up and the steps were then clicked against it. `apps/app/src/day/copy.ts` and
 * `apps/app/src/sign-in/copy.ts` are where these two are written, and they are
 * restated rather than imported: the app is bundled by Metro and this harness
 * is run by Node, and the two programs are kept apart on purpose.
 */
const HOME_TEXT = {
  signedOut: 'You will not be asked for anything else until it is needed.',
  signedIn: 'Not today',
} as const;

/** A sentence only the sign-in screen says. */
const SIGNED_OUT_TEXT = HOME_TEXT.signedOut;

/**
 * How many times a surface is seeded before the run is called failed.
 *
 * More than one, because the app that is being reloaded can wipe the session
 * seeded for it on its way out, and the cure for that is to seed it again.
 */
const SEED_ATTEMPTS = 3;

/**
 * Seeds a surface's storage and reloads onto it, until the app takes it.
 *
 * @param surface - The surface to reach.
 * @param theme - The palette to draw it in.
 * @param context.url - The app's address.
 * @param context.storageKey - Where the app's Supabase client keeps its session.
 * @throws {Error} When the app keeps drawing sign-in.
 */
async function reachSurface(
  surface: AppSurface,
  theme: Theme,
  context: { readonly url: string; readonly storageKey: string },
): Promise<void> {
  const ready = surface.signedIn ? HOME_TEXT.signedIn : HOME_TEXT.signedOut;
  for (let attempt = 0; attempt < SEED_ATTEMPTS; attempt += 1) {
    await seedStorage(context.url, context.storageKey, theme, surface);
    if ((await waitForText(ready, surface.signedIn)) === 'drawn') return;
  }
  throw new Error(
    'The app kept refusing the seeded session and drawing sign-in. Its bundle is built against a different Supabase address than the manifest reports, so the session is in a key it never reads. Restart the dev server with `--clear`.',
  );
}

/**
 * Drives the app to one surface in one palette and photographs it.
 *
 * @param surface - The surface to reach.
 * @param theme - The palette to draw it in.
 * @param context.url - The app's address.
 * @param context.storageKey - Where the app's Supabase client keeps its session.
 * @param context.outputDirectory - Where the picture goes.
 * @returns The file that was written.
 */
async function capture(
  surface: AppSurface,
  theme: Theme,
  context: { readonly url: string; readonly storageKey: string; readonly outputDirectory: string },
): Promise<string> {
  await reachSurface(surface, theme, context);

  for (const step of surface.steps) {
    await chrome.clickByName(step);
    // The control keeps input focus after the click, and every control in this
    // app draws a focus ring. Leaving it on would put a ring in one picture and
    // not in the one it is compared against, which is a difference the harness
    // caused rather than one the app has.
    await chrome.evaluate(`() => {
      const focused = document.activeElement;
      if (focused && typeof focused.blur === 'function') focused.blur();
      return 'blurred';
    }`);
    await chrome.wait(STEP_SETTLE_MS);
  }

  // The last two things before the shutter, because the picture is named after a
  // surface and the surface has to be the one on the screen.
  await waitForText(surface.drawnWhen, false);
  const title = await chrome.evaluate<string>('() => document.title');
  if (title !== surface.titledWhen) {
    throw new Error(
      `The picture would be filed as ${surface.name}, and the screen under it is ${title} rather than ${surface.titledWhen}.`,
    );
  }

  await chrome.resizeToDevice();
  const file = join(context.outputDirectory, captureFileName(surface.name, theme, 'app'));
  await chrome.screenshot(file);
  return file;
}

/**
 * Stops a run that would photograph the wrong garden.
 *
 * A dev server somebody else started does not carry the flag that links the
 * fixture in, and a bundle without it draws the app's own one-space garden. The
 * surfaces that need the fixture would then quietly photograph the wrong thing
 * under the right name, which is the one failure a comparison harness must
 * never produce.
 *
 * @param started - What `startAppServer` returned.
 * @param surfaces - The surfaces this run was asked for.
 * @throws {Error} When a fixture surface was asked for on a reused server.
 */
function refuseReusedServer(started: StartedServer, surfaces: readonly AppSurface[]): void {
  if (started.process !== null) return;
  const needing = surfaces.filter((surface) => surface.fixtureGarden === true);
  if (needing.length === 0) return;
  throw new Error(
    `${needing.map((surface) => surface.name).join(', ')} need the fixture garden, which is linked in when this harness starts the dev server. The server on this port was started by somebody else. Stop it and run again.`,
  );
}

/**
 * Photographs a set of app surfaces in a set of palettes.
 *
 * @param options.surfaces - The surfaces to capture.
 * @param options.themes - The palettes to capture each one in.
 * @param options.outputDirectory - Where the pictures go.
 * @param options.port - The port the dev server runs on.
 * @returns Every file written, in the order it was written.
 */
export async function captureAppWeb({
  surfaces,
  themes,
  outputDirectory,
  port,
}: {
  readonly surfaces: readonly AppSurface[];
  readonly themes: readonly Theme[];
  readonly outputDirectory: string;
  readonly port: number;
}): Promise<readonly string[]> {
  const started = await startAppServer(port);
  refuseReusedServer(started, surfaces);
  try {
    const url = `http://${LOOPBACK}:${String(port)}/`;
    const storageKey = sessionStorageKey(await readSupabaseUrl(port));

    // The first navigation is what pays for the cold bundle, so that the first
    // capture's own deadline is not spent on it. Nothing is captured from it.
    await navigate(url);
    await chrome.resizeToDevice();

    const written: string[] = [];
    for (const surface of surfaces) {
      for (const theme of themes) {
        written.push(await capture(surface, theme, { url, storageKey, outputDirectory }));
      }
    }
    return written;
  } finally {
    stopAppServer(started);
  }
}
