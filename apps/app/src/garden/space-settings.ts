import { containerCount, type GardenSpace, type GreenhouseProfile } from '@trellis/domain';

import { bearingFromDegrees, sunHoursAnswerFor } from '../model/answers';
import type { GreenhouseFitted } from '../model/season';
import { BEARING_WORD, GREENHOUSE, SUN_HOURS_LABEL } from './onboarding-copy';
import { settingValueLabel } from '../ui/settings';

import {
  CONTAINERS,
  CONTENTS,
  COVER,
  coverRowLabel,
  ENVIRONMENT,
  FACING,
  FITTED,
  HEATER,
  NOT_FITTED,
  NOT_SURE,
  RESTING,
  RESTING_AND_REMOVING,
  SETUP,
  SUN,
  THERMOMETER,
  VENTS,
} from './copy';
import { restingRowValue } from './resting';
import { removalRow } from './removal-row';
import { cityRow } from './space-city';

export type GreenhouseFitting = 'heater' | 'thermometer' | 'vents';

export type SettingsRow =
  | { readonly kind: 'sun'; readonly label: string; readonly value: string }
  | { readonly kind: 'city'; readonly label: string; readonly caption: string }
  | { readonly kind: 'stated'; readonly label: string; readonly value: string }
  | { readonly kind: 'containers'; readonly label: string; readonly value: string }
  | { readonly kind: 'setup'; readonly label: string }
  | {
      readonly kind: 'fitting';
      readonly fitting: GreenhouseFitting;
      readonly label: string;
      readonly value: string;
      readonly fitted: boolean;
    }
  | { readonly kind: 'resting'; readonly label: string; readonly value: string }
  | {
      readonly kind: 'delete';
      readonly label: string;
      readonly caption: string;
      readonly hint: string | null;
    };

export interface SettingsGroup {
  readonly heading: string;
  readonly rows: readonly SettingsRow[];
}

function environment(space: GardenSpace): SettingsGroup {
  return {
    heading: ENVIRONMENT,
    rows: [
      {
        kind: 'sun',
        label: SUN,
        value: SUN_HOURS_LABEL[sunHoursAnswerFor(space.sun_hours_estimate)],
      },
      { kind: 'city', ...cityRow(space) },
      { kind: 'stated', label: COVER, value: coverRowLabel(space.exposure) },
      { kind: 'stated', label: FACING, value: facingRowValue(space) },
    ],
  };
}

function facingRowValue(space: GardenSpace): string {
  const bearing = bearingFromDegrees(space.aspect_degrees);
  return bearing === null ? NOT_SURE : settingValueLabel(BEARING_WORD[bearing]);
}

function contents(space: GardenSpace): SettingsGroup {
  return {
    heading: CONTENTS,
    rows: [
      { kind: 'containers', label: CONTAINERS, value: String(containerCount(space)) },
      { kind: 'setup', label: SETUP },
    ],
  };
}

const FITTINGS: readonly { readonly fitting: GreenhouseFitting; readonly label: string }[] = [
  { fitting: 'heater', label: HEATER },
  { fitting: 'thermometer', label: THERMOMETER },
  { fitting: 'vents', label: VENTS },
];

function fittingRow(
  glass: GreenhouseProfile,
  fitting: GreenhouseFitting,
  label: string,
): SettingsRow {
  const fitted = isFitted(glass, fitting);
  return { kind: 'fitting', fitting, label, value: fitted ? FITTED : NOT_FITTED, fitted };
}

function greenhouse(space: GardenSpace): SettingsGroup | null {
  const glass = space.greenhouse;
  if (glass === undefined) return null;
  return {
    heading: GREENHOUSE,
    rows: FITTINGS.map(({ fitting, label }) => fittingRow(glass, fitting, label)),
  };
}

function restingAndRemoving(space: GardenSpace, spaces: number): SettingsGroup {
  const removal = removalRow(spaces);
  return {
    heading: RESTING_AND_REMOVING,
    rows: [
      { kind: 'resting', label: RESTING, value: restingRowValue(space) },
      {
        kind: 'delete',
        label: removal.label,
        caption: removal.caption,
        hint: removal.hint,
      },
    ],
  };
}

export function isFitted(glass: GreenhouseProfile, fitting: GreenhouseFitting): boolean {
  if (fitting === 'heater') return glass.heating !== 'none';
  if (fitting === 'thermometer') return glass.thermometer !== 'none';
  return glass.ventilation !== 'none';
}

const AFTER_PRESS: Readonly<Record<GreenhouseFitting, (fitted: boolean) => GreenhouseFitted>> = {
  heater: (fitted) => ({ heating: fitted ? 'none' : 'frost_free_heater' }),
  thermometer: (fitted) => ({ thermometer: fitted ? 'none' : 'min_max_thermometer' }),
  vents: (fitted) => ({ ventilation: fitted ? 'none' : 'manual_vents_only' }),
};

export function fittingAfterPress(fitting: GreenhouseFitting, fitted: boolean): GreenhouseFitted {
  return AFTER_PRESS[fitting](fitted);
}

export function spaceSettings(space: GardenSpace, spaces: number): readonly SettingsGroup[] {
  const fitted = greenhouse(space);
  return [
    environment(space),
    contents(space),
    ...(fitted === null ? [] : [fitted]),
    restingAndRemoving(space, spaces),
  ];
}
