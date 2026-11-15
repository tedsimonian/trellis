import { NAME_MAX_CHARS } from '@trellis/domain';
import { useRef, useState } from 'react';

import { logFailure } from '../crash/log';

import { findStations, storeKeys, type EcowittKeys, type Station } from './connect-call';
import {
  COULD_NOT_CONNECT,
  COULD_NOT_FIND_STATION,
  NO_PLACE_YET,
  NO_STATIONS,
  THE_ENGINE_DID_NOT_ANSWER,
} from './copy';
import { addSensor, readPlace, removeSensor } from './sensors-account';

export type ConnectStep = 'keys' | 'pick' | 'name';

export interface ConnectFailure {
  readonly heading: string;
  readonly sentence: string;
}

export interface ConnectEcowittHandle {
  readonly step: ConnectStep;
  readonly applicationKey: string;
  readonly apiKey: string;
  readonly stations: readonly Station[];
  readonly chosen: Station | null;
  readonly name: string;
  readonly working: boolean;
  readonly failure: ConnectFailure | null;
  readonly setApplicationKey: (typed: string) => void;
  readonly setApiKey: (typed: string) => void;
  readonly setName: (typed: string) => void;
  readonly find: () => void;
  readonly choose: (station: Station) => void;
  readonly connect: () => void;
  readonly back: () => void;
}

function reasonFrom(thrown: unknown): string {
  return thrown instanceof Error ? thrown.message : String(thrown);
}

function labelFor(station: Station): string {
  const named = station.name.trim().slice(0, NAME_MAX_CHARS);
  return named === '' ? station.vendor_ref : named;
}

// The engine names a station by its MAC address when the gardener never named it.
function startingName(station: Station): string {
  return station.name === station.vendor_ref ? '' : station.name.trim().slice(0, NAME_MAX_CHARS);
}

function stationClientKey(station: Station): string {
  return `ecowitt:${station.vendor_ref}`;
}

function useAttempt(): {
  readonly working: boolean;
  readonly failure: ConnectFailure | null;
  readonly setFailure: (failure: ConnectFailure | null) => void;
  readonly attempt: (act: () => Promise<void>) => void;
} {
  const [working, setWorking] = useState(false);
  const [failure, setFailure] = useState<ConnectFailure | null>(null);
  const attempt = (act: () => Promise<void>): void => {
    if (working) return;
    setWorking(true);
    setFailure(null);
    void act().finally(() => {
      setWorking(false);
    });
  };
  return { working, failure, setFailure, attempt };
}

function useFields(): Pick<
  ConnectEcowittHandle,
  'applicationKey' | 'apiKey' | 'name' | 'setApplicationKey' | 'setApiKey' | 'setName'
> {
  const [applicationKey, setApplicationKey] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [name, setName] = useState('');
  return { applicationKey, apiKey, name, setApplicationKey, setApiKey, setName };
}

// A lone station that is not yet connected needs no picking.
function onlyOpenStation(
  stations: readonly Station[],
  alreadyConnected: ReadonlySet<string>,
): Station | null {
  const [only] = stations;
  if (stations.length !== 1 || only === undefined) return null;
  return alreadyConnected.has(only.vendor_ref) ? null : only;
}

function stepBefore(step: ConnectStep, stationCount: number): ConnectStep | null {
  if (step === 'keys') return null;
  return step === 'name' && stationCount > 1 ? 'pick' : 'keys';
}

