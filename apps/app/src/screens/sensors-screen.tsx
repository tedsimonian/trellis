import { color, tokens } from '@trellis/design-tokens';

import { FailureCard } from '../message/statements';
import {
  ADD_A_SENSOR,
  BACK_TO_SENSORS,
  CHECK_YOUR_CONNECTION,
  COULD_NOT_LOAD_SENSORS,
  NO_SENSORS,
  RAIN_GAUGE,
  SENSORS,
} from '../sensors/copy';
import { heardLine, type Sensor } from '../sensors/sensor';
import { ChoiceButton } from '../ui/controls';
import { PlusIcon } from '../ui/icons';
import { ListedBlock } from '../ui/listed-block';
import { PickGroup, type PickRowProps } from '../ui/pick-row';
import { PushedScreen } from '../ui/pushed-screen';
import { useScheme } from '../ui/theme';

import { Purpose, SensorPage } from './sensor-page';

function sensorRow(sensor: Sensor, now: Date, onOpen: (sensor: Sensor) => void): PickRowProps {
  return {
    label: sensor.label,
    caption: `${RAIN_GAUGE}\n${heardLine(sensor, now)}`,
    onOpen: () => {
      onOpen(sensor);
    },
  };
}

function Note({
  ready,
  loadFailed,
  empty,
}: {
  readonly ready: boolean;
  readonly loadFailed: boolean;
  readonly empty: boolean;
}): React.JSX.Element | null {
  if (!ready) {
    return loadFailed ? (
      <ListedBlock>
        <FailureCard heading={COULD_NOT_LOAD_SENSORS} sentence={CHECK_YOUR_CONNECTION} />
      </ListedBlock>
    ) : null;
  }
  return empty ? (
    <ListedBlock>
      <Purpose>{NO_SENSORS}</Purpose>
    </ListedBlock>
  ) : null;
}

export function SensorsScreen({
  sensors,
  ready,
  loadFailed,
  now,
  onAdd,
  onOpen,
  onBack,
}: {
  readonly sensors: readonly Sensor[];
  readonly ready: boolean;
  readonly loadFailed: boolean;
  readonly now: Date;
  readonly onAdd: () => void;
  readonly onOpen: (sensor: Sensor) => void;
  readonly onBack: () => void;
}): React.JSX.Element {
  const scheme = useScheme();
  const rows = sensors.map((sensor) => sensorRow(sensor, now, onOpen));
  return (
    <PushedScreen backLabel={BACK_TO_SENSORS} listed onBack={onBack} title={SENSORS}>
      <SensorPage>
        <Note empty={sensors.length === 0} loadFailed={loadFailed} ready={ready} />
        {rows.length === 0 ? null : <PickGroup rows={rows} />}
        <ChoiceButton
          icon={<PlusIcon color={color('text.primary', scheme)} size={tokens.icon.size.md} />}
          label={ADD_A_SENSOR}
          leading
          onPress={onAdd}
        />
      </SensorPage>
    </PushedScreen>
  );
}
