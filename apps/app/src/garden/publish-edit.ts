import { instantFor, type MintedGarden } from '@trellis/db/garden';
import type {
  GardenSpace,
  GreenhouseThermometer,
  GreenhouseVentilation,
  PlantingStatus,
  ReadinessMark,
  ShadeLevel,
  SpacePurpose,
  StageKey,
  SupplyKind,
} from '@trellis/domain';

import { logFailure } from '../log';

import type { ContainerSize, GardenEdit } from './edits';
import { plantingIdentityFor } from './identities';
import { mintedForSpace, type SpaceIdentitySteps } from './space-identity';

/**
 * Writing what changed about a garden the gardener already has into the database.
 *
 * The same shape and the same order `publish-planting.ts` keeps. **The device
 * copy is written first and it is what the gardener sees**: the answer stands on
 * their own garden whatever the network is doing, this runs afterwards, it
 * cannot fail anything, and it says nothing, because there is nothing they could
 * do about it. What did not happen goes to the log instead; see `../log.ts`.
 *
 * **The settled answer travels, never the press.** A stepper pressed five times
 * is one answer, and `edits.ts` reads it off the season React actually holds
 * rather than off the render a press was drawn in. Sending steps instead would
 * need every one of them to arrive, in order, and a request that never arrived
 * would take a plant out of the account for good.
 *
 * **Nothing here is idempotent and nothing needs to be.** Unlike the writes that
 * add a row, every one of these states what a row now says, so a request that
 * timed out and landed anyway costs nothing and a later run carrying the same
 * answer costs nothing either. `set_planting_sown` is the one that had to be
 * built that way rather than being so by nature, and it says why in
 * `0023_a_seed_in_the_ground.sql`. A finished one-time job is the one that
 * refuses a second answer outright rather than restating it, because it is a
 * fact about a day that has already happened; see
 * `0030_a_job_done_once_stays_done.sql`. That is why an edit that could not be
 * sent stays owed rather than being abandoned.
 *
 * The rules are here and the calls are passed in, which is the split
 * `publish-planting.ts`, `catch-up.ts` and `restore.ts` all keep.
 */

/** Tells `set_space_name` what the caller calls a bed of their own. */
export type SetSpaceNameCall = (
  spaceId: string,
  name: string,
) => PromiseLike<{ readonly error: { readonly message: string } | null }>;

/** Tells `set_container_label` what the caller calls one thing in a bed of their own. */
export type SetContainerLabelCall = (
  containerId: string,
  label: string,
) => PromiseLike<{ readonly error: { readonly message: string } | null }>;

/** Tells `set_container_already_filled` whether one thing in a bed of their own holds its fill. */
export type SetContainerFilledCall = (
  containerId: string,
  filled: boolean,
) => PromiseLike<{ readonly error: { readonly message: string } | null }>;

/** Tells `set_space_sun` how much sun a bed the caller owns gets. */
export type SetSpaceSunCall = (
  spaceId: string,
  hours: number,
  shade: ShadeLevel,
) => PromiseLike<{ readonly error: { readonly message: string } | null }>;

/** Tells `set_greenhouse_thermometer` what is fitted in a house of the caller's. */
export type SetGreenhouseThermometerCall = (
  spaceId: string,
  thermometer: GreenhouseThermometer,
) => PromiseLike<{ readonly error: { readonly message: string } | null }>;

/** Tells `set_greenhouse_ventilation` how a house of the caller's lets the heat out. */
export type SetGreenhouseVentilationCall = (
  spaceId: string,
  ventilation: GreenhouseVentilation,
) => PromiseLike<{ readonly error: { readonly message: string } | null }>;

/** Tells `set_container_size` how big one thing in a bed of the caller's is. */
export type SetContainerSizeCall = (
  containerId: string,
  size: ContainerSize,
) => PromiseLike<{ readonly error: { readonly message: string } | null }>;

/** Tells `set_container_quantity` how many of one thing a bed of the caller's holds. */
export type SetContainerQuantityCall = (
  containerId: string,
  quantity: number,
) => PromiseLike<{ readonly error: { readonly message: string } | null }>;

