import type { PageReading } from './chrome.js';
import type { AppSurface } from './surfaces.js';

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
  /** Whether this reading of the page shows it. */
  readonly shown: (page: PageReading) => boolean;
  /** Whether it is on a screen the app is holding out of sight behind the one on top. */
  readonly heldOutOfSight: (page: PageReading) => boolean;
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
  const wanted = sentence.toLowerCase();
  return {
    named: `the sentence ${JSON.stringify(sentence)}`,
    shown: (page) => page.visible.toLowerCase().includes(wanted),
    heldOutOfSight: (page) => page.buried.toLowerCase().includes(wanted),
  };
}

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
    shown: (page) => page.title === title,
    // The router has one answer and it is about the screen a gardener is
    // looking at, so there is no second copy of it to be held behind anything.
    heldOutOfSight: () => false,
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
  if (surface.steps.length === 0) return sentenceSignal(surface.drawnWhen);
  return surface.signedIn ? screenSignal(SIGNED_IN_HOME_SCREEN) : SIGN_IN_SCREEN;
}
