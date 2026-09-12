import { spawn, type ChildProcess } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import process from 'node:process';
import { parseEnv } from 'node:util';

import { REPO_ROOT } from '@trellis/config';
import { tokens } from '@trellis/design-tokens';

import * as chrome from './chrome.js';
import { captureFileName, DRAWN_FRAME, wordsFileName, type Frame, type Theme } from './device.js';
import { canvasColour, frameColourSource } from './palette.js';
import { pinTextFace, servePinnedFace } from './pinned-face.js';
import { claimFor, computedClaimSource } from './proof.js';
import { type Repainted } from './repaint.js';
import {
  drawnSignalFor,
  missingFrom,
  readySignalFor,
  sentencesIn,
  wrongScreensFor,
  type Signal,
  type WrongScreen,
} from './ready.js';
import { closeServer, LOOPBACK, portAnswers } from './server.js';
import { STUB_USER } from './stub-user.js';
import { drawnSentencesOf, seasonIsWithheld, type AppSurface } from './surfaces.js';
import { countOf, formatDuration, formatSpans, startTrace, type Trace } from './trace.js';
import { writeReading } from './words.js';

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
 * `you/reach-account.harness.ts` reads it, and it decides what the account says
 * about being reached. Without it the row is missing from every picture of the
 * You tab: the session the harness seeds is a stub the real project would
 * refuse, so a live read answers nothing at all.
 */
const HARNESS_REACH_KEY = 'trellis.harness.reach.v1';

/**
 * Where `time-investment-account.harness.ts` reads the week it stands in for.
 *
 * The same stand-in and the same reason the reach one has: the account is a
 * stub session the real project would refuse, so a live read answers nothing at
 * all and the second row of `Garden` would be missing from every picture of the
 * tab, along with the whole view that row opens.
 */
const HARNESS_TIME_INVESTMENT_KEY = 'trellis.harness.time-investment.v1';

/**
 * Where the app reads whether the phone will let anything through.
 *
 * `notify/use-permission.harness.ts` states the key and the one name it takes.
 * The real read is a platform call a browser answers with a refusal, so without
 * this every picture of the You tab and of the notifications view behind it
 * would draw the refusing state, which is one state of each rather than the
 * resting one.
 */
const HARNESS_NOTIFICATIONS_KEY = 'trellis.harness.notifications.v1';

/**
 * Where the app reads which palette to draw, while it is already running.
 *
 * `use-theme.harness.ts` states the key and the event, and says why the real
 * hook cannot follow the app's own `trellis.theme-choice.v1` after it has read
 * it once. Both are written: this one is what a running app follows, and that
 * one is what a reload would land on, so a re-seed in the middle of a visit
 * still comes back on the palette the visit is in.
 */
const HARNESS_THEME_KEY = 'trellis.harness.theme.v1';

/**
 * The gardener's own stored theme, which the app owns and this seeds.
 *
 * `THEME_CHOICE_KEY` in `apps/app/src/device-keys.ts`. Restated rather than
 * imported, because the app is bundled by Metro and this harness is run by
 * Node, which is the same wall `ready.ts` and `flow.ts` restate the app's own
 * copy across.
 */
const THEME_CHOICE_KEY = 'trellis.theme-choice.v1';

/** The event that stand-in listens for, fired once the key above has been written. */
const HARNESS_THEME_EVENT = 'trellis.harness.theme';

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
 * Where the app reads which of five of the quiet strip's states to draw.
 *
 * `notice.harness.ts` states the key and the five names it takes. Without it four
 * of the five have no picture at all and the two freshness states depend on the
 * day the run happened, so the set `scenario-add-space.html` draws as one set
 * could never be reviewed as one.
 */
const HARNESS_NOTICE_KEY = 'trellis.harness.notice.v1';

/**
 * Where the app reads what the read of the gardener's garden answered.
 *
 * `garden/restore.harness.ts` states the key and the one name it takes. Without
 * it the surface the app draws instead of setting up has no picture: reaching it
 * needs a Supabase project that refuses a read, and this route carries none.
 */
const HARNESS_GARDEN_READ_KEY = 'trellis.harness.garden-read.v1';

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

/**
 * How long the surface itself is given to draw its own sentence, in
 * milliseconds.
 *
 * Half a minute rather than ten of them, because the two waits are about two
 * different things and only the first of them can be slow. By the time this
 * one runs the bundle is built, the app has painted, the readiness gate has
 * passed and every step has been pressed onto a page that had already stopped
 * moving. A sentence that is not there within half a minute of that is not
 * coming, and the ceiling is set at the same half minute the device route gives
 * an arrival for the same reason.
 *
 * **It is the ten-minute silence this exists to end.** On 19 August 2026
 * `diary-filed` waited here for a diary entry the seeded season was never going
 * to file, held the whole run for its full ten minutes, and then reported a
 * timeout that read like a bundling failure. A press is already bounded at
 * fifteen seconds by `CONTROL_TIMEOUT_MS`, so this was the one wait in a capture
 * that could go silent for that long. The words are stated by a fixture now and
 * cannot move again, but the class can: any surface waiting on a sentence its
 * own screen does not say fails here in seconds, with the sentence and the
 * screen both named.
 */
