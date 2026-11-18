import type { Database } from '@trellis/db/database';
import { climateCellColumns, instantFor } from '@trellis/db/garden-write';
import { asJson } from '@trellis/db/postgrest';

import { supabase } from '../../backend/supabase';
import { WRITE_TIMEOUT_MS } from '../../backend/timeouts';

import type { EditPosts } from './publish-edit';
import type { RpcAnswer } from './rpc-answer';

type Rpcs = Database['public']['Functions'];

/**
 * Sends one RPC a single time under the write timeout and never retries it: an edit that does not
 * land stays owed, and the next sync pass sends it again.
 */
async function postOnce<Name extends keyof Rpcs>(
  fn: Name,
  args: Rpcs[Name]['Args'],
): Promise<RpcAnswer> {
  const { error } = await supabase.rpc(fn, args).abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  return { error };
}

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