/** Tells `set_space_resting` that a bed of the caller's is resting, or is being tended again. */
export type SetSpaceRestingCall = (
  spaceId: string,
  since: string | null,
) => PromiseLike<{ readonly error: { readonly message: string } | null }>;

/**
 * Tells `set_container_resting` that one thing in a bed is resting, or is being
 * tended again.
 *
 * One call for both directions, and a day rather than an instant, for the two
 * reasons `SetSpaceRestingCall` above takes both: they are one answer to one
 * question, and `containers.resting_since` is a `date` column. Null is the group
 * being tended, which is exactly what the column means.
 */
export type SetContainerRestingCall = (
  containerId: string,
  since: string | null,
) => PromiseLike<{ readonly error: { readonly message: string } | null }>;

/**
 * Tells `record_rest_while_away` that the product rested a bed of the caller's
 * itself, on a day the gardener was not there.
 *
 * A second door rather than a third argument to `SetSpaceRestingCall`, which is
 * how who rested a bed stays a property of the write path: a caller cannot claim
 * the product rested a bed the gardener rested, or the reverse. The account's
 * own guard is the other half of it and refuses a bed that is already resting,
 * silently, so the gardener's own day always stands.
 */
export type RecordRestWhileAwayCall = (
  spaceId: string,
  on: string,
) => PromiseLike<{ readonly error: { readonly message: string } | null }>;

/** Tells `record_rest_offer` the day the offer to rest a bed was drawn. */
export type RecordRestOfferCall = (
  spaceId: string,
  on: string,
) => PromiseLike<{ readonly error: { readonly message: string } | null }>;

/** Tells `set_still_tending` the day the gardener said they are still tending a bed. */
export type SetStillTendingCall = (
  spaceId: string,
  on: string,
) => PromiseLike<{ readonly error: { readonly message: string } | null }>;

/** Tells `set_space_purpose` what a bed the caller owns is for. */
export type SetSpacePurposeCall = (
  spaceId: string,
  purpose: SpacePurpose,
) => PromiseLike<{ readonly error: { readonly message: string } | null }>;

/** Tells `set_planting_quantity` how many plants one group of the caller's holds. */
export type SetPlantingCountCall = (
  plantingId: string,
  count: number,
) => PromiseLike<{ readonly error: { readonly message: string } | null }>;

/**
 * Tells `set_planting_container` which thing in a bed one of the caller's plants
 * now stands in.
 *
 * Two identifiers rather than one, unlike every other answer about a plant,
 * which is why this is the second send with a lookup of its own: the plant is
 * one row and the container it moved into is another, and nothing can be sent
 * until this handset can name both. The account checks that the two belong to
 * one bed for itself.
 */
export type SetPlantingContainerCall = (
  plantingId: string,
  containerId: string,
) => PromiseLike<{ readonly error: { readonly message: string } | null }>;

/**
 * Tells `set_planting_sown` that one of the caller's plants is in the ground.
 *
 * The instant rather than the day, because that is what the column holds and
 * `@trellis/db/garden` owns the one rule that turns one into the other. A
 * second spelling of it here would be a second rule to keep in step with the
 * reader that turns it back.
 */
export type SetPlantingSownCall = (
  plantingId: string,
  startedAt: string,
) => PromiseLike<{ readonly error: { readonly message: string } | null }>;

/**
 * Tells `advance_planting_stage` how far one of the caller's plants has got.
 *
 * The instant rather than the day, for the reason the sowing call takes one:
 * `@trellis/db/garden` owns the one rule that turns a garden's calendar day
 * into the instant a column holds, and a second spelling of it here would be a
 * second rule to keep in step with the reader that turns it back.
 */
export type AdvancePlantingStageCall = (
  plantingId: string,
  stageKey: StageKey,
  enteredAt: string,
) => PromiseLike<{ readonly error: { readonly message: string } | null }>;

/** Tells `set_planting_raised_under_cover` where one of the caller's plants was started. */
export type SetPlantingCoverCall = (
  plantingId: string,
  raisedUnderCover: boolean,
) => PromiseLike<{ readonly error: { readonly message: string } | null }>;

