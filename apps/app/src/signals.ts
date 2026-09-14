export type Unwatch = () => void;

export interface Broadcast {
  readonly subscribe: (onChange: () => void) => Unwatch;
  readonly tell: () => void;
}

export function createBroadcast(start: () => void, stop: () => void): Broadcast {
  const listeners = new Set<() => void>();
  return {
    subscribe(onChange: () => void): Unwatch {
      if (listeners.size === 0) start();
      listeners.add(onChange);
      return () => {
        listeners.delete(onChange);
        if (listeners.size === 0) stop();
      };
    },
    tell(): void {
      for (const listener of [...listeners]) listener();
    },
  };
}
