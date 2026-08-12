import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { access } from 'node:fs/promises';
import process from 'node:process';
import { promisify } from 'node:util';

import { REPO_ROOT } from '@trellis/config';

import { DEVICE_HEIGHT, DEVICE_WIDTH } from './device.js';

/**
 * The browser, as the four things this harness asks of it.
 *
 * `chrome-devtools-axi` is the agent-facing wrapper over Chrome's DevTools
 * protocol, and it is what the repository's tooling rules name for anything
 * needing a real browser. It keeps one bridge process per named session, so
 * this module does two things beyond running it: it pins the session name, and
 * it turns the CLI's printed output back into values.
 */

/**
 * How much of the checkout's digest goes into the session name.
 *
 * Enough that two worktrees of one pool cannot collide, short enough that the
 * name is still readable in a process list.
 */
const CHECKOUT_DIGEST_CHARS = 8;

/**
 * The session name this harness runs under.
 *
 * Named rather than left at `default`, because the default session is the one a
 * person driving a browser by hand is already in, and taking a screenshot in it
 * would resize their window and navigate their tab.
 *
 * **The checkout is part of the name, and that is load bearing.** Each session
 * name gets its own bridge process and its own browser, so two checkouts
 * capturing at once want two of them. One shared name means the second run
 * navigates the first one's page: what comes back is a white rectangle, a
 * screenshot of the wrong surface, or a `localStorage` denial from a page that
 * has no origin yet, and none of those says what actually went wrong. This
 * repository is worked on out of a worktree pool, so that is the ordinary case
 * rather than an unlucky one.
 *
 * A digest of the path rather than its last segment, because every worktree of
 * a pool ends in the same directory name and only the whole path tells them
 * apart.
 */
const SESSION = `trellis-visual-harness-${createHash('sha256')
  .update(REPO_ROOT)
  .digest('hex')
  .slice(0, CHECKOUT_DIGEST_CHARS)}`;

/**
 * How long any one browser command may take, in milliseconds.
 *
 * Generous because two of them are not quick: the first `open` starts Chrome,
 * and the first load of the app's web bundle is a cold Metro build. Bounded all
 * the same, because a wedged bridge should fail the run rather than hang it.
 */
const COMMAND_TIMEOUT_MS = 600_000;

/**
 * How much output a browser command may return, in bytes.
 *
 * A snapshot of a busy page is the large one. Bounded because everything read
 * here is produced by a page the harness did not write.
 */
const MAX_OUTPUT_BYTES = 4_000_000;

/** The prefix the CLI prints its evaluated value behind. */
const RESULT_PREFIX = 'result: ';

/** The CLI, run without blocking this process. */
const runCommand = promisify(execFile);

/**
 * Runs one browser command.
 *
 * Asynchronous, and that is load bearing rather than a style. The prototype is
 * served by an HTTP server inside this same process, so a synchronous call here
 * would block the event loop for the whole of a page load and the browser would
 * be waiting on a server that cannot answer until the browser returns.
 *
 * @param args - The command and its arguments, as the CLI takes them.
 * @returns Everything it printed.
 * @throws {Error} When the command fails or exceeds its deadline.
 */
async function run(args: readonly string[]): Promise<string> {
  const { stdout } = await runCommand('chrome-devtools-axi', [...args], {
    encoding: 'utf8',
    timeout: COMMAND_TIMEOUT_MS,
    maxBuffer: MAX_OUTPUT_BYTES,
    env: { ...process.env, CHROME_DEVTOOLS_AXI_SESSION: SESSION },
  });
  return stdout;
}

/**
 * Navigates to a page and waits for it to load.
 *
 * @param url - Where to go.
 */
export async function open(url: string): Promise<void> {
  await run(['open', url]);
}

/**
 * Sets the viewport to the one phone both sides are drawn on.
 *
 * Called before every capture rather than once per run, because a page that
 * loaded at another size keeps that size until it is told otherwise.
 */
export async function resizeToDevice(): Promise<void> {
  await run(['resize', String(DEVICE_WIDTH), String(DEVICE_HEIGHT)]);
}

/**
 * Waits, for a transition or a render that has no event to wait on.
 *
 * @param milliseconds - How long.
 */
export async function wait(milliseconds: number): Promise<void> {
  await run(['wait', String(milliseconds)]);
}