/**
 * Tells `set_supply_mark` what the caller already has for one of their plants.
 *
 * The settled answer travels rather than the press, which is the rule the whole
 * of this file keeps. The function writes one row per plant per supply, so a
 * request that timed out and landed anyway costs nothing and a later run
 * carrying the same answer costs nothing either; see
 * `0028_what_the_gardener_already_has.sql`.
 */
export type SetSupplyMarkCall = (
  plantingId: string,
  supply: SupplyKind,
  mark: ReadinessMark,
) => PromiseLike<{ readonly error: { readonly message: string } | null }>;

/**
 * Tells `end_planting` that one of the caller's plants is over.
 *
 * The instant rather than the day, for the reason the two calls above take one:
 * `@trellis/db/garden` owns the one rule that turns a garden's calendar day into
 * the instant a column holds.
 *
 * An ending is never amended, so this is idempotent by nature: the function
 * answers a second claim about a plant that is already over as a repeat rather
 * than rewriting the first; see `0029_a_planting_can_end.sql`.
 */
export type EndPlantingCall = (
  plantingId: string,
  status: PlantingStatus,
  endedAt: string,
) => PromiseLike<{ readonly error: { readonly message: string } | null }>;

/**
 * Tells `set_job_done` that one job that only ever happens once is finished.
 *
 * The day and not the instant, which is where this parts from the three calls
 * above it. `planting_jobs_done.done_on` is a `date` column, because a garden
 * day is what the diary files against and what every `elapsed_days` gate counts
 * from, so the calendar day the gardener answered for travels as itself and
 * needs none of the timezone reasoning a `timestamptz` column asks for.
 *
 * Idempotent by nature rather than by construction: the first answer about a day
 * that has already happened is the true one, so the function writes
 * `ON CONFLICT DO NOTHING` and a request that timed out and landed anyway costs
 * nothing; see `0030_a_job_done_once_stays_done.sql`.
 */
export type SetJobDoneCall = (
  plantingId: string,
  templateId: string,
  doneOn: string,
) => PromiseLike<{ readonly error: { readonly message: string } | null }>;

/**
 * Tells `set_planting_watered` the day one of the caller's plants got water.
 *
 * The day and not the instant, for the reason `SetJobDoneCall` above takes one:
 * `plantings.last_watered_on` is a `date` column, so the calendar day the
 * gardener answered for travels as itself.
 *
 * Idempotent by nature: the settled day travels rather than the press, and the
 * function moves the record forward only, so a request that timed out and landed
 * anyway costs nothing and a later run carrying the same day costs nothing
 * either; see `0031_what_the_gardener_did_on_the_day.sql`.
 */
export type SetPlantingWateredCall = (
  plantingId: string,
  on: string,
) => PromiseLike<{ readonly error: { readonly message: string } | null }>;

/**
 * Tells `set_hardening_progress` how far one of the caller's runs has got.
 *
 * The count that stands and the day it reached, together, because the two are
 * one answer: a run that has begun and says no day could count the same day
 * twice. The count and not a day to add on, so a send that did not land leaves
 * the account behind by nothing once the next one does.
 */
export type SetHardeningProgressCall = (
  plantingId: string,
  days: number,
  on: string,
) => PromiseLike<{ readonly error: { readonly message: string } | null }>;

/**
 * Tells `set_planting_shade_up` how long the shade over one plant is standing.
 *
 * The day and not the instant, for the reason `SetJobDoneCall` above takes one:
 * `plantings.shade_up_until` is a `date` column, so the answered card's own last
 * usable day travels as itself.
 *
 * **An until rather than an on**, and the one day sent from here that is
 * deliberately in the future. Every other call on this road states a day
 * something happened; this states the day the cloth comes off, which is what
 * `ruleHeatProtect` needs to stay silent until then.
 *
 * Idempotent by nature: the settled day travels rather than the press, and the
 * function only ever moves the record further out, so a request that timed out
 * and landed anyway costs nothing and a later run carrying the same day costs
 * nothing either; see `0032_what_the_shade_is_standing_until.sql`.
 */
export type SetPlantingShadeUpCall = (
  plantingId: string,
  until: string,
) => PromiseLike<{ readonly error: { readonly message: string } | null }>;

