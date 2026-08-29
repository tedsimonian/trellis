import { execFile } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { access, copyFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import process from 'node:process';
import { promisify } from 'node:util';

import { REPO_ROOT } from '@trellis/config';

import {
  describeMiss,
  parseControls,
  pickControl,
  type Control,
  type ControlMatch,
} from './controls.js';
import { DRAWN_FRAME, type Frame } from './device.js';
import { repaintSource, type Repainted } from './repaint.js';
import { countOf } from './trace.js';
import { PAGE_SIDES, visibleWordsSource, WORDS_CHUNK, type WordsSlice } from './words.js';

/**
 * The browser, as everything this harness asks of it.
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
 * What the browser is started with, on top of whatever the bridge asks for.
 *
 * **Subpixel text off, and it is the colour figure that depends on it.** Chrome
 * picks its text antialiasing per page: the prototype is a plain document and
 * gets LCD subpixel rendering, and the app is composited by react-native-web and
 * gets greyscale, so every glyph edge on the two sides is coloured differently
 * before either side has drawn anything wrong. Measured 2026-08-18 by
 * photographing the prototype against itself, same page and same browser: the
 * pair scored colour 0.727 where it can only be 1.000. With this flag the
 * comparison's colour term is a statement about colour again; shape moves by at
 * most 0.001 and colour by up to 0.27.
 *
 * The variable is `chrome-devtools-axi`'s own, and `runOnce` already hands the
 * whole environment on, so this is the one place the flag has to be set.
 */
const CHROME_ARGS = '--disable-lcd-text';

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

/** What the browser says when its bridge has lost the browser it was attached to. */
const BRIDGE_NOT_READY = 'BRIDGE_NOT_READY';

/**
 * How many times a command is asked again after the bridge was recycled.
 *
 * The bridge outlives one browser and recycles itself when that browser exits,
 * and it says so: the command that arrives in the gap is refused with a note
 * that the next one will work. On 2026-08-12 a loaded machine ended a run's
 * browser between two captures, and the very first command of the next capture
 * failed the whole run with a Node stack trace. A recycled bridge is not a
 * failure of the run, so it is asked again.
 */
const BRIDGE_ATTEMPTS = 4;

/** How long to leave the bridge to come back, in milliseconds. */
const BRIDGE_RETRY_MS = 2000;

/**
 * Whether a failed command failed only because the bridge was between browsers.
 *
 * @param failure - Whatever the command rejected with.
 * @returns True where the bridge said it was not ready.
 */
function bridgeRecycled(failure: unknown): boolean {
  return commandOutput(failure).includes(BRIDGE_NOT_READY);
}

/**
 * What the CLI printed on a command that failed.
 *
 * The CLI reports its own failures on its output rather than by exit status
 * alone, and `execFile` hands that back on the error it rejects with.
 *
 * @param failure - Whatever the command rejected with.
 * @returns What it printed, or an empty string where it printed nothing.
 */
export function commandOutput(failure: unknown): string {
  const printed = (failure as { stdout?: unknown }).stdout;
  return typeof printed === 'string' ? printed : '';
}

/**
 * Waits, without going near the browser.
 *
 * `wait` below is a browser command, so it cannot be what a browser command
 * waits with while the bridge is down. It is also what any wait that is only a
 * wait should use: a browser command is a process of its own talking to a
 * bridge, so asking the browser to sleep costs about a fifth of a second on top
 * of the sleep and buys nothing, because a timer here and a timer there run out
 * at the same moment.
 *
 * @param milliseconds - How long.
 */
export async function pause(milliseconds: number): Promise<void> {
  await new Promise((next) => setTimeout(next, milliseconds));
}

/**
 * Runs one browser command, once.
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
async function runOnce(args: readonly string[]): Promise<string> {
  const { stdout } = await runCommand('chrome-devtools-axi', [...args], {
    encoding: 'utf8',
    timeout: COMMAND_TIMEOUT_MS,
    maxBuffer: MAX_OUTPUT_BYTES,
    env: {
      ...process.env,
      CHROME_DEVTOOLS_AXI_SESSION: SESSION,
      CHROME_DEVTOOLS_AXI_CHROME_ARGS: CHROME_ARGS,
    },
  });
  return stdout;
}

/**
 * Whether a failed command is worth asking for again.
 *
 * @param failure - Whatever the command rejected with.
 * @param attempt - Which attempt it was, counting from one.
 * @returns True only for a bridge that was between browsers, and only while
 *   there are attempts left.
 */
function worthAskingAgain(failure: unknown, attempt: number): boolean {
  return attempt < BRIDGE_ATTEMPTS && bridgeRecycled(failure);
}

/**
 * Runs one browser command, through a bridge that may be recycling itself.
 *
 * @param args - The command and its arguments, as the CLI takes them.
 * @returns Everything it printed.
 * @throws {Error} When the command fails for any reason of its own.
 */
async function run(args: readonly string[]): Promise<string> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await runOnce(args);
    } catch (failure) {
      if (!worthAskingAgain(failure, attempt)) throw failure;
      await pause(BRIDGE_RETRY_MS);
    }
  }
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
 * Sets the viewport to the frame this capture is taken in.
 *
 * Called before every capture rather than once per run, because a page that
 * loaded at another size keeps that size until it is told otherwise, and
 * because a run photographs more than one frame.
 *
 * @param frame - The rectangle, defaulting to the one the design system draws.
 */
