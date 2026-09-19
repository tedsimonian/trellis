import { instantFor, type MintedGarden } from '@trellis/db/garden';
import type {
  CalendarDay,
  GardenSpace,
  GreenhouseThermometer,
  GreenhouseVentilation,
  PlantingStatus,
  ReadinessMark,
  ShadeLevel,
  StageKey,
  SupplyKind,
} from '@trellis/domain';

import { logFailure } from '../log';

import type { ContainerSize, GardenEdit } from './edits';
import { plantingIdentityFor } from './identities';
import { mintedForSpace, type SpaceIdentitySteps } from './space-identity';

export type SetSpaceNameCall = (
  spaceId: string,
  name: string,
) => PromiseLike<{ readonly error: { readonly message: string } | null }>;

export type SetContainerLabelCall = (
  containerId: string,
  label: string,
) => PromiseLike<{ readonly error: { readonly message: string } | null }>;

export type SetContainerFilledCall = (
  containerId: string,
  filled: boolean,
) => PromiseLike<{ readonly error: { readonly message: string } | null }>;

export type SetSpaceSunCall = (
  spaceId: string,
  hours: number | null,
  shade: ShadeLevel,
) => PromiseLike<{ readonly error: { readonly message: string } | null }>;

export type SetGreenhouseThermometerCall = (
  spaceId: string,
  thermometer: GreenhouseThermometer,
) => PromiseLike<{ readonly error: { readonly message: string } | null }>;

export type SetGreenhouseVentilationCall = (
  spaceId: string,
  ventilation: GreenhouseVentilation,
) => PromiseLike<{ readonly error: { readonly message: string } | null }>;

export type SetContainerSizeCall = (
  containerId: string,
  size: ContainerSize,
) => PromiseLike<{ readonly error: { readonly message: string } | null }>;

export type SetContainerQuantityCall = (
  containerId: string,
  quantity: number,
) => PromiseLike<{ readonly error: { readonly message: string } | null }>;

export type SetSpaceRestingCall = (
  spaceId: string,
  since: CalendarDay | null,
) => PromiseLike<{ readonly error: { readonly message: string } | null }>;

export type SetContainerRestingCall = (
  containerId: string,
  since: CalendarDay | null,
) => PromiseLike<{ readonly error: { readonly message: string } | null }>;

export type RecordRestWhileAwayCall = (
  spaceId: string,
  on: CalendarDay,
) => PromiseLike<{ readonly error: { readonly message: string } | null }>;

export type RecordRestOfferCall = (
  spaceId: string,
  on: CalendarDay,
) => PromiseLike<{ readonly error: { readonly message: string } | null }>;

export type SetStillTendingCall = (
  spaceId: string,
  on: CalendarDay,
) => PromiseLike<{ readonly error: { readonly message: string } | null }>;

export type SetPlantingCountCall = (
  plantingId: string,
  count: number,
) => PromiseLike<{ readonly error: { readonly message: string } | null }>;

export type SetPlantingContainerCall = (
  plantingId: string,
  containerId: string,
) => PromiseLike<{ readonly error: { readonly message: string } | null }>;

export type SetPlantingSownCall = (
  plantingId: string,
  startedAt: string,
) => PromiseLike<{ readonly error: { readonly message: string } | null }>;

export type AdvancePlantingStageCall = (
  plantingId: string,
  stageKey: StageKey,
  enteredAt: string,
) => PromiseLike<{ readonly error: { readonly message: string } | null }>;

export type SetPlantingCoverCall = (
  plantingId: string,
  raisedUnderCover: boolean,
) => PromiseLike<{ readonly error: { readonly message: string } | null }>;

export type SetSupplyMarkCall = (
  plantingId: string,
  supply: SupplyKind,
  mark: ReadinessMark,
) => PromiseLike<{ readonly error: { readonly message: string } | null }>;

export type EndPlantingCall = (
  plantingId: string,
  status: PlantingStatus,
  endedAt: string,
) => PromiseLike<{ readonly error: { readonly message: string } | null }>;

