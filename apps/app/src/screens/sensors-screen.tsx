import { color, tokens } from '@trellis/design-tokens';

import { FailureCard } from '../ui/failure-card';
import {
  ADD_A_SENSOR,
  ALL_UNDER_COVER,
  COULD_NOT_LOAD_SENSORS,
  NO_SENSORS,
  SENSORS,
  stationOf,
  TRY_AGAIN,
} from '../sensors/copy';
import type { Sensor } from '../backend/sensors';
import type { DeviceInstant } from '../model/calendar';
import { heardLine, isQuiet } from '../sensors/sensor';
import { ChoiceButton, QuietButton } from '../ui/controls';
import { PlusIcon } from '../ui/icons';
import { ListedBlock } from '../ui/listed-block';
import { PickGroup, type PickRowProps } from '../ui/pick-row';
import { PushedScreen } from '../ui/pushed-screen';
import { useScheme } from '../ui/theme';

import { SensorPage } from './sensor-page';
import { BodyText } from '../ui/body-text';
import { CHECK_YOUR_CONNECTION } from '../account/copy';
import { BACK } from '../ui/copy';

function sensorRow(
  sensor: Sensor,
  now: DeviceInstant,
  onOpen: (sensor: Sensor) => void,
): PickRowProps {
  return {
    label: sensor.label,
    caption: `${stationOf(sensor.source)}\n${heardLine(sensor, now)}`,
    due: isQuiet(sensor, now),
    onOpen: () => {
      onOpen(sensor);
    },
  };
}

function EmptyNote({ underCover }: { readonly underCover: boolean }): React.JSX.Element {
  return (
    <ListedBlock>
      <BodyText>{NO_SENSORS}</BodyText>
      {underCover ? <BodyText>{ALL_UNDER_COVER}</BodyText> : null}
    </ListedBlock>
  );
}

function Note({
  ready,
  loadFailed,
  empty,
  underCover,
  onRetry,
}: {
  readonly ready: boolean;
  readonly loadFailed: boolean;
  readonly empty: boolean;
  readonly underCover: boolean;
  readonly onRetry: () => void;
}): React.JSX.Element | null {
  if (!ready) {
    return loadFailed ? (
      <ListedBlock>
        <FailureCard heading={COULD_NOT_LOAD_SENSORS} sentence={CHECK_YOUR_CONNECTION}>
          <QuietButton label={TRY_AGAIN} onPress={onRetry} />
        </FailureCard>
      </ListedBlock>
    ) : null;
  }
  return empty ? <EmptyNote underCover={underCover} /> : null;
}

export function SensorsScreen({
  sensors,
  ready,
  loadFailed,
  now,
  underCover,
  onAdd,
  onOpen,
  onRetry,
  onBack,
}: {
  readonly sensors: readonly Sensor[];
  readonly ready: boolean;
  readonly loadFailed: boolean;
  readonly now: DeviceInstant;
  readonly underCover: boolean;
  readonly onAdd: () => void;
  readonly onOpen: (sensor: Sensor) => void;
  readonly onRetry: () => void;
  readonly onBack: () => void;
}): React.JSX.Element {
  const scheme = useScheme();
  const rows = sensors.map((sensor) => sensorRow(sensor, now, onOpen));
  return (
    <PushedScreen backLabel={BACK} body="listed" onBack={onBack} title={SENSORS}>
      <SensorPage>
        <Note
          empty={sensors.length === 0}
          loadFailed={loadFailed}
          onRetry={onRetry}
          ready={ready}
          underCover={underCover}
        />
        {rows.length === 0 ? null : <PickGroup rows={rows} />}
        {loadFailed && !ready ? null : (
          <ChoiceButton
            icon={<PlusIcon color={color('text.primary', scheme)} size={tokens.icon.size.md} />}
            label={ADD_A_SENSOR}
            leading
            onPress={onAdd}
          />
        )}
      </SensorPage>
    </PushedScreen>
  );
}
