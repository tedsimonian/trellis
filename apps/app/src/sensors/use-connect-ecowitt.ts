import { NAME_MAX_CHARS } from '@trellis/domain';
import { useRef, useState } from 'react';

import { logFailure, reasonOf } from '../model/log';

import { findStations, storeKeys, type EcowittKeys, type Station } from './connect-call';
import {
  COULD_NOT_CONNECT,
  COULD_NOT_FIND_STATION,
  NO_PLACE_YET,
  NO_STATIONS,
  THE_ENGINE_DID_NOT_ANSWER,
} from './copy';
import { addSensor, removeSensor } from '../backend/sensors';
import { readPlace } from './sensors-account';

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

function labelFor(station: Station): string {
  const named = station.name.trim().slice(0, NAME_MAX_CHARS);
  return named === '' ? station.vendor_ref : named;
}

/**
 * Answers the name the field starts with: empty when the station carries only the name the engine
 * gives an unnamed station, its MAC address.
 */
function startingName(station: Station): string {
  return station.name === station.vendor_ref ? '' : station.name.trim().slice(0, NAME_MAX_CHARS);
}

function stationClientKey(station: Station): string {
  return `ecowitt:${station.vendor_ref}`;
}

type ConnectFields = Pick<
  ConnectEcowittHandle,
  'applicationKey' | 'apiKey' | 'name' | 'setApplicationKey' | 'setApiKey' | 'setName'
>;

interface Attempts {
  readonly working: boolean;
  readonly failure: ConnectFailure | null;
  readonly setFailure: (failure: ConnectFailure | null) => void;
  readonly attempt: (act: () => Promise<void>) => void;
}

interface ConnectSteps {
  readonly step: ConnectStep;
  readonly stations: readonly Station[];
  readonly chosen: Station | null;
  readonly setChosen: (station: Station) => void;
  readonly nameStation: (station: Station) => void;
  readonly showStations: (found: readonly Station[]) => void;
  readonly stepBack: () => boolean;
}

interface CancellableLookUp {
  readonly lookUp: (keys: EcowittKeys) => Promise<Looked>;
  readonly cancel: () => boolean;
}

interface ConnectActionsInput {
  readonly connectedStations: ReadonlySet<string> | null;
  readonly onConnected: () => void;
  readonly fields: Pick<ConnectFields, 'applicationKey' | 'apiKey' | 'name'>;
  readonly steps: Pick<ConnectSteps, 'chosen' | 'setChosen' | 'nameStation' | 'showStations'>;
}

interface ConnectActions extends Pick<
  ConnectEcowittHandle,
  'working' | 'failure' | 'find' | 'choose' | 'connect'
> {
  readonly setFailure: Attempts['setFailure'];
  readonly cancelFinding: CancellableLookUp['cancel'];
}

interface StationConnect {
  readonly station: Station;
  readonly label: string;
  readonly keys: EcowittKeys;
  readonly removeOnFailure: boolean;
}

