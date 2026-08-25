import type {
  GreenhouseThermometer,
  GreenhouseVentilation,
  PlantingStatus,
  ReadinessMark,
  ShadeLevel,
  SpacePurpose,
  StageKey,
  SupplyKind,
} from '@trellis/domain';

import { supabase } from '../supabase';

import type { ContainerSize } from './edits';
import type {
  AdvancePlantingStageCall,
  EndPlantingCall,
  RecordRestOfferCall,
  SetContainerFilledCall,
  SetContainerRestingCall,
  SetEmptyHandedPickingsCall,
  SetContainerQuantityCall,
  SetContainerSizeCall,
  SetContainerLabelCall,
  SetHardeningProgressCall,
  SetPlantingContainerCall,
  SetPlantingCountCall,
  SetPlantingCoverCall,
  SetPlantingShadeUpCall,
  SetPlantingSownCall,
  SetPlantingWateredCall,
  SetJobDoneCall,
  SetStillPickingCall,
  SetGreenhouseThermometerCall,
  SetGreenhouseVentilationCall,
  SetSpaceNameCall,
  SetSpacePurposeCall,
  RecordRestWhileAwayCall,
  SetSpaceRestingCall,
  SetSpaceSunCall,
  SetStillTendingCall,
  SetSupplyMarkCall,
} from './publish-edit';

/**
 * Every call a change to a garden makes, against the real database.
 *
 * All of them are `SECURITY DEFINER` functions that take the profile from the
 * session, because the signed-in role holds no UPDATE privilege on
 * `garden_spaces`, `containers` or `plantings` at all. The phone therefore does not write a
 * row; it names one and the function decides, checking in the same statement
 * that the row is the caller's own and that the bed is one they are still
 * keeping.
 *
 * None takes a document, unlike the writes that add a row. Each carries what
 * one answer says and the identity of the row it belongs to, so there is
 * nothing here that a builder in `@trellis/db/garden` already describes and
 * nothing that could drift from it; see
 * `0022_changing_a_bed_and_its_plants.sql`, `0023_a_seed_in_the_ground.sql`,
 * `0024_how_a_planting_was_started.sql`, `0025_what_a_gardener_calls_a_bed.sql`,
 * `0026_what_a_plant_looks_like.sql`, `0030_a_job_done_once_stays_done.sql`,
 * `0031_what_the_gardener_did_on_the_day.sql` and
 * `0032_what_the_shade_is_standing_until.sql` and
 * `0036_whether_a_container_is_already_filled.sql`.
 */

/**
 * How long any of the sixteen may take before it is abandoned.
 *
 * The same ten seconds the garden write, the plant write and the town lookup are
 * given, because all of them are one round trip to the same hosted service over
 * the same phone connection. It matters here for the reason it matters there: by
 * the time this runs the gardener is already back on their garden, so a request
 * with no ceiling would hold a socket and a promise open for as long as the app
 * is alive and nothing would ever notice.
 */
const WRITE_TIMEOUT_MS = 10_000;

/**
 * Tells the account what the gardener calls one bed.
 *
 * The name as it stands on the device, trimmed by `nameGiven` before it was ever
 * written there. The function trims again and refuses a name of nothing, because
 * it is the account's own gate rather than the screen's.
 *
 * @param spaceId - The `garden_spaces` row, by the identity the database minted.
 * @param name - What the gardener calls it.
 * @returns Whatever Supabase said about it.
 */
export const postSpaceName: SetSpaceNameCall = async (spaceId: string, name: string) => {
  const { error } = await supabase
    .rpc('set_space_name', { p_space: spaceId, p_name: name })
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  return { error };
};

/**
 * Tells the account what the gardener calls one thing in a bed.
 *
 * @param containerId - The `containers` row, by the identity the database minted.
 * @param label - What the gardener calls it.
 * @returns Whatever Supabase said about it.
 */
export const postContainerLabel: SetContainerLabelCall = async (
  containerId: string,
  label: string,
) => {
  const { error } = await supabase
    .rpc('set_container_label', { p_container: containerId, p_label: label })
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  return { error };
};

