import { STORED_GREENHOUSE_COLUMNS, STORED_SPACE_COLUMNS } from '@trellis/db/garden-read';
import {
  climateCellColumns,
  containerColumns,
  instantFor,
  newGarden,
  newPlanting,
  newSpace,
  type NewGardenInput,
  type NewPlantingInput,
  type NewSpaceInput,
} from '@trellis/db/garden-write';
import { asJson } from '@trellis/db/postgrest';
import type { ClimateCell, Container, Location } from '@trellis/domain';

import type { EditOf, GardenEdit } from '../model/garden-edit';
import { readCell } from './climate-cells';
import { postOnce, type MintingRpcAnswer, type RpcAnswer } from './post-once';
import type { ReadAnswer } from './replies';
import type { GardenRowReads, ReadSpacesCall } from './stored-garden';
import { supabase } from './supabase';
import { READ_TIMEOUT_MS } from './timeouts';

const PROFILE_COLUMNS = 'time_investment_amount,time_investment_unit,time_investment_period';

async function readSpaces(): Promise<ReadAnswer> {
  const { data, error, status } = await supabase
    .from('garden_spaces')
    .select(STORED_SPACE_COLUMNS)
    .is('archived_at', null)
    .abortSignal(AbortSignal.timeout(READ_TIMEOUT_MS));
  return { data, error, status };
}

async function readGreenhouses(): Promise<ReadAnswer> {
  const { data, error, status } = await supabase
    .from('greenhouse_profiles')
    .select(STORED_GREENHOUSE_COLUMNS)
    .abortSignal(AbortSignal.timeout(READ_TIMEOUT_MS));
  return { data, error, status };
}

async function readProfile(): Promise<ReadAnswer> {
  const { data, error, status } = await supabase
    .from('profiles')
    .select(PROFILE_COLUMNS)
    .abortSignal(AbortSignal.timeout(READ_TIMEOUT_MS));
  return { data, error, status };
}

export const STORED_GARDEN_READS: GardenRowReads = {
  readSpaces,
  readGreenhouses,
  readProfile,
  readCell,
};

const ACCOUNT_SPACE_COLUMNS =
  'id,device_id,name,exposure,placement,locations!inner(id,climate_cell_key),containers(id,device_id,kind,label),plantings(id,container_id,device_id)';

/**
 * Reads the gardener's spaces that are not archived. A space with no place does not come back at
 * all, because `locations!inner` is PostgREST's inner join on the embedded table.
 */
export const readOwnSpaces: ReadSpacesCall = async () => {
  const { data, error } = await supabase
    .from('garden_spaces')
    .select(ACCOUNT_SPACE_COLUMNS)
    .is('archived_at', null)
    .abortSignal(AbortSignal.timeout(READ_TIMEOUT_MS));
  return { data, error };
};

export type GardenToCreate = NewGardenInput;

export type CreateGardenCall = (garden: GardenToCreate) => PromiseLike<MintingRpcAnswer>;

export type AddSpaceCall = (space: NewSpaceInput) => PromiseLike<MintingRpcAnswer>;

export interface ContainerToAdd {
  readonly garden_space_id: string;
  readonly container: Container;
}

export type AddContainerCall = (toAdd: ContainerToAdd) => PromiseLike<MintingRpcAnswer>;

export type PlantingToAdd = NewPlantingInput;

export type AddPlantingCall = (toAdd: PlantingToAdd) => PromiseLike<MintingRpcAnswer>;

export async function postGarden(garden: GardenToCreate): Promise<MintingRpcAnswer> {
  return await postOnce('create_garden', { p_garden: asJson(newGarden(garden)) });
}

export async function postSpace(space: NewSpaceInput): Promise<MintingRpcAnswer> {
  return await postOnce('add_space', { p_space: asJson(newSpace(space)) });
}

export async function postContainer(toAdd: ContainerToAdd): Promise<MintingRpcAnswer> {
  const { container } = toAdd;
  return await postOnce('add_container', {
    p_space: toAdd.garden_space_id,
    p_container: { key: container.id, ...containerColumns(container) },
  });
}

export async function postPlanting(toAdd: PlantingToAdd): Promise<MintingRpcAnswer> {
  return await postOnce('add_planting', { p_planting: asJson(newPlanting(toAdd)) });
}

export type SingleIdKind = Exclude<GardenEdit['kind'], 'moved' | 'place'>;

export type SingleIdPost<Kind extends SingleIdKind> = (
  accountId: string,
  edit: EditOf<Kind>,
) => PromiseLike<RpcAnswer>;

export type EditPosts = { readonly [Kind in SingleIdKind]: SingleIdPost<Kind> } & {
  readonly moved: (plantingAccountId: string, containerAccountId: string) => PromiseLike<RpcAnswer>;
  readonly place: (
    spaceAccountId: string,
    location: Location,
    cell: ClimateCell,
  ) => PromiseLike<RpcAnswer>;
};

