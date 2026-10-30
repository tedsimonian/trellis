import {
  CONTAINER_MATERIAL_VALUES,
  defaultUnitPreferences,
  isPlot,
  middleOf,
  type ClimateCell,
  type ContainerKind,
  type ContainerMaterial,
  type ContainerType,
  type Exposure,
  type GreenhouseProfile,
  type GreenhouseStructure,
  type GrowLight,
  type Location,
  type PlanterSize,
  type ShadeLevel,
  type SpacePurpose,
  type TimeInvestment,
  type UnitPreferences,
} from '@trellis/domain';
import type { StartingRoute } from '@trellis/task-engine';

export interface FoundPlace {
  readonly location: Location;
  readonly climate: ClimateCell;
}

export const BESIDE_ANSWERS = ['open', 'one_side', 'two_or_more', 'not_sure'] as const;
export type BesideAnswer = (typeof BESIDE_ANSWERS)[number];

export const ABOVE_ANSWERS = ['open_sky', 'tree', 'roof', 'one_end'] as const;
export type AboveAnswer = (typeof ABOVE_ANSWERS)[number];

export const MATERIAL_ANSWERS = [...CONTAINER_MATERIAL_VALUES, 'not_said'] as const;
export type MaterialAnswer = (typeof MATERIAL_ANSWERS)[number];

export function materialFor(
  kind: ContainerKind,
  answer: MaterialAnswer | null,
): { readonly material?: ContainerMaterial } {
  if (isPlot(kind) || answer === null || answer === 'not_said') return {};
  return { material: answer };
}

export const PURPOSE_ANSWERS = [
  'food',
  'flowers',
  'both',
] as const satisfies readonly SpacePurpose[];
export type PurposeAnswer = (typeof PURPOSE_ANSWERS)[number];

export function purposeOf(answers: OnboardingAnswers): PurposeAnswer | null {
  return answers.exposure === 'indoor' ? 'food' : answers.purpose;
}

export const ALREADY_FILLED_ANSWERS = ['yes', 'no'] as const;
export type AlreadyFilledAnswer = (typeof ALREADY_FILLED_ANSWERS)[number];

export const IT_IS_ALREADY_FILLED: AlreadyFilledAnswer = 'yes';

export const GREENHOUSE_HEATED_ANSWERS = ['yes', 'no'] as const;
export type GreenhouseHeatedAnswer = (typeof GREENHOUSE_HEATED_ANSWERS)[number];

export const THERMOMETER_ANSWERS = ['yes', 'no'] as const;
export type ThermometerAnswer = (typeof THERMOMETER_ANSWERS)[number];

export const ALREADY_GROWING_ANSWERS = ['yes', 'no'] as const;
export type AlreadyGrowingAnswer = (typeof ALREADY_GROWING_ANSWERS)[number];

export const SOMETHING_IS_ALREADY_GROWING: AlreadyGrowingAnswer = 'yes';

export const HOW_FAR_ALONG_ANSWERS = ['small', 'flowering', 'fruiting', 'ready'] as const;
export type HowFarAlong = (typeof HOW_FAR_ALONG_ANSWERS)[number];

export const JUST_STARTED: HowFarAlong = 'small';

export interface StartingAnswer {
  readonly slug: string;
  readonly route: StartingRoute;
  readonly along: HowFarAlong | null;
}

export interface GrowingAnswer {
  readonly slug: string;
  readonly along: HowFarAlong;
}

const ASPECT_ANSWERS = ['north', 'east', 'south', 'west', 'not_sure'] as const;
export type AspectAnswer = (typeof ASPECT_ANSWERS)[number];

export const WINDOW_ANSWERS = ['north', 'east', 'south', 'west', 'no_window', 'not_sure'] as const;
export type WindowAnswer = (typeof WINDOW_ANSWERS)[number];

export const GROW_LIGHT_ANSWERS = ['yes', 'no'] as const;
export type GrowLightAnswer = (typeof GROW_LIGHT_ANSWERS)[number];