const DRAWN_TIMEOUT_MS = 30_000;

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
 * The stand-ins a surface names outright, and where each one reads its state.
 *
 * A table rather than a line each, so adding one is a row rather than another
 * branch in the function below.
 */
const NAMED_STAND_INS: readonly {
  readonly key: string;
  readonly named: (surface: AppSurface) => string | undefined;
}[] = [
  { key: HARNESS_ONBOARDING_KEY, named: (surface) => surface.onboardingAt },
  { key: HARNESS_AUTH_KEY, named: (surface) => surface.authAt },
  { key: HARNESS_REACH_KEY, named: (surface) => surface.reachAt },
  { key: HARNESS_TIME_INVESTMENT_KEY, named: (surface) => surface.timeInvestmentAt },
  { key: HARNESS_NOTIFICATIONS_KEY, named: (surface) => surface.notificationsAt },
  { key: HARNESS_NOTICE_KEY, named: (surface) => surface.noticeAt },
  { key: HARNESS_GARDEN_READ_KEY, named: (surface) => surface.gardenReadAt },
];

/**
 * The marks a surface names outright, each one the state a stand-in reads.
 *
 * Separate from the marks below because these are written through rather than
 * decided: the surface names a state and the stand-in gets it. Keeping them apart
 * is also what keeps either half legible as the list grows.
 *
 * @param surface - The surface being reached.
 * @returns One entry per stand-in, with a null against every one this surface
 *          does not name.
 */
function namedMarks(surface: AppSurface): Readonly<Record<string, string | null>> {
  return Object.fromEntries(
    NAMED_STAND_INS.map((standIn) => [standIn.key, standIn.named(surface) ?? null]),
  );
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
    // A season, a screen of onboarding and a read that did not happen are three
    // readings of one gate, so exactly one of them is ever written.
    // `seasonIsWithheld` holds that rule, in the same file the check that a
    // surface named one of the other two reads.
    [HARNESS_SEASON_KEY]: markWhen(surface.signedIn && !seasonIsWithheld(surface), 'on'),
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
  await navigateUnlessThere(url);
  await chrome.evaluate(`() => {
    window.localStorage.clear();
    for (const key of ${JSON.stringify([THEME_CHOICE_KEY, HARNESS_THEME_KEY])}) {
      window.localStorage.setItem(key, ${JSON.stringify(theme)});
    }
    for (const [key, value] of Object.entries(${JSON.stringify(marks)})) {
      if (value !== null) window.localStorage.setItem(key, value);
    }
    return 'seeded';
  }`);
  await navigate(BLANK_PAGE);
  await navigate(url);
}

/**
 * Puts the browser on the app's origin, where it is not already there.
 *
 * The seed is written into the app's own storage, so the browser has to be on
 * the app before it can be written. Every capture leaves it there, and the run's
 * own first navigation puts it there before the first capture, so on the
 * ordinary path this reads one value and loads nothing.
 *
 * **The load it skips was never wanted.** It drew the app against the storage
 * the previous surface was seeded with, and everything under it was then
 * cleared, seeded again and reloaded. It cost a whole page load per surface:
 * measured on 24 August 2026, `reach` averaged 4.51 s a surface with it and
 * 3.33 s without, which is 80 s of a 134-picture run.
 *
 * The reading is what keeps this honest: a run whose previous capture failed, or
 * a browser that went somewhere on its own, is navigated exactly as before.
 *
 * @param url - The app's address.
 */
