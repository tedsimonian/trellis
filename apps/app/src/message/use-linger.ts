import { useEffect, useRef } from 'react';

export function useLinger(linger: number | null, onLingered: () => void): void {
  const latest = useRef(onLingered);
  useEffect(() => {
    latest.current = onLingered;
  }, [onLingered]);

  useEffect(() => {
    if (linger === null) return undefined;
    const timer = setTimeout(() => {
      latest.current();
    }, linger);
    return () => {
      clearTimeout(timer);
    };
  }, [linger]);
}
