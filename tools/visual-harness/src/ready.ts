import type { PageReading } from './chrome.js';
import { drawnSentencesOf, GARDEN_OUT_OF_REACH_HEADINGS, type AppSurface } from './surfaces.js';

/**
 * What the app has to show before a capture goes on, and how one reading of the
 * page proves it.
 *
 * The decision half of the browser route's readiness gate, kept apart from the
 * waiting half in `app-web.ts` for the reason every screen in this repository
 * keeps its rules out of its drawing: a signal that watches for the wrong thing
 * is a ten-minute failure that blames the bundler, and no amount of driving a
 * browser can tell you that from the outside. Here it is a table a test reads in
 * milliseconds.
 */

/** What the harness is waiting for, and how it recognises it. */
export interface Signal {
  /** What it is, in the words a failure names it by. */
  readonly named: string;
  /**
   * Every sentence a reading has to be asked about, which is none where it needs
   * none.
   *
   * A reading of the page is bounded, because the bridge under it will not carry
   * a long screen whole, and a sentence far down one would fall outside the
   * bound. So a signal that recognises a sentence says which ones, and the page
   * carries any of them back whenever it is drawing one. See `readPage`.
   *
   * A list rather than one string, because a screen that states one of several
   * things is recognised by whichever of them it is drawing: the garden-read
   * failure has a heading per case, and a signal that named one of them would
   * run its whole deadline down against the rest. Those headings are
   * `GARDEN_OUT_OF_REACH_HEADINGS`, and they are held against the app's own copy
   * by a test in `apps/app/src/garden/read-failure.test.ts` rather than kept in
   * step by hand, so a heading added there fails there instead of out here at
   * the far end of a capture.
   */
  readonly sentences: readonly string[];
  /** Whether this reading of the page shows it. */
  readonly shown: (page: PageReading) => boolean;
  /** Whether it is on a screen the app is holding out of sight behind the one on top. */
  readonly heldOutOfSight: (page: PageReading) => boolean;
  /**
   * Which of its sentences this reading is not drawing, in the order they were
   * wanted.
   *
   * What a failure names, for a signal wanting more than one: naming the whole
   * list says the screen was not ready and names nothing a reader can act on,
   * while naming the subset says which of them never came. A signal that asks
   * the page about nothing answers with nothing.
   */
  readonly missingIn: (page: PageReading) => readonly string[];
}

/**
 * Each of these sentences a piece of text is not saying.
 *
 * Without case, for the reason `sentenceSignal` gives: a name comes back as the
 * design system's own copy while several labels are drawn in capitals. It is one
 * function rather than a fold in each signal, so two signals cannot come to
 * disagree about whether a page is saying something.
 *
 * @param sentences - What was wanted.
 * @param text - What the page carried back.
 * @returns The ones it does not say, in the order they were wanted.
 */
export function missingFrom(sentences: readonly string[], text: string): readonly string[] {
  const said = text.toLowerCase();
  return sentences.filter((one) => !said.includes(one.toLowerCase()));
}

/**
 * Every sentence a set of signals has to be asked about, with the duplicates
 * and the signals that need none dropped.
 *
 * @param signals - The signals one reading has to answer for.
 * @returns The sentences to ask the page about.
 */
export function sentencesIn(signals: readonly Signal[]): readonly string[] {
  return [...new Set(signals.flatMap((signal) => signal.sentences))];
}

/**
 * A signal recognised by a sentence on the screen on top.
 *
 * Without case, because a name comes back as the design system's own copy while
 * several labels are drawn in capitals.
 *
 * @param sentence - Text that is on the surface and nowhere before it.
 * @returns The signal.
 */
export function sentenceSignal(sentence: string): Signal {
  return anySentenceSignal(`the sentence ${JSON.stringify(sentence)}`, [sentence]);
}

/**
 * A signal recognised by whichever of several sentences a screen is drawing.
 *
 * For a screen that says one thing out of a closed set: recognising it by one of
 * them is recognising it only when the set happens to fall that way, which is a
 * wait that ends in a deadline rather than an answer.
 *
 * @param named - What it is, in the words a failure names it by.
 * @param sentences - Every sentence that screen and nothing before it says.
 * @returns The signal.
 */
function anySentenceSignal(named: string, sentences: readonly string[]): Signal {
  // One of them being said is the missing set being shorter than the list.
  const saidIn = (text: string): boolean => missingFrom(sentences, text).length < sentences.length;
  return {
    named,
    sentences,
    shown: (page) => saidIn(page.visible),
    heldOutOfSight: (page) => saidIn(page.buried),
    missingIn: (page) => missingFrom(sentences, page.visible),
  };
}