async function navigateUnlessThere(url: string): Promise<void> {
  const here = await chrome.evaluate<string>('() => window.location.href');
  if (here.startsWith(url)) return;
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

/** How a wait for a signal ended: on the screen it wanted, or on a wrong one. */
type Arrival = 'shown' | WrongScreen['arrival'];

/**
 * What the app is showing, out of one reading of the page.
 *
 * The wrong screens are watched for alongside the right one, and that is not a
 * nicety: each of them is a state the app really settles into and will never
 * leave, so a wait that only watched for the signal would spend its whole
 * ten-minute deadline on a page that had already answered. `wrongScreensFor` in
 * `ready.ts` says which they are and what each one means.
 *
 * One reading answers every question, because the page is read over the same
 * bridge every other browser command uses and asking it twice a poll doubled the
 * cost of the harness's busiest loop.
 *
 * @param page - What one reading of the page said.
 * @param signal - What the app has to show.
 * @param wrong - The screens this wait ends on because they are the wrong one.
 * @returns What the app is showing, or null while it is showing none of them.
 */
function arrivalIn(
  page: chrome.PageReading,
  signal: Signal,
  wrong: readonly WrongScreen[],
): Arrival | null {
  if (signal.shown(page)) return 'shown';
  return wrong.find((each) => each.signal.shown(page))?.arrival ?? null;
}

/** What a wait for a signal cost, and what it found. */
interface Waited {
  /** What the app showed. */
  readonly arrival: Arrival;
  /** How many times the page was read. */
  readonly looks: number;
  /**
   * What the router said was on top, in the reading that ended the wait.
   *
   * Carried out rather than asked for again. The reading already holds it, and
   * asking a second time is both one more browser command per picture and a
   * question about a slightly later page than the one that answered.
   */
  readonly title: string;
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
 * How much of the page's own text a failure quotes, in characters.
 *
 * Enough to recognise which screen is up and no more, because the rest of the
 * message is what a reader needs and a whole screen of copy buries it.
 */
const PAGE_TEXT_QUOTED = 300;

/**
 * What the page was showing when a wait gave up, in the words the failure prints.
 *
 * The two answers are different failures and a reader has to be able to tell
 * them apart. A page with nothing on it at all never received a bundle, and the
 * dev server's own output is where that is; a page with a screen on it drew
 * something and the wait was for the wrong thing or on the wrong screen, and
 * the title names which screen it was.
 *
 * @param page - The last reading taken.
 * @returns What to say about it.
 */
function whatThePageShowed(page: chrome.PageReading): string {
  if (page.visible.trim() === '') {
    return 'The page drew nothing at all, so the bundle never reached the browser. The dev server output above is where that failure is.';
  }
  return `The router said the screen on top was ${page.title}, and it drew: ${page.visible.slice(0, PAGE_TEXT_QUOTED)}`;
}

/**
 * Whether what was waited for was out of sight behind the screen on top, in the
 * words the failure prints.
 *
 * This is what separates a screen that never arrived from a step that never
 * moved off the screen before it.
 *
 * @param signal - What the app had to show.
 * @param page - The last reading taken.
 * @returns The note, or nothing when it was not behind anything.
 */
function whatWasHeldBehind(signal: Signal, page: chrome.PageReading): string {
  if (!signal.heldOutOfSight(page)) return '';
  return ' It is on a screen the app is holding behind the one on top, so the step before this one never moved off that screen.';
}

/**
 * Which of the sentences a wait wanted the page was not drawing, in the words
 * the failure prints.
 *
 * Said only where more than one was wanted, because a wait on a single sentence
 * has already named it in `signal.named` and a second copy of it says nothing.
 * A surface recognised by one row per group that waits on a read of its own is
 * what this is for: the whole list says the screen was not ready, and the subset
 * says which group never arrived.
 *
 * @param signal - What the app had to show.
 * @param page - The last reading taken.
 * @returns The note, or nothing where there is no subset to name.
 */
function whatWasMissing(signal: Signal, page: chrome.PageReading): string {
  if (signal.sentences.length < 2) return '';
  const missing = signal.missingIn(page);
  if (missing.length === 0) return '';
  return ` It was not drawing ${missing.map((one) => JSON.stringify(one)).join(', ')}.`;
}

/**
 * Waits for one of those two answers, or gives up.
 *
 * **What it says when it gives up is the point.** Every failure this wait can
 * produce is a timeout, and until 2026-08-16 it named itself a bundling failure
 * instead. `garden-crowded` waits on a signed-in gate that the surface could
 * never satisfy, spent its whole ten minutes on it and then sent the next
 * person to read Metro's output, where there was nothing wrong. So this says
 * what it is, which surface it was on, what it was waiting for, how long it
 * waited, how many times it looked, what the page was showing, and whether what
 * it wanted was out of sight behind the screen on top.
 *
 * **How long it waits is the caller's decision, and the two callers differ by a
 * factor of twenty.** The readiness gate ahead of the steps pays for a cold web
 * bundle and is given ten minutes for it; the shutter's own wait afterwards is
 * given half a minute, because everything slow is already behind it. See
 * `DRAWN_TIMEOUT_MS`.
 *
 * @param signal - What the app has to show.
 * @param wrong - The screens this wait ends on because they are the wrong one.
 * @param surfaceName - The surface being captured, which the failure names.
 * @param timeoutMs - How long to give it.
 * @returns What the app showed, and what the wait cost.
 * @throws {Error} When the app never shows it.
 */
async function waitFor(
  signal: Signal,
  wrong: readonly WrongScreen[],
  surfaceName: string,
  timeoutMs: number,
): Promise<Waited> {
  const began = Date.now();
  const deadline = began + timeoutMs;
  let looks = 0;
  let page: chrome.PageReading = { title: '', visible: '', buried: '' };

  // Asked once rather than per look: a reading is bounded, so it has to be told
  // which sentences to carry back, and the set does not change while the wait
  // runs. See `Signal.sentences`.
  const asking = sentencesIn([signal, ...wrong.map((each) => each.signal)]);

  while (Date.now() < deadline) {
    page = await chrome.readPage(asking);
    looks += 1;
    const arrival = arrivalIn(page, signal, wrong);
    if (arrival !== null) return { arrival, looks, title: page.title };
    await chrome.wait(RENDER_POLL_MS);
  }

  throw new Error(
    `${surfaceName} timed out waiting to be ready. It waited ${formatDuration(Date.now() - began)} for ${signal.named} and looked ${countOf(looks, 'time')}.${whatWasMissing(signal, page)}${whatWasHeldBehind(signal, page)}\n${whatThePageShowed(page)}`,
  );
}

/**
 * How many times a surface is seeded before the run is called failed.
 *
 * More than one, because the app that is being reloaded can wipe the session
 * seeded for it on its way out, and the cure for that is to seed it again.
 */
const SEED_ATTEMPTS = 3;

/**
 * What the shutter's own wait watches for besides the sentence it wants, which
 * is nothing.
 *
 * By then the readiness gate has already proved the app is on the surface, and
 * the steps between the two are presses on that surface's own controls. A wrong
 * screen at this point would be a step that navigated, which is a different
 * failure and one the title check below already names.
 */
const NO_WRONG_SCREENS: readonly WrongScreen[] = [];

/**
 * What a surface that fell through to a real database read is told, in the
 * words the failure prints.
 *
 * @param surfaceName - The surface that fell through.
 * @returns The whole message.
 */
function fellThroughToTheRealRead(surfaceName: string): string {
  return `${surfaceName} drew the screen the app draws when it cannot reach the gardener's garden, which is not the surface asked for. It is signed in with no season on the device, so the app asked the database, and the session this harness seeds is a stub no real project can decode. Name what the read answered with \`gardenReadAt\` on the surface in \`surfaces.ts\`, and give that answer a state in \`apps/app/src/garden/restore.harness.ts\`.`;
}

/** What it took to get the app back to where every run starts. */
interface Reached {
  /** How many times the storage had to be seeded before the app kept it. */
  readonly seeds: number;
  /** How many times the page was read while waiting for the app to draw. */
  readonly looks: number;
}

/**
 * Seeds a surface's storage and reloads onto it, until the app takes it.
 *
 * @param surface - The surface to reach.
 * @param theme - The palette to draw it in.
 * @param context.url - The app's address.
 * @param context.storageKey - Where the app's Supabase client keeps its session.
 * @returns What getting there cost.
 * @throws {Error} When the app keeps drawing sign-in, or drew the out-of-reach
 *   screen because this surface fell through to a real database read.
 */
async function reachSurface(
  surface: AppSurface,
  theme: Theme,
  context: { readonly url: string; readonly storageKey: string },
): Promise<Reached> {
  const ready = readySignalFor(surface);
  const wrong = wrongScreensFor(surface);
  for (let attempt = 0; attempt < SEED_ATTEMPTS; attempt += 1) {
    await seedStorage(context.url, context.storageKey, theme, surface);
    const waited = await waitFor(ready, wrong, surface.name, RENDER_TIMEOUT_MS);
    if (waited.arrival === 'shown') return { seeds: attempt + 1, looks: waited.looks };
    // Seeding again is the cure for a session the app wiped on its way out, and
    // it is no cure at all for a read that went out and was refused. Seeding
    // that surface twice more would only be refused twice more.
    if (waited.arrival === 'garden-out-of-reach') {
      throw new Error(fellThroughToTheRealRead(surface.name));
    }
  }
  throw new Error(
    'The app kept refusing the seeded session and drawing sign-in. Its bundle is built against a different Supabase address than the manifest reports, so the session is in a key it never reads. Delete `node_modules/.cache/visual-harness-metro`, which is the bundler store this harness hands its own dev server, and run again.',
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
  const parts = [countOf(stillness.commits, 'change')];
  if (!stillness.still) parts.push('never went still');
  return parts.join(', ');
}

/**
 * A repaint of the whole page, in the words the breakdown prints.
 *
 * The wait rather than a count, because there is one frame to wait for and the
 * only thing worth reading is whether the browser took an ordinary frame over it
 * or something much longer.
 *
 * @param repainted - What it cost.
 * @returns How long the fresh frame took.
 */
function describeRepaint(repainted: Repainted): string {
  return `${String(repainted.waited)} ms to the frame`;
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
 * Which end of its own scrolling boxes a picture is taken at.
 *
 * `head` is where every screen lands and where the prototype is drawn. `foot` is
 * for a surface whose subject the design system puts last on a screen.
 */
type ScrollEdge = 'head' | 'foot';

/** Where `scrollTop` is put for each end, as the browser's own expression. */
const SCROLL_TOP_AT: Readonly<Record<ScrollEdge, string>> = {
  head: '0',
  foot: 'box.scrollHeight',
};

/**
 * Scrolls every scrolling box on the page to one of its own ends.
 *
 * **The foot** is for a surface whose subject is below the fold. The Garden
 * tab's purpose row is the one that needs it, and `garden-plot.html` is explicit
 * that being below the fold is the design rather than an accident: "on a space
 * as full as this one the row is below the fold and is reached by scrolling the
 * space the gardener is already looking at, which is the right trade". A harness
 * that could only photograph the fold could never review it.
 *
 * **The head** is every other surface, and it is stated rather than assumed
 * because a press moves the page. `clickByName` presses through the developer
 * tools, which bring a control into view before clicking it, so a surface whose
 * last step names a control below the fold is photographed wherever that scroll
 * left it. That is a fact about how the harness reached the screen and not about
 * the screen, and the prototype is never scrolled at all, so the two sides then
 * hold different content in the same rows.
 *
 * `garden-allotment-quiets` is where that was measured, on 18 August 2026: the
 * prototype draws its quiet panel's heading at row 611, on screen, and the app
 * draws it several hundred rows below the fold, so the click scrolled first and
 * wherever it left the box was what got photographed. Naming the sentence its
 * picture starts at instead, which is `scrollToTheHeadOf` below, was what made
 * its two pictures byte for byte identical. That surface went with the folded
 * panel on 3 September 2026 and no surface names a sentence today, so what is
 * below is kept for the next one whose subject lands at neither end rather than
 * for one that has it.
 *
 * Every box rather than a named one, because a React Native `ScrollView` is a
 * plain overflowing element on the web with no handle of its own to ask for.
 * On a 412dp phone screen only one box on any of these surfaces scrolls at all,
 * so the sweep and a named lookup reach the same element.
 *
 * @param edge - Which end of each box to put the picture at.
 */
async function scrollEveryBoxTo(edge: ScrollEdge): Promise<void> {
  await chrome.evaluate(`() => {
    const boxes = Array.from(document.querySelectorAll('*')).filter(
      (node) => node.scrollHeight - node.clientHeight > 1,
    );
    for (const box of boxes) box.scrollTop = ${SCROLL_TOP_AT[edge]};
    return String(boxes.length);
  }`);
}

/**
 * Scrolls the box a sentence is in until that sentence stands at its head.
 *
 * For a subject at neither end of a long screen. The allotment's disclosed quiet
 * panel is the one: it sits under a scene, two task cards and the roll call of
 * what is growing here, so the head of the box holds the space and the foot
 * holds the rows that name and describe it, and neither picture holds the panel.
 *
 * The first element with no children of its own that carries the sentence,
 * rather than any element containing it: every ancestor up to the document
 * carries it too, and scrolling the outermost of those would move nothing.
 * Matched without case, which is the rule `sentenceSignal` states and for the
 * same reason: a name comes back as the design system's own copy while several
 * labels are drawn in capitals.
 *
 * `scrollIntoView` rather than arithmetic over `scrollTop`, so that the browser
 * decides which of the nested boxes actually scrolls and clamps the result at
 * the end of whichever one does. A screen with too little under its subject to
 * put it at the head therefore comes to rest at the foot, which is the honest
 * answer rather than a failure.
 *
 * Every box goes back to its head first, because `scrollIntoView` moves only the
 * boxes the sentence is inside and a press earlier in the run may have moved one
 * it is not. Only one box scrolls on any of these surfaces at a phone's width,
 * so today that costs nothing and the picture is the same one whether or not
 * that stays true.
 *
 * @param sentence - The words the picture starts at.
 * @throws {Error} When the page is not drawing them, which would file a picture
 *   of the head under a name that promises the subject.
 */
async function scrollToTheHeadOf(sentence: string): Promise<void> {
  await scrollEveryBoxTo('head');
  const found = await chrome.evaluate<string>(`() => {
    const wanted = ${JSON.stringify(sentence.toLowerCase())};
    const holder = Array.from(document.querySelectorAll('*')).find(
      (node) =>
        node.children.length === 0 && (node.textContent ?? '').toLowerCase().includes(wanted),
    );
    if (holder === undefined) return 'nowhere';
    holder.scrollIntoView({ block: 'start', inline: 'nearest' });
    return 'scrolled';
  }`);
  if (found === 'scrolled') return;
  throw new Error(
    `The picture was to start at ${JSON.stringify(sentence)} and the page is not drawing those words, so it would hold the head of the screen under a name that promises the subject.`,
  );
}

/**
 * Puts the box where the surface says its picture is taken from.
 *
 * @param surface - The surface about to be photographed.
 */
async function scrollForTheShutter(surface: AppSurface): Promise<void> {
  const scrolledTo = surface.scrolledTo;
  if (scrolledTo === undefined) {
    await scrollEveryBoxTo('head');
    return;
  }
  if (scrolledTo === 'foot') {
    await scrollEveryBoxTo('foot');
    return;
  }
  await scrollToTheHeadOf(scrolledTo.headOf);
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
  /** The rectangle the picture is taken in. */
  readonly frame: Frame;
}

/**
 * Refuses a capture whose page is not drawing the stylesheet this branch is about.
 *
 * The one check that is not about words. A surface whose whole subject is a
 * geometry says what its own box has to compute to, so a capture taken against a
 * bundle Metro cached before the change fails here rather than being filed as a
 * picture of the change. `proof.ts` says what it proves and what it does not.
 *
 * @param surface - The surface about to be photographed.
 * @throws {Error} When the page answers something other than the surface's claim.
 */
async function refuseAnotherStylesheet(surface: AppSurface): Promise<void> {
  const claim = claimFor(surface);
  if (claim === null) return;
  // The first line the surface names, and that is enough because `claimFor`
  // answers only for a surface carrying a `noticeAt` and every one of those
  // names a single line. A surface recognised by one row per gated group has no
  // geometry claim of its own to read. `surfaces.test.ts` is what holds that,
  // under `the geometry a notice proves about its own box`, so the day one of
  // these surfaces is widened it fails there rather than here.
  const [claimedBy] = drawnSentencesOf(surface.drawnWhen);
  const drawn = await chrome.evaluate<string>(computedClaimSource(claimedBy));
  if (drawn === claim.is) return;
  throw new Error(
    `${surface.name} would be filed with ${claim.named} reading ${drawn} rather than ${claim.is}. The page is drawing another stylesheet than the one this branch is about.`,
  );
}

/**
 * How long the app is given to come round to the palette it was asked for, in
 * milliseconds.
 *
 * The change is one React state update and a cross fade whose halves total
 * `theme.switchDuration`, so this is a ceiling on a failure rather than a wait
 * anybody sits through: the poll returns the frame the swap lands on. Five
 * seconds is the same order the shutter's own sentence wait is set at and far
 * clear of a loaded machine.
 */
const PALETTE_TIMEOUT_MS = 5_000;

/**
 * How long to leave between two readings of the frame, in milliseconds.
 *
 * A floor rather than a pace: every reading is a command through the browser
 * bridge, which is a process of its own and costs far more than this. The half
 * of the fade being waited on is 100 ms, so in practice the first reading is
 * the one that answers and this is what stops a stalled app being asked in a
 * tight loop.
 */
const PALETTE_POLL_MS = 50;

/** What moving the palette cost. */
interface Switched {
  /** How many times the frame was asked before it answered the new canvas. */
  readonly looks: number;
}

/**
 * Moving a palette, in the words a capture's own breakdown prints.
 *
 * @param switched - What it cost.
 * @returns The count worth reading.
 */
function describeSwitch(switched: Switched): string {
  return countOf(switched.looks, 'look');
}

/**
 * Moves the running app onto another palette, and proves it moved.
 *
 * **This is what makes one visit serve both pictures.** Every screen used to be
 * reached once per palette: storage cleared, the other theme written, the page
 * reloaded, the app repainted and the same steps pressed again. The second half
 * of that is the same screen a second time, and across the catalogue it was a
 * fifth of the run. Nothing about the pictures changes, because the palette is
 * the only thing that differs between a pair and every check the shutter makes
 * is still made once per palette.
 *
 * **The proof is the point.** A switch that quietly did nothing would file two
 * pictures of one palette under two names, which is the failure this harness
 * exists to refuse rather than to produce. So the app's own frame is asked what
 * it is filled with until it answers the canvas of the palette that was asked
 * for, and a switch that never lands fails the run and names both colours.
 * Reading the frame is also what waits out the cross fade's first half, since
 * the palette underneath swaps at the midpoint of it.
 *
 * @param theme - The palette to move to.
 * @returns What it cost.
 * @throws {Error} When the app never comes round to it.
 */
async function switchPalette(theme: Theme): Promise<Switched> {
  const wanted = canvasColour(theme);
  await chrome.evaluate(`() => {
    for (const key of ${JSON.stringify([THEME_CHOICE_KEY, HARNESS_THEME_KEY])}) {
      window.localStorage.setItem(key, ${JSON.stringify(theme)});
    }
    window.dispatchEvent(new Event(${JSON.stringify(HARNESS_THEME_EVENT)}));
    return 'asked';
  }`);

  const deadline = Date.now() + PALETTE_TIMEOUT_MS;
  let looks = 0;
  let drawn = '';
  while (Date.now() < deadline) {
    drawn = await chrome.evaluate<string>(frameColourSource());
    looks += 1;
    // The frame turns at the midpoint of the cross fade, with the overlay still
    // opaque over it, and the second half is what clears that overlay. Nothing
    // waits it out here: `shutter` ends on `waitUntilStill`, which is a
    // `MutationObserver` over the whole page and the overlay's opacity is an
    // attribute on it, so the picture is taken after the fade either way.
    if (drawn === wanted) return { looks };
    await chrome.wait(PALETTE_POLL_MS);
  }

  throw new Error(
    `The app was asked for the ${theme} palette and its frame is still filled with ${drawn} rather than ${wanted}. The bundle is not carrying \`use-theme.harness.ts\`, so the palette can only be moved by reloading onto it.`,
  );
}

/**
 * Reaches a surface: seeds it, waits for it, and presses its own steps.
 *
 * Paid once per surface rather than once per picture. Everything after this is
 * the same screen in another palette.
 *
 * @param surface - The surface to reach.
 * @param theme - The palette the visit starts in.
 * @param trace - The first picture's stopwatch, which the reach is recorded on.
 * @param context.url - The app's address.
 * @param context.storageKey - Where the app's Supabase client keeps its session.
 */
async function arriveAt(
  surface: AppSurface,
  theme: Theme,
  trace: Trace,
  context: CaptureContext,
): Promise<void> {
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
    // transition does not. Waited here rather than in the browser, because a
    // wait that is only a wait runs out at the same moment either way and a
    // browser command costs a process to ask for.
    await chrome.pause(STEP_SETTLE_MS);
  }
}

/**
 * Checks the screen is the one asked for, settles it, and takes the picture.
 *
 * **Every check here is made once per palette, and that is deliberate.** The
 * visit is shared and the checking is not: the sentence, the router's own
 * title, the geometry claim, the pinned face, the frame, the scroll and the
 * wait for a still page all run again for the second picture, so a pair still
 * carries exactly the checks it carried when each half had a page of its own.
 * What one visit removes is a reload, not a check.
 *
 * @param surface - The surface being photographed.
 * @param theme - The palette it is being drawn in.
 * @param trace - This picture's own stopwatch.
 * @param context.outputDirectory - Where the picture goes.
 * @param context.facePort - The port the pinned text face is served on.
 * @param context.frame - The rectangle the picture is taken in.
 * @returns The file that was written.
 */
async function shutter(
  surface: AppSurface,
  theme: Theme,
  trace: Trace,
  context: CaptureContext,
): Promise<string> {
  // The last two things before the shutter, because the picture is named after a
  // surface and the surface has to be the one on the screen. They are one
  // reading rather than two: a page reading already carries the router's own
  // title beside the words, so the sentence and the screen it is on are read at
  // one instant and cost one browser command between them.
  const drawn = await trace.measure(
    'drawn',
    async () =>
      await waitFor(drawnSignalFor(surface), NO_WRONG_SCREENS, surface.name, DRAWN_TIMEOUT_MS),
    describeWait,
  );
  if (drawn.title !== surface.titledWhen) {
    throw new Error(
      `The picture would be filed as ${surface.name}, and the screen under it is ${drawn.title} rather than ${surface.titledWhen}.`,
    );
  }

  await trace.measure('claim', async () => {
    await refuseAnotherStylesheet(surface);
  });

  // Pinned here rather than as the page loaded, because the declarations that
  // have to be rewritten are read off what the page is asking for and a page
  // that has drawn nothing is asking for nothing. It is one more reflow before
  // the resize, and the wait for a still page below covers both.
  await trace.measure('face', async () => {
    await pinTextFace(context.facePort);
  });

  // Resized before the page is asked whether it has stopped changing, because
  // the resize is itself a change: a layout at another width is one more commit,
  // and a shutter that beat it would photograph the page mid-reflow.
  await trace.measure('frame', async () => {
    await chrome.resizeToFrame(context.frame);
  });
  // After the resize and not before it. A layout at another width is a reflow,
  // and a box scrolled at one width is not scrolled to the same place at
  // another. Said for every surface rather than only for the two that ask to be
  // scrolled: the presses above reach a control by scrolling to it, so where the
  // picture is taken from is decided here rather than left to whichever step
  // happened to be last.
  await trace.measure('scroll', async () => {
    await scrollForTheShutter(surface);
  });
  // After the scroll, because what is painted is what the box is scrolled to,
  // and before the wait below, because the wait is what covers anything the
  // repaint sets off. `repaintEverything` says what it is for and what was
  // measured: without it the second picture of a visit is taken off a raster the
  // browser carried over from the palette the first one was drawn in.
  await trace.measure('repaint', async () => await chrome.repaintEverything(), describeRepaint);
  await trace.measure('still', async () => await chrome.waitUntilStill(), describeStillness);

  const file = join(
    context.outputDirectory,
    captureFileName(surface.name, theme, 'app', context.frame.width),
  );
  await trace.measure('shot', async () => {
    await chrome.screenshot(file);
  });
  await trace.measure(
    'words',
    async () => await writeTheWords(surface, theme, file, context),
    countedWords,
  );
  return file;
}

/**
 * Reads what the screen says and writes it beside the picture.
 *
 * The other half of the pair, and the half that can see a sentence swapped for
 * another sentence; `words.ts` holds the measurement that says why one is
 * needed. Taken after the shutter rather than before it, so that the reading is
 * of the page the picture was taken of and not of one more commit later.
 *
 * **The surface's own sentence has to be in what came back.** A reading that
 * silently answered nothing would be frozen as nothing and then agree with
 * nothing for ever, which is the shape of a check that passes by not having run.
 * The shutter has already waited for that sentence, so this cannot fail on a
 * screen that is drawing it: it fails when the reading is not a reading of that
 * screen.
 *
 * **The reading opens by naming the picture it was read off**, which is the one
 * thing that ties the two files together after the run that wrote them has
 * ended. The picture is read back off the disk to be named rather than being
 * carried here from the shutter, so the head names the bytes a later reader will
 * digest. `words.ts` holds the day the two came apart and what it cost.
 *
 * @param surface - The surface being photographed.
 * @param theme - The palette it is being drawn in.
 * @param picture - The picture just taken, which the reading names.
 * @param context.outputDirectory - Where the reading goes, beside the picture.
 * @param context.frame - The rectangle the picture was taken in.
 * @returns How long the reading is.
 * @throws {Error} When the reading does not carry the sentence the surface draws.
 */
async function writeTheWords(
  surface: AppSurface,
  theme: Theme,
  picture: string,
  context: CaptureContext,
): Promise<number> {
  const words = await chrome.readVisibleWords();
  const missing = missingFrom(drawnSentencesOf(surface.drawnWhen), words);
  if (missing.length > 0) {
    throw new Error(
      `${surface.name} was photographed and the words read off it do not carry ${missing.map((one) => JSON.stringify(one)).join(', ')}, so the reading is not of the screen in the picture. It read ${JSON.stringify(words.slice(0, PAGE_TEXT_QUOTED))}.`,
    );
  }
  await writeReading(
    join(context.outputDirectory, wordsFileName(surface.name, theme, 'app', context.frame.width)),
    words,
    await readFile(picture),
  );
  return words.length;
}

/**
 * How long a reading was, in the words a capture's own breakdown prints.
 *
 * @param length - How many characters came back.
 * @returns The count worth reading.
 */
function countedWords(length: number): string {
  return countOf(length, 'character');
}

/**
 * Drives the app to one surface once and photographs it in every palette.
 *
 * **One visit, one picture per palette.** Each palette used to pay for the whole
 * journey: `signin.light` spent five seconds reaching the sign-in screen and
 * `signin.dark` spent five more reaching the same screen again. Across the
 * catalogue that second journey was a fifth of the whole run and it judged
 * nothing: the same pairs are still compared, against the same frozen pictures,
 * by the same measure.
 *
 * A stopwatch a palette, so the printed breakdown is still one line a picture.
 * The first line carries the reach and the presses because that is where they
 * were spent; the lines after it carry the switch, which is what replaced them.
 * Printing on the way out either way is the half that matters: a run that fails
 * has to say which step, how long it waited and what for, or the next person
 * reads a stalled screen into it and lengthens a deadline that never expired.
 *
 * @param surface - The surface to reach.
 * @param themes - The palettes to photograph it in, in order.
 * @param context.url - The app's address.
 * @param context.storageKey - Where the app's Supabase client keeps its session.
 * @param context.outputDirectory - Where the pictures go.
 * @param context.facePort - The port the pinned text face is served on.
 * @param context.frame - The rectangle the pictures are taken in.
 * @returns The files that were written, in the order they were written.
 */
async function captureVisit(
  surface: AppSurface,
  themes: readonly Theme[],
  context: CaptureContext,
): Promise<readonly string[]> {
  const at = context.frame.width === DRAWN_FRAME.width ? '' : `@${String(context.frame.width)}`;
  const written: string[] = [];
  for (const [index, theme] of themes.entries()) {
    const trace = startTrace();
    try {
      if (index === 0) {
        await arriveAt(surface, theme, trace, context);
      } else {
        await trace.measure('switch', async () => await switchPalette(theme), describeSwitch);
      }
      written.push(await shutter(surface, theme, trace, context));
    } finally {
      process.stdout.write(
        `${surface.name}${at}.${theme}  ${formatDuration(trace.elapsed())}  ${formatSpans(trace.spans())}\n`,
      );
    }
  }
  return written;
}

/**
 * Stops a run that would photograph the wrong garden, or the wrong day.
 *
 * A dev server somebody else started does not carry the flag that links a
 * stand-in in, and a bundle without it draws the app's own one-space garden and
 * the app's own answer about how fresh it is. The surfaces that name one of those
 * two would then quietly photograph the wrong thing under the right name, which
 * is the one failure a comparison harness must never produce.
 *
 * @param started - What `startAppServer` returned.
 * @param surfaces - The surfaces this run was asked for.
 * @throws {Error} When such a surface was asked for on a reused server.
 */
function refuseReusedServer(started: StartedServer, surfaces: readonly AppSurface[]): void {
  if (started.process !== null) return;
  const needing = surfaces.filter(
    (surface) =>
      surface.fixtureGarden !== undefined ||
      surface.onboardingAt !== undefined ||
      surface.noticeAt !== undefined ||
      surface.gardenReadAt !== undefined,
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
 * @param options.frames - The rectangles to capture each one in.
 * @param options.outputDirectory - Where the pictures go.
 * @param options.port - The port the dev server runs on.
 * @param options.facePort - The port to serve the pinned text face on.
 * @returns Every file written, in the order it was written.
 */
export async function captureAppWeb({
  surfaces,
  themes,
  frames,
  outputDirectory,
  port,
  facePort,
}: {
  readonly surfaces: readonly AppSurface[];
  readonly themes: readonly Theme[];
  readonly frames: readonly Frame[];
  readonly outputDirectory: string;
  readonly port: number;
  readonly facePort: number;
}): Promise<readonly string[]> {
  // The face server first, because it is the one that can refuse. A port a
  // neighbour already answers on is the ordinary way this run ends, and taking
  // the dev server first left an Expo process running with nothing to stop it:
  // the guard below throws before the `finally` that would have.
  const faceServer = await servePinnedFace(facePort);
  const started = await startAppServer(port);
  try {
    refuseReusedServer(started, surfaces);
    const url = `http://${LOOPBACK}:${String(port)}/`;
    const storageKey = sessionStorageKey(await readSupabaseUrl(port));

    // The first navigation is what pays for the cold bundle, so that the first
    // capture's own deadline is not spent on it. Nothing is captured from it.
    await navigate(url);
    await chrome.resizeToFrame();

    const written: string[] = [];
    // The frame is the outermost loop, because a surface is reached from a cold
    // navigation either way and the resize is the cheap half. Grouping by frame
    // instead keeps the printed trace in the order a reviewer reads the
    // pictures in: one whole width, then the next.
    //
    // The palette is no longer a loop out here at all: a surface is visited once
    // and photographed in every palette from that one visit, which is what
    // `captureVisit` is. A run asked for one palette is that visit with nothing
    // to switch to.
    for (const frame of frames) {
      for (const surface of surfaces) {
        written.push(
          ...(await captureVisit(surface, themes, {
            url,
            storageKey,
            outputDirectory,
            facePort,
            frame,
          })),
        );
      }
    }
    return written;
  } finally {
    stopAppServer(started);
    await closeServer(faceServer);
  }
}