/**
 * Tells `set_planting_empty_handed_pickings` how many trips out found nothing.
 *
 * The settled figure and never a step, which is the rule every write on this
 * road keeps: the device folds its whole append-only answer log into one number
 * and states it, so a request that timed out and landed anyway costs nothing and
 * a later run carrying the same figure costs nothing either.
 *
 * **The one figure sent from here that can go down.** A run is in a row, so a
 * picking the gardener really picked something on takes it back to nought; a
 * forward-only guard would leave a crop between flushes counted as one that had
 * stopped. See `0038_when_a_crop_is_finished.sql`.
 */
export type SetEmptyHandedPickingsCall = (
  plantingId: string,
  run: number,
) => PromiseLike<{ readonly error: { readonly message: string } | null }>;

/**
 * Tells `set_planting_still_picking` the day the gardener said a crop is still
 * going.
 *
 * The day and not the instant, for the reason `SetJobDoneCall` above takes one:
 * `plantings.still_picking_said_on` is a `date` column.
 *
 * Idempotent by nature: the function only ever moves the day forward, and it
 * clears the empty-handed run in the same statement, because those trips out are
 * exactly what the gardener has just answered.
 */
export type SetStillPickingCall = (
  plantingId: string,
  on: string,
) => PromiseLike<{ readonly error: { readonly message: string } | null }>;

/** Everything this needs from outside the app, and from the device. */
export interface EditWriteSteps extends SpaceIdentitySteps {
  readonly setName: SetSpaceNameCall;
  readonly setLabel: SetContainerLabelCall;
  readonly setFilled: SetContainerFilledCall;
  readonly setPurpose: SetSpacePurposeCall;
  readonly setCount: SetPlantingCountCall;
  readonly setContainer: SetPlantingContainerCall;
  readonly setSown: SetPlantingSownCall;
  readonly setStage: AdvancePlantingStageCall;
  readonly setCover: SetPlantingCoverCall;
  readonly setMark: SetSupplyMarkCall;
  readonly setJobDone: SetJobDoneCall;
  readonly setWatered: SetPlantingWateredCall;
  readonly setHardened: SetHardeningProgressCall;
  readonly setShaded: SetPlantingShadeUpCall;
  readonly setEmptyHanded: SetEmptyHandedPickingsCall;
  readonly setStillPicking: SetStillPickingCall;
  readonly setEnded: EndPlantingCall;
  readonly setSun: SetSpaceSunCall;
  readonly setThermometer: SetGreenhouseThermometerCall;
  readonly setVents: SetGreenhouseVentilationCall;
  readonly setContainerSize: SetContainerSizeCall;
  readonly setContainerCount: SetContainerQuantityCall;
  readonly setContainerResting: SetContainerRestingCall;
  readonly setResting: SetSpaceRestingCall;
  readonly recordRestWhileAway: RecordRestWhileAwayCall;
  readonly recordRestOffer: RecordRestOfferCall;
  readonly setStillTending: SetStillTendingCall;
  /**
   * Writes down that the account has caught up with what one thing is called.
   *
   * The recognition in `link-space.ts` reads the name the account holds, so the
   * record of an older one has to go the moment it stops being true; see
   * `accountNameFor` in `identities.ts`.
   */
  readonly forgetAccountName: (id: string) => PromiseLike<void>;
}

/** The answers that moved, and everything needed to say which rows they are about. */
export interface EditsToWrite {
  /** The garden, as the device's own copy holds it, which is where a space is found. */
  readonly spaces: readonly GardenSpace[];
  /** The climate cell the garden's place sits in, which helps name a space. */
  readonly cellKey: string;
  /** The answers that moved, in the order the garden is read in. */
  readonly edits: readonly GardenEdit[];
}

/** What the log calls a change that stayed on the handset. */
const EDIT_NOT_WRITTEN = 'a change to a garden did not reach the account';

/** Said when nothing on this handset can name the bed the change is about. */
const NO_SPACE_IDENTITY = 'the database holds no space this one can be recognised as';

/** Said when nothing on this handset can name the plant the answer is about. */
const NO_PLANTING_IDENTITY = 'the database holds no plant this answer can be written on';

/** Said when nothing on this handset can name the container the answer is about. */
const NO_CONTAINER_IDENTITY = 'the database holds no container this name can be written on';

