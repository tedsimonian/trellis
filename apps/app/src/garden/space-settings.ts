import {
  containerCount,
  type GardenSpace,
  type GreenhouseThermometer,
  type GreenhouseVentilation,
} from '@trellis/domain';

import { bearingFromDegrees, sunHoursAnswerFor } from '../model/answers';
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

export type SettingsRow =
  | { readonly kind: 'sun'; readonly label: string; readonly value: string }
  | { readonly kind: 'city'; readonly label: string; readonly caption: string }
  | { readonly kind: 'stated'; readonly label: string; readonly value: string }
  | { readonly kind: 'containers'; readonly label: string; readonly value: string }
  | { readonly kind: 'setup'; readonly label: string }
  | {
      readonly kind: 'fitting';
      readonly fitting: 'thermometer' | 'vents';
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
    return {
      kind: 'stated',
      label: GROW_LIGHT,
      value: space.grow_light === 'none' ? NO : YES,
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
  if (space.grow_light === 'primary') return NO_WINDOW;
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

function greenhouse(space: GardenSpace): SettingsGroup | null {
  const glass = space.greenhouse;
  if (glass === undefined) return null;
  const thermometer = glass.thermometer !== 'none';
  const vents = glass.ventilation !== 'none';
  return {
    heading: GREENHOUSE,
    rows: [
      {
        kind: 'fitting',
        fitting: 'thermometer',
        label: THERMOMETER,
        value: thermometer ? FITTED : NOT_FITTED,
        fitted: thermometer,
      },
      {
        kind: 'fitting',
        fitting: 'vents',
        label: VENTS,
        value: vents ? FITTED : NOT_FITTED,
        fitted: vents,
      },
    ],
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

export function fittingAfterPress(
  fitting: 'thermometer' | 'vents',
  fitted: boolean,
):
  | { readonly thermometer: GreenhouseThermometer }
  | { readonly ventilation: GreenhouseVentilation } {
  if (fitting === 'thermometer') {
    return { thermometer: fitted ? 'none' : 'min_max_thermometer' };
  }
  return { ventilation: fitted ? 'none' : 'manual_vents_only' };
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