export function useConnectEcowitt(
  connectedStations: ReadonlySet<string> | null,
  onConnected: () => void,
  onLeave: () => void,
): ConnectEcowittHandle {
  const [step, setStep] = useState<ConnectStep>('keys');
  const [stations, setStations] = useState<readonly Station[]>([]);
  const [chosen, setChosen] = useState<Station | null>(null);
  const fields = useFields();
  const findingNow = useRef<AbortController | null>(null);
  const { working, failure, setFailure, attempt } = useAttempt();
  const { name, setName } = fields;
  const keys = (): EcowittKeys => ({
    application_key: fields.applicationKey.trim(),
    api_key: fields.apiKey.trim(),
  });

  const nameStation = (station: Station): void => {
    setChosen(station);
    setName(startingName(station));
    setFailure(null);
    setStep('name');
  };

  const updateKeysOf = (station: Station): void => {
    setChosen(station);
    attempt(async () => {
      const failed = await connectStation(station, labelFor(station), keys(), false);
      if (failed === null) onConnected();
      else setFailure(failed);
    });
  };

  const choose = (station: Station): void => {
    if (connectedStations?.has(station.vendor_ref) === true) updateKeysOf(station);
    else nameStation(station);
  };

  const find = (): void => {
    attempt(async () => {
      const finding = new AbortController();
      findingNow.current = finding;
      const looked = await lookUpStations(keys(), finding.signal);
      findingNow.current = null;
      if (looked.kind === 'cancelled') return;
      if (looked.kind === 'failed') {
        setFailure(looked.failure);
        return;
      }
      setStations(looked.stations);
      const only = onlyOpenStation(looked.stations, connectedStations ?? new Set());
      if (only === null) setStep('pick');
      else nameStation(only);
    });
  };

  const connect = (): void => {
    const label = name.trim();
    if (chosen === null || label === '') return;
    attempt(async () => {
      const isNew = connectedStations !== null && !connectedStations.has(chosen.vendor_ref);
      const failed = await connectStation(chosen, label, keys(), isNew);
      if (failed === null) onConnected();
      else setFailure(failed);
    });
  };

  const back = (): void => {
    if (findingNow.current !== null) findingNow.current.abort();
    else if (working) return;
    setFailure(null);
    const before = stepBefore(step, stations.length);
    if (before === null) onLeave();
    else setStep(before);
  };

  return { ...fields, step, stations, chosen, working, failure, find, choose, connect, back };
}

type Looked =
  | { readonly kind: 'found'; readonly stations: readonly Station[] }
  | { readonly kind: 'failed'; readonly failure: ConnectFailure }
  | { readonly kind: 'cancelled' };

async function lookUpStations(keys: EcowittKeys, cancel: AbortSignal): Promise<Looked> {
  const failed = (sentence: string): Looked => ({
    kind: 'failed',
    failure: { heading: COULD_NOT_FIND_STATION, sentence },
  });
  try {
    const found = await findStations(keys, cancel);
    if (found.kind === 'refused') return failed(found.reason);
    return found.stations.length === 0 ? failed(NO_STATIONS) : found;
  } catch (thrown: unknown) {
    if (cancel.aborted) return { kind: 'cancelled' };
    logFailure('the stations were not found', reasonFrom(thrown));
    return failed(THE_ENGINE_DID_NOT_ANSWER);
  }
}

// A sensor is added first, so the engine has a row to store the keys against. When the keys are not stored a row this connect made goes again, because a sensor with no keys would wait for a first reading for good. `add_sensor` hands back an existing row for the same station, so a row that may already have been there is kept.
async function connectStation(
  station: Station,
  label: string,
  keys: EcowittKeys,
  isNew: boolean,
): Promise<ConnectFailure | null> {
  let add: (() => Promise<string>) | null = null;
  let sensorId: string | null = null;
  try {
    const place = await readPlace();
    if (place === null) return connectFailed(NO_PLACE_YET);
    add = () => addSensor(stationClientKey(station), label, station.vendor_ref, place);
    sensorId = await add();
    return await storeKeysOrRemove(keys, sensorId, isNew);
  } catch (thrown: unknown) {
    logFailure('the sensor was not connected', reasonFrom(thrown));
    if (isNew) await removeUnconnected(sensorId, add);
    return connectFailed(THE_ENGINE_DID_NOT_ANSWER);
  }
}

async function storeKeysOrRemove(
  keys: EcowittKeys,
  sensorId: string,
  isNew: boolean,
): Promise<ConnectFailure | null> {
  const stored = await storeKeys(keys, sensorId);
  if (stored.kind === 'stored') return null;
  if (isNew) await removeUnconnected(sensorId);
  return connectFailed(stored.reason);
}

function connectFailed(sentence: string): ConnectFailure {
  return { heading: COULD_NOT_CONNECT, sentence };
}

async function removeUnconnected(
  sensorId: string | null,
  add: (() => Promise<string>) | null = null,
): Promise<void> {
  try {
    if (sensorId !== null) await removeSensor(sensorId);
    else if (add !== null) await removeSensor(await add());
  } catch (thrown: unknown) {
    logFailure('the unconnected sensor was not removed', reasonFrom(thrown));
  }
}
