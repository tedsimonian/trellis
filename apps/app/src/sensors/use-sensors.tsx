import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { logFailure } from '../crash/log';

import type { Sensor } from './sensor';
import { readSensors } from './sensors-account';

export interface SensorsHandle {
  readonly sensors: readonly Sensor[];
  readonly ready: boolean;
  readonly loadFailed: boolean;
  readonly connectedStations: ReadonlySet<string> | null;
  readonly refresh: () => void;
  readonly hide: (sensorId: string) => void;
  readonly unhide: (sensorId: string) => void;
}

const SensorsContext = createContext<SensorsHandle | null>(null);

export function SensorsProvider({
  children,
}: {
  readonly children: React.ReactNode;
}): React.JSX.Element {
  const [read, setRead] = useState<readonly Sensor[]>([]);
  const [ready, setReady] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [hidden, setHidden] = useState<readonly string[]>([]);
  const [reads, setReads] = useState(0);

  useEffect(() => {
    let subscribed = true;
    readSensors().then(
      (sensors) => {
        if (!subscribed) return;
        setRead(sensors);
        setReady(true);
        setLoadFailed(false);
      },
      (thrown: unknown) => {
        if (!subscribed) return;
        logFailure('the sensors were not read', thrown instanceof Error ? thrown.message : '');
        setLoadFailed(true);
      },
    );
    return () => {
      subscribed = false;
    };
  }, [reads]);

  const refresh = useCallback(() => {
    setReads((count) => count + 1);
  }, []);
  const hide = useCallback((sensorId: string) => {
    setHidden((current) => [...current, sensorId]);
  }, []);
  const unhide = useCallback((sensorId: string) => {
    setHidden((current) => current.filter((id) => id !== sensorId));
  }, []);

  const handle = useMemo<SensorsHandle>(
    () => ({
      sensors: read.filter((sensor) => !hidden.includes(sensor.id)),
      ready,
      loadFailed,
      connectedStations: ready ? new Set(read.flatMap((sensor) => sensor.vendorRef ?? [])) : null,
      refresh,
      hide,
      unhide,
    }),
    [read, hidden, ready, loadFailed, refresh, hide, unhide],
  );
  return <SensorsContext.Provider value={handle}>{children}</SensorsContext.Provider>;
}

export function useSensors(): SensorsHandle {
  const handle = useContext(SensorsContext);
  if (handle === null) throw new Error('useSensors was called outside SensorsProvider.');
  return handle;
}
