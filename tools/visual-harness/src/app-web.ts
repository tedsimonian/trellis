import { spawn, type ChildProcess } from 'node:child_process';
import { join } from 'node:path';
import process from 'node:process';

import { REPO_ROOT } from '@trellis/config';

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
 * reload of a bundle Metro already has.
 */
const RENDER_TIMEOUT_MS = 300_000;

/** How often the harness looks to see whether the app has painted, in milliseconds. */
const RENDER_POLL_MS = 500;

/**
 * How long a tab change is given to settle, in milliseconds.
 *
 * The tab bar has no transition of its own, so this is a frame and a margin
 * rather than a wait on an animation.
 */
const TAB_SETTLE_MS = 300;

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

/** Waits until something answers on a port, or gives up. */
async function waitForPort(port: number, timeoutMs: number): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await portAnswers(port)) return;
    await new Promise((next) => setTimeout(next, SERVER_POLL_MS));
  }
  throw new Error(`Nothing came up on port ${String(port)}. See the Expo output above.`);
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

/**
 * Puts device storage into the state a surface needs, then reloads onto it.
 *
 * Everything is cleared first. Device storage on the web is `localStorage`, and
 * a run that inherited the marks and answers of the run before it would not be
 * repeatable.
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
  await chrome.evaluate(`() => {
    window.localStorage.clear();
    window.localStorage.setItem('trellis.theme-choice.v1', ${JSON.stringify(theme)});
    const session = ${JSON.stringify(session)};
    if (session !== null) window.localStorage.setItem(${JSON.stringify(storageKey)}, session);
    const fixture = ${JSON.stringify(fixture)};
    if (fixture !== null) window.localStorage.setItem(${JSON.stringify(HARNESS_GARDEN_KEY)}, fixture);
    return 'seeded';
  }`);
  await chrome.open(url);
}

/**
 * Waits until the app has painted something the surface is recognised by.
 *
 * Without case, because `innerText` reports text as it is drawn and the tab bar
 * draws its labels in capitals.
 *
 * @param needle - Text that is on the surface and nowhere before it.
 * @throws {Error} When it never appears.
 */
async function waitForText(needle: string): Promise<void> {
  const deadline = Date.now() + RENDER_TIMEOUT_MS;
  const wanted = needle.toLowerCase();
  while (Date.now() < deadline) {
    const found = await chrome.evaluate<boolean>(
      `() => document.body.innerText.toLowerCase().includes(${JSON.stringify(wanted)})`,
    );
    if (found) return;
    await chrome.wait(RENDER_POLL_MS);
  }
  const drawn = await chrome.evaluate<string>('() => document.body.innerText.slice(0, 300)');
  throw new Error(
    `The app never drew ${needle}. It drew: ${drawn}\nCheck the Expo output for a bundling failure.`,
  );
}

/** The word that means the app has finished its first paint, for each of the two gates. */
const READY_TEXT = { signedOut: 'Trellis', signedIn: 'Tasks' } as const;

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
  await seedStorage(context.url, context.storageKey, theme, surface);
  await waitForText(surface.signedIn ? READY_TEXT.signedIn : READY_TEXT.signedOut);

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
    await chrome.wait(TAB_SETTLE_MS);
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

    // The first navigation is what gives the page an origin to write storage
    // into. Nothing is captured from it.
    await chrome.open(url);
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
