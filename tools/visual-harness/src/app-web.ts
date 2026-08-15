import { spawn, type ChildProcess } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import process from 'node:process';
import { parseEnv } from 'node:util';

import { REPO_ROOT } from '@trellis/config';
import { tokens } from '@trellis/design-tokens';

import * as chrome from './chrome.js';
import { captureFileName, type Theme } from './device.js';
import { pinTextFace, servePinnedFace } from './pinned-face.js';
import { closeServer, LOOPBACK, portAnswers } from './server.js';
import type { AppSurface } from './surfaces.js';
import { countOf, formatDuration, formatSpans, startTrace, type Trace } from './trace.js';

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

/**
 * Where the app reads which garden to draw, and which of the two it is.
 *
 * `use-garden.harness.ts` states the key and the two names it takes. A surface
 * writes one of them or nothing at all, and nothing at all is the app's own
 * garden.
 */
const HARNESS_GARDEN_KEY = 'trellis.harness.garden.v1';

/**
 * Where the app reads whether to skip the onboarding gate.
 *
 * `use-season.harness.tsx` states the key. Every surface behind the tab bar
 * needs it, because the app draws onboarding until the device holds a season
 * and a browser has never been through onboarding.
 */
const HARNESS_SEASON_KEY = 'trellis.harness.season.v1';

/**
 * Where the app reads which onboarding screen to open on.
 *
 * `use-onboarding.harness.ts` states the key and the format. A surface that
 * names one deliberately leaves the season flag off, because a device that
 * holds a season is past onboarding and would draw the tab bar instead.
 */
const HARNESS_ONBOARDING_KEY = 'trellis.harness.onboarding.v1';

/**
 * Where the app reads which state to drive sign-in or sign-out to.
 *
 * `google-auth.harness.ts` states the key and the names it takes. Without it the
 * two cards' working, failed and returning drawings are all unreachable in a
 * browser: every one of them is behind a real Play Services call.
 */
const HARNESS_AUTH_KEY = 'trellis.harness.auth.v1';

/**
 * Where the app reads what to do about the daily message.
 *
 * `you/reach-account.harness.ts` and `you/message-entry.harness.ts` both read
 * it, and between them it decides what the account says and whether the row
 * opens the screen behind it. The shipped app draws that row as a statement, so
 * a surface that names nothing here gets exactly that.
 */
const HARNESS_REACH_KEY = 'trellis.harness.reach.v1';

/**
 * Where the app reads whether to hold the diary's answer log unread.
 *
 * `use-diary.harness.ts` states the key and the one name it takes. Without it
 * the lane's skeleton has no picture: the real read answers within a frame, so
 * there is nothing for a shutter to be quick enough for.
 */
const HARNESS_DIARY_KEY = 'trellis.harness.diary.v1';

/** The one state that key takes, which `use-diary.harness.ts` names. */
const HARNESS_DIARY_LOADING = 'loading';

/**
 * How long the Expo dev server is given to start listening, in milliseconds.
 *
 * Metro's cold start is the slow part, and on a first run it is also resolving
 * the whole workspace. Five minutes rather than three, because a continuous
 * integration runner starts with no Metro cache at all and no warm workspace to
 * resolve against, and three minutes was not enough for one on 2026-08-14.
 *
 * Ten rather than five from 16 August 2026, for the same reason a step further
 * along: a machine running other work beside the capture failed twice at five
 * minutes and finished at ten. It is a ceiling on a failure rather than a wait
 * anybody sits through, because the poll returns the moment the port answers.
 */
const SERVER_START_TIMEOUT_MS = 600_000;

/**
 * What the app's environment is filled in with when the repository has none.
 *
 * `apps/app/app.config.ts` refuses to return a config when a required public
 * value is missing, which is correct: a build with half an environment is worse
 * than no build. But a capture never signs in and never reaches Supabase, since
 * the harness seeds a stub session into device storage, so on a machine with no
 * `.env` the three values are the only thing standing between a fresh checkout
 * and a picture.
 *
 * These are stand-ins that satisfy the contract in `apps/app/src/env-contract.ts`
 * and reach nothing. The address is on `.invalid`, which RFC 2606 reserves so
 * that it can never resolve, so a run that did try to call out would fail at
 * once rather than quietly talking to a real project.
 *
 * They fill a gap and never cover a value. Anything the repository's own `.env`
 * or the surrounding shell already carries is left exactly as it is.
 */