/** Whatever was thrown, as one line worth keeping. */
function reasonFrom(thrown: unknown): string {
  return thrown instanceof Error ? thrown.message : String(thrown);
}

/**
 * What happened to one answer on its way to the account.
 *
 * `unaddressed` and `refused` are not degrees of one thing, which is why they
 * are told apart. Unaddressed is a request that was never made, because nothing
 * on this handset can name the row; the next answer may well name its own, so
 * the run carries on. Refused is a request that was made and did not land,
 * which on a phone in a garden is usually the network, so the run stops.
 */
type SendOutcome = 'sent' | 'unaddressed' | 'refused';

/**
 * What one call did, saying so in the log where it did not land.
 *
 * @param answer - Whatever the call returned.
 * @returns Whether the account now holds the answer.
 */
function landed(answer: { readonly error: { readonly message: string } | null }): SendOutcome {
  if (answer.error === null) return 'sent';
  logFailure(EDIT_NOT_WRITTEN, answer.error.message);
  return 'refused';
}

/**
 * Says one answer could not be addressed at all.
 *
 * @param reason - Which of the two rows nothing could name.
 * @returns The outcome.
 */
function unaddressed(reason: string): SendOutcome {
  logFailure(EDIT_NOT_WRITTEN, reason);
  return 'unaddressed';
}

/**
 * Sends what the gardener calls a bed, and forgets the name it had.
 *
 * The record of the older name is what recognises this bed while the two are
 * apart, so it goes as soon as they meet again. Only once the send has landed:
 * a record dropped on a request that never arrived would leave a garden written
 * before the identities existed unrecognisable, which is the one failure this
 * whole arrangement exists to prevent.
 *
 * @param steps - The calls.
 * @param minted - What the database calls that bed.
 * @param edit - The name that stands, and the bed it is about.
 * @returns What happened to it.
 */
async function sendName(
  steps: EditWriteSteps,
  minted: MintedGarden,
  edit: Extract<GardenEdit, { kind: 'name' }>,
): Promise<SendOutcome> {
  const outcome = landed(await steps.setName(minted.space, edit.name));
  if (outcome === 'sent') await steps.forgetAccountName(edit.spaceId);
  return outcome;
}

/**
 * Sends where a plant now stands, once the account can name both rows.
 *
 * The one answer that names two rows, which is why it is dispatched by name
 * rather than through either table: `CARRIED_BY_KIND` is handed a plant and
 * `CARRIED_BY_CONTAINER_KIND` is handed a container, and this needs both. It is
 * the same shape `sendName` is in and for the same kind of reason.
 *
 * Neither lookup is a refusal. A plant or a container nothing on this handset
 * can name leaves the move owed, so the next run carries it once the row it
 * needs has been minted.
 *
 * @param steps - The calls.
 * @param minted - What the database calls the bed and everything in it.
 * @param edit - The move, and the plant and container it names.
 * @returns What happened to it.
 */
async function sendMove(
  steps: EditWriteSteps,
  minted: MintedGarden,
  edit: Extract<GardenEdit, { kind: 'moved' }>,
): Promise<SendOutcome> {
  const planting = plantingIdentityFor(minted, edit.plantingId);
  if (planting === null) return unaddressed(NO_PLANTING_IDENTITY);
  const container = minted.containers[edit.containerId];
  if (container === undefined) return unaddressed(NO_CONTAINER_IDENTITY);
  return landed(await steps.setContainer(planting, container));
}

/** The twelve answers that are about one plant rather than about the bed. */
type PlantEdit = Extract<
  GardenEdit,
  {
    kind:
      | 'count'
      | 'sown'
      | 'cover'
      | 'stage'
      | 'mark'
      | 'jobDone'
      | 'watered'
      | 'hardened'
      | 'shaded'
      | 'emptyHanded'
      | 'stillPicking'
      | 'ended';
  }
>;

/** Whatever one call answers with, which is the shape every Supabase response has. */
type CallAnswer = PromiseLike<{ readonly error: { readonly message: string } | null }>;

/**
 * How one kind of answer about a plant is carried.
 *
 * @typeParam K - The kind of edit this call is for.
 */
