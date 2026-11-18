import { NAME_MAX_CHARS } from '@trellis/domain';

import { openLink } from '../device/open-link';
import { FailureCard } from '../message/statements';
import {
  API_KEY,
  APPLICATION_KEY,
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

import { SensorPage } from './sensor-page';
import { BodyText } from '../ui/body-text';
import { BACK } from '../ui/copy';

function Keys({ connecting }: { readonly connecting: ConnectEcowittHandle }): React.JSX.Element {
  const ready = connecting.applicationKey.trim() !== '' && connecting.apiKey.trim() !== '';
  return (
    <>
      <BodyText>{ECOWITT_KEYS_BODY}</BodyText>
      <PickGroup
        rows={[
          {
            label: OPEN_ECOWITT,
            onOpen: () => {
              openLink(ECOWITT_SITE_URL);
            },
          },
        ]}
      />
      <TextField
        label={APPLICATION_KEY}
        onChange={connecting.setApplicationKey}
        onSubmit={connecting.find}
        returnKeyType="done"
        value={connecting.applicationKey}
        verbatim
      />
      <TextField
        label={API_KEY}
        onChange={connecting.setApiKey}
        onSubmit={connecting.find}
        returnKeyType="done"
        value={connecting.apiKey}
        verbatim
      />
      <PrimaryButton
        disabled={!ready}
        label={connecting.working ? FINDING_YOUR_STATION : FIND_MY_STATION}
        onPress={connecting.find}
        working={connecting.working}
      />
    </>
  );
}

function stationCaption(updating: boolean, taken: boolean): { readonly caption?: string } {
  if (updating) return { caption: UPDATING_KEYS };
  return taken ? { caption: STATION_ALREADY_CONNECTED } : {};
}

function Stations({
  connecting,
  alreadyConnected,
}: {
  readonly connecting: ConnectEcowittHandle;
  readonly alreadyConnected: ReadonlySet<string>;
}): React.JSX.Element {
  return (
    <>
      <BodyText>{PICK_YOUR_STATION}</BodyText>
      <PickGroup
        rows={connecting.stations.map((station) => {
          const taken = alreadyConnected.has(station.vendor_ref);
          const updating =
            connecting.working && connecting.chosen?.vendor_ref === station.vendor_ref;
          return {
            label: station.name,
            disabled: connecting.working,
            onOpen: () => {
              connecting.choose(station);
            },
            ...stationCaption(updating, taken),
          };
        })}
      />
    </>
  );
}

function Name({ connecting }: { readonly connecting: ConnectEcowittHandle }): React.JSX.Element {
  const ready = connecting.name.trim() !== '';
  return (
    <>
      <BodyText>{FOUND_YOUR_STATION}</BodyText>
      <TextField
        cap={NAME_MAX_CHARS}
        label={NAME_YOUR_SENSOR}
        labelLines={null}
        onChange={connecting.setName}
        onSubmit={connecting.connect}
        placeholder={SENSOR_NAME_EXAMPLE}
        returnKeyType="done"
        value={connecting.name}
      />
      <PrimaryButton
        disabled={!ready}
        label={connecting.working ? CONNECTING : CONNECT}
        onPress={connecting.connect}
        working={connecting.working}
      />
    </>
  );
}

function Step({
  connecting,
  alreadyConnected,
}: {
  readonly connecting: ConnectEcowittHandle;
  readonly alreadyConnected: ReadonlySet<string>;
}): React.JSX.Element {
  if (connecting.step === 'keys') return <Keys connecting={connecting} />;
  if (connecting.step === 'pick')
    return <Stations alreadyConnected={alreadyConnected} connecting={connecting} />;
  return <Name connecting={connecting} />;
}

function Failure({
  connecting,
}: {
  readonly connecting: ConnectEcowittHandle;
}): React.JSX.Element | null {
  if (connecting.failure === null) return null;
  return (
    <FailureCard heading={connecting.failure.heading} sentence={connecting.failure.sentence} />
  );
}

export function ConnectEcowittScreen({
  connecting,
  alreadyConnected,
}: {
  readonly connecting: ConnectEcowittHandle;
  readonly alreadyConnected: ReadonlySet<string>;
}): React.JSX.Element {
  useHardwareBack(connecting.back);
  return (
    <PushedScreen backLabel={BACK} onBack={connecting.back} title={CONNECT_ECOWITT}>
      <SensorPage>
        <Step alreadyConnected={alreadyConnected} connecting={connecting} />
        <Failure connecting={connecting} />
      </SensorPage>
    </PushedScreen>
  );
}
