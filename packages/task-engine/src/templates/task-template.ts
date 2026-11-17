import type { LengthUnit, MeasurementUnit, TaskFamily, VolumeUnit } from '@trellis/domain';

export type MeasurementSlot =
  | { readonly unit: MeasurementUnit; readonly rendering: 'figure' }
  | { readonly unit: LengthUnit; readonly rendering: 'water_over_area' }
  | { readonly unit: VolumeUnit; readonly rendering: 'amount_to_buy' };

export interface TaskTechnique {
  readonly question: string;
  readonly hide: string;
  readonly method: string;
}

export type WorkGroup =
  | 'sow.direct'
  | 'sow.indoor'
  | 'sow.succession'
  | 'harden_off.run'
  | 'transplant.plant_out'
  | 'water.outdoor'
  | 'water.indoor'
  | 'water.greenhouse'
  | 'thin.seedlings'
  | 'pot_on'
  | 'support.stake'
  | 'prune.pinch.side_shoots'
  | 'prune.pinch.growing_tip'
  | 'pollinate.by_insects'
  | 'frost.protect.cover'
  | 'frost.protect.bring_in'
  | 'frost.protect.last_picking'
  | 'heat.protect'
  | 'greenhouse.condition.hold_band'
  | 'greenhouse.vent'
  | 'graft'
  | 'acquire.seed'
  | 'acquire.plant'
  | 'acquire.growing_medium'
  | 'acquire.support'
  | 'harvest'
  | 'observe.confirm.missed_job'
  | 'observe.confirm.frost_check'
  | 'end_of_life.is_it_finished'
  | 'end_of_life.too_late'
  | StageObservation
  | StageAssumption
  | StageExit;

export interface TaskTemplate {
  readonly id: string;
  readonly family: TaskFamily;
  readonly work_group: WorkGroup;
  readonly required_slots: readonly string[];
  readonly measurement_slots: Readonly<Record<string, MeasurementSlot>>;
  readonly headline: string;
  readonly card_body: string;
  readonly instructions: string;
  readonly diary?: DiaryPair;
  readonly diary_when_covered?: DiaryPair;
  readonly success_criterion: string;
  readonly technique?: TaskTechnique;
  readonly clause_slots: readonly string[];
  readonly safety_critical: boolean;
  readonly fallback_clauses: Readonly<Record<string, string>>;
}

export type TemplateDraft = Omit<
  TaskTemplate,
  'measurement_slots' | 'clause_slots' | 'fallback_clauses'
> &
  Partial<Pick<TaskTemplate, 'measurement_slots' | 'clause_slots' | 'fallback_clauses'>>;

export type IdentifiedTemplate<Id extends string> = TemplateDraft & { readonly id: Id };

export const STAGE_OBSERVATIONS = [
  'observe.confirm.germinated',
  'observe.confirm.seedling',
  'observe.confirm.vegetative',
  'observe.confirm.flowering',
  'observe.confirm.fruiting',
  'observe.confirm.harvest',
] as const;

export type StageObservation = (typeof STAGE_OBSERVATIONS)[number];

export const STAGE_ASSUMPTIONS = [
  'observe.assumed.germinated',
  'observe.assumed.seedling',
  'observe.assumed.vegetative',
  'observe.assumed.flowering',
  'observe.assumed.fruiting',
  'observe.assumed.harvest',
] as const;

export type StageAssumption = (typeof STAGE_ASSUMPTIONS)[number];

export const STAGE_EXITS = [
  'observe.exit.germinated',
  'observe.exit.germinated.sowing_closed',
  'observe.exit.seedling',
  'observe.exit.vegetative',
  'observe.exit.flowering',
  'observe.exit.fruiting',
  'observe.exit.harvest',
] as const;

export type StageExit = (typeof STAGE_EXITS)[number];

export interface DiaryPair {
  readonly headline: string;
  readonly note: string;
}