type Carried<K extends PlantEdit['kind']> = (
  steps: EditWriteSteps,
  planting: string,
  edit: Extract<GardenEdit, { kind: K }>,
) => CallAnswer;

/**
 * Which call carries each answer about a plant.
 *
 * Twelve one-line calls, each the same sentence with two words changed, so they
 * are a table rather than a ten-armed switch; `RECORDED_BY_KIND` in `edits.ts`
 * is the same shape for the same reason. The mapped key is what keeps it
 * exhaustive: a new kind of answer about a plant with no entry here fails to
 * compile, which is the job the switch's own exhaustive return was doing.
 *
 * **Five of them state a day, one states a count and the rest state an
 * instant.** `set_job_done`, `set_planting_watered`, `set_hardening_progress`,
 * `set_planting_shade_up` and `set_planting_still_picking` all write `date`
 * columns, so the gardener's own answer about which day travels as the day
 * rather than as an instant something has to read a day back out of. The three
 * around them write `timestamptz`, and `instantFor` is the one rule that turns a
 * garden's calendar day into one. `set_planting_shade_up` is the only one whose
 * day is in the future, because the shade is standing until then rather than
 * having gone up then.
 */
const CARRIED_BY_KIND: { readonly [K in PlantEdit['kind']]: Carried<K> } = {
  count: (steps, planting, edit) => steps.setCount(planting, edit.count),
  sown: (steps, planting, edit) => steps.setSown(planting, instantFor(edit.on)),
  cover: (steps, planting, edit) => steps.setCover(planting, edit.raisedUnderCover),
  stage: (steps, planting, edit) => steps.setStage(planting, edit.stageKey, instantFor(edit.on)),
  mark: (steps, planting, edit) => steps.setMark(planting, edit.supply, edit.mark),
  jobDone: (steps, planting, edit) => steps.setJobDone(planting, edit.templateId, edit.on),
  watered: (steps, planting, edit) => steps.setWatered(planting, edit.on),
  hardened: (steps, planting, edit) => steps.setHardened(planting, edit.days, edit.on),
  shaded: (steps, planting, edit) => steps.setShaded(planting, edit.until),
  emptyHanded: (steps, planting, edit) => steps.setEmptyHanded(planting, edit.run),
  stillPicking: (steps, planting, edit) => steps.setStillPicking(planting, edit.on),
  ended: (steps, planting, edit) => steps.setEnded(planting, edit.status, instantFor(edit.on)),
};

/** Whichever call one plant's answer is carried by. */
function callFor(steps: EditWriteSteps, planting: string, edit: PlantEdit): CallAnswer {
  // The table is keyed on the edit's own discriminant, so the call and the
  // answer handed to it always belong to the same kind. TypeScript cannot narrow
  // a lookup and its argument together, and widening the parameter is the whole
  // of what this says.
  const carry = CARRIED_BY_KIND[edit.kind] as Carried<PlantEdit['kind']>;
  return carry(steps, planting, edit);
}

/**
 * Sends whichever answer one plant owes, once the account can name the plant.
 *
 * The identity is looked up once for all twelve, because a plant that nothing on
 * this handset can name owes none of them for the same reason.
 *
 * @param steps - The calls.
 * @param minted - What the database calls the bed the plant stands in.
 * @param edit - The answer that moved, and the plant it is about.
 * @returns What happened to it.
 */
async function sendAboutAPlant(
  steps: EditWriteSteps,
  minted: MintedGarden,
  edit: PlantEdit,
): Promise<SendOutcome> {
  const planting = plantingIdentityFor(minted, edit.plantingId);
  if (planting === null) return unaddressed(NO_PLANTING_IDENTITY);
  return landed(await callFor(steps, planting, edit));
}

/** The five answers that are about one thing in a bed rather than about the bed. */
type ContainerEdit = Extract<
  GardenEdit,
  { kind: 'label' | 'filled' | 'containerSize' | 'containerCount' | 'containerResting' }
>;

/** How one kind of answer about a container is carried. */
type CarriedContainer<K extends ContainerEdit['kind']> = (
  steps: EditWriteSteps,
  container: string,
  edit: Extract<GardenEdit, { kind: K }>,
) => CallAnswer;

