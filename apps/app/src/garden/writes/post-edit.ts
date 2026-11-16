import { climateCellColumns } from '@trellis/db/garden-write';
import { asJson } from '@trellis/db/postgrest';
import type {
  CalendarDay,
  ClimateCell,
  ContainerType,
  GreenhouseHeating,
  GreenhouseThermometer,
  GreenhouseVentilation,
  Location,
  GrowLight,
  PlantingStatus,
  ReadinessMark,
  ShadeLevel,
  SpacePurpose,
  StageKey,
  SupplyKind,
} from '@trellis/domain';

import { supabase } from '../../backend/supabase';

import type { ContainerSize } from '../../model/season';
import type {
  AdvancePlantingStageCall,
  AutumnNights,
  EndPlantingCall,
  RecordRestOfferCall,
  SetContainerFilledCall,
  SetContainerRestingCall,
  SetEmptyHandedPickingsCall,
  SetContainerQuantityCall,
  SetContainerTypeCall,
  SetContainerSizeCall,
  SetContainerLabelCall,
  SetHardeningProgressCall,
  SetPlantingContainerCall,
  SetPlantingCountCall,
  SetPlantingCoverCall,
  SetPlantingShadeUpCall,
  SetPlantingSownCall,
  SetPlantingWateredCall,
  SetPlantingWateredBackCall,
  SetPlantingUnsownCall,
  UnendPlantingCall,
  ResumePlantingCall,
  SetEndingAwaitsAnswerCall,
  RemovePlantingCall,
  SetJobDoneCall,
  SetJobUndoneCall,
  SetStillPickingCall,
  SetGreenhouseHeatingCall,
  SetGreenhouseThermometerCall,
  SetGreenhouseVentilationCall,
  SetSpaceGrowLightCall,
  SetSpacePurposeCall,
  SetSpaceNameCall,
  SetSpacePlaceCall,
  RecordRestWhileAwayCall,
  SetSpaceRestingCall,
  SetSpaceSunCall,
  SetStillTendingCall,
  SetSupplyMarkCall,
} from './publish-edit';
import { WRITE_TIMEOUT_MS } from './write-timeout';

// The signed-in role holds no UPDATE on `garden_spaces`, `containers` or `plantings`:
// every call below is a SECURITY DEFINER function that takes the profile from the session.
export const postSpaceName: SetSpaceNameCall = async (spaceId: string, name: string) => {
  const { error } = await supabase
    .rpc('set_space_name', { p_space: spaceId, p_name: name })
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  return { error };
};

export const postSpacePlace: SetSpacePlaceCall = async (
  spaceId: string,
  place: Location,
  cell: ClimateCell,
) => {
  const { error } = await supabase
    .rpc('set_space_place', {
      p_space: spaceId,
      p_place: {
        label: place.label,
        latitude: place.latitude,
        longitude: place.longitude,
        timezone: place.timezone,
        country: place.country,
        admin1: place.admin1 ?? null,
        source: place.source,
      },
      p_climate_cell: asJson(climateCellColumns(cell)),
    })
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  return { error };
};

export const postContainerLabel: SetContainerLabelCall = async (
  containerId: string,
  label: string,
) => {
  const { error } = await supabase
    .rpc('set_container_label', { p_container: containerId, p_label: label })
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  return { error };
};

export const postContainerType: SetContainerTypeCall = async (
  containerId: string,
  type: ContainerType,
) => {
  const { error } = await supabase
    .rpc('set_container_type', { p_container: containerId, p_type: type })
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  return { error };
};

export const postContainerFilled: SetContainerFilledCall = async (
  containerId: string,
  filled: boolean,
) => {
  const { error } = await supabase
    .rpc('set_container_already_filled', { p_container: containerId, p_filled: filled })
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  return { error };
};

export const postPlantingCount: SetPlantingCountCall = async (
  plantingId: string,
  count: number,
) => {
  const { error } = await supabase
    .rpc('set_planting_quantity', { p_planting: plantingId, p_quantity: count })
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  return { error };
};

export const postPlantingContainer: SetPlantingContainerCall = async (
  plantingId: string,
  containerId: string,
) => {
  const { error } = await supabase
    .rpc('set_planting_container', { p_planting: plantingId, p_container: containerId })
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  return { error };
};

export const postPlantingSown: SetPlantingSownCall = async (
  plantingId: string,
  startedAt: string,
) => {
  const { error } = await supabase
    .rpc('set_planting_sown', { p_planting: plantingId, p_on: startedAt })
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  return { error };
};