/**
 * Runs an expression in the page and reads its value back.
 *
 * The CLI takes a function source and prints `result: ` followed by the value
 * on one line, so the value is recovered rather than scraped. It is encoded
 * twice: the protocol underneath returns the page's value as JSON text, and the
 * CLI then encodes that text for printing. Both layers are undone here, and
 * getting that wrong is silent rather than loud, because a doubly encoded
 * `"no-instance"` is a perfectly good string that is not equal to any sentinel
 * it is compared against.
 *
 * @param source - A function expression, such as `() => document.title`.
 * @returns Whatever it returned.
 * @throws {Error} When the page threw, or when no value came back.
 */
export async function evaluate<T>(source: string): Promise<T> {
  const output = await run(['eval', source]);
  const line = output.split('\n').find((candidate) => candidate.startsWith(RESULT_PREFIX));
  if (line === undefined) {
    throw new Error(`The page returned no value for ${source}:\n${output}`);
  }

  return decode(JSON.parse(line.slice(RESULT_PREFIX.length)), source) as T;
}

/**
 * Undoes the inner encoding layer, and turns a reported failure into one.
 *
 * @param printed - What the CLI printed, with its own encoding already undone.
 * @param source - The expression that produced it, for the failure message.
 * @returns The page's own value.
 * @throws {Error} When the page threw.
 */
function decode(printed: unknown, source: string): unknown {
  // A page that returned nothing at all leaves the inner layer absent rather
  // than holding the JSON encoding of undefined, which does not parse.
  if (typeof printed !== 'string') return printed;
  if (printed.startsWith('Error:')) {
    throw new Error(`The page threw while running ${source}:\n${printed}`);
  }
  return JSON.parse(printed);
}

/** One control in the page's accessibility tree. */
interface Control {
  readonly uid: string;
  readonly name: string;
}

/** Pulls `uid=<uid> button "<name>"` out of an accessibility snapshot. */
const BUTTON_PATTERN = /uid=(\S+) button "([^"]*)"/gu;

/**
 * How long the page is given to offer a control, in milliseconds.
 *
 * A screen change in this app has no event to wait on, so the harness looks
 * again until the control it was told to press is there. Without it a step is a
 * race: the snapshot after a tab change comes back full of the screen that is
 * on its way out, which is a picture of the wrong surface under the right name.
 * Bounded so a control that never arrives fails the run rather than hanging it.
 */
const CONTROL_TIMEOUT_MS = 15_000;

/** How often the page is looked at again while the control is not there yet. */
const CONTROL_POLL_MS = 250;

/** What the browser says when a reference outlived the snapshot it came from. */
const STALE_REF = 'STALE_REF';

/**
 * Every button the page currently offers, by accessible name.
 *
 * @returns The buttons, in the order the snapshot lists them.
 */
async function buttons(): Promise<readonly Control[]> {
  const snapshot = await run(['snapshot', '--full']);
  return [...snapshot.matchAll(BUTTON_PATTERN)].map(([, uid, name]) => ({
    uid: uid ?? '',
    name: name ?? '',
  }));
}

/**
 * The one button a step names, out of what a page is offering.
 *
 * Three readings, narrowest first. A name matches exactly where a control
 * carries only its own word. It matches by its beginning where the control is a
 * row: a row in this app is one control with several lines of text on it, so its
 * accessible name is the whole row read out, and a step names the part a person
 * would call it. And it matches anywhere in the name for the one control whose
 * first line is not what a person calls it, which is the job card on the day:
 * the status kicker is read out before the headline, so the job's own words are
 * in the middle of the name rather than at the front of it.
 *
 * Two matches at any of the three are an error rather than a guess, and a
 * narrower reading that found exactly one is taken before a wider one is tried,
 * so a step that names a whole control keeps naming that control even when
 * another one quotes it.
 *
 * @param offered - Every button on the page.
 * @param wanted - What was asked for, lower cased.
 * @returns The one match, or null where none or several match.
 */
function pick(offered: readonly Control[], wanted: string): Control | null {
  const named = (test: (name: string) => boolean): Control | null =>
    only(offered.filter((control) => test(control.name.toLowerCase())));
  return (
    named((name) => name === wanted) ??
    named((name) => name.startsWith(wanted)) ??
    named((name) => name.includes(wanted))
  );
}

/**
 * The one control in a list, where there is exactly one.
 *
 * @param controls - The matches.
 * @returns The single one, or null for none and for several.
 */
function only(controls: readonly Control[]): Control | null {
  return controls.length === 1 ? (controls[0] ?? null) : null;
}