/**
 * Which call carries each answer about a container.
 *
 * The same table `CARRIED_BY_KIND` is, for the same reason, and the mapped key
 * keeps it exhaustive the same way.
 */
const CARRIED_BY_CONTAINER_KIND: { readonly [K in ContainerEdit['kind']]: CarriedContainer<K> } = {
  label: (steps, container, edit) => steps.setLabel(container, edit.label),
  filled: (steps, container, edit) => steps.setFilled(container, edit.filled),
  containerSize: (steps, container, edit) => steps.setContainerSize(container, edit.size),
  containerCount: (steps, container, edit) => steps.setContainerCount(container, edit.quantity),
  containerResting: (steps, container, edit) => steps.setContainerResting(container, edit.since),
};

/** Whether this answer is about one thing in a bed. */
function isAboutAContainer(edit: GardenEdit): edit is ContainerEdit {
  return edit.kind in CARRIED_BY_CONTAINER_KIND;
}

/**
 * Sends whichever answer one container owes, once the account can name it.
 *
 * The identity is looked up once for all five, exactly as it is for a plant. A
 * name is the one of them that leaves something behind: the record of the older
 * name is what recognises the thing while the two copies are apart, so it goes
 * as soon as they meet again and only once the send has landed.
 *
 * @param steps - The calls.
 * @param minted - What the database calls the bed it stands in.
 * @param edit - The answer that moved, and the container it is about.
 * @returns What happened to it.
 */
async function sendAboutAContainer(
  steps: EditWriteSteps,
  minted: MintedGarden,
  edit: ContainerEdit,
): Promise<SendOutcome> {
  const container = minted.containers[edit.containerId];
  if (container === undefined) return unaddressed(NO_CONTAINER_IDENTITY);
  const carry = CARRIED_BY_CONTAINER_KIND[edit.kind] as CarriedContainer<ContainerEdit['kind']>;
  const outcome = landed(await carry(steps, container, edit));
  if (outcome === 'sent' && edit.kind === 'label') await steps.forgetAccountName(edit.containerId);
  return outcome;
}

/** The eight answers that are about the bed itself rather than anything in it. */
type BedEdit = Extract<
  GardenEdit,
  {
    kind:
      | 'purpose'
      | 'sun'
      | 'thermometer'
      | 'vents'
      | 'resting'
      | 'restedWhileAway'
      | 'restOffered'
      | 'stillTending';
  }
>;

/** How one kind of answer about a bed is carried. */
type CarriedBed<K extends BedEdit['kind']> = (
  steps: EditWriteSteps,
  space: string,
  edit: Extract<GardenEdit, { kind: K }>,
) => CallAnswer;

/**
 * Which call carries each answer about a bed.
 *
 * The name is deliberately not one of them, because it is the one answer that
 * has to forget something once it lands; see `sendName`.
 */
const CARRIED_BY_BED_KIND: { readonly [K in BedEdit['kind']]: CarriedBed<K> } = {
  purpose: (steps, space, edit) => steps.setPurpose(space, edit.purpose),
  sun: (steps, space, edit) => steps.setSun(space, edit.hours, edit.shade),
  thermometer: (steps, space, edit) => steps.setThermometer(space, edit.thermometer),
  vents: (steps, space, edit) => steps.setVents(space, edit.ventilation),
  resting: (steps, space, edit) => steps.setResting(space, edit.since),
  restedWhileAway: (steps, space, edit) => steps.recordRestWhileAway(space, edit.on),
  restOffered: (steps, space, edit) => steps.recordRestOffer(space, edit.on),
  stillTending: (steps, space, edit) => steps.setStillTending(space, edit.on),
};

/** Whether this answer is about the bed itself. */
function isAboutTheBed(edit: GardenEdit): edit is BedEdit {
  return edit.kind in CARRIED_BY_BED_KIND;
}

/**
 * Sends whichever answer the bed itself owes.
 *
 * @param steps - The calls.
 * @param minted - What the database calls the bed.
 * @param edit - The answer that moved.
 * @returns What happened to it.
 */
