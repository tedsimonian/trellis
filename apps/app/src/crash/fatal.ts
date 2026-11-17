import { crashFrom, type Crash } from './crash';

type GlobalErrorHandler = (thrown: unknown, isFatal?: boolean) => void;

interface RuntimeErrorUtils {
  readonly getGlobalHandler: () => GlobalErrorHandler;
  readonly setGlobalHandler: (handler: GlobalErrorHandler) => void;
}

export type ReportCrash = (crash: Crash) => void;

export type StopWatching = () => void;

const NOTHING_TO_STOP: StopWatching = () => undefined;

/**
 * Reports a fatal error the runtime's global handler receives, rather than passing it on to React
 * Native's own handler, which hands it to the native reporter and stops a release build.
 */
export function watchForFatalCrashes(report: ReportCrash): StopWatching {
  // `ErrorUtils` comes from React Native's own polyfills, so a runtime loaded without them has none.
  const runtime = (globalThis as { ErrorUtils?: RuntimeErrorUtils }).ErrorUtils;
  if (runtime === undefined) return NOTHING_TO_STOP;

  const previous = runtime.getGlobalHandler();

  runtime.setGlobalHandler((thrown: unknown, isFatal?: boolean) => {
    // React Native's own handler hands a fatal error to the native reporter, which stops the app on a
    // release build.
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
