import { Component, type ReactNode } from 'react';

import type { Unwatch } from '../device/broadcast';
import { buildOrNothing } from './build';
import { crashFrom, logCrash, type Crash } from '../model/crash';
import { CrashScreen } from './crash-screen';
import { watchForFatalCrashes } from './fatal';

export interface CrashBoundaryProps {
  readonly children: ReactNode;
}

export interface CrashBoundaryState {
  readonly crash: Crash | null;
}

export class CrashBoundary extends Component<CrashBoundaryProps, CrashBoundaryState> {
  override state: CrashBoundaryState = { crash: null };

  private stopWatching: Unwatch | null = null;

  static getDerivedStateFromError(thrown: unknown): CrashBoundaryState {
    return { crash: crashFrom(thrown) };
  }

  /**
   * Watches the runtime's global handler as well, because only a throw while React renders, commits
   * or runs an effect reaches `getDerivedStateFromError`.
   */
  override componentDidMount(): void {
    this.stopWatching = watchForFatalCrashes((crash) => {
      logCrash(crash);
      this.setState({ crash });
    });
  }

  /**
   * Logs the crash here rather than in `getDerivedStateFromError`, which React may call more than
   * once for one throw and which must stay pure.
   */
  override componentDidCatch(thrown: unknown): void {
    logCrash(crashFrom(thrown));
  }

  override componentWillUnmount(): void {
    this.stopWatching?.();
    this.stopWatching = null;
  }

  override render(): ReactNode {
    const { crash } = this.state;
    if (crash === null) return this.props.children;
    return <CrashScreen build={buildOrNothing()} crash={crash} />;
  }
}