export interface ContainerPlan {
  readonly key: string;
  readonly slugs: readonly string[];
  readonly kind: ContainerKind;
  readonly type: ContainerType | null;
  readonly material: MaterialAnswer | null;
  readonly planterSize: PlanterSize | null;
  readonly depthBandId: string | null;
  readonly lengthBandId: string | null;
  readonly widthBandId: string | null;
  readonly alreadyFilled: AlreadyFilledAnswer | null;
  readonly count: number;
  readonly name: string | null;
}

export type ContainerEdit = Partial<Omit<ContainerPlan, 'key' | 'slugs'>>;

export interface OnboardingAnswers {
  readonly place: FoundPlace | null;
  readonly exposure: Exposure | null;
  readonly greenhouseStructure: GreenhouseStructure | null;
  readonly greenhouseHeated: GreenhouseHeatedAnswer | null;
  readonly greenhouseThermometer: ThermometerAnswer | null;
  readonly containerEdits: Readonly<Record<string, ContainerEdit>>;
  readonly purpose: PurposeAnswer | null;
  readonly sunHours: SunHoursAnswer | null;
  readonly window: WindowAnswer | null;
  readonly growLight: GrowLightAnswer | null;
  readonly name: string | null;
  readonly timeInvestment: TimeInvestment | null;
  readonly picks: readonly string[];
  readonly routes: readonly StartingAnswer[];
}

export function containerEdited(
  answers: OnboardingAnswers,
  key: string,
  edit: ContainerEdit,
): Readonly<Record<string, ContainerEdit>> {
  return { ...answers.containerEdits, [key]: { ...answers.containerEdits[key], ...edit } };
}

export const NO_ANSWERS: OnboardingAnswers = {
  place: null,
  exposure: null,
  greenhouseStructure: null,
  greenhouseHeated: null,
  greenhouseThermometer: null,
  containerEdits: {},
  purpose: null,
  sunHours: null,
  window: null,
  growLight: null,
  name: null,
  timeInvestment: null,
  picks: [],
  routes: [],
};

export type Given<K extends keyof OnboardingAnswers> = {
  readonly [P in K]: NonNullable<OnboardingAnswers[P]>;
};

export function answered<K extends keyof OnboardingAnswers>(
  answers: OnboardingAnswers,
  keys: readonly K[],
): Given<K> | null {
  const given: Partial<Record<K, unknown>> = {};
  for (const key of keys) {
    const value = answers[key];
    if (value === null) return null;
    given[key] = value;
  }
  return given as Given<K>;
}

const SHADE_BESIDE: Readonly<Record<BesideAnswer, ShadeLevel>> = {
  open: 'none',
  one_side: 'light',
  two_or_more: 'partial',
  not_sure: 'none',
};

const SHADE_ABOVE: Readonly<Record<AboveAnswer, ShadeLevel>> = {
  open_sky: 'none',
  one_end: 'light',
  tree: 'partial',
  roof: 'heavy',
};

const SHADE_ORDER: readonly ShadeLevel[] = ['none', 'light', 'partial', 'heavy'];

export function shadeLevelFrom(beside: BesideAnswer, above: AboveAnswer | null): ShadeLevel {
  const fromBeside = SHADE_BESIDE[beside];
  if (above === null) return fromBeside;
  const fromAbove = SHADE_ABOVE[above];
  return SHADE_ORDER.indexOf(fromAbove) > SHADE_ORDER.indexOf(fromBeside) ? fromAbove : fromBeside;
}

const HEATING_ANSWERED: Readonly<Record<GreenhouseHeatedAnswer, GreenhouseProfile['heating']>> = {
  yes: 'frost_free_heater',
  no: 'none',
};

const THERMOMETER_ANSWERED: Readonly<Record<ThermometerAnswer, GreenhouseProfile['thermometer']>> =
  {
    yes: 'min_max_thermometer',
    no: 'none',
  };

export function greenhouseFrom(answers: OnboardingAnswers): GreenhouseProfile | undefined {
  if (answers.exposure !== 'greenhouse') return undefined;
  return answeredGreenhouse(
    answers.greenhouseStructure,
    answers.greenhouseHeated,
    answers.greenhouseThermometer,
  );
}

