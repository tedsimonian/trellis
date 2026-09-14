import { Component, type ReactNode } from 'react';

import { buildOrNothing } from './build';
import { crashFrom, logCrash, type Crash } from './crash';
import { CrashScreen } from './crash-screen';
import { watchForFatalCrashes, type StopWatching } from './fatal';

export interface CrashBoundaryProps {
  readonly children: ReactNode;
}

export interface CrashBoundaryState {
  readonly crash: Crash | null;
}

// React has no hook for an error boundary, so this is a class.
export class CrashBoundary extends Component<CrashBoundaryProps, CrashBoundaryState> {
  override state: CrashBoundaryState = { crash: null };

  private stopWatching: StopWatching | null = null;

  static getDerivedStateFromError(thrown: unknown): CrashBoundaryState {
    return { crash: crashFrom(thrown) };
  }

  // A throw while React is rendering, committing or running an effect reaches
  // `getDerivedStateFromError`; anything asynchronous reaches the runtime's global handler instead.
  override componentDidMount(): void {
    this.stopWatching = watchForFatalCrashes((crash) => {
      logCrash(crash);
      this.setState({ crash });
    });
  }

  // React may call `getDerivedStateFromError` more than once for one throw, and it must stay pure.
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
