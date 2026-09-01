import { Component, type ReactNode } from 'react';

import { buildOrNothing } from './build';
import { crashFrom, logCrash, type Crash } from './crash';
import { CrashScreen } from './crash-screen';
import { watchForFatalCrashes, type StopWatching } from './fatal';

/**
 * The second and third layers, above everything the app draws.
 *
 * There was no error boundary anywhere in this app until 1 September 2026, and
 * the posture behind that was written down twice: `bundled-fonts.tsx` said a
 * crash in a development build says what happened and a substitution says
 * nothing. The reasoning was sound and it was applied to the wrong build. The
 * copy on the captain's handset is not a development build, so a crash there
 * says nothing at all, and it stopped at launch on 29 August 2026 with no screen,
 * no message and no way to read the log without a cable. The captain changed the
 * posture that week.
 *
 * **It catches two different things and they arrive by different roads.** A
 * throw while React is rendering, committing or running an effect reaches
 * `getDerivedStateFromError`; anything asynchronous reaches the runtime's global
 * handler instead, which `fatal.ts` takes over while this component is mounted.
 * Both end on the same screen.
 *
 * **What it cannot catch is a module that throws while it is being loaded**, and
 * that is the layer above this one. React does not exist yet at that point, so
 * `index.ts` and `boot.ts` are what stand there, and `index.ts` carries the
 * measurement that says why the entry had to be restructured for it.
 *
 * It is a class because React has no hook for this and says so.
 */

/** What the boundary is standing over. */
export interface CrashBoundaryProps {
  /** The app, drawn while nothing has thrown. */
  readonly children: ReactNode;
}

/**
 * What it has caught, if anything.
 *
 * Exported because the class signature names it, and a type an exported
 * signature reaches has to be reachable itself.
 */
export interface CrashBoundaryState {
  /** What was thrown, or null while the app is running. */
  readonly crash: Crash | null;
}

export class CrashBoundary extends Component<CrashBoundaryProps, CrashBoundaryState> {
  override state: CrashBoundaryState = { crash: null };

  /** How the global handler is put back, held only while this is mounted. */
  private stopWatching: StopWatching | null = null;

  /**
   * Swaps the app for the screen when a render throws.
   *
   * @param thrown - What the render threw.
   * @returns The state that draws the screen.
   */
  static getDerivedStateFromError(thrown: unknown): CrashBoundaryState {
    return { crash: crashFrom(thrown) };
  }

  /** Takes over the runtime's global handler, which is the third layer. */
  override componentDidMount(): void {
    this.stopWatching = watchForFatalCrashes((crash) => {
      logCrash(crash);
      this.setState({ crash });
    });
  }

  /**
   * Writes the render throw to the device log.
   *
   * Here rather than in `getDerivedStateFromError`, which React may call more
   * than once for one throw and which must stay pure.
   *
   * @param thrown - What the render threw.
   */
  override componentDidCatch(thrown: unknown): void {
    logCrash(crashFrom(thrown));
  }

  /** Puts the previous global handler back, so nothing outlives this tree. */
  override componentWillUnmount(): void {
    this.stopWatching?.();
    this.stopWatching = null;
  }

  /** @returns The app, or the screen that says why there is none. */
  override render(): ReactNode {
    const { crash } = this.state;
    if (crash === null) return this.props.children;
    return <CrashScreen build={buildOrNothing()} crash={crash} />;
  }
}
