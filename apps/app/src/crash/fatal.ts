import { crashFrom, type Crash } from './crash';

/**
 * The third layer, which is whatever escapes the other two.
 *
 * The entry catches what throws while the app is being loaded, and the error
 * boundary catches what throws while React is rendering. Neither can see a
 * throw that reaches the runtime by another road: a callback from a native
 * module, a promise nobody awaited, a timer. React Native routes all of those
 * to one global handler, and this is where the app takes it.
 *
 * **A fatal one is reported and not passed on, and that is the whole of the
 * decision here.** React Native's own handler treats a fatal error by calling
 * the native reporter, which on a release build stops the app; delegating to it
 * would kill the process a frame before the screen the report exists to draw.
 * So a fatal error stops here, and the app stays up showing what happened. That
 * is deliberate rather than a hedge: the JavaScript state behind it may well be
 * unusable, and a screen a person can read is worth more than a process that
 * closes without saying anything, which is exactly the week this whole change
 * came out of.
 *
 * **A non-fatal one is passed straight on**, because that is LogBox in a
 * development build and nothing at all in a shipped one, and swallowing it
 * would take away the warning a maintainer already relies on.
 *
 * **The handler is read off the runtime rather than named as a global**, and a
 * runtime that has none simply has no third layer. React Native installs
 * `ErrorUtils` from its own polyfills, so on a phone it is always there; under
 * the drawn test runner, which loads React Native's source into Node without
 * those polyfills, it is not. A guard that throws where it cannot be installed
 * would make the crash guard the crash, which is the one thing none of this may
 * ever do.
 */

/** What the runtime hands a global handler: whatever was thrown, and how bad it is. */
type GlobalErrorHandler = (thrown: unknown, isFatal?: boolean) => void;

/** The part of React Native's `ErrorUtils` this reads. */
interface RuntimeErrorUtils {
  readonly getGlobalHandler: () => GlobalErrorHandler;
  readonly setGlobalHandler: (handler: GlobalErrorHandler) => void;
}

/** What the watcher does with a crash it caught. */
export type ReportCrash = (crash: Crash) => void;

/** How a watcher is stopped, in the shape `signals.ts` already uses. */
export type StopWatching = () => void;

/** What stopping comes to where there was nothing to take over. */
const NOTHING_TO_STOP: StopWatching = () => undefined;

/**
 * Takes over the runtime's global handler until it is stopped.
 *
 * @param report - What to do with a fatal crash. Called before the app is left
 *                 standing, so a caller that draws it draws it.
 * @returns The call that puts the previous handler back, and a call that does
 *          nothing where this runtime publishes no global handler at all.
 */
export function watchForFatalCrashes(report: ReportCrash): StopWatching {
  const runtime = (globalThis as { ErrorUtils?: RuntimeErrorUtils }).ErrorUtils;
  if (runtime === undefined) return NOTHING_TO_STOP;

  const previous = runtime.getGlobalHandler();

  runtime.setGlobalHandler((thrown: unknown, isFatal?: boolean) => {
    if (isFatal === true) {
      report(crashFrom(thrown));
      return;
    }
    previous(thrown, isFatal);
  });

  return () => {
    runtime.setGlobalHandler(previous);
  };
}
