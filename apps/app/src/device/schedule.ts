import type { Unwatch } from './broadcast';

export function schedule(onDue: () => void, delayMs: number): Unwatch {
  const timer = setTimeout(onDue, delayMs);
  return () => {
    clearTimeout(timer);
  };
}
