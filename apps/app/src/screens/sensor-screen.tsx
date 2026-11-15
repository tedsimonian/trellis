import { NAME_MAX_CHARS, type SensorRainDay, type UnitPreferences } from '@trellis/domain';
import { useState } from 'react';

import { deviceDateOf } from '../model/calendar';
import { FailureCard } from '../message/statements';
import {
  BACK_TO_SENSORS,
  CHECK_YOUR_CONNECTION,
  COULD_NOT_RENAME_SENSOR,
  dayCount,
  FORECAST_USED_ON,
  MEASURES,
  RAIN_GAUGE,
  RAIN_THIS_WEEK,
  REMOVE_SENSOR,
  SAVE_NAME,
  SENSOR_NAME,
  WAITING_FOR_THE_FIRST_READING,
} from '../sensors/copy';
import { heardLine, rainWeek, type RainWeek, type Sensor } from '../sensors/sensor';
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

function weekRows(
  week: RainWeek,
  heard: string,
): readonly { readonly label: string; readonly value: string }[] {
  const total = { label: RAIN_THIS_WEEK, value: week.total ?? heard };
  return week.forecastDays === 0
    ? [total]
    : [total, { label: FORECAST_USED_ON, value: dayCount(week.forecastDays) }];
}

export function SensorScreen({
  sensor,
  now,
  rainDays,
  units,
  onRename,
  onRemove,
  onBack,
}: {
  readonly sensor: Sensor;
  readonly now: Date;
  readonly rainDays: readonly SensorRainDay[];
  readonly units: UnitPreferences;
  readonly onRename: (label: string) => Promise<void>;
  readonly onRemove: () => void;
  readonly onBack: () => void;
}): React.JSX.Element {
  const rename = useRename(sensor, onRename);
  const week = sensor.lastHeardAt === null ? null : rainWeek(rainDays, deviceDateOf(now), units);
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
        <PrimaryButton
          disabled={!rename.changed || rename.saving}
          label={SAVE_NAME}
          onPress={rename.save}
          working={rename.saving}
        />
        <PickGroup
          rows={[
            { label: MEASURES, value: RAIN_GAUGE },
            ...(week === null
              ? [{ label: RAIN_THIS_WEEK, value: WAITING_FOR_THE_FIRST_READING }]
              : weekRows(week, heardLine(sensor, now))),
          ]}
        />
        {week === null ? null : (
          <PickGroup rows={week.lines.map((line) => ({ label: line.name, value: line.amount }))} />
        )}
      </SensorPage>
    </PushedScreen>
  );
}