export type SetJobDoneCall = (
  plantingId: string,
  templateId: string,
  doneOn: CalendarDay,
) => PromiseLike<{ readonly error: { readonly message: string } | null }>;

export type SetPlantingWateredCall = (
  plantingId: string,
  on: CalendarDay,
) => PromiseLike<{ readonly error: { readonly message: string } | null }>;

export type SetHardeningProgressCall = (
  plantingId: string,
  days: number,
  on: CalendarDay,
) => PromiseLike<{ readonly error: { readonly message: string } | null }>;

export type SetPlantingShadeUpCall = (
  plantingId: string,
  until: CalendarDay,
) => PromiseLike<{ readonly error: { readonly message: string } | null }>;

export type SetEmptyHandedPickingsCall = (
  plantingId: string,
  run: number,
) => PromiseLike<{ readonly error: { readonly message: string } | null }>;

export type SetStillPickingCall = (
  plantingId: string,
  on: CalendarDay,
) => PromiseLike<{ readonly error: { readonly message: string } | null }>;

export interface EditWriteSteps extends SpaceIdentitySteps {
  readonly setName: SetSpaceNameCall;
  readonly setLabel: SetContainerLabelCall;
  readonly setFilled: SetContainerFilledCall;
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
  readonly forgetAccountName: (id: string) => PromiseLike<void>;
}

export interface EditsToWrite {
  readonly spaces: readonly GardenSpace[];
  readonly cellKey: string;
  readonly edits: readonly GardenEdit[];
}

const EDIT_NOT_WRITTEN = 'a change to a garden did not reach the account';

const NO_SPACE_IDENTITY = 'the database holds no space this one can be recognised as';

const NO_PLANTING_IDENTITY = 'the database holds no plant this answer can be written on';

const NO_CONTAINER_IDENTITY = 'the database holds no container this name can be written on';

function reasonFrom(thrown: unknown): string {
  return thrown instanceof Error ? thrown.message : String(thrown);
}

type SendOutcome = 'sent' | 'unaddressed' | 'refused';

function landed(answer: { readonly error: { readonly message: string } | null }): SendOutcome {
  if (answer.error === null) return 'sent';
  logFailure(EDIT_NOT_WRITTEN, answer.error.message);
  return 'refused';
}

function unaddressed(reason: string): SendOutcome {
  logFailure(EDIT_NOT_WRITTEN, reason);
  return 'unaddressed';
}

async function sendName(
  steps: EditWriteSteps,
  minted: MintedGarden,
  edit: Extract<GardenEdit, { kind: 'name' }>,
): Promise<SendOutcome> {
  const outcome = landed(await steps.setName(minted.space, edit.name));
  if (outcome === 'sent') await steps.forgetAccountName(edit.spaceId);
  return outcome;
}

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

type CallAnswer = PromiseLike<{ readonly error: { readonly message: string } | null }>;

type Carried<K extends PlantEdit['kind']> = (
  steps: EditWriteSteps,
  planting: string,
  edit: Extract<GardenEdit, { kind: K }>,
) => CallAnswer;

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

function callFor(steps: EditWriteSteps, planting: string, edit: PlantEdit): CallAnswer {
  const carry = CARRIED_BY_KIND[edit.kind] as Carried<PlantEdit['kind']>;
  return carry(steps, planting, edit);
}

async function sendAboutAPlant(
  steps: EditWriteSteps,
  minted: MintedGarden,
  edit: PlantEdit,
): Promise<SendOutcome> {
  const planting = plantingIdentityFor(minted, edit.plantingId);
  if (planting === null) return unaddressed(NO_PLANTING_IDENTITY);
  return landed(await callFor(steps, planting, edit));
}

type ContainerEdit = Extract<
  GardenEdit,
  { kind: 'label' | 'filled' | 'containerSize' | 'containerCount' | 'containerResting' }