/**
 * Tells the account whether one thing in a bed already holds its fill.
 *
 * @param containerId - The `containers` row, by the identity the database minted.
 * @param filled - The answer that stands.
 * @returns Whatever Supabase said about it.
 */
export const postContainerFilled: SetContainerFilledCall = async (
  containerId: string,
  filled: boolean,
) => {
  const { error } = await supabase
    .rpc('set_container_already_filled', { p_container: containerId, p_filled: filled })
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  return { error };
};

/**
 * Tells the account what one bed is for.
 *
 * The parameter names are the function's own, so the call is checked by Postgres
 * rather than by argument order.
 *
 * @param spaceId - The `garden_spaces` row, by the identity the database minted.
 * @param purpose - The answer that stands.
 * @returns Whatever Supabase said about it.
 */
export const postSpacePurpose: SetSpacePurposeCall = async (
  spaceId: string,
  purpose: SpacePurpose,
) => {
  const { error } = await supabase
    .rpc('set_space_purpose', { p_space: spaceId, p_purpose: purpose })
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  return { error };
};

/**
 * Tells the account how many plants one group holds.
 *
 * @param plantingId - The `plantings` row, by the identity the database minted.
 * @param count - The count that stands.
 * @returns Whatever Supabase said about it.
 */
export const postPlantingCount: SetPlantingCountCall = async (
  plantingId: string,
  count: number,
) => {
  const { error } = await supabase
    .rpc('set_planting_quantity', { p_planting: plantingId, p_quantity: count })
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  return { error };
};

/**
 * Tells the account which thing in a bed one plant now stands in.
 *
 * @param plantingId - The `plantings` row, by the identity the database minted.
 * @param containerId - The `containers` row it moved into, the same way.
 * @returns Whatever Supabase said about it.
 */
export const postPlantingContainer: SetPlantingContainerCall = async (
  plantingId: string,
  containerId: string,
) => {
  const { error } = await supabase
    .rpc('set_planting_container', { p_planting: plantingId, p_container: containerId })
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  return { error };
};

/**
 * Tells the account that one plant is in the ground.
 *
 * The day the gardener says they sowed it, as the instant the column holds;
 * `publish-edit.ts` is where the one turns into the other. The function moves a
 * planting that is still `planned` and leaves any other exactly as it is, so a
 * phone that sends again after being out of signal is answered rather than
 * refused; see `0023_a_seed_in_the_ground.sql`.
 *
 * @param plantingId - The `plantings` row, by the identity the database minted.
 * @param startedAt - The instant the seed went in.
 * @returns Whatever Supabase said about it.
 */
export const postPlantingSown: SetPlantingSownCall = async (
  plantingId: string,
  startedAt: string,
) => {
  const { error } = await supabase
    .rpc('set_planting_sown', { p_planting: plantingId, p_on: startedAt })
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  return { error };
};

/**
 * Tells the account how far one plant has got.
 *
 * The stage the gardener's own answer put it on, and the day they looked, as the
 * instant the column holds; `publish-edit.ts` is where the one turns into the
 * other. The function moves a plant that is standing behind that stage and
 * answers a claim at or behind where it already stands without writing, so a
 * phone that sends again after being out of signal is answered rather than
 * refused. It refuses a plant the account still holds as only chosen, which
 * leaves the answer owed until the sowing beside it lands; see
 * `0026_what_a_plant_looks_like.sql`.
 *
 * @param plantingId - The `plantings` row, by the identity the database minted.
 * @param stageKey - The stage it is standing on.
 * @param enteredAt - The instant it reached that stage.
 * @returns Whatever Supabase said about it.
 */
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

/**
 * Tells the account where one plant was started.
 *
 * @param plantingId - The `plantings` row, by the identity the database minted.
 * @param raisedUnderCover - The answer that stands.
 * @returns Whatever Supabase said about it.
 */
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

/**
 * Tells the account what the gardener already has for one plant.
 *
 * The answer that closes an acquisition job. The engine refuses to raise one for
 * a supply marked `have_it`, so a mark that stayed on the handset would let a
 * sign-out or a reinstall bring every seed job the gardener had already dealt
 * with straight back; see `0028_what_the_gardener_already_has.sql`.
 *
 * @param plantingId - The `plantings` row, by the identity the database minted.
 * @param supply - Which kind of thing they answered about.
 * @param mark - The answer that stands.
 * @returns Whatever Supabase said about it.
 */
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