const STAND_IN_ENV: Readonly<Record<string, string>> = {
  EXPO_PUBLIC_SUPABASE_URL: 'https://visual-harness.invalid',
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_visual_harness_stand_in',
  EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: 'visual-harness.apps.googleusercontent.com',
};

/** The repository's own environment file, which `apps/app/build-env.ts` reads too. */
const REPO_ENV_FILE = '.env';

/**
 * How much of the dev server's own output is kept, in characters.
 *
 * Enough to hold whatever Expo said before it gave up, and bounded because
 * Metro is chatty and nothing here should grow without a limit. The tail is
 * kept rather than the head: a failure is at the end.
 */
const SERVER_OUTPUT_KEPT = 4_000;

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

/**
 * Waits until something answers on a port, or gives up saying what was said.
 *
 * The dev server's own output is quoted into the failure rather than pointed
 * at. Until 2026-08-14 this said "See the Expo output above" while the server
 * was spawned with its output discarded, so there never was any: a run that
 * failed to start told the reader to go and read nothing. That cost a whole
 * continuous integration cycle to work out.
 *
 * @param port - The port to wait on.
 * @param timeoutMs - How long to wait.
 * @param said - What the dev server has printed so far.
 * @throws {Error} When nothing answers in time.
 */
async function waitForPort(port: number, timeoutMs: number, said: () => string): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await portAnswers(port)) return;
    await new Promise((next) => setTimeout(next, SERVER_POLL_MS));
  }
  const output = said().trim();
  const quoted = output.length === 0 ? 'It printed nothing at all.' : `It said:\n${output}`;
  throw new Error(
    `Nothing came up on port ${String(port)} in ${String(Math.round(timeoutMs / 1000))}s. ${quoted}`,
  );
}

/**
 * Keeps the tail of a child process's output, so a failure can quote it.
 *
 * @param child - The process.
 * @returns What it has printed so far, on both its streams, newest at the end.
 */