export const postPlantingUnsown: SetPlantingUnsownCall = async (
  plantingId: string,
  stageKey: StageKey,
  enteredAt: string,
) => {
  const { error } = await supabase
    .rpc('set_planting_unsown', { p_planting: plantingId, p_stage: stageKey, p_on: enteredAt })
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  return { error };
};

export const postPlantingUnended: UnendPlantingCall = async (
  plantingId: string,
  endedOn: CalendarDay,
) => {
  const { error } = await supabase
    .rpc('unend_planting', { p_planting: plantingId, p_today: endedOn })
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  return { error };
};

export const postPlantingResumed: ResumePlantingCall = async (plantingId: string) => {
  const { error } = await supabase
    .rpc('resume_planting', { p_planting: plantingId })
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  return { error };
};

export const postEndingAwaitsAnswer: SetEndingAwaitsAnswerCall = async (
  plantingId: string,
  awaits: boolean,
) => {
  const { error } = await supabase
    .rpc('set_ending_awaits_answer', { p_planting: plantingId, p_awaits: awaits })
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  return { error };
};

export const postPlantingGone: RemovePlantingCall = async (plantingId: string, endedAt: string) => {
  const { error } = await supabase
    .rpc('remove_planting', { p_planting: plantingId, p_on: endedAt })
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  return { error };
};

export const postPlantingStage: AdvancePlantingStageCall = async (
  plantingId: string,
  stageKey: StageKey,
  enteredAt: string,
) => {
  const { error } = await supabase
    .rpc('advance_planting_stage', {
      p_planting: plantingId,
      p_to: stageKey,
      p_on: enteredAt,
    })
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  return { error };
};

export const postPlantingCover: SetPlantingCoverCall = async (
  plantingId: string,
  raisedUnderCover: boolean,
) => {
  const { error } = await supabase
    .rpc('set_planting_raised_under_cover', {
      p_planting: plantingId,
      p_raised: raisedUnderCover,
    })
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  return { error };
};

export const postSupplyMark: SetSupplyMarkCall = async (
  plantingId: string,
  supply: SupplyKind,
  mark: ReadinessMark,
) => {
  const { error } = await supabase
    .rpc('set_supply_mark', {
      p_planting: plantingId,
      p_supply: supply,
      p_mark: mark,
    })
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  return { error };
};

export const postEmptyHandedPickings: SetEmptyHandedPickingsCall = async (
  plantingId: string,
  run: number,
) => {
  const { error } = await supabase
    .rpc('set_planting_empty_handed_pickings', {
      p_planting: plantingId,
      p_count: run,
    })
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  return { error };
};

export const postStillPicking: SetStillPickingCall = async (
  plantingId: string,
  on: CalendarDay,
) => {
  const { error } = await supabase
    .rpc('set_planting_still_picking', {
      p_planting: plantingId,
      p_on: on,
    })
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  return { error };
};

export const postPlantingEnded: EndPlantingCall = async (
  plantingId: string,
  status: PlantingStatus,
  endedAt: string,
  said: boolean,
  autumn: AutumnNights,
) => {
  const { error } = await supabase
    .rpc('end_planting', {
      p_planting: plantingId,
      p_status: status,
      p_on: endedAt,
      p_said: said,
      p_ended_on: autumn.frostNight,
      p_last_clear_night: autumn.lastClearNight,
    })
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  return { error };
};

export const postJobDone: SetJobDoneCall = async (
  plantingId: string,
  templateId: string,
  doneOn: CalendarDay,
) => {
  const { error } = await supabase
    .rpc('set_job_done', {
      p_planting: plantingId,
      p_template: templateId,
      p_done_on: doneOn,
    })
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  return { error };
};

export const postJobUndone: SetJobUndoneCall = async (plantingId: string, templateId: string) => {
  const { error } = await supabase
    .rpc('unset_job_done', { p_planting: plantingId, p_template: templateId })
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  return { error };
};

export const postPlantingWateredBack: SetPlantingWateredBackCall = async (
  plantingId: string,
  on: CalendarDay | null,
) => {
  const { error } = await supabase
    .rpc('set_planting_watered_back', { p_planting: plantingId, p_on: on })
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  return { error };
};

export const postPlantingWatered: SetPlantingWateredCall = async (
  plantingId: string,
  on: CalendarDay,
) => {
  const { error } = await supabase
    .rpc('set_planting_watered', {
      p_planting: plantingId,
      p_on: on,
    })
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  return { error };
};

