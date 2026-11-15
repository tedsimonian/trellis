import { NAME_MAX_CHARS } from '@trellis/domain';
import { Linking } from 'react-native';

import { ignoreFailure } from '../crash/log';
import { FailureCard } from '../message/statements';
import {
  API_KEY,
  APPLICATION_KEY,
  BACK_TO_SENSORS,
  CONNECT,
  CONNECT_ECOWITT,
  CONNECTING,
  ECOWITT_KEYS_BODY,
  ECOWITT_SITE_URL,
  FIND_MY_STATION,
  FINDING_YOUR_STATION,
  FOUND_YOUR_STATION,
  NAME_YOUR_SENSOR,
  OPEN_ECOWITT,
  PICK_YOUR_STATION,
  SENSOR_NAME_EXAMPLE,
  STATION_ALREADY_CONNECTED,
  UPDATING_KEYS,
} from '../sensors/copy';
import type { ConnectEcowittHandle } from '../sensors/use-connect-ecowitt';
import { PrimaryButton } from '../ui/controls';
import { PickGroup } from '../ui/pick-row';
import { PushedScreen } from '../ui/pushed-screen';
import { TextField } from '../ui/text-field';
import { useHardwareBack } from '../ui/use-hardware-back';

import { Purpose, SensorPage } from './sensor-page';

function openEcowitt(): void {
  Linking.openURL(ECOWITT_SITE_URL).catch(ignoreFailure);
}

function Keys({ flow }: { readonly flow: ConnectEcowittHandle }): React.JSX.Element {
  const ready = flow.applicationKey.trim() !== '' && flow.apiKey.trim() !== '';
  return (
    <>
      <Purpose>{ECOWITT_KEYS_BODY}</Purpose>
      <PickGroup rows={[{ label: OPEN_ECOWITT, onOpen: openEcowitt }]} />
      <TextField
        label={APPLICATION_KEY}
        onChange={flow.setApplicationKey}
        onSubmit={flow.find}
        returnKeyType="done"
        value={flow.applicationKey}
        verbatim
      />
      <TextField
        label={API_KEY}
        onChange={flow.setApiKey}
        onSubmit={flow.find}
        returnKeyType="done"
        value={flow.apiKey}
        verbatim
      />
      <PrimaryButton
        disabled={!ready}
        label={flow.working ? FINDING_YOUR_STATION : FIND_MY_STATION}
        onPress={flow.find}
        working={flow.working}
      />
    </>
  );
}

function stationCaption(updating: boolean, taken: boolean): { readonly caption?: string } {
  if (updating) return { caption: UPDATING_KEYS };
  return taken ? { caption: STATION_ALREADY_CONNECTED } : {};
}

function Stations({
  flow,
  alreadyConnected,
}: {
  readonly flow: ConnectEcowittHandle;
  readonly alreadyConnected: ReadonlySet<string>;
}): React.JSX.Element {
  return (
    <>
      <Purpose>{PICK_YOUR_STATION}</Purpose>
      <PickGroup
        rows={flow.stations.map((station) => {
          const taken = alreadyConnected.has(station.vendor_ref);
          const updating = flow.working && flow.chosen?.vendor_ref === station.vendor_ref;
          return {
            label: station.name,
            disabled: flow.working,
            onOpen: () => {
              flow.choose(station);
            },
            ...stationCaption(updating, taken),
          };
        })}
      />
    </>
  );
}

function Name({ flow }: { readonly flow: ConnectEcowittHandle }): React.JSX.Element {
  const ready = flow.name.trim() !== '';
  return (
    <>
      <Purpose>{FOUND_YOUR_STATION}</Purpose>
      <TextField
        cap={NAME_MAX_CHARS}
        label={NAME_YOUR_SENSOR}
        labelLines={null}
        onChange={flow.setName}
        onSubmit={flow.connect}
        placeholder={SENSOR_NAME_EXAMPLE}
        returnKeyType="done"
        value={flow.name}
      />
      <PrimaryButton
        disabled={!ready}
        label={flow.working ? CONNECTING : CONNECT}
        onPress={flow.connect}
        working={flow.working}
      />
    </>
  );
}

function Step({
  flow,
  alreadyConnected,
}: {
  readonly flow: ConnectEcowittHandle;
  readonly alreadyConnected: ReadonlySet<string>;
}): React.JSX.Element {
  if (flow.step === 'keys') return <Keys flow={flow} />;
  if (flow.step === 'pick') return <Stations alreadyConnected={alreadyConnected} flow={flow} />;
  return <Name flow={flow} />;
}

function Failure({ flow }: { readonly flow: ConnectEcowittHandle }): React.JSX.Element | null {
  if (flow.failure === null) return null;
  return <FailureCard heading={flow.failure.heading} sentence={flow.failure.sentence} />;
}

export function ConnectEcowittScreen({
  flow,
  alreadyConnected,
}: {
  readonly flow: ConnectEcowittHandle;
  readonly alreadyConnected: ReadonlySet<string>;
}): React.JSX.Element {
  useHardwareBack(flow.back);
  return (
    <PushedScreen backLabel={BACK_TO_SENSORS} onBack={flow.back} title={CONNECT_ECOWITT}>
      <SensorPage>
        <Step alreadyConnected={alreadyConnected} flow={flow} />
        <Failure flow={flow} />
      </SensorPage>
    </PushedScreen>
  );
}