/**
 * A signal recognised by every one of several sentences at once.
 *
 * For a screen whose parts arrive separately, where any one of them proves that
 * part and says nothing about the rest: a wait that ends on one of them ends on
 * a screen with the others still missing, which is a picture of half a surface
 * filed under the whole one's name. `DrawnWhen` in `surfaces.ts` is where that
 * is argued for and the You tab is the surface that has it.
 *
 * It shares the case folding with `anySentenceSignal` and nothing else, because
 * the two ask opposite questions of the same reading.
 *
 * @param named - What it is, in the words a failure names it by.
 * @param sentences - Every sentence that screen has to be drawing at once.
 * @returns The signal.
 */
function everySentenceSignal(named: string, sentences: readonly [string, ...string[]]): Signal {
  const allSaidIn = (text: string): boolean => missingFrom(sentences, text).length === 0;
  return {
    named,
    sentences,
    shown: (page) => allSaidIn(page.visible),
    // Every one of them behind the screen on top, and never some of them: a
    // surface really held behind carries all of its own rows there together, so
    // asking for less would claim a step never moved off a screen on the
    // strength of a page caught mid-render.
    heldOutOfSight: (page) => allSaidIn(page.buried),
    missingIn: (page) => missingFrom(sentences, page.visible),
  };
}

/**
 * What a signal that recognises no sentence asks the page about, which is
 * nothing.
 */
const NOTHING_TO_ASK_THE_PAGE: readonly string[] = [];

/**
 * A signal recognised by what the app's own router says is on top.
 *
 * @param title - The route name the document title carries when that screen is
 *   the focused one.
 * @returns The signal.
 */
export function screenSignal(title: string): Signal {
  return {
    named: `the router to say the screen on top is ${title}`,
    // The router's answer is one short string that is always carried whole, so
    // there is nothing for a reading to be asked about.
    sentences: NOTHING_TO_ASK_THE_PAGE,
    shown: (page) => page.title === title,
    // The router has one answer and it is about the screen a gardener is
    // looking at, so there is no second copy of it to be held behind anything.
    heldOutOfSight: () => false,
    missingIn: () => NOTHING_TO_ASK_THE_PAGE,
  };
}

/**
 * A sentence only the sign-in screen says.
 *
 * `FIRST_RUN_NOTE` in `apps/app/src/sign-in/copy.ts` is where the app writes it,
 * and it is restated rather than imported: the app is bundled by Metro and this
 * harness is run by Node, and the two programs are kept apart on purpose.
 */
const SIGNED_OUT_HOME_TEXT = 'You will not be asked for anything else until it is needed.';

/**
 * The sign-in screen, which a surface behind the session watches for as a
 * failure rather than as an arrival.
 *
 * The session is seeded under a key derived from the address the app was built
 * with, so an app running a bundle built against a different address reads a
 * different key, finds nothing, and draws this. Recognising it is what ends that
 * wait early instead of running the whole deadline down and blaming the bundler.
 */
export const SIGN_IN_SCREEN: Signal = sentenceSignal(SIGNED_OUT_HOME_TEXT);

/**
 * The screen that stands where setting up would when the garden could not be
 * read, which every surface that did not ask for it watches for as a failure.
 *
 * The harness's session is a stub no real project can decode, so a signed-in
 * surface that withholds the season and names no answer for the read gets a read
 * that really goes out and really fails, and this screen where its own screen
 * belongs. Recognising it is what ends that wait in seconds rather than running
 * the whole ten-minute deadline down and then taking every surface after it with
 * it, which is what happened to the eighteen onboarding surfaces on 18 August
 * 2026.
 *
 * `readsTheRealDatabase` in `surfaces.ts` is the check that stops a surface ever
 * being written that way. This is the second half, for a fall-through that
 * reaches the browser anyway: a `gardenReadAt` the app's own stand-in has no
 * state for would pass that check and land here.
 *
 * **It is every heading that screen can draw and not one of them**, because
 * which one it draws is decided by the fault the real read met rather than by
 * anything this harness chooses. The stub session comes back at 401 carrying
 * `PGRST301`, which since 2 September 2026 is trouble at our end that another
 * try may get past rather than a refusal, so what it draws is the heading about
 * opening the garden just now rather than the one about reaching it, and a
 * signal naming only the first would sit through the whole deadline in front of
 * the very screen it was written to recognise.
 */
export const GARDEN_OUT_OF_REACH_SCREEN: Signal = anySentenceSignal(
  'any of the headings the garden-read failure screen draws',
  GARDEN_OUT_OF_REACH_HEADINGS,
);

/** A screen a wait ends on because it is the wrong one, and what it means. */
export interface WrongScreen {
  /** How the wait reports having ended on it. */
  readonly arrival: 'signed-out' | 'garden-out-of-reach';
  /** How one reading of the page recognises it. */
  readonly signal: Signal;
  /** Whether this surface watches for it. */
  readonly watched: (surface: AppSurface) => boolean;
}

/**
 * The wrong screens a readiness wait ends on, rather than running its deadline
 * down against a screen that is never going to change.
 *
 * Both are the same lesson learned twice: a wait that can only end in a timeout
 * sends the next person to read the bundler's output, where there is nothing
 * wrong. Naming the screen the app is actually on names the real cause instead.
 *
 * A table rather than a branch each, so that watching for a third one is a row.
 */