function answeredGreenhouse(
  structure: GreenhouseProfile['structure'] | null,
  heated: GreenhouseHeatedAnswer | null,
  thermometer: ThermometerAnswer | null,
): GreenhouseProfile | undefined {
  if (structure === null || heated === null || thermometer === null) return undefined;
  return {
    structure,
    heating: HEATING_ANSWERED[heated],
    ventilation: 'manual_vents_only',
    shading: 'none',
    thermometer: THERMOMETER_ANSWERED[thermometer],
  };
}

export type Bearing = Exclude<AspectAnswer, 'not_sure'>;

const BEARING_DEGREES: Readonly<Record<Bearing, number>> = {
  north: 0,
  east: 90,
  south: 180,
  west: 270,
};

export function bearingFromDegrees(degrees: number | undefined): Bearing | null {
  for (const answer of ASPECT_ANSWERS) {
    if (answer !== 'not_sure' && BEARING_DEGREES[answer] === degrees) return answer;
  }
  return null;
}

function isBearing(answer: WindowAnswer): answer is Bearing {
  return answer !== 'no_window' && answer !== 'not_sure';
}

export function aspectFrom(window: WindowAnswer): number | undefined {
  return isBearing(window) ? BEARING_DEGREES[window] : undefined;
}

export function hasWindowFrom(window: WindowAnswer): boolean | undefined {
  if (window === 'not_sure') return undefined;
  return window !== 'no_window';
}

export function growLightFrom(growLight: GrowLightAnswer, window: WindowAnswer): GrowLight {
  if (growLight === 'no') return 'none';
  return window === 'no_window' ? 'primary' : 'supplemental';
}

export const SUN_BOUNDARY = {
  few: 4,
  most: 6,
  all: 8,
} as const;

const NO_SUN_AT_ALL = 0;

export const SUN_HOURS_ANSWERS = [
  'under_4h',
  '4h_to_6h',
  '6h_to_8h',
  'over_8h',
  'not_sure',
] as const;

export type SunHoursAnswer = (typeof SUN_HOURS_ANSWERS)[number];

const SUN_HOURS: Readonly<Record<SunHoursAnswer, number | undefined>> = {
  under_4h: middleOf(NO_SUN_AT_ALL, SUN_BOUNDARY.few),
  '4h_to_6h': middleOf(SUN_BOUNDARY.few, SUN_BOUNDARY.most),
  '6h_to_8h': middleOf(SUN_BOUNDARY.most, SUN_BOUNDARY.all),
  over_8h: SUN_BOUNDARY.all,
  not_sure: undefined,
};

export function sunHoursFrom(answer: SunHoursAnswer): number | undefined {
  return SUN_HOURS[answer];
}

const SUN_BAND_CEILINGS: readonly (readonly [SunHoursAnswer, number])[] = [
  ['under_4h', SUN_BOUNDARY.few],
  ['4h_to_6h', SUN_BOUNDARY.most],
  ['6h_to_8h', SUN_BOUNDARY.all],
];

export function sunHoursAnswerFor(hours: number | undefined): SunHoursAnswer {
  if (hours === undefined) return 'not_sure';
  const exact = SUN_HOURS_ANSWERS.find((answer) => SUN_HOURS[answer] === hours);
  if (exact !== undefined) return exact;
  const held = SUN_BAND_CEILINGS.find(([, ceiling]) => hours < ceiling);
  return held?.[0] ?? 'over_8h';
}

function systemOf(answers: OnboardingAnswers): UnitPreferences['length'] | null {
  const country = answers.place?.location.country;
  return country === undefined ? null : defaultUnitPreferences(country).length;
}

export function answersAfter(
  answers: OnboardingAnswers,
  patch: Partial<OnboardingAnswers>,
): OnboardingAnswers {
  const merged = { ...answers, ...patch };
  const before = systemOf(answers);
  if (before === null || before === systemOf(merged)) return merged;
  return { ...merged, containerEdits: {} };
}

export function togglePick(picks: readonly string[], slug: string): readonly string[] {
  return picks.includes(slug) ? picks.filter((held) => held !== slug) : [...picks, slug];
}

export function withPick(picks: readonly string[], slug: string): readonly string[] {
  return picks.includes(slug) ? picks : [...picks, slug];
}
