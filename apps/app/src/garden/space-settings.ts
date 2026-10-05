import {
  containerCount,
  type GardenSpace,
  type GreenhouseProfile,
  type GrowLight,
} from '@trellis/domain';

import { bearingFromDegrees, sunHoursAnswerFor } from '../model/answers';
import type { GardenFitting } from '../model/season';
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
  GROW_LIGHT,
  HEATER,
  NO,
  NOT_FITTED,
  NO_WINDOW,
  NOT_SURE,
  RESTING,
  RESTING_AND_REMOVING,
  SETUP,
  SUN,
  THERMOMETER,
  VENTS,
  YES,
} from './copy';
import { restingRowValue } from './resting';
import { removalRow } from './removal-row';
import { cityRow } from './space-city';

type GreenhouseFitting = 'heater' | 'thermometer' | 'vents';

export type Fitting = GreenhouseFitting | 'growLight';

export type SettingsRow =
  | { readonly kind: 'sun'; readonly label: string; readonly value: string }
  | { readonly kind: 'city'; readonly label: string; readonly caption: string }
  | { readonly kind: 'stated'; readonly label: string; readonly value: string }
  | { readonly kind: 'containers'; readonly label: string; readonly value: string }
  | { readonly kind: 'setup'; readonly label: string }
  | {
      readonly kind: 'fitting';
      readonly fitting: Fitting;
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

function lightRow(space: GardenSpace): SettingsRow {
  if (space.exposure === 'indoor') {
    const fitted = space.grow_light !== 'none';
    return {
      kind: 'fitting',
      fitting: 'growLight',
      label: GROW_LIGHT,
      value: fitted ? YES : NO,
      fitted,
    };
  }
  return {
    kind: 'sun',
    label: SUN,
    value: SUN_HOURS_LABEL[sunHoursAnswerFor(space.sun_hours_estimate)],
  };
}

function environment(space: GardenSpace): SettingsGroup {
  return {
    heading: ENVIRONMENT,
    rows: [
      lightRow(space),
      { kind: 'city', ...cityRow(space) },
      { kind: 'stated', label: COVER, value: coverRowLabel(space.exposure) },
      { kind: 'stated', label: FACING, value: facingRowValue(space) },
    ],
  };
}

function facingRowValue(space: GardenSpace): string {
  if (space.has_window === false) return NO_WINDOW;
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

const IS_FITTED: Readonly<Record<GreenhouseFitting, (glass: GreenhouseProfile) => boolean>> = {
  heater: (glass) => glass.heating !== 'none',
  thermometer: (glass) => glass.thermometer !== 'none',
  vents: (glass) => glass.ventilation !== 'none',
};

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
  const fitted = IS_FITTED[fitting](glass);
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

type Pressed = (space: GardenSpace, fitted: boolean) => GardenFitting;

function growLightFitted(space: GardenSpace): GrowLight {
  return space.has_window === false ? 'primary' : 'supplemental';
}

const PRESSED: Readonly<Record<Fitting, Pressed>> = {
  growLight: (space, fitted) => ({ growLight: fitted ? 'none' : growLightFitted(space) }),
  heater: (_space, fitted) => ({ heating: fitted ? 'none' : 'frost_free_heater' }),
  thermometer: (_space, fitted) => ({ thermometer: fitted ? 'none' : 'min_max_thermometer' }),
  vents: (_space, fitted) => ({ ventilation: fitted ? 'none' : 'manual_vents_only' }),
};

export function fittingAfterPress(
  space: GardenSpace,
  fitting: Fitting,
  fitted: boolean,
): GardenFitting {
  return PRESSED[fitting](space, fitted);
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