export const postHardeningProgress: SetHardeningProgressCall = async (
  plantingId: string,
  days: number,
  on: CalendarDay,
  runDays: number | null,
  hoursShown: number | null,
) => {
  const { error } = await supabase
    .rpc('set_hardening_progress', {
      p_planting: plantingId,
      p_days: days,
      p_on: on,
      ...(runDays === null ? {} : { p_run_days: runDays }),
      ...(hoursShown === null ? {} : { p_hours_shown: hoursShown }),
    })
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  return { error };
};

export const postPlantingShadeUp: SetPlantingShadeUpCall = async (
  plantingId: string,
  until: CalendarDay,
) => {
  const { error } = await supabase
    .rpc('set_planting_shade_up', {
      p_planting: plantingId,
      p_until: until,
    })
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  return { error };
};

export const postSpaceSun: SetSpaceSunCall = async (
  spaceId: string,
  hours: number | null,
  shade: ShadeLevel,
) => {
  const { error } = await supabase
    .rpc('set_space_sun', { p_space: spaceId, p_hours: hours, p_shade: shade })
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  return { error };
};

export const postGreenhouseHeating: SetGreenhouseHeatingCall = async (
  spaceId: string,
  heating: GreenhouseHeating,
) => {
  const { error } = await supabase
    .rpc('set_greenhouse_heating', { p_space: spaceId, p_heating: heating })
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  return { error };
};

export const postGreenhouseThermometer: SetGreenhouseThermometerCall = async (
  spaceId: string,
  thermometer: GreenhouseThermometer,
) => {
  const { error } = await supabase
    .rpc('set_greenhouse_thermometer', { p_space: spaceId, p_thermometer: thermometer })
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  return { error };
};

export const postGreenhouseVentilation: SetGreenhouseVentilationCall = async (
  spaceId: string,
  ventilation: GreenhouseVentilation,
) => {
  const { error } = await supabase
    .rpc('set_greenhouse_ventilation', { p_space: spaceId, p_ventilation: ventilation })
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  return { error };
};

export const postSpaceGrowLight: SetSpaceGrowLightCall = async (
  spaceId: string,
  growLight: GrowLight,
) => {
  const { error } = await supabase
    .rpc('set_space_grow_light', { p_space: spaceId, p_grow_light: growLight })
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  return { error };
};

export const postSpacePurpose: SetSpacePurposeCall = async (
  spaceId: string,
  purpose: SpacePurpose,
) => {
  const { error } = await supabase
    .rpc('set_space_purpose', { p_space: spaceId, p_purpose: purpose })
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  return { error };
};

export const postContainerSize: SetContainerSizeCall = async (
  containerId: string,
  size: ContainerSize,
) => {
  const { error } = await supabase
    .rpc('set_container_size', {
      p_container: containerId,
      p_depth_cm: size.depthCm,
      p_depth_band: size.depthBand,
      p_length_cm: size.lengthCm,
      p_length_band: size.lengthBand,
      p_width_cm: size.widthCm,
      p_width_band: size.widthBand,
      p_volume_l: size.volumeL,
    })
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  return { error };
};

export const postContainerQuantity: SetContainerQuantityCall = async (
  containerId: string,
  quantity: number,
) => {
  const { error } = await supabase
    .rpc('set_container_quantity', { p_container: containerId, p_quantity: quantity })
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  return { error };
};

export const postContainerResting: SetContainerRestingCall = async (
  containerId: string,
  since: CalendarDay | null,
) => {
  const { error } = await supabase
    .rpc('set_container_resting', { p_container: containerId, p_since: since })
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  return { error };
};

export const postSpaceResting: SetSpaceRestingCall = async (
  spaceId: string,
  since: CalendarDay | null,
) => {
  const { error } = await supabase
    .rpc('set_space_resting', { p_space: spaceId, p_since: since })
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  return { error };
};

export const postRestWhileAway: RecordRestWhileAwayCall = async (
  spaceId: string,
  on: CalendarDay,
) => {
  const { error } = await supabase
    .rpc('record_rest_while_away', { p_space: spaceId, p_on: on })
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  return { error };
};

export const postRestOffer: RecordRestOfferCall = async (spaceId: string, on: CalendarDay) => {
  const { error } = await supabase
    .rpc('record_rest_offer', { p_space: spaceId, p_on: on })
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  return { error };
};

export const postStillTending: SetStillTendingCall = async (spaceId: string, on: CalendarDay) => {
  const { error } = await supabase
    .rpc('set_still_tending', { p_space: spaceId, p_on: on })
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  return { error };
};