async function sendAboutTheBed(
  steps: EditWriteSteps,
  minted: MintedGarden,
  edit: BedEdit,
): Promise<SendOutcome> {
  const carry = CARRIED_BY_BED_KIND[edit.kind] as CarriedBed<BedEdit['kind']>;
  return landed(await carry(steps, minted.space, edit));
}

/**
 * What the database calls one space, asked once per run.
 *
 * Held for the run rather than asked per edit, because naming a space reads the
 * device's ledger and may ask the account, and a gardener who counted three
 * groups in one bed would otherwise pay for that three times.
 *
 * @param steps - The calls.
 * @param request - The garden and its cell.
 * @param named - What has been named so far in this run.
 * @param spaceId - The identifier the device knows the space by.
 * @returns The identities, or null where nothing could name the space.
 */
async function namedSpace(
  steps: EditWriteSteps,
  request: EditsToWrite,
  named: Map<string, MintedGarden | null>,
  spaceId: string,
): Promise<MintedGarden | null> {
  const held = named.get(spaceId);
  if (held !== undefined) return held;
  const space = request.spaces.find((one) => one.id === spaceId);
  const minted = space === undefined ? null : await mintedForSpace(steps, space, request.cellKey);
  named.set(spaceId, minted);
  return minted;
}

/**
 * Sends one answer, once the bed it is about has been named.
 *
 * @param steps - The calls.
 * @param request - The garden and its cell.
 * @param named - What has been named so far in this run.
 * @param edit - The answer that moved.
 * @returns What happened to it.
 */
async function sendOne(
  steps: EditWriteSteps,
  request: EditsToWrite,
  named: Map<string, MintedGarden | null>,
  edit: GardenEdit,
): Promise<SendOutcome> {
  const minted = await namedSpace(steps, request, named, edit.spaceId);
  if (minted === null) return unaddressed(NO_SPACE_IDENTITY);
  return await sendNamed(steps, minted, edit);
}

/**
 * Whichever one answer is, once the bed it is about has a name.
 *
 * Split from `sendOne` so that neither carries the whole ladder: the one above
 * is what names the bed, and this is what one answer does with it.
 *
 * @param steps - The calls.
 * @param minted - What the database calls the bed.
 * @param edit - The answer that moved.
 * @returns What happened to it.
 */
async function sendNamed(
  steps: EditWriteSteps,
  minted: MintedGarden,
  edit: GardenEdit,
): Promise<SendOutcome> {
  if (edit.kind === 'name') return await sendName(steps, minted, edit);
  if (edit.kind === 'moved') return await sendMove(steps, minted, edit);
  if (isAboutAContainer(edit)) return await sendAboutAContainer(steps, minted, edit);
  if (isAboutTheBed(edit)) return await sendAboutTheBed(steps, minted, edit);
  return await sendAboutAPlant(steps, minted, edit);
}

/**
 * Sends every answer that moved, and never throws whatever happens.
 *
 * One at a time and not together, for the reason the plants are sent one at a
 * time and the answer outbox is drained one at a time: two changes to one
 * garden have to reach the account in the order the gardener made them, and two
 * requests in the air together can land in either.
 *
 * It stops at the first refusal, which is the same rule both of those keep: a
 * phone in a garden with no signal would otherwise pay for one request per
 * answer to learn the same thing each time. An answer nothing could address is
 * not a refusal and does not stop it, because the next answer may well name its
 * own row. A read that failed ends the run outright, since naming a space is
 * what every send depends on.
 *
 * Whatever landed stands, and the rest stays owed.
 *
 * @param steps - The device read, the account calls and the device write.
 * @param request - The garden, its cell, and the answers that moved.
 * @returns The edits the account now holds.
 */
export async function publishEdits(
  steps: EditWriteSteps,
  request: EditsToWrite,
): Promise<readonly GardenEdit[]> {
  const named = new Map<string, MintedGarden | null>();
  const sent: GardenEdit[] = [];
  try {
    for (const edit of request.edits) {
      const outcome = await sendOne(steps, request, named, edit);
      if (outcome === 'refused') break;
      if (outcome === 'sent') sent.push(edit);
    }
  } catch (thrown) {
    logFailure(EDIT_NOT_WRITTEN, reasonFrom(thrown));
  }
  return sent;
}