export async function resizeToFrame(frame: Frame = DRAWN_FRAME): Promise<void> {
  await run(['resize', String(frame.width), String(frame.height)]);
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
 * What the bridge writes in place of the middle of a value it will not carry
 * whole.
 *
 * Measured 2026-08-19: `chrome-devtools-axi eval` cuts any result over about
 * eight thousand characters and splices in
 * `\n\n... (12008 chars omitted, 20008 total) ...\n\n`. That marker carries
 * real newlines, so what comes back is no longer the JSON the page produced and
 * the parse below fails on a control character rather than on anything a reader
 * could act on. The cure is upstream in `readPage`, which keeps its answer
 * small; this is the guard that says so when something else grows past the
 * ceiling.
 */
const ELIDED = /\(\d+ chars omitted, \d+ total\)/;

/**
 * Undoes the inner encoding layer, and turns a reported failure into one.
 *
 * @param printed - What the CLI printed, with its own encoding already undone.
 * @param source - The expression that produced it, for the failure message.
 * @returns The page's own value.
 * @throws {Error} When the page threw, or when the bridge cut the answer up.
 */
function decode(printed: unknown, source: string): unknown {
  // A page that returned nothing at all leaves the inner layer absent rather
  // than holding the JSON encoding of undefined, which does not parse.
  if (typeof printed !== 'string') return printed;
  if (printed.startsWith('Error:')) {
    throw new Error(`The page threw while running ${source}:\n${printed}`);
  }
  if (ELIDED.test(printed)) {
    throw new Error(
      `The browser bridge cut the middle out of what ${source} returned, so it is no longer readable. Return less from the page.`,
    );
  }
  return JSON.parse(printed);
}

/**
 * How long the page has to go without changing before it counts as arrived, in
 * milliseconds.
 *
 * **This is the number the second navigation turns on.** A reference belongs to
 * the snapshot it came out of and is retired by the next commit the page makes,
 * so a press taken before the screen has finished arriving comes back stale. The
 * app commits exactly once after it has drawn, when the reachability probe
 * answers, and that answer landed at 2 846 ms on 2026-08-12: after the first
 * step of a capture and squarely on top of the second. Waiting for the page to
 * stop moving before the reference is taken is what removes the collision, and
 * it is a measurement rather than a guess because the page is what reports it.
 *
 * Half a second, which is longer than React leaves between the commits of one
 * update and shorter than any wait a person would notice in a run.
 */
const STILL_WINDOW_MS = 500;

/**
 * How long to wait for the page to stop changing, in milliseconds.
 *
 * A ceiling rather than a pace. A page that never stops changing is a page with
 * something animating on it forever, and the press is attempted anyway: the
 * stale retry below is what covers that, and hanging the run would not.
 */
const STILL_TIMEOUT_MS = 20_000;

/** How often the page asks itself whether it has stopped changing, in milliseconds. */
const STILL_POLL_MS = 50;

/** What a wait for a page that has stopped changing found. */
export interface Stillness {
  /** How long the wait took, in milliseconds. */
  readonly waited: number;
  /** How many separate changes the page made while it was watched. */
  readonly commits: number;
  /** False where the page was still changing when the wait gave up on it. */
  readonly still: boolean;
  /** How many changes an allowed animation made, which were not counted. */
  readonly animated: number;
}

/**
 * What a page is allowed to go on doing and still count as having stopped.
 *
 * `nothing` is the ordinary answer and the default: a page that is still moving
 * is a page that has not finished arriving.
 *
 * `an animation` is for a surface whose whole subject is a screen that never
 * stops moving, which today is the diary lane's skeleton and nothing else. On
 * such a screen the wait can never be answered, so waiting it out is not a
 * check that is being made, it is a ceiling being spent: measured on 23 August
 * 2026 `diary-loading` paid the whole twenty seconds twice over, once a palette,
 * and reported 1203 changes light, 1201 dark and `never went still` both times. So the condition
 * the shutter actually needs is asked instead, which is that the page's own
 * structure and words have settled: a `style` attribute written over and over is
 * what a JavaScript-driven animation does, and it moves nothing this instrument
 * is waiting for.
 *
 * It is declared by the surface rather than inferred, because a screen that has
 * quietly started moving when it should not is a defect and this must not hide
 * one.
 */
export type AllowedMovement = 'nothing' | 'an animation';

/**
 * Waits until the page has stopped changing.
 *
 * The page runs the whole wait itself, in one call, so the answer is the page's
 * own reading of when it went quiet rather than a sample taken between two slow
 * commands. That matters on a loaded machine, which is exactly where this was
 * getting it wrong.
 *
 * @param allowed - What the page may go on doing. See `AllowedMovement`.
 * @returns How long it waited, and whether the page ever went quiet.
 */
export async function waitUntilStill(allowed: AllowedMovement = 'nothing'): Promise<Stillness> {
  const animation = allowed === 'an animation' ? 'true' : 'false';
  return await evaluate<Stillness>(`() => new Promise((settled) => {
    const startedAt = performance.now();
    const deadline = startedAt + ${String(STILL_TIMEOUT_MS)};
    let lastChange = startedAt;
    let commits = 0;
    let animated = 0;
    const allowingAnAnimation = ${animation};
    const isAnimation = (record) =>
      record.type === 'attributes' && record.attributeName === 'style';
    const observer = new MutationObserver((records) => {
      const counted = allowingAnAnimation ? records.filter((record) => !isAnimation(record)) : records;
      animated += records.length - counted.length;
      if (counted.length === 0) return;
      commits += counted.length;
      lastChange = performance.now();
    });
    observer.observe(document.body, {
      attributes: true,
      characterData: true,
      childList: true,
      subtree: true,
    });
    const look = () => {
      const now = performance.now();
      const quiet = now - lastChange >= ${String(STILL_WINDOW_MS)};
      if (!quiet && now < deadline) {
        setTimeout(look, ${String(STILL_POLL_MS)});
        return;
      }
      observer.disconnect();
      settled({ waited: Math.round(now - startedAt), commits, still: quiet, animated });
    };
    look();
  })`);
}

/**
 * Repaints the whole page, so the picture is taken off a fresh raster rather
 * than off one carried over from what was on the screen before it.
 *
 * `repaint.ts` is what it runs and why: what was measured, what the shape of it
 * is load bearing about, and the one difference it does not close.
 *
 * It is asked for once a picture rather than once a palette switch, so the
 * raster a picture is taken off is a property of the shutter rather than of how
 * the surface was reached.
 *
 * The prototype route sets its palette on one page in the same way and has the
 * same exposure. It is not called there, because that route needs a prototype
 * pull no machine here has, and a change nothing can run is a change nothing can
 * measure.
 *
 * @returns How long the fresh frame took.
 */
export async function repaintEverything(): Promise<Repainted> {
  return await evaluate<Repainted>(repaintSource());
}

/** One reading of the page: what the router says, and what the page is drawing. */
export interface PageReading {
  /**
   * The document title, which is what the app's router says is on top.
   *
   * React Navigation writes the innermost focused route's own name here on the
   * web, so this is the app stating which screen it is on rather than a reader
   * inferring it from copy. It is `Trellis` while nothing is mounted and while
   * the sign-in screen or onboarding is up, because neither of those is inside
   * a navigator.
   */
  readonly title: string;
  /**
   * What the screen on top is drawing, bounded.
   *
   * The head of it, plus any of the sentences the reading was asked about that
   * stand past that head. It is a bounded reading rather than the whole text
   * because the bridge underneath will not carry the whole text of a long
   * screen: see `ELIDED` and `PAGE_SAMPLE`.
   *
   * Both readers still work on it. A signal asks whether its own sentence is
   * here, and it is here whenever the page draws it; a failure quotes the head,
   * which is the head of the real text.
   */
  readonly visible: string;
  /** The same reading of every subtree the page has put out of a reader's reach. */
  readonly buried: string;
}

/**
 * How much of each side of the page is carried back, in characters.
 *
 * The bridge cuts a result over about eight thousand characters, and both sides
 * plus the sentences plus the JSON encoding have to fit inside that. A newline
 * costs two characters once encoded and a screen of prose is mostly newlines,
 * so twelve hundred a side leaves the ceiling a wide margin.
 *
 * Nothing reads more than the first three hundred of it: `PAGE_TEXT_QUOTED` in
 * `app-web.ts` is what a failure prints. The rest is here so that the quote
 * still has a screen behind it.
 */
const PAGE_SAMPLE = 1200;

/**
 * One reading of the page: the title, and the text split by whether a person
 * can read it.
 *
 * **`document.body.innerText` is not that split, and using it was a defect.**
 * This app's tab navigator leaves the screen a gardener has stepped off mounted
 * and marks it `aria-hidden`, without hiding it from the text layout, so the
 * body's own text carries both screens at once. Measured on 2026-08-12, the
 * Garden tab drew 667 characters and the body reported 926 of them, the extra
 * 296 being the Tasks screen underneath. A gate reading that can be satisfied by
 * a screen nobody is looking at, which is the one failure this harness must
 * never have.
 *
 * The split follows the same rule the accessibility tree does, because that is
 * the rule the app states: an `aria-hidden` subtree, a subtree that is not
 * displayed and a subtree that is not visible are all out of sight, and so is
 * everything inside them.
 *
 * The title rides along rather than being asked for separately, because the
 * readiness gate wants both and this is the harness's busiest loop: asking the
 * page twice a poll doubled its cost once already.
 *
 * @returns What the router says, and both halves of the page's text.
 */
export async function readPage(sentences: readonly string[]): Promise<PageReading> {
  return await evaluate<PageReading>(`() => {
${PAGE_SIDES}
    const sides = sidesOfThePage();
    const wanted = ${JSON.stringify(sentences)};
    const bound = (parts) => {
      const whole = parts.join('\\n');
      const head = whole.slice(0, ${String(PAGE_SAMPLE)});
      const rest = whole.slice(${String(PAGE_SAMPLE)}).toLowerCase();
      const past = wanted.filter((one) => rest.includes(one.toLowerCase()));
      return past.length === 0 ? head : head + '\\n' + past.join('\\n');
    };
    return {
      title: document.title,
      visible: bound(sides.visible),
      buried: bound(sides.buried),
    };
  }`);
}

/**
 * Every word the page is drawing that a person can read.
 *
 * The picture's other half. `words.ts` says why the comparison needs one and
 * what it is blind to; this is only the reading.
 *
 * Read in slices, because the bridge underneath will not carry a long screen in
 * one answer. The whole length comes back with every slice, so a page that
 * moved between two of them is a failure that names itself rather than a
 * reading spliced together out of two screens.
 *
 * @returns The whole reading, one line per text node in document order.
 * @throws {Error} When the page changed while it was being read.
 */
export async function readVisibleWords(): Promise<string> {
  let words = '';
  let total: number | null = null;
  for (;;) {
    const slice = await evaluate<WordsSlice>(visibleWordsSource(words.length, WORDS_CHUNK));
    if (total !== null && slice.total !== total) {
      throw new Error(
        `The page was drawing ${String(total)} characters and is now drawing ${String(slice.total)}, so its words were read off two different screens. Something on it is still moving.`,
      );
    }
    total = slice.total;
    words += slice.chunk;
    if (words.length >= slice.total) return words;
  }
}

/**
 * How long the page is given to offer a control, in milliseconds.
 *
 * A screen change in this app has no event to wait on, so the harness looks
 * again until the control it was told to press is there. Without it a step is a
 * race: the snapshot after a tab change comes back full of the screen that is
 * on its way out, which is a picture of the wrong surface under the right name.
 * Bounded so a control that never arrives fails the run rather than hanging it.
 *
 * **It bounds absence and nothing else.** Until 2026-08-12 it also bounded the
 * retry after a stale press, and the two share nothing: an absent control means
 * the page has not drawn, and a stale reference means the page has drawn again,
 * which is the opposite. Sharing one wall clock meant a loaded machine, where a
 * snapshot and a press cost seconds rather than tenths of one, bought two
 * attempts inside it instead of eight, and then failed saying the control was
 * never offered. That sentence was false and it cost a day.
 */
const CONTROL_TIMEOUT_MS = 15_000;

/** How often the page is looked at again while the control is not there yet. */
const CONTROL_POLL_MS = 250;

/**
 * How many presses a page may retire before the run is called failed.
 *
 * Counted rather than timed, because each stale reference is proof that the
 * control was there and the page moved, which is progress and not a stall. This
 * is the safety net under the wait for a still page above: with that wait in
 * front of it a press goes stale on a page that has something animating
 * indefinitely, and a handful of attempts is enough to get through one.
 */
const STALE_PRESS_ATTEMPTS = 8;

/** What the browser says when a reference outlived the snapshot it came from. */
const STALE_REF = 'STALE_REF';

/**
 * Every button the page currently offers, by accessible name.
 *
 * @returns The buttons, in the order the snapshot lists them.
 */
async function buttons(): Promise<readonly Control[]> {
  return parseControls(await run(['snapshot', '--full']));
}

/** What it took to press one control. */
export interface Press {
  /** How long the page took to stop changing before its reference was taken. */
  readonly stillness: Stillness;
  /** How many accessibility snapshots the press cost. */
  readonly looks: number;
  /** How many presses the page retired before one landed. */
  readonly stale: number;
}

/**
 * A press, in the words a capture's own breakdown prints.
 *
 * @param press - What the press cost.
 * @returns The counts worth reading, or an empty string for a press that cost
 *   one look and no retry, which is the ordinary case and says nothing.
 */
export function describePress(press: Press): string {
  const parts = [countOf(press.looks, 'look')];
  if (press.stale > 0) parts.push(countOf(press.stale, 'stale press', 'stale presses'));
  if (!press.stillness.still) parts.push('never went still');
  return parts.join(', ');
}

/**
 * Ends a step whose control is there and whose press will not land.
 *
 * @param name - What the step named.
 * @param stale - How many presses the page has retired.
 * @param looks - How many snapshots those presses cost.
 * @throws {Error} Once the page has retired enough of them.
 */
function refuseAPageThatKeepsMoving(name: string, stale: number, looks: number): void {
  if (stale < STALE_PRESS_ATTEMPTS) return;
  throw new Error(
    `The page kept moving underneath the press of ${name}: ${countOf(stale, 'press', 'presses')} were refused as stale after ${countOf(looks, 'look')}. Something on that screen is committing without settling.`,
  );
}

/**
 * Presses the button with this accessible name, once the page offers it.
 *
 * By name rather than by position, because a name is the one thing about a
 * control that is also what a person sees, so a rename that breaks this is a
 * rename the harness should notice.
 *
 * The page is given the chance to finish committing before its reference is
 * taken, which is what stops the second step of a capture racing the app's own
 * last commit. `STILL_WINDOW_MS` above says why that commit exists and when it
 * lands.
 *
 * @param name - The accessible name, in any case, or the start of one.
 * @returns What the press cost.
 * @throws {Error} When the page never offers exactly one control by that name,
 *   or keeps retiring the press.
 */
export async function clickByName(name: string): Promise<Press> {
  const stillness = await waitUntilStill();
  let looks = 0;
  let stale = 0;
  let deadline = Date.now() + CONTROL_TIMEOUT_MS;
  let offered: readonly Control[] = [];
  let match: ControlMatch = { kind: 'none' };

  while (Date.now() < deadline) {
    offered = await buttons();
    looks += 1;
    match = pickControl(offered, name);

    if (match.kind !== 'one') {
      await wait(CONTROL_POLL_MS);
      continue;
    }
    if (await pressed(match.control)) return { stillness, looks, stale };

    stale += 1;
    refuseAPageThatKeepsMoving(name, stale, looks);
    // The control was there, so the page is not what is failing: the wait for it
    // to be offered starts again rather than being spent on a retry.
    deadline = Date.now() + CONTROL_TIMEOUT_MS;
  }

  throw new Error(describeMiss(name, match, offered));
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
  return commandOutput(error).includes(STALE_REF);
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
 * The one directory the browser is allowed to write into.
 *
 * **This is not a permission problem and it does not read like one.** The
 * browser writes from its own process, and that process is sandboxed to the
 * system temporary directory: a `screenshot` anywhere else prints the path,
 * exits 0 and leaves nothing behind. Measured on 2026-08-12, a file under
 * `/tmp` came back at 12 468 bytes while `$HOME`, this checkout, `~/.cache` and
 * `/run/user/1000` all came back reported and absent, and every one of those is
 * a directory the shell can write. So the harness's own default of `shots/` at
 * the repository root could never have produced a picture.
 *
 * Every capture therefore lands here first and is copied to where it belongs,
 * by this process, which nothing sandboxes. The caller never sees it, which is
 * why this is here rather than in either side.
 */
const BROWSER_WRITABLE = tmpdir();

/**
 * Writes the current viewport to a file.
 *
 * The viewport rather than the element, because both sides are set up so that
 * the viewport is exactly the phone screen: the prototype's chrome is hidden
 * and its frame is squared off, and the app's web page has no chrome to hide.
 * A viewport capture is then the same rectangle on both sides, which an element
 * capture would not be.
 *
 * The picture is taken into the one directory the browser can write and copied
 * out, and the copy is checked rather than trusted. A directory the browser
 * cannot reach produces a successful-looking report and no picture, which is
 * the one failure a screenshot harness must never pass off as a run.
 *
 * @param path - Where the PNG is wanted, anywhere on the disk.
 * @throws {Error} When nothing was written.
 */
export async function screenshot(path: string): Promise<void> {
  await selectDrivenPage();
  const staged = join(BROWSER_WRITABLE, `trellis-shot-${randomUUID()}.png`);
  try {
    await run(['screenshot', staged]);
    await taken(staged);
    // Copied and not moved, because the two can be on different filesystems and
    // a rename across one fails. The staged copy goes either way.
    await copyFile(staged, path);
  } finally {
    await rm(staged, { force: true });
  }
}

/**
 * Fails a run whose picture the browser did not take.
 *
 * @param staged - Where the browser was told to write.
 * @throws {Error} When nothing is there.
 */
async function taken(staged: string): Promise<void> {
  try {
    await access(staged);
  } catch {
    throw new Error(
      `The browser reported writing ${staged} and nothing is there. That is the one directory it can write, so the browser itself failed rather than the destination.`,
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
