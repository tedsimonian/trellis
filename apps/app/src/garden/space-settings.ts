import {
  containerCount,
  type GardenSpace,
  type GreenhouseProfile,
  type GrowLight,
} from '@trellis/domain';

import { sunHoursAnswerFor } from '../model/onboarding-answers';
import type { GardenFitting } from '../model/season-changes';
import { goalAnswered, goalAsked } from './shortlist/goal';
import { GREENHOUSE, PURPOSE_LABEL, SUN_HOURS_LABEL } from './setup/onboarding-copy';

import {
  CONTAINERS,
  CONTENTS,
  COVER,
  coverRowLabel,
  ENVIRONMENT,
  GROW_LIGHT,
  GROW_LIGHT_CAPTION,
  GROWING_FOR,
  HEATER,
  HEATER_CAPTION,
  NAME,
  NOT_SAID_YET,
  TASKS_ROW,
  RESTING_AND_REMOVING,
  SETUP,
  SUN,
  THERMOMETER,
  THERMOMETER_CAPTION,
  VENTS,
  VENTS_CAPTION,
  VENTS_OFF_CAPTION,
} from './copy';
import { restingRowValue } from './rest/resting-model';
import { removalRow } from './removal-row';
import { cityRow } from './space-city';

type GreenhouseFitting = 'heater' | 'thermometer' | 'vents';

export type Fitting = GreenhouseFitting | 'growLight';

export type SettingsRow =
  | { readonly kind: 'sun'; readonly label: string; readonly value: string }
  | { readonly kind: 'goal'; readonly label: string; readonly value: string }
  | { readonly kind: 'name'; readonly label: string; readonly value: string }
  | {
      readonly kind: 'city';
      readonly label: string;
      readonly caption: string;
    }
  | { readonly kind: 'stated'; readonly label: string; readonly value: string }
  | { readonly kind: 'containers'; readonly label: string; readonly value: string }
  | { readonly kind: 'setup'; readonly label: string }
  | {
      readonly kind: 'fitting';
      readonly fitting: Fitting;
      readonly label: string;
      readonly caption: string;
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
  readonly heading: string | null;
  readonly rows: readonly SettingsRow[];
}

function lightRow(space: GardenSpace): SettingsRow {
  if (space.exposure === 'indoor') {
    const fitted = space.grow_light !== 'none';
    return {
      kind: 'fitting',
      fitting: 'growLight',
      label: GROW_LIGHT,
      caption: GROW_LIGHT_CAPTION,
      fitted,
    };
  }
  return {
    kind: 'sun',
    label: SUN,
    value: SUN_HOURS_LABEL[sunHoursAnswerFor(space.sun_hours_estimate)],
  };
}

function goalRows(space: GardenSpace): readonly SettingsRow[] {
  if (!goalAsked(space)) return [];
  const answered = goalAnswered(space);
  return [
    {
      kind: 'goal',
      label: GROWING_FOR,
      value: answered === null ? NOT_SAID_YET : PURPOSE_LABEL[answered],
    },
  ];
}

function named(space: GardenSpace): SettingsGroup {
  return { heading: null, rows: [{ kind: 'name', label: NAME, value: space.name }] };
}

function environment(space: GardenSpace): SettingsGroup {
  return {
    heading: ENVIRONMENT,
    rows: [
      lightRow(space),
      ...goalRows(space),
      { kind: 'city', ...cityRow(space) },
      { kind: 'stated', label: COVER, value: coverRowLabel(space.exposure) },
    ],
  };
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

const FITTINGS: readonly {
  readonly fitting: GreenhouseFitting;
  readonly label: string;
  readonly caption: string;
}[] = [
  { fitting: 'heater', label: HEATER, caption: HEATER_CAPTION },
  { fitting: 'thermometer', label: THERMOMETER, caption: THERMOMETER_CAPTION },
  { fitting: 'vents', label: VENTS, caption: VENTS_CAPTION },
];

function fittingRow(
  glass: GreenhouseProfile,
  fitting: GreenhouseFitting,
  label: string,
  caption: string,
): SettingsRow {
  const fitted = IS_FITTED[fitting](glass);
  const shown = fitting === 'vents' && !fitted ? VENTS_OFF_CAPTION : caption;
  return { kind: 'fitting', fitting, label, caption: shown, fitted };
}

function greenhouse(space: GardenSpace): SettingsGroup | null {
  const glass = space.greenhouse;
  if (glass === undefined) return null;
  return {
    heading: GREENHOUSE,
    rows: FITTINGS.map(({ fitting, label, caption }) => fittingRow(glass, fitting, label, caption)),
  };
}

function restingAndRemoving(space: GardenSpace, spaces: number): SettingsGroup {
  const removal = removalRow(spaces);
  return {
    heading: RESTING_AND_REMOVING,
    rows: [
      { kind: 'resting', label: TASKS_ROW, value: restingRowValue(space) },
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
    named(space),
    environment(space),
    ...(fitted === null ? [] : [fitted]),
    contents(space),
    restingAndRemoving(space, spaces),
  ];
}