export const EDIT_POSTS: EditPosts = {
  name: (space, edit) => postOnce('set_space_name', { p_space: space, p_name: edit.name }),
  place: (space, location, cell) =>
    postOnce('set_space_place', {
      p_space: space,
      p_place: {
        label: location.label,
        latitude: location.latitude,
        longitude: location.longitude,
        timezone: location.timezone,
        country: location.country,
        admin1: location.admin1 ?? null,
        source: location.source,
      },
      p_climate_cell: asJson(climateCellColumns(cell)),
    }),
  moved: (planting, container) =>
    postOnce('set_planting_container', { p_planting: planting, p_container: container }),
  count: (planting, edit) =>
    postOnce('set_planting_quantity', { p_planting: planting, p_quantity: edit.count }),
  sown: (planting, edit) =>
    postOnce('set_planting_sown', { p_planting: planting, p_on: instantFor(edit.on) }),
  unsown: (planting, edit) =>
    postOnce('set_planting_unsown', {
      p_planting: planting,
      p_stage: edit.stageKey,
      p_on: instantFor(edit.on),
    }),
  unended: (planting, edit) =>
    postOnce('unend_planting', { p_planting: planting, p_today: edit.on }),
  resumed: (planting) => postOnce('resume_planting', { p_planting: planting }),
  awaitsAnswer: (planting, edit) =>
    postOnce('set_ending_awaits_answer', { p_planting: planting, p_awaits: edit.awaits }),
  gone: (planting, edit) =>
    postOnce('remove_planting', { p_planting: planting, p_on: instantFor(edit.on) }),
  cover: (planting, edit) =>
    postOnce('set_planting_raised_under_cover', {
      p_planting: planting,
      p_raised: edit.raisedUnderCover,
    }),
  stage: (planting, edit) =>
    postOnce('advance_planting_stage', {
      p_planting: planting,
      p_to: edit.stageKey,
      p_on: instantFor(edit.on),
    }),
  mark: (planting, edit) =>
    postOnce('set_supply_mark', { p_planting: planting, p_supply: edit.supply, p_mark: edit.mark }),
  jobDone: (planting, edit) =>
    postOnce('set_job_done', {
      p_planting: planting,
      p_template: edit.templateId,
      p_done_on: edit.on,
    }),
  jobUndone: (planting, edit) =>
    postOnce('unset_job_done', { p_planting: planting, p_template: edit.templateId }),
  watered: (planting, edit) =>
    postOnce('set_planting_watered', { p_planting: planting, p_on: edit.on }),
  wateredBack: (planting, edit) =>
    postOnce('set_planting_watered_back', { p_planting: planting, p_on: edit.on }),
  hardened: (planting, edit) =>
    postOnce('set_hardening_progress', {
      p_planting: planting,
      p_days: edit.days,
      p_on: edit.on,
      ...(edit.runDays === null ? {} : { p_run_days: edit.runDays }),
      ...(edit.hoursShown === null ? {} : { p_hours_shown: edit.hoursShown }),
    }),
  shaded: (planting, edit) =>
    postOnce('set_planting_shade_up', { p_planting: planting, p_until: edit.until }),
  emptyHanded: (planting, edit) =>
    postOnce('set_planting_empty_handed_pickings', { p_planting: planting, p_count: edit.run }),
  stillPicking: (planting, edit) =>
    postOnce('set_planting_still_picking', { p_planting: planting, p_on: edit.on }),
  ended: (planting, edit) =>
    postOnce('end_planting', {
      p_planting: planting,
      p_status: edit.status,
      p_on: instantFor(edit.on),
      p_said: edit.said,
      p_ended_on: edit.frostNight,
      p_ended_on_seen: edit.frostSeen,
      p_last_clear_night: edit.lastClearNight,
    }),
  label: (container, edit) =>
    postOnce('set_container_label', { p_container: container, p_label: edit.label }),
  filled: (container, edit) =>
    postOnce('set_container_already_filled', { p_container: container, p_filled: edit.filled }),
  containerType: (container, edit) =>
    postOnce('set_container_type', { p_container: container, p_type: edit.type }),
  containerSize: (container, { size }) =>
    postOnce('set_container_size', {
      p_container: container,
      p_depth_cm: size.depthCm,
      p_depth_band: size.depthBand,
      p_length_cm: size.lengthCm,
      p_length_band: size.lengthBand,
      p_width_cm: size.widthCm,
      p_width_band: size.widthBand,
      p_volume_l: size.volumeL,
    }),
  containerCount: (container, edit) =>
    postOnce('set_container_quantity', { p_container: container, p_quantity: edit.quantity }),
  containerResting: (container, edit) =>
    postOnce('set_container_resting', { p_container: container, p_since: edit.since }),
  sun: (space, edit) =>
    postOnce('set_space_sun', { p_space: space, p_hours: edit.hours ?? null, p_shade: edit.shade }),
  heating: (space, edit) =>
    postOnce('set_greenhouse_heating', { p_space: space, p_heating: edit.heating }),
  thermometer: (space, edit) =>
    postOnce('set_greenhouse_thermometer', { p_space: space, p_thermometer: edit.thermometer }),
  vents: (space, edit) =>
    postOnce('set_greenhouse_ventilation', { p_space: space, p_ventilation: edit.ventilation }),
  growLight: (space, edit) =>
    postOnce('set_space_grow_light', { p_space: space, p_grow_light: edit.growLight }),
  purpose: (space, edit) =>
    postOnce('set_space_purpose', { p_space: space, p_purpose: edit.purpose }),
  resting: (space, edit) => postOnce('set_space_resting', { p_space: space, p_since: edit.since }),
  restedWhileAway: (space, edit) =>
    postOnce('record_rest_while_away', { p_space: space, p_on: edit.on }),
  restOffered: (space, edit) => postOnce('record_rest_offer', { p_space: space, p_on: edit.on }),
  stillTending: (space, edit) => postOnce('set_still_tending', { p_space: space, p_on: edit.on }),
};

export async function archiveSpace(space: string): Promise<RpcAnswer> {
  return await postOnce('archive_garden_space', { p_space: space });
}

export async function archiveContainer(container: string, on: string): Promise<RpcAnswer> {
  return await postOnce('archive_container', { p_container: container, p_on: on });
}

export async function removePlanting(planting: string, on: string): Promise<RpcAnswer> {
  return await postOnce('remove_planting', { p_planting: planting, p_on: on });
}
