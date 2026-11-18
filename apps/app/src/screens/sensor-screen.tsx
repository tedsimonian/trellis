import { NAME_MAX_CHARS, type SensorRainDay, type UnitPreferences } from '@trellis/domain';
import { useState } from 'react';

import { deviceDateOf, type DeviceInstant } from '../model/calendar';
import { FailureCard } from '../ui/failure-card';
import {
  COULD_NOT_RENAME_SENSOR,
  dayCount,
  FORECAST_USED_ON,
  MEASURES,
  NONE_YET,
  RAIN_GAUGE,
  RAIN_THIS_WEEK,
  REMOVE_SENSOR,
  SAVE_NAME,
  SENSOR_NAME,
} from '../sensors/copy';
import type { Sensor } from '../backend/sensors';
import { heardLine, rainWeek, type RainWeek } from '../sensors/sensor';
import { DangerButton, PrimaryButton } from '../ui/controls';
import { PickGroup } from '../ui/pick-row';
import { PushedScreen } from '../ui/pushed-screen';
import { TextField } from '../ui/text-field';

import { SensorPage } from './sensor-page';
import { BodyText } from '../ui/body-text';
import { CHECK_YOUR_CONNECTION } from '../account/copy';
import { BACK } from '../ui/copy';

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

function weekRows(week: RainWeek): readonly { readonly label: string; readonly value: string }[] {
  const total = { label: RAIN_THIS_WEEK, value: week.total ?? NONE_YET };
  return week.forecastDays === 0
    ? [total]
    : [total, { label: FORECAST_USED_ON, value: dayCount(week.forecastDays) }];
}

function SensorRain({
  sensor,
  now,
  rainDays,
  units,
}: {
  readonly sensor: Sensor;
  readonly now: DeviceInstant;
  readonly rainDays: readonly SensorRainDay[];
  readonly units: UnitPreferences;
}): React.JSX.Element {
  const measures = { label: MEASURES, value: RAIN_GAUGE };
  const heard = <BodyText>{heardLine(sensor, now)}</BodyText>;
  if (sensor.newestDay === null) {
    return (
      <>
        <PickGroup rows={[measures]} />
        {heard}
      </>
    );
  }
  const week = rainWeek(rainDays, deviceDateOf(now), units);
  return (
    <>
      <PickGroup rows={[measures, ...weekRows(week)]} />
      {heard}
      <PickGroup rows={week.lines.map((line) => ({ label: line.name, value: line.amount }))} />
    </>
  );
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
  readonly now: DeviceInstant;
  readonly rainDays: readonly SensorRainDay[];
  readonly units: UnitPreferences;
  readonly onRename: (label: string) => Promise<void>;
  readonly onRemove: () => void;
  readonly onBack: () => void;
}): React.JSX.Element {
  const rename = useRename(sensor, onRename);
  return (
    <PushedScreen
      backLabel={BACK}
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
        <SensorRain now={now} rainDays={rainDays} sensor={sensor} units={units} />
      </SensorPage>
    </PushedScreen>
  );
}