/**
 * Tells the account how many trips out in a row found nothing to pick.
 *
 * One of the two triggers for asking whether a crop is finished, and the
 * account is the only place both the phone and the scheduled pass can read it:
 * `GenerationContext` carries no answer log at all, so a run that stayed on the
 * handset would mean the question was never raised for a gardener whose plan is
 * made on a server, and a reinstall would put it back to nought.
 *
 * @param plantingId - The `plantings` row, by the identity the database minted.
 * @param run - How many in a row, as the device's own answer log states it.
 * @returns Whatever Supabase said about it.
 */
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

/**
 * Tells the account the day the gardener said a crop is still going.
 *
 * The answer that stops the question coming back off the crop's own published
 * picking period. A gardener who says a crop is still going and is asked again
 * three days later has been told the product was not listening, and without this
 * every handset but the one they answered on would do exactly that. The day, as
 * the calendar day the column holds; see `0038_when_a_crop_is_finished.sql`.
 *
 * @param plantingId - The `plantings` row, by the identity the database minted.
 * @param on - The day they said it, as `YYYY-MM-DD`.
 * @returns Whatever Supabase said about it.
 */
export const postStillPicking: SetStillPickingCall = async (plantingId: string, on: string) => {
  const { error } = await supabase
    .rpc('set_planting_still_picking', {
      p_planting: plantingId,
      p_on: on,
    })
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  return { error };
};

/**
 * Tells the account that one plant is over.
 *
 * The answer that stops a finished plant being asked about. Every rule in the
 * engine is gated on a planting standing `active`, so an ending that stayed on
 * the handset would let a sign-out or a reinstall bring a radish back and ask
 * the gardener to harvest it every week until October; see
 * `0029_a_planting_can_end.sql`.
 *
 * @param plantingId - The `plantings` row, by the identity the database minted.
 * @param status - Which of the three terminal values it ended at.
 * @param endedAt - The instant it ended.
 * @returns Whatever Supabase said about it.
 */
export const postPlantingEnded: EndPlantingCall = async (
  plantingId: string,
  status: PlantingStatus,
  endedAt: string,
) => {
  const { error } = await supabase
    .rpc('end_planting', {
      p_planting: plantingId,
      p_status: status,
      p_on: endedAt,
    })
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  return { error };
};

/**
 * Tells the account that one job that only ever happens once is finished.
 *
 * The answer that stops a staking or a thinning card being written again. Driving
 * a stake in changes nothing any rule reads, so `rejectForSettled` consults this
 * record and nothing else; a record that stayed on the handset let a sign-out or
 * a reinstall put the same card back on the list every seven days until the
 * season ended. The day the gardener says the work happened, as the calendar day
 * the column holds; see `0030_a_job_done_once_stays_done.sql`.
 *
 * @param plantingId - The `plantings` row, by the identity the database minted.
 * @param templateId - The template the answered card was written from.
 * @param doneOn - The day the work happened, as `YYYY-MM-DD`.
 * @returns Whatever Supabase said about it.
 */