function keptOutput(child: ChildProcess): () => string {
  let kept = '';
  const keep = (chunk: Buffer | string): void => {
    kept = (kept + String(chunk)).slice(-SERVER_OUTPUT_KEPT);
  };
  child.stdout?.on('data', keep);
  child.stderr?.on('data', keep);
  return () => kept;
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

/**
 * The stand-in values the repository has no answer for.
 *
 * The same two sources `resolveBuildEnv` in `apps/app/build-env.ts` merges, read
 * the same way, so what this fills in is exactly what that would have failed on.
 *
 * @returns The names and values to add, which is empty on a configured machine.
 */
function standInEnv(): Record<string, string> {
  const onDisk = readRepoEnvFile();
  const filled: Record<string, string> = {};
  for (const [name, value] of Object.entries(STAND_IN_ENV)) {
    if (!alreadyAnswered(name, onDisk)) filled[name] = value;
  }
  return filled;
}

/**
 * Whether the machine already has a value for one of the three.
 *
 * @param name - The variable's name.
 * @param onDisk - What the repository's own environment file holds.
 * @returns Whether anything is there to leave alone.
 */
function alreadyAnswered(name: string, onDisk: Record<string, string | undefined>): boolean {
  const known = process.env[name] ?? onDisk[name];
  return known !== undefined && known !== '';
}

/**
 * The repository's environment file, as names to values.
 *
 * @returns What is in it, or nothing when there is no such file.
 */
function readRepoEnvFile(): Record<string, string | undefined> {
  try {
    return parseEnv(readFileSync(join(REPO_ROOT, REPO_ENV_FILE), 'utf8'));
  } catch {
    return {};
  }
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
      // Last, so it fills a gap and can never cover a real value.
      ...standInEnv(),
    },
    detached: true,
    // Piped rather than discarded, so a server that never comes up can say why.
    // Both streams are drained by `keptOutput`, which is what stops a chatty
    // Metro filling the pipe and blocking the child it was meant to be watching.
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const said = keptOutput(child);
  child.unref();

  await waitForPort(port, SERVER_START_TIMEOUT_MS, said);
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

/** A mark to write where the surface wants it, and nothing where it does not. */
function markWhen(wanted: boolean, value: string): string | null {
  return wanted ? value : null;
}

/**
 * The marks a surface names outright, each one the state a stand-in reads.
 *
 * Separate from the marks below because these three are written through rather
 * than decided: the surface names a state and the stand-in gets it. Keeping them
 * apart is also what keeps either half legible as the list grows.
 *
 * @param surface - The surface being reached.
 * @returns The three, with a null against every one this surface does not name.
 */
function namedMarks(surface: AppSurface): Readonly<Record<string, string | null>> {
  return {
    [HARNESS_ONBOARDING_KEY]: surface.onboardingAt ?? null,
    [HARNESS_AUTH_KEY]: surface.authAt ?? null,
    [HARNESS_REACH_KEY]: surface.reachAt ?? null,
  };
}

/**
 * Everything a surface needs in device storage, keyed by where the app reads it.
 *
 * A season and a screen of onboarding are the two halves of the same gate, so
 * exactly one of them is ever written.
 *
 * @param surface - The surface being reached.
 * @param storageKey - Where the app's Supabase client keeps its session.
 * @returns The marks, with a null against every one this surface does not want.
 */
function marksFor(
  surface: AppSurface,
  storageKey: string,
): Readonly<Record<string, string | null>> {
  return {
    [storageKey]: markWhen(surface.signedIn, JSON.stringify(stubSession())),
    [HARNESS_GARDEN_KEY]: surface.fixtureGarden ?? null,
    [HARNESS_SEASON_KEY]: markWhen(surface.signedIn && surface.onboardingAt === undefined, 'on'),
    [HARNESS_DIARY_KEY]: markWhen(surface.diaryLoading === true, HARNESS_DIARY_LOADING),
    ...namedMarks(surface),
  };
}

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
 * @param surface - The surface being reached.
 */
async function seedStorage(
  url: string,
  storageKey: string,
  theme: Theme,
  surface: AppSurface,
): Promise<void> {
  const marks = marksFor(surface, storageKey);
  await navigate(url);
  await chrome.evaluate(`() => {
    window.localStorage.clear();
    window.localStorage.setItem('trellis.theme-choice.v1', ${JSON.stringify(theme)});
    for (const [key, value] of Object.entries(${JSON.stringify(marks)})) {
      if (value !== null) window.localStorage.setItem(key, value);
    }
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
 * Whether this text is on the screen the app has on top, ignoring case.
 *
 * The screen on top and not the whole page. `chrome.pageText` says why the two
 * differ and what reading the whole page cost.
 *
 * Without case, because a name comes back as the design system's own copy while
 * several labels are drawn in capitals.
 *
 * @param text - Everything the page is holding, in both halves.
 * @param needle - The text to look for.
 * @returns Whether the screen on top is drawing it.
 */
function says(text: chrome.PageText, needle: string): boolean {
  return text.visible.toLowerCase().includes(needle.toLowerCase());
}

/** How a wait for a surface ended. */
type Arrival = 'drawn' | 'signed-out';

/**
 * What the app has drawn, out of one reading of the page.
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
 * One reading answers both questions, because the page is read over the same
 * bridge every other browser command uses and asking it twice a poll doubled the
 * cost of the harness's busiest loop.
 *
 * @param text - Everything the page is holding.
 * @param needle - Text that is on the surface and nowhere before it.
 * @param signedIn - Whether the surface is behind the session.
 * @returns What the app has drawn, or null while it has drawn neither.
 */
function arrivalIn(text: chrome.PageText, needle: string, signedIn: boolean): Arrival | null {
  if (says(text, needle)) return 'drawn';
  if (!signedIn) return null;
  return says(text, SIGNED_OUT_TEXT) ? 'signed-out' : null;
}

/** What a wait for a surface cost, and what it found. */
interface Waited {
  /** What the app drew. */
  readonly arrival: Arrival;
  /** How many times the page was read. */
  readonly looks: number;
}

/**
 * A wait, in the words a capture's own breakdown prints.
 *
 * @param waited - What the wait cost.
 * @returns The counts worth reading.
 */
function describeWait(waited: Waited): string {
  return countOf(waited.looks, 'look');
}

/**
 * Waits for one of those two answers, or gives up.
 *
 * **What it says when it gives up is the point.** A wait that only reports that
 * the app never drew something reads as a slow screen and is answered with a
 * longer deadline, which is how a day went on 2026-08-11. So this says how long
 * it waited, how many times it looked, what the screen on top was drawing, and
 * whether the words it wanted were on a screen the app was holding out of sight
 * behind that one. The last of those separates a screen that never arrived from
 * a step that never moved off the screen before it.
 *
 * @param needle - Text that is on the surface and nowhere before it.
 * @param signedIn - Whether the surface is behind the session.
 * @returns What the app drew, and what the wait cost.
 * @throws {Error} When the app never draws at all.
 */
async function waitForText(needle: string, signedIn: boolean): Promise<Waited> {
  const deadline = Date.now() + RENDER_TIMEOUT_MS;
  const began = Date.now();
  let looks = 0;
  let text: chrome.PageText = { visible: '', buried: '' };

  while (Date.now() < deadline) {
    text = await chrome.pageText();
    looks += 1;
    const arrival = arrivalIn(text, needle, signedIn);
    if (arrival !== null) return { arrival, looks };
    await chrome.wait(RENDER_POLL_MS);
  }

  const behind = text.buried.toLowerCase().includes(needle.toLowerCase())
    ? ' It is on a screen the app is holding behind the one on top, so the step before this one never moved off that screen.'
    : '';
  throw new Error(
    `The app never drew ${needle}. It waited ${formatDuration(Date.now() - began)} and looked ${String(looks)} times.${behind}\nThe screen on top drew: ${text.visible.slice(0, PAGE_TEXT_QUOTED)}\nCheck the Expo output for a bundling failure.`,
  );
}

/**
 * How much of the page's own text a failure quotes, in characters.
 *
 * Enough to recognise which screen is up and no more, because the rest of the
 * message is what a reader needs and a whole screen of copy buries it.
 */
const PAGE_TEXT_QUOTED = 300;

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

/** What it took to get the app back to where every run starts. */
interface Reached {
  /** How many times the storage had to be seeded before the app kept it. */
  readonly seeds: number;
  /** How many times the page was read while waiting for the app to draw. */
  readonly looks: number;
}

/**
 * What the app has to have drawn before a surface's steps are clicked.
 *
 * A surface with steps is reached by pressing them, so what has to be up first
 * is whichever half of the app those presses start from, and there is one
 * sentence for each half.
 *
 * **A surface with no steps is already the one the harness asked for**, so the
 * thing that proves the app arrived is the same sentence the shutter checks for.
 * That is true of onboarding, which is signed in and has no tab bar so neither
 * home sentence is ever drawn on it, and it is true of the sign-in screen's own
 * variants: the returning one draws Welcome back and none of the first run's
 * prose, so a run that waited on the home sentence waited its whole ten minutes
 * out on a screen that was already on the display. Measured 2026-08-12.
 *
 * @param surface - The surface being reached.
 * @returns Text that is on it and not on what came before it.
 */
function readyTextFor(surface: AppSurface): string {
  if (surface.steps.length === 0) return surface.drawnWhen;
  return surface.signedIn ? HOME_TEXT.signedIn : HOME_TEXT.signedOut;
}

/**
 * Seeds a surface's storage and reloads onto it, until the app takes it.
 *
 * @param surface - The surface to reach.
 * @param theme - The palette to draw it in.
 * @param context.url - The app's address.
 * @param context.storageKey - Where the app's Supabase client keeps its session.
 * @returns What getting there cost.
 * @throws {Error} When the app keeps drawing sign-in.
 */
async function reachSurface(
  surface: AppSurface,
  theme: Theme,
  context: { readonly url: string; readonly storageKey: string },
): Promise<Reached> {
  const ready = readyTextFor(surface);
  for (let attempt = 0; attempt < SEED_ATTEMPTS; attempt += 1) {
    await seedStorage(context.url, context.storageKey, theme, surface);
    const waited = await waitForText(ready, surface.signedIn);
    if (waited.arrival === 'drawn') return { seeds: attempt + 1, looks: waited.looks };
  }
  throw new Error(
    'The app kept refusing the seeded session and drawing sign-in. Its bundle is built against a different Supabase address than the manifest reports, so the session is in a key it never reads. Restart the dev server with `--clear`.',
  );
}

/**
 * Getting back to the start, in the words a capture's own breakdown prints.
 *
 * @param reached - What it cost.
 * @returns The counts worth reading. A second seed is worth saying and the first
 *   is not.
 */
function describeReach(reached: Reached): string {
  const parts = [countOf(reached.looks, 'look')];
  if (reached.seeds > 1) parts.push(countOf(reached.seeds, 'seed'));
  return parts.join(', ');
}

/**
 * A wait for the page to stop changing, in the words the breakdown prints.
 *
 * @param stillness - What the wait found.
 * @returns The counts worth reading.
 */
function describeStillness(stillness: chrome.Stillness): string {
  const commits = countOf(stillness.commits, 'change');
  return stillness.still ? commits : `${commits}, never went still`;
}

/**
 * Takes the focus ring off whatever was last pressed.
 *
 * The control keeps input focus after a click, and every control in this app
 * draws a focus ring. Leaving it on would put a ring in one picture and not in
 * the one it is compared against, which is a difference the harness caused
 * rather than one the app has.
 *
 * **This does not currently work, and the ring is in every picture reached by a
 * press.** Measured 2026-08-12 across four surfaces in both palettes, and a
 * second call after the last step had settled changed nothing, so it is not a
 * race with the web's own asynchronous focus. The app draws its ring off React
 * state set by `onFocus` and cleared by `onBlur`, and React listens for
 * `focusout` rather than `blur`, so the next thing to try is dispatching that
 * event rather than calling this method. Left in place because it is the right
 * shape and costs nothing; the ring is a harness artefact and no picture is
 * wrong about the app because of it.
 */
async function blurTheLastPress(): Promise<void> {
  await chrome.evaluate(`() => {
    const focused = document.activeElement;
    if (focused && typeof focused.blur === 'function') focused.blur();
    return 'blurred';
  }`);
}

/**
 * Scrolls every scrolling box on the page to its own foot.
 *
 * For a surface whose subject is below the fold. The Garden tab's purpose row is
 * the one that needs it, and `garden-plot.html` is explicit that being below the
 * fold is the design rather than an accident: "on a space as full as this one
 * the row is below the fold and is reached by scrolling the space the gardener
 * is already looking at, which is the right trade". A harness that could only
 * photograph the fold could never review it.
 *
 * Every box rather than a named one, because a React Native `ScrollView` is a
 * plain overflowing element on the web with no handle of its own to ask for.
 * On a 412dp phone screen only one box on any of these surfaces scrolls at all,
 * so the sweep and a named lookup reach the same element.
 */
async function scrollToFoot(): Promise<void> {
  await chrome.evaluate(`() => {
    const boxes = Array.from(document.querySelectorAll('*')).filter(
      (node) => node.scrollHeight - node.clientHeight > 1,
    );
    for (const box of boxes) box.scrollTop = box.scrollHeight;
    return String(boxes.length);
  }`);
}

/** What every capture in a run shares: where the app is, and where the face is. */
interface CaptureContext {
  /** The app's address. */
  readonly url: string;
  /** Where the app's Supabase client keeps its session. */
  readonly storageKey: string;
  /** Where the picture goes. */
  readonly outputDirectory: string;
  /** The port the pinned text face is served on. */
  readonly facePort: number;
}

/**
 * Drives the app to one surface in one palette and photographs it.
 *
 * @param surface - The surface to reach.
 * @param theme - The palette to draw it in.
 * @param trace - The capture's own stopwatch, which every stretch is recorded on.
 * @param context.url - The app's address.
 * @param context.storageKey - Where the app's Supabase client keeps its session.
 * @param context.outputDirectory - Where the picture goes.
 * @param context.facePort - The port the pinned text face is served on.
 * @returns The file that was written.
 */
async function capture(
  surface: AppSurface,
  theme: Theme,
  trace: Trace,
  context: CaptureContext,
): Promise<string> {
  await trace.measure(
    'reach',
    async () => await reachSurface(surface, theme, context),
    describeReach,
  );

  for (const step of surface.steps) {
    await trace.measure(
      `press ${step}`,
      async () => await chrome.clickByName(step),
      chrome.describePress,
    );
    await blurTheLastPress();
    // Motion, which the page reports no change for: a transition moves what is
    // already drawn. `STEP_SETTLE_MS` says why the wait is the length it is, and
    // the wait for a still page inside the next press covers everything a
    // transition does not.
    await chrome.wait(STEP_SETTLE_MS);
  }

  // The last two things before the shutter, because the picture is named after a
  // surface and the surface has to be the one on the screen.
  await trace.measure(
    'drawn',
    async () => await waitForText(surface.drawnWhen, false),
    describeWait,
  );
  const title = await chrome.evaluate<string>('() => document.title');
  if (title !== surface.titledWhen) {
    throw new Error(
      `The picture would be filed as ${surface.name}, and the screen under it is ${title} rather than ${surface.titledWhen}.`,
    );
  }

  // Pinned here rather than as the page loaded, because the declarations that
  // have to be rewritten are read off what the page is asking for and a page
  // that has drawn nothing is asking for nothing. It is one more reflow before
  // the resize, and the wait for a still page below covers both.
  await pinTextFace(context.facePort);

  // Resized before the page is asked whether it has stopped changing, because
  // the resize is itself a change: a layout at another width is one more commit,
  // and a shutter that beat it would photograph the page mid-reflow.
  await chrome.resizeToDevice();
  // After the resize and not before it. A layout at another width is a reflow,
  // and a box scrolled to its foot at one width is not at its foot at another.
  if (surface.scrolledToFoot === true) await scrollToFoot();
  await trace.measure('still', async () => await chrome.waitUntilStill(), describeStillness);

  const file = join(context.outputDirectory, captureFileName(surface.name, theme, 'app'));
  await chrome.screenshot(file);
  return file;
}

/**
 * Photographs one surface and says where the time went, pass or fail.
 *
 * The breakdown is printed either way, and printing it on a failure is the half
 * that matters: a run that fails two steps into the app has to say which step,
 * how long it had been waiting and what it was waiting on, or the next person
 * reads a stalled screen into it and lengthens a deadline that never expired.
 *
 * @param surface - The surface to reach.
 * @param theme - The palette to draw it in.
 * @param context.url - The app's address.
 * @param context.storageKey - Where the app's Supabase client keeps its session.
 * @param context.outputDirectory - Where the picture goes.
 * @param context.facePort - The port the pinned text face is served on.
 * @returns The file that was written.
 */
async function tracedCapture(
  surface: AppSurface,
  theme: Theme,
  context: CaptureContext,
): Promise<string> {
  const trace = startTrace();
  try {
    return await capture(surface, theme, trace, context);
  } finally {
    process.stdout.write(
      `${surface.name}.${theme}  ${formatDuration(trace.elapsed())}  ${formatSpans(trace.spans())}\n`,
    );
  }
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
  const needing = surfaces.filter(
    (surface) => surface.fixtureGarden !== undefined || surface.onboardingAt !== undefined,
  );
  if (needing.length === 0) return;
  throw new Error(
    `${needing.map((surface) => surface.name).join(', ')} need a stand-in that is linked in when this harness starts the dev server. The server on this port was started by somebody else. Stop it and run again.`,
  );
}

/**
 * Photographs a set of app surfaces in a set of palettes.
 *
 * @param options.surfaces - The surfaces to capture.
 * @param options.themes - The palettes to capture each one in.
 * @param options.outputDirectory - Where the pictures go.
 * @param options.port - The port the dev server runs on.
 * @param options.facePort - The port to serve the pinned text face on.
 * @returns Every file written, in the order it was written.
 */
export async function captureAppWeb({
  surfaces,
  themes,
  outputDirectory,
  port,
  facePort,
}: {
  readonly surfaces: readonly AppSurface[];
  readonly themes: readonly Theme[];
  readonly outputDirectory: string;
  readonly port: number;
  readonly facePort: number;
}): Promise<readonly string[]> {
  const started = await startAppServer(port);
  refuseReusedServer(started, surfaces);
  const faceServer = await servePinnedFace(facePort);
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
        written.push(
          await tracedCapture(surface, theme, { url, storageKey, outputDirectory, facePort }),
        );
      }
    }
    return written;
  } finally {
    stopAppServer(started);
    await closeServer(faceServer);
  }
}