>;

type CarriedContainer<K extends ContainerEdit['kind']> = (
  steps: EditWriteSteps,
  container: string,
  edit: Extract<GardenEdit, { kind: K }>,
) => CallAnswer;

const CARRIED_BY_CONTAINER_KIND: { readonly [K in ContainerEdit['kind']]: CarriedContainer<K> } = {
  label: (steps, container, edit) => steps.setLabel(container, edit.label),
  filled: (steps, container, edit) => steps.setFilled(container, edit.filled),
  containerSize: (steps, container, edit) => steps.setContainerSize(container, edit.size),
  containerCount: (steps, container, edit) => steps.setContainerCount(container, edit.quantity),
  containerResting: (steps, container, edit) => steps.setContainerResting(container, edit.since),
};

function isAboutAContainer(edit: GardenEdit): edit is ContainerEdit {
  return edit.kind in CARRIED_BY_CONTAINER_KIND;
}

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

type BedEdit = Extract<
  GardenEdit,
  {
    kind:
      | 'sun'
      | 'thermometer'
      | 'vents'
      | 'resting'
      | 'restedWhileAway'
      | 'restOffered'
      | 'stillTending';
  }
>;

type CarriedBed<K extends BedEdit['kind']> = (
  steps: EditWriteSteps,
  space: string,
  edit: Extract<GardenEdit, { kind: K }>,
) => CallAnswer;

const CARRIED_BY_BED_KIND: { readonly [K in BedEdit['kind']]: CarriedBed<K> } = {
  sun: (steps, space, edit) => steps.setSun(space, edit.hours ?? null, edit.shade),
  thermometer: (steps, space, edit) => steps.setThermometer(space, edit.thermometer),
  vents: (steps, space, edit) => steps.setVents(space, edit.ventilation),
  resting: (steps, space, edit) => steps.setResting(space, edit.since),
  restedWhileAway: (steps, space, edit) => steps.recordRestWhileAway(space, edit.on),
  restOffered: (steps, space, edit) => steps.recordRestOffer(space, edit.on),
  stillTending: (steps, space, edit) => steps.setStillTending(space, edit.on),
};

function isAboutTheBed(edit: GardenEdit): edit is BedEdit {
  return edit.kind in CARRIED_BY_BED_KIND;
}

async function sendAboutTheBed(
  steps: EditWriteSteps,
  minted: MintedGarden,
  edit: BedEdit,
): Promise<SendOutcome> {
  const carry = CARRIED_BY_BED_KIND[edit.kind] as CarriedBed<BedEdit['kind']>;
  return landed(await carry(steps, minted.space, edit));
}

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

export interface PublishedEdits {
  readonly sent: readonly GardenEdit[];
  readonly refused: string | null;
}

function refusedAt(held: string | null, outcome: SendOutcome, edit: GardenEdit): string | null {
  if (held !== null) return held;
  return outcome === 'refused' ? edit.spaceId : null;
}

function refusedAfterThrow(
  held: string | null,
  inFlight: GardenEdit | null,
  thrown: unknown,
): string | null {
  logFailure(EDIT_NOT_WRITTEN, reasonFrom(thrown));
  if (inFlight === null) return held;
  return refusedAt(held, 'refused', inFlight);
}

export async function publishEdits(
  steps: EditWriteSteps,
  request: EditsToWrite,
): Promise<PublishedEdits> {
  const named = new Map<string, MintedGarden | null>();
  const sent: GardenEdit[] = [];
  let refused: string | null = null;
  let inFlight: GardenEdit | null = null;
  try {
    for (const edit of request.edits) {
      inFlight = edit;
      const outcome = await sendOne(steps, request, named, edit);
      refused = refusedAt(refused, outcome, edit);
      if (outcome === 'sent') sent.push(edit);
      inFlight = null;
    }
  } catch (thrown) {
    refused = refusedAfterThrow(refused, inFlight, thrown);
  }
  return { sent, refused };
}
