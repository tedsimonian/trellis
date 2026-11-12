import { NAME_MAX_CHARS } from '@trellis/domain';
import { useState } from 'react';

import { FailureCard } from '../message/statements';
import {
  BACK_TO_SENSORS,
  CHECK_YOUR_CONNECTION,
  COULD_NOT_RENAME_SENSOR,
  LAST_READING,
  MEASURES,
  RAIN_GAUGE,
  REMOVE_SENSOR,
  SAVE_NAME,
  SENSOR_NAME,
  USED_FOR,
  USED_FOR_RAIN,
} from '../sensors/copy';
import { heardLine, type Sensor } from '../sensors/sensor';
import { DangerButton, PrimaryButton } from '../ui/controls';
import { PickGroup } from '../ui/pick-row';
import { PushedScreen } from '../ui/pushed-screen';
import { TextField } from '../ui/text-field';

import { SensorPage } from './sensor-page';

interface Rename {
  readonly typed: string;
  readonly setTyped: (typed: string) => void;
  readonly changed: boolean;
  readonly saving: boolean;
  readonly failed: boolean;
  readonly save: () => void;
}

function useRename(sensor: Sensor, onRename: (label: string) => Promise<void>): Rename {
  const [typed, setTyped] = useState(sensor.label);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const label = typed.trim();
  const changed = label !== '' && label !== sensor.label;
  const save = (): void => {
    if (!changed || saving) return;
    setSaving(true);
    setFailed(false);
    onRename(label)
      .catch(() => {
        setFailed(true);
      })
      .finally(() => {
        setSaving(false);
      });
  };
  return { typed, setTyped, changed, saving, failed, save };
}

export function SensorScreen({
  sensor,
  now,
  onRename,
  onRemove,
  onBack,
}: {
  readonly sensor: Sensor;
  readonly now: Date;
  readonly onRename: (label: string) => Promise<void>;
  readonly onRemove: () => void;
  readonly onBack: () => void;
}): React.JSX.Element {
  const rename = useRename(sensor, onRename);
  return (
    <PushedScreen
      backLabel={BACK_TO_SENSORS}
      foot={<DangerButton disabled={rename.saving} label={REMOVE_SENSOR} onPress={onRemove} />}
      onBack={onBack}
      title={sensor.label}
    >
      <SensorPage>
        <TextField
          cap={NAME_MAX_CHARS}
          label={SENSOR_NAME}
          onChange={rename.setTyped}
          onSubmit={rename.save}
          returnKeyType="done"
          value={rename.typed}
        />
        {rename.failed ? (
          <FailureCard heading={COULD_NOT_RENAME_SENSOR} sentence={CHECK_YOUR_CONNECTION} />
        ) : null}
        {rename.changed ? (
          <PrimaryButton
            disabled={rename.saving}
            label={SAVE_NAME}
            onPress={rename.save}
            working={rename.saving}
          />
        ) : null}
        <PickGroup
          rows={[
            { label: MEASURES, value: RAIN_GAUGE },
            { label: LAST_READING, value: heardLine(sensor, now) },
            { label: USED_FOR, value: USED_FOR_RAIN },
          ]}
        />
      </SensorPage>
    </PushedScreen>
  );
}