const WRONG_SCREENS: readonly WrongScreen[] = [
  {
    arrival: 'signed-out',
    signal: SIGN_IN_SCREEN,
    watched: (surface) => surface.signedIn,
  },
  {
    arrival: 'garden-out-of-reach',
    signal: GARDEN_OUT_OF_REACH_SCREEN,
    // Every signed-in surface but the one whose subject this screen is.
    watched: (surface) => surface.signedIn && surface.gardenReadAt !== 'out-of-reach',
  },
];

/**
 * The wrong screens this surface's readiness wait ends on.
 *
 * @param surface - The surface being reached.
 * @returns The ones it watches for, which may be none.
 */
export function wrongScreensFor(surface: AppSurface): readonly WrongScreen[] {
  return WRONG_SCREENS.filter((each) => each.watched(surface));
}

/**
 * The screen the tab shell opens on, which is where every signed-in surface's
 * steps are pressed from.
 *
 * `initialRouteName` in `apps/app/src/navigation.tsx`. React Navigation writes
 * the innermost focused route's own name into the document title on the web and
 * none of the four destinations sets a title of its own, so this is both the
 * route name and the title. Restated rather than imported, for the reason
 * `SIGNED_OUT_HOME_TEXT` is, and the same restatement `flow.ts` makes for the
 * device route.
 */
const SIGNED_IN_HOME_SCREEN = 'Tasks';

/**
 * What the app has to have shown before a surface's steps are pressed.
 *
 * **A surface with no steps is already the one the harness asked for**, so the
 * thing that proves the app arrived is the same sentence the shutter checks for.
 * That is true of onboarding, which is signed in and has no tab bar so no home
 * sentence is ever drawn on it, and it is true of the sign-in screen's own
 * variants: the returning one draws Welcome back and none of the first run's
 * prose, so a run that waited on the home sentence waited its whole ten minutes
 * out on a screen that was already on the display. Measured 2026-08-12.
 *
 * **A surface with steps is reached by pressing them**, so what has to be up
 * first is whichever half of the app those presses start from, and the two
 * halves are recognised in two different ways.
 *
 * The signed-out half is one sentence, because the sign-in screen sits outside
 * any navigator and the document title is still the app's own name there, so
 * the router has nothing to say about it.
 *
 * The signed-in half is the router, and it is the router rather than any
 * sentence for a reason each rejected candidate states:
 *
 * - The tab bar's own labels were this gate until 2026-08-11. `Tasks` is drawn
 *   by the tab bar on every signed-in screen, so the gate passed on whatever
 *   screen happened to be up and the steps were then pressed against it.
 * - `Not today` replaced them and is a deferral control on a task card, so it
 *   is drawn only on a day that has a job in it. `garden-crowded` opens on a
 *   garden whose season is deliberately empty, so that sentence never came, the
 *   run spent its whole deadline waiting for it and then reported a bundling
 *   failure. Found 2026-08-16. The Garden screen embeds the day's own card, so
 *   that sentence had the tab labels' weakness as well, just less often.
 * - Any other sentence off the day is the same defect again: it makes a gate on
 *   the app being up depend on what a fixture's season happens to hold.
 * - A test identifier put here for the purpose would work and is not needed. The
 *   router already publishes the answer, this harness already trusts it for the
 *   arrival check after the steps, and a marker the product does not otherwise
 *   need is a second claim about where the gardener is.
 *
 * The title is the one signal that is on every signed-in surface whatever the
 * day holds, that names which of them is on top rather than only that one of
 * them is, and that cannot be written at all until the session is read, the
 * season is loaded, the units are ready, the bundled face is registered and the
 * navigator has mounted. Everything the app has to do to be photographable is
 * upstream of it.
 *
 * @param surface - The surface being reached.
 * @returns What the app has to show first.
 */
export function readySignalFor(surface: AppSurface): Signal {
  if (surface.steps.length === 0) return drawnSignalFor(surface);
  return surface.signedIn ? screenSignal(SIGNED_IN_HOME_SCREEN) : SIGN_IN_SCREEN;
}

/**
 * What proves the surface in front of the shutter is the one the picture will be
 * filed as.
 *
 * One line is one sentence, which is what almost every surface names and what
 * this has always been. Several lines is every one of them at once, because a
 * surface naming several names one row per group that waits on a read of its
 * own; see `DrawnWhen` in `surfaces.ts`.
 *
 * @param surface - The surface being photographed.
 * @returns What it has to be drawing.
 */
export function drawnSignalFor(surface: AppSurface): Signal {
  const sentences = drawnSentencesOf(surface.drawnWhen);
  const [only] = sentences;
  if (sentences.length === 1) return sentenceSignal(only);
  const quoted = sentences.map((one) => JSON.stringify(one)).join(', ');
  return everySentenceSignal(`every one of the sentences ${quoted}`, sentences);
}