function useAttempt(): Attempts {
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

function useFields(): ConnectFields {
  const [applicationKey, setApplicationKey] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [name, setName] = useState('');
  return { applicationKey, apiKey, name, setApplicationKey, setApiKey, setName };
}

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

function isNewStation(station: Station, connectedStations: ReadonlySet<string> | null): boolean {
  return connectedStations !== null && !connectedStations.has(station.vendor_ref);
}

function useConnectSteps(
  connectedStations: ReadonlySet<string> | null,
  setName: (typed: string) => void,
): ConnectSteps {
  const [step, setStep] = useState<ConnectStep>('keys');
  const [stations, setStations] = useState<readonly Station[]>([]);
  const [chosen, setChosen] = useState<Station | null>(null);

  const nameStation = (station: Station): void => {
    setChosen(station);
    setName(startingName(station));
    setStep('name');
  };

  const showStations = (found: readonly Station[]): void => {
    setStations(found);
    const only = onlyOpenStation(found, connectedStations ?? new Set());
    if (only === null) setStep('pick');
    else nameStation(only);
  };

  const stepBack = (): boolean => {
    const before = stepBefore(step, stations.length);
    if (before !== null) setStep(before);
    return before !== null;
  };

  return { step, stations, chosen, setChosen, nameStation, showStations, stepBack };
}

function useCancellableLookUp(): CancellableLookUp {
  const running = useRef<AbortController | null>(null);
  const lookUp = async (keys: EcowittKeys): Promise<Looked> => {
    const finding = new AbortController();
    running.current = finding;
    const looked = await lookUpStations(keys, finding.signal);
    running.current = null;
    return looked;
  };
  const cancel = (): boolean => {
    running.current?.abort();
    return running.current !== null;
  };
  return { lookUp, cancel };
}

/**
 * Holds the find, choose and connect actions. It reads the keys, the name and the chosen station as
 * values, so an action keeps its identity while the gardener types into a field it does not read.
 */
function useConnectActions(input: ConnectActionsInput): ConnectActions {
  const { connectedStations, onConnected, steps } = input;
  const { applicationKey, apiKey, name } = input.fields;
  const { chosen } = steps;
  const finding = useCancellableLookUp();
  const { working, failure, setFailure, attempt } = useAttempt();
  const keys = (): EcowittKeys => ({
    application_key: applicationKey.trim(),
    api_key: apiKey.trim(),
  });

  const connectAs = (station: Station, label: string): void => {
    attempt(async () => {
      const removeOnFailure = isNewStation(station, connectedStations);
      const failed = await connectStation({ station, label, keys: keys(), removeOnFailure });
      if (failed === null) onConnected();
      else setFailure(failed);
    });
  };
  const find = (): void => {
    attempt(async () => {
      const looked = await finding.lookUp(keys());
      if (looked.kind === 'failed') setFailure(looked.failure);
      if (looked.kind === 'found') steps.showStations(looked.stations);
    });
  };
  const choose = (station: Station): void => {
    setFailure(null);
    steps.setChosen(station);
    if (connectedStations?.has(station.vendor_ref) === true) connectAs(station, labelFor(station));
    else steps.nameStation(station);
  };
  const connect = (): void => {
    const label = name.trim();
    if (chosen !== null && label !== '') connectAs(chosen, label);
  };

  return { working, failure, setFailure, cancelFinding: finding.cancel, find, choose, connect };
}

export function useConnectEcowitt(
  connectedStations: ReadonlySet<string> | null,
  onConnected: () => void,
  onLeave: () => void,
): ConnectEcowittHandle {
  const fields = useFields();
  const steps = useConnectSteps(connectedStations, fields.setName);
  const { working, failure, setFailure, cancelFinding, find, choose, connect } = useConnectActions({
    connectedStations,
    onConnected,
    fields,
    steps,
  });

  const back = (): void => {
    if (!cancelFinding() && working) return;
    setFailure(null);
    if (!steps.stepBack()) onLeave();
  };

  const { step, stations, chosen } = steps;
  return { ...fields, step, stations, chosen, working, failure, find, choose, connect, back };
}

type Looked =
  | { readonly kind: 'found'; readonly stations: readonly Station[] }
  | { readonly kind: 'failed'; readonly failure: ConnectFailure }
  | { readonly kind: 'cancelled' };

function findFailed(sentence: string): Looked {
  return { kind: 'failed', failure: { heading: COULD_NOT_FIND_STATION, sentence } };
}

function notFound(thrown: unknown, cancel: AbortSignal): Looked {
  if (cancel.aborted) return { kind: 'cancelled' };
  logFailure('the stations were not found', reasonOf(thrown));
  return findFailed(THE_ENGINE_DID_NOT_ANSWER);
}

async function lookUpStations(keys: EcowittKeys, cancel: AbortSignal): Promise<Looked> {
  try {
    const found = await findStations(keys, cancel);
    if (found.kind === 'refused') return findFailed(found.reason);
    return found.stations.length === 0 ? findFailed(NO_STATIONS) : found;
  } catch (thrown: unknown) {
    return notFound(thrown, cancel);
  }
}

/**
 * Adds the sensor first, so the engine has a row to store the keys against. When the keys are not
 * stored, a row this connect made is removed again, since a sensor with no keys would wait for a
 * first reading for good. A row that was there before is kept: `add_sensor` answers the existing
 * row for the same station.
 */
async function connectStation(connect: StationConnect): Promise<ConnectFailure | null> {
  const { station, label, removeOnFailure } = connect;
  let add: (() => Promise<string>) | null = null;
  let sensorId: string | null = null;
  try {
    const place = await readPlace();
    if (place === null) return connectFailed(NO_PLACE_YET);
    add = () =>
      addSensor({
        clientKey: stationClientKey(station),
        label,
        vendorRef: station.vendor_ref,
        placeId: place,
      });
    sensorId = await add();
    return await storeKeysOrRemove(connect, sensorId);
  } catch (thrown: unknown) {
    logFailure('the sensor was not connected', reasonOf(thrown));
    if (removeOnFailure) await removeUnconnected(sensorId, add);
    return connectFailed(THE_ENGINE_DID_NOT_ANSWER);
  }
}

async function storeKeysOrRemove(
  connect: StationConnect,
  sensorId: string,
): Promise<ConnectFailure | null> {
  const stored = await storeKeys(connect.keys, sensorId);
  if (stored.kind === 'stored') return null;
  if (connect.removeOnFailure) await removeUnconnected(sensorId);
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
    logFailure('the unconnected sensor was not removed', reasonOf(thrown));
  }
}