/**
 * Presses the button with this accessible name, once the page offers it.
 *
 * By name rather than by position, because a name is the one thing about a
 * control that is also what a person sees, so a rename that breaks this is a
 * rename the harness should notice.
 *
 * Compared without case, because a name comes out of the accessibility tree as
 * the text is drawn and this design system sets several labels in capitals.
 * Matching `Garden` against `GARDEN` is the same control, not a different one.
 *
 * @param name - The accessible name, in any case, or the start of one.
 * @throws {Error} When the page never offers exactly one control by that name.
 */
export async function clickByName(name: string): Promise<void> {
  const wanted = name.toLowerCase();
  const deadline = Date.now() + CONTROL_TIMEOUT_MS;
  let offered: readonly Control[] = [];
  while (Date.now() < deadline) {
    offered = await buttons();
    const found = pick(offered, wanted);
    if (found !== null && (await pressed(found))) return;
    await wait(CONTROL_POLL_MS);
  }
  throw new Error(
    `The page never offered exactly one button named ${name}. It offers: ${offered.map((control) => control.name).join(', ')}`,
  );
}

/**
 * Whether a failed command failed only because the page had moved on.
 *
 * The CLI reports it on its own output rather than by exit status alone, and
 * `execFile` hands that back on the error it rejects with.
 *
 * @param error - Whatever the command rejected with.
 * @returns True for a stale reference.
 */
function staleRef(error: unknown): boolean {
  const stdout = (error as { stdout?: unknown }).stdout;
  return typeof stdout === 'string' && stdout.includes(STALE_REF);
}

/**
 * Presses one control, and says so when the page moved underneath it.
 *
 * A reference belongs to the snapshot it came out of, and the app re-renders on
 * its own: a screen that has just been reached commits again as its drawings
 * settle, which retires every reference taken before it. That is a stale look
 * rather than a missing control, so it is answered by looking again rather than
 * by failing the run.
 *
 * @param control - The control to press.
 * @returns True where the press landed.
 * @throws {Error} When the press failed for any other reason.
 */
async function pressed(control: Control): Promise<boolean> {
  try {
    await run(['click', `@${control.uid}`]);
    return true;
  } catch (error) {
    if (staleRef(error)) return false;
    throw error;
  }
}

/** Pulls `<id>,<url>,<selected>` out of a page listing. */
const PAGE_ROW = /^\s+(\d+),(.*),(true|false)\s*$/u;

/**
 * Makes the page this harness drives the selected one.
 *
 * A capture reads the browser's selected page, and the commands that drive a
 * page do not select it. A run whose page was left unselected photographed a
 * blank frame and, worse, a frame from a screen it had never driven to, and
 * filed both under the surface it thought it was on. So the selection is set
 * rather than assumed, immediately before every capture.
 *
 * The first page in the listing is the one, because this harness opens exactly
 * one and never opens a second.
 */
async function selectDrivenPage(): Promise<void> {
  const listing = await run(['pages']);
  const rows = listing.split('\n').map((line) => PAGE_ROW.exec(line));
  const first = rows.find((row) => row !== null);
  if (first === undefined || first[3] === 'true') return;
  await run(['selectpage', first[1] ?? '']);
}

/**
 * Writes the current viewport to a file.
 *
 * The viewport rather than the element, because both sides are set up so that
 * the viewport is exactly the phone screen: the prototype's chrome is hidden
 * and its frame is squared off, and the app's web page has no chrome to hide.
 * A viewport capture is then the same rectangle on both sides, which an element
 * capture would not be.
 *
 * The file is checked afterwards rather than trusted. The browser writes it
 * from its own process, so a directory that process cannot reach produces a
 * successful-looking report and no picture, which is the one failure a
 * screenshot harness must never pass off as a run.
 *
 * @param path - Where to write the PNG.
 * @throws {Error} When nothing was written.
 */
export async function screenshot(path: string): Promise<void> {
  await selectDrivenPage();
  await run(['screenshot', path]);
  try {
    await access(path);
  } catch {
    throw new Error(
      `The browser reported writing ${path} and nothing is there. It writes from its own process, so check that process can write to that directory.`,
    );
  }
}

/**
 * Closes the browser this harness opened.
 *
 * Safe to call when nothing is running: the CLI reports that there was nothing
 * to stop, which is not a failure of the run.
 */
export async function stop(): Promise<void> {
  try {
    await run(['stop']);
  } catch {
    // Nothing was running, or the bridge had already gone. Either way the
    // browser is not left behind, which is all this call is for.
  }
}