export const postJobDone: SetJobDoneCall = async (
  plantingId: string,
  templateId: string,
  doneOn: string,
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

/**
 * Tells the account the day one plant last got water.
 *
 * The answer behind the largest family in the product. Both watering rules hold
 * the next card back while the plant was watered fewer days ago than its own
 * stage's cadence, and both read this one field; a day that stayed on the
 * handset meant a gardener who reinstalled mid-season was asked to water
 * everything on the first morning back, and the cadence restarted from there.
 * See `0031_what_the_gardener_did_on_the_day.sql`.
 *
 * @param plantingId - The `plantings` row, by the identity the database minted.
 * @param on - The day the plant got water, as `YYYY-MM-DD`.
 * @returns Whatever Supabase said about it.
 */
export const postPlantingWatered: SetPlantingWateredCall = async (
  plantingId: string,
  on: string,
) => {
  const { error } = await supabase
    .rpc('set_planting_watered', {
      p_planting: plantingId,
      p_on: on,
    })
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  return { error };
};

/**
 * Tells the account how far one plant's hardening-off run has got.
 *
 * The run is a graduated fortnight and every day of it earns the plant a little
 * more conditioning. `hardeningChain` reads the count and the day off the plant,
 * and `plantOutDayFor` dates the move into the ground from what is left; a count
 * that stayed on the handset meant a reinstall asked for the whole fortnight
 * again and pushed planting out a fortnight later than the garden really was.
 *
 * @param plantingId - The `plantings` row, by the identity the database minted.
 * @param days - How many days of the run the gardener has confirmed, in all.
 * @param on - The day the most recent of them was confirmed, as `YYYY-MM-DD`.
 * @returns Whatever Supabase said about it.
 */
export const postHardeningProgress: SetHardeningProgressCall = async (
  plantingId: string,
  days: number,
  on: string,
) => {
  const { error } = await supabase
    .rpc('set_hardening_progress', {
      p_planting: plantingId,
      p_days: days,
      p_on: on,
    })
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  return { error };
};

/**
 * Tells the account how long the shade over one plant is standing.
 *
 * The answer that stops a cover card coming back every morning of a hot spell.
 * `ruleHeatProtect` stays silent while today is inside the day this holds, read
 * across every plant of one crop in one container, because the cloth is one
 * sheet over a bed. A day that stayed on the handset meant a scheduled pass went
 * straight back to asking, because `readOpenTasks` sees released tasks alone and
 * an answered card stops suppressing at once. See
 * `0032_what_the_shade_is_standing_until.sql`.
 *
 * @param plantingId - The `plantings` row, by the identity the database minted.
 * @param until - The last day the shade is standing, as `YYYY-MM-DD`.
 * @returns Whatever Supabase said about it.
 */
export const postPlantingShadeUp: SetPlantingShadeUpCall = async (
  plantingId: string,
  until: string,
) => {
  const { error } = await supabase
    .rpc('set_planting_shade_up', {
      p_planting: plantingId,
      p_until: until,
    })
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  return { error };
};

/**
 * Tells the account how much sun a bed gets.
 *
 * Both halves in one call, because `set_space_sun` writes both: the figure is
 * what the engine plans against and the word is what the gardener chose, and a
 * bed holding two that disagree is a bed whose settings screen argues with
 * itself.
 *
 * @param spaceId - The `garden_spaces` row, by the identity the database minted.
 * @param hours - How many hours of sun it gets.
 * @param shade - The word the figure came from.
 * @returns Whatever Supabase said about it.
 */
export const postSpaceSun: SetSpaceSunCall = async (
  spaceId: string,
  hours: number,
  shade: ShadeLevel,
) => {
  const { error } = await supabase
    .rpc('set_space_sun', { p_space: spaceId, p_hours: hours, p_shade: shade })
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  return { error };
};

/**
 * Tells the account what the gardener has fitted in a house to read it with.
 *
 * @param spaceId - The `garden_spaces` row, by the identity the database minted.
 * @param thermometer - What is fitted.
 * @returns Whatever Supabase said about it.
 */
export const postGreenhouseThermometer: SetGreenhouseThermometerCall = async (
  spaceId: string,
  thermometer: GreenhouseThermometer,
) => {
  const { error } = await supabase
    .rpc('set_greenhouse_thermometer', { p_space: spaceId, p_thermometer: thermometer })
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  return { error };
};

/**
 * Tells the account how a house lets the heat out.
 *
 * @param spaceId - The `garden_spaces` row, by the identity the database minted.
 * @param ventilation - How it vents.
 * @returns Whatever Supabase said about it.
 */
export const postGreenhouseVentilation: SetGreenhouseVentilationCall = async (
  spaceId: string,
  ventilation: GreenhouseVentilation,
) => {
  const { error } = await supabase
    .rpc('set_greenhouse_ventilation', { p_space: spaceId, p_ventilation: ventilation })
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  return { error };
};

/**
 * Tells the account how big one thing in a bed is.
 *
 * The volume may be null and the depth may never be, which is the shape the
 * column already has: a pot is round and a bag slumps, so neither states a
 * volume a box divides out of.
 *
 * @param containerId - The `containers` row, by the identity the database minted.
 * @param size - How big it is, which is the three answers and the volume they make.
 * @returns Whatever Supabase said about it.
 */
export const postContainerSize: SetContainerSizeCall = async (
  containerId: string,
  size: ContainerSize,
) => {
  const { error } = await supabase
    .rpc('set_container_size', {
      p_container: containerId,
      p_depth_cm: size.depthCm,
      p_length_cm: size.lengthCm,
      p_width_cm: size.widthCm,
      p_volume_l: size.volumeL,
    })
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  return { error };
};

/**
 * Tells the account how many real containers one record stands for.
 *
 * @param containerId - The `containers` row, by the identity the database minted.
 * @param quantity - How many there are.
 * @returns Whatever Supabase said about it.
 */
export const postContainerQuantity: SetContainerQuantityCall = async (
  containerId: string,
  quantity: number,
) => {
  const { error } = await supabase
    .rpc('set_container_quantity', { p_container: containerId, p_quantity: quantity })
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  return { error };
};

/**
 * Tells the account that one thing in a bed is resting, or is being tended again.
 *
 * One call for both directions, for the reason the bed's own takes one. Null is
 * the group being tended, which is exactly what the column means.
 *
 * @param containerId - The `containers` row, by the identity the database minted.
 * @param since - The day it was rested, or null.
 * @returns Whatever Supabase said about it.
 */
export const postContainerResting: SetContainerRestingCall = async (
  containerId: string,
  since: string | null,
) => {
  const { error } = await supabase
    .rpc('set_container_resting', { p_container: containerId, p_since: since })
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  return { error };
};

/**
 * Tells the account that a bed is resting, or that it is being tended again.
 *
 * One call for both directions, because they are one answer to one question and
 * the row on the space screen is one press either way. Null is the bed being
 * tended, which is exactly what the column means.
 *
 * @param spaceId - The `garden_spaces` row, by the identity the database minted.
 * @param since - The day it was rested, or null.
 * @returns Whatever Supabase said about it.
 */
export const postSpaceResting: SetSpaceRestingCall = async (
  spaceId: string,
  since: string | null,
) => {
  const { error } = await supabase
    .rpc('set_space_resting', { p_space: spaceId, p_since: since })
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  return { error };
};

/**
 * Tells the account that the product rested a bed itself, on a day the gardener
 * was not there.
 *
 * A different call from `postSpaceResting` rather than a flag on it, because who
 * rested a bed is a property of the write path: this one leaves the product's
 * own mark on the row and that one clears it. The account refuses a bed that is
 * already resting, and refuses it silently, so a gardener's own rest is never
 * re-dated and never re-attributed by a run that raced it.
 *
 * @param spaceId - The `garden_spaces` row, by the identity the database minted.
 * @param on - The day it was rested, as `YYYY-MM-DD`.
 * @returns Whatever Supabase said about it.
 */
export const postRestWhileAway: RecordRestWhileAwayCall = async (spaceId: string, on: string) => {
  const { error } = await supabase
    .rpc('record_rest_while_away', { p_space: spaceId, p_on: on })
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  return { error };
};

/**
 * Tells the account the day the offer to rest a bed was drawn.
 *
 * A calendar day rather than an instant, like `set_job_done` and the three
 * beside it, because the column is a `date`.
 *
 * @param spaceId - The `garden_spaces` row, by the identity the database minted.
 * @param on - The day, as `YYYY-MM-DD`.
 * @returns Whatever Supabase said about it.
 */
export const postRestOffer: RecordRestOfferCall = async (spaceId: string, on: string) => {
  const { error } = await supabase
    .rpc('record_rest_offer', { p_space: spaceId, p_on: on })
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  return { error };
};

/**
 * Tells the account the day the gardener said they are still tending a bed.
 *
 * @param spaceId - The `garden_spaces` row, by the identity the database minted.
 * @param on - The day, as `YYYY-MM-DD`.
 * @returns Whatever Supabase said about it.
 */
export const postStillTending: SetStillTendingCall = async (spaceId: string, on: string) => {
  const { error } = await supabase
    .rpc('set_still_tending', { p_space: spaceId, p_on: on })
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  return { error };
};
