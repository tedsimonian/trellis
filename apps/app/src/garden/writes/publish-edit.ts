import { climateCellKey } from '@trellis/climate/pure';
import { instantFor, type MintedGarden } from '@trellis/db/garden-write';
import type {
  CalendarDay,
  ClimateCell,
  ContainerForm,
  GardenSpace,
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

import { logFailure } from '../../crash/log';

import type { ContainerSize } from '../../model/season';
import type { GardenEdit } from '../sync/edits';
import { plantingAccountIdFor, withPlantingAccountIds } from '../../model/account-id-ledger';
import { mintedForSpace, type SpaceAccountIdSteps } from './space-account-ids';

export type SetSpaceNameCall = (
  spaceId: string,
  name: string,
) => PromiseLike<{ readonly error: { readonly message: string } | null }>;

export type SetContainerLabelCall = (
  containerId: string,
  label: string,
) => PromiseLike<{ readonly error: { readonly message: string } | null }>;

export type SetContainerTypeCall = (
  containerId: string,
  type: ContainerForm,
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

export type SetGreenhouseHeatingCall = (
  spaceId: string,
  heating: GreenhouseHeating,
) => PromiseLike<{ readonly error: { readonly message: string } | null }>;

export type SetGreenhouseThermometerCall = (
  spaceId: string,
  thermometer: GreenhouseThermometer,
) => PromiseLike<{ readonly error: { readonly message: string } | null }>;

export type SetGreenhouseVentilationCall = (
  spaceId: string,
  ventilation: GreenhouseVentilation,
) => PromiseLike<{ readonly error: { readonly message: string } | null }>;

export type SetSpacePlaceCall = (
  spaceId: string,
  place: Location,
  cell: ClimateCell,
) => PromiseLike<{ readonly error: { readonly message: string } | null }>;

export type SetSpaceGrowLightCall = (
  spaceId: string,
  growLight: GrowLight,
) => PromiseLike<{ readonly error: { readonly message: string } | null }>;

export type SetSpacePurposeCall = (
  spaceId: string,
  purpose: SpacePurpose,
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

export type SetPlantingUnsownCall = (
  plantingId: string,
  stageKey: StageKey,
  enteredAt: string,
) => PromiseLike<{ readonly error: { readonly message: string } | null }>;

export type UnendPlantingCall = (
  plantingId: string,
  endedOn: CalendarDay,
) => PromiseLike<{ readonly error: { readonly message: string } | null }>;

export type ResumePlantingCall = (
  plantingId: string,
) => PromiseLike<{ readonly error: { readonly message: string } | null }>;

export type SetEndingAwaitsAnswerCall = (
  plantingId: string,
  awaits: boolean,
) => PromiseLike<{ readonly error: { readonly message: string } | null }>;

export type RemovePlantingCall = (
  plantingId: string,
  endedAt: string,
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

export interface AutumnNights {
  readonly frostNight: CalendarDay | null;
  readonly lastClearNight: CalendarDay | null;
}

export type EndPlantingCall = (
  plantingId: string,
  status: PlantingStatus,
  endedAt: string,
  said: boolean,
  autumn: AutumnNights,
) => PromiseLike<{ readonly error: { readonly message: string } | null }>;

export type SetJobDoneCall = (
  plantingId: string,
  templateId: string,
  doneOn: CalendarDay,
) => PromiseLike<{ readonly error: { readonly message: string } | null }>;

export type SetJobUndoneCall = (
  plantingId: string,
  templateId: string,
) => PromiseLike<{ readonly error: { readonly message: string } | null }>;

export type SetPlantingWateredBackCall = (
  plantingId: string,
  on: CalendarDay | null,
) => PromiseLike<{ readonly error: { readonly message: string } | null }>;

export type SetPlantingWateredCall = (
  plantingId: string,
  on: CalendarDay,
) => PromiseLike<{ readonly error: { readonly message: string } | null }>;

export type SetHardeningProgressCall = (
  plantingId: string,
  days: number,
  on: CalendarDay,
  runDays: number | null,
  hoursShown: number | null,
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

export interface EditWriteSteps extends SpaceAccountIdSteps {
  readonly setName: SetSpaceNameCall;
  readonly setLabel: SetContainerLabelCall;
  readonly setFilled: SetContainerFilledCall;
  readonly setContainerType: SetContainerTypeCall;
  readonly setCount: SetPlantingCountCall;
  readonly setContainer: SetPlantingContainerCall;
  readonly setSown: SetPlantingSownCall;
  readonly setUnsown: SetPlantingUnsownCall;
  readonly setUnended: UnendPlantingCall;
  readonly setResumed: ResumePlantingCall;
  readonly setEndingAwaitsAnswer: SetEndingAwaitsAnswerCall;
  readonly removePlanting: RemovePlantingCall;
  readonly setStage: AdvancePlantingStageCall;
  readonly setCover: SetPlantingCoverCall;
  readonly setMark: SetSupplyMarkCall;
  readonly setJobDone: SetJobDoneCall;
  readonly setJobUndone: SetJobUndoneCall;
  readonly setWatered: SetPlantingWateredCall;
  readonly setWateredBack: SetPlantingWateredBackCall;
  readonly setHardened: SetHardeningProgressCall;
  readonly setShaded: SetPlantingShadeUpCall;
  readonly setEmptyHanded: SetEmptyHandedPickingsCall;
  readonly setStillPicking: SetStillPickingCall;
  readonly setEnded: EndPlantingCall;
  readonly setPlace: SetSpacePlaceCall;
  readonly readCell: (cellKey: string) => PromiseLike<ClimateCell | null>;
  readonly setSun: SetSpaceSunCall;
  readonly setHeating: SetGreenhouseHeatingCall;
  readonly setThermometer: SetGreenhouseThermometerCall;
  readonly setVents: SetGreenhouseVentilationCall;
  readonly setGrowLight: SetSpaceGrowLightCall;
  readonly setPurpose: SetSpacePurposeCall;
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

const NO_SPACE_ACCOUNT_ID = 'the database holds no space this one can be recognised as';

const NO_PLANTING_ACCOUNT_ID = 'the database holds no plant this answer can be written on';

const NO_MEASURED_CELL = 'the phone holds no measured climate for the place this bed moved to';

const NO_CONTAINER_ACCOUNT_ID = 'the database holds no container this name can be written on';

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

/**
 * Finds a planting's account id in this space's ledger or any other, because a plant moved to another
 * space is named in the ledger of the space it left.
 */
async function plantingAccountIdInAnyLedger(
  steps: EditWriteSteps,
  minted: MintedGarden,
  plantingId: string,
): Promise<string | null> {
  const here = plantingAccountIdFor(minted, plantingId);
  if (here !== null) return here;
  for (const other of Object.values(await steps.readAccountIds())) {
    const there = plantingAccountIdFor(other, plantingId);
    if (there !== null) return there;
  }
  return null;
}

async function sendMove(
  steps: EditWriteSteps,
  minted: MintedGarden,
  edit: Extract<GardenEdit, { kind: 'moved' }>,
): Promise<SendOutcome> {
  const planting = await plantingAccountIdInAnyLedger(steps, minted, edit.plantingId);
  if (planting === null) return unaddressed(NO_PLANTING_ACCOUNT_ID);
  const container = minted.containers[edit.containerId];
  if (container === undefined) return unaddressed(NO_CONTAINER_ACCOUNT_ID);
  const outcome = landed(await steps.setContainer(planting, container));
  if (outcome === 'sent' && plantingAccountIdFor(minted, edit.plantingId) === null) {
    await steps.remember(
      edit.spaceId,
      withPlantingAccountIds(minted, { [edit.plantingId]: planting }),
    );
  }
  return outcome;
}

async function sendPlace(
  steps: EditWriteSteps,
  minted: MintedGarden,
  edit: Extract<GardenEdit, { kind: 'place' }>,
): Promise<SendOutcome> {
  const cell = await steps.readCell(
    climateCellKey(edit.location.latitude, edit.location.longitude),
  );
  if (cell === null) return unaddressed(NO_MEASURED_CELL);
  return landed(await steps.setPlace(minted.space, edit.location, cell));
}

type SpaceEdit = Extract<GardenEdit, { kind: 'name' | 'moved' | 'place' }>;

function isAboutTheSpaceItself(edit: GardenEdit): edit is SpaceEdit {
  return edit.kind === 'name' || edit.kind === 'moved' || edit.kind === 'place';
}

async function sendAboutTheSpaceItself(
  steps: EditWriteSteps,
  minted: MintedGarden,
  edit: SpaceEdit,
): Promise<SendOutcome> {
  if (edit.kind === 'name') return await sendName(steps, minted, edit);
  if (edit.kind === 'place') return await sendPlace(steps, minted, edit);
  return await sendMove(steps, minted, edit);
}

type PlantEdit = Extract<
  GardenEdit,
  {
    kind:
      | 'count'
      | 'sown'
      | 'unsown'
      | 'unended'
      | 'resumed'
      | 'awaitsAnswer'
      | 'gone'
      | 'cover'
      | 'stage'
      | 'mark'
      | 'jobDone'
      | 'jobUndone'
      | 'watered'
      | 'wateredBack'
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
  unsown: (steps, planting, edit) => steps.setUnsown(planting, edit.stageKey, instantFor(edit.on)),
  unended: (steps, planting, edit) => steps.setUnended(planting, edit.on),
  resumed: (steps, planting) => steps.setResumed(planting),
  awaitsAnswer: (steps, planting, edit) => steps.setEndingAwaitsAnswer(planting, edit.awaits),
  gone: (steps, planting, edit) => steps.removePlanting(planting, instantFor(edit.on)),
  cover: (steps, planting, edit) => steps.setCover(planting, edit.raisedUnderCover),
  stage: (steps, planting, edit) => steps.setStage(planting, edit.stageKey, instantFor(edit.on)),
  mark: (steps, planting, edit) => steps.setMark(planting, edit.supply, edit.mark),
  jobDone: (steps, planting, edit) => steps.setJobDone(planting, edit.templateId, edit.on),
  jobUndone: (steps, planting, edit) => steps.setJobUndone(planting, edit.templateId),
  watered: (steps, planting, edit) => steps.setWatered(planting, edit.on),
  wateredBack: (steps, planting, edit) => steps.setWateredBack(planting, edit.on),
  hardened: (steps, planting, edit) =>
    steps.setHardened(planting, edit.days, edit.on, edit.runDays, edit.hoursShown),
  shaded: (steps, planting, edit) => steps.setShaded(planting, edit.until),
  emptyHanded: (steps, planting, edit) => steps.setEmptyHanded(planting, edit.run),
  stillPicking: (steps, planting, edit) => steps.setStillPicking(planting, edit.on),
  ended: (steps, planting, edit) =>
    steps.setEnded(planting, edit.status, instantFor(edit.on), edit.said, {
      frostNight: edit.frostNight,
      lastClearNight: edit.lastClearNight,
    }),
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
  const planting = await plantingAccountIdInAnyLedger(steps, minted, edit.plantingId);
  if (planting === null && edit.kind === 'gone') return 'sent';
  if (planting === null) return unaddressed(NO_PLANTING_ACCOUNT_ID);
  return landed(await callFor(steps, planting, edit));
}

type ContainerEdit = Extract<
  GardenEdit,
  {
    kind:
      | 'label'
      | 'filled'
      | 'containerType'
      | 'containerSize'
      | 'containerCount'
      | 'containerResting';
  }
>;

type CarriedContainer<K extends ContainerEdit['kind']> = (
  steps: EditWriteSteps,
  container: string,
  edit: Extract<GardenEdit, { kind: K }>,
) => CallAnswer;

const CARRIED_BY_CONTAINER_KIND: { readonly [K in ContainerEdit['kind']]: CarriedContainer<K> } = {
  label: (steps, container, edit) => steps.setLabel(container, edit.label),
  filled: (steps, container, edit) => steps.setFilled(container, edit.filled),
  containerType: (steps, container, edit) => steps.setContainerType(container, edit.type),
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
  if (container === undefined) return unaddressed(NO_CONTAINER_ACCOUNT_ID);
  const carry = CARRIED_BY_CONTAINER_KIND[edit.kind] as CarriedContainer<ContainerEdit['kind']>;
  const outcome = landed(await carry(steps, container, edit));
  if (outcome === 'sent' && edit.kind === 'label') await steps.forgetAccountName(edit.containerId);
  return outcome;
}

type SpaceSettingEdit = Extract<
  GardenEdit,
  {
    kind:
      | 'sun'
      | 'heating'
      | 'thermometer'
      | 'vents'
      | 'growLight'
      | 'purpose'
      | 'resting'
      | 'restedWhileAway'
      | 'restOffered'
      | 'stillTending';
  }
>;

type CarriedSpaceSetting<K extends SpaceSettingEdit['kind']> = (
  steps: EditWriteSteps,
  space: string,
  edit: Extract<GardenEdit, { kind: K }>,
) => CallAnswer;

const CARRIED_BY_SPACE_SETTING_KIND: {
  readonly [K in SpaceSettingEdit['kind']]: CarriedSpaceSetting<K>;
} = {
  sun: (steps, space, edit) => steps.setSun(space, edit.hours ?? null, edit.shade),
  heating: (steps, space, edit) => steps.setHeating(space, edit.heating),
  thermometer: (steps, space, edit) => steps.setThermometer(space, edit.thermometer),
  vents: (steps, space, edit) => steps.setVents(space, edit.ventilation),
  growLight: (steps, space, edit) => steps.setGrowLight(space, edit.growLight),
  purpose: (steps, space, edit) => steps.setPurpose(space, edit.purpose),
  resting: (steps, space, edit) => steps.setResting(space, edit.since),
  restedWhileAway: (steps, space, edit) => steps.recordRestWhileAway(space, edit.on),
  restOffered: (steps, space, edit) => steps.recordRestOffer(space, edit.on),
  stillTending: (steps, space, edit) => steps.setStillTending(space, edit.on),
};

function isAboutASpaceSetting(edit: GardenEdit): edit is SpaceSettingEdit {
  return edit.kind in CARRIED_BY_SPACE_SETTING_KIND;
}

async function sendAboutASpaceSetting(
  steps: EditWriteSteps,
  minted: MintedGarden,
  edit: SpaceSettingEdit,
): Promise<SendOutcome> {
  const carry = CARRIED_BY_SPACE_SETTING_KIND[edit.kind] as CarriedSpaceSetting<
    SpaceSettingEdit['kind']
  >;
  return landed(await carry(steps, minted.space, edit));
}

const MINT_UNREACHED = 'unreached';

type SpaceAccountIds = MintedGarden | null | typeof MINT_UNREACHED;

async function mintOnce(
  steps: EditWriteSteps,
  request: EditsToWrite,
  spaceId: string,
): Promise<SpaceAccountIds> {
  const space = request.spaces.find((one) => one.id === spaceId);
  if (space === undefined) return null;
  try {
    return await mintedForSpace(steps, space, request.cellKey);
  } catch (thrown) {
    logFailure(EDIT_NOT_WRITTEN, reasonFrom(thrown));
    return MINT_UNREACHED;
  }
}

async function cachedAccountIds(
  steps: EditWriteSteps,
  request: EditsToWrite,
  accountIds: Map<string, SpaceAccountIds>,
  spaceId: string,
): Promise<SpaceAccountIds> {
  const cached = accountIds.get(spaceId);
  if (cached !== undefined) return cached;
  const minted = await mintOnce(steps, request, spaceId);
  accountIds.set(spaceId, minted);
  return minted;
}

async function sendOne(
  steps: EditWriteSteps,
  request: EditsToWrite,
  accountIds: Map<string, SpaceAccountIds>,
  edit: GardenEdit,
): Promise<SendOutcome> {
  const minted = await cachedAccountIds(steps, request, accountIds, edit.spaceId);
  if (minted === MINT_UNREACHED) return 'refused';
  if (minted === null) return unaddressed(NO_SPACE_ACCOUNT_ID);
  return await sendNamed(steps, minted, edit);
}

async function sendNamed(
  steps: EditWriteSteps,
  minted: MintedGarden,
  edit: GardenEdit,
): Promise<SendOutcome> {
  if (isAboutTheSpaceItself(edit)) return await sendAboutTheSpaceItself(steps, minted, edit);
  if (isAboutAContainer(edit)) return await sendAboutAContainer(steps, minted, edit);
  if (isAboutASpaceSetting(edit)) return await sendAboutASpaceSetting(steps, minted, edit);
  return await sendAboutAPlant(steps, minted, edit);
}

export interface PublishedEdits {
  readonly sent: readonly GardenEdit[];
  readonly refused: readonly string[];
}

async function sendOrRefuse(
  steps: EditWriteSteps,
  request: EditsToWrite,
  accountIds: Map<string, SpaceAccountIds>,
  edit: GardenEdit,
): Promise<SendOutcome> {
  try {
    return await sendOne(steps, request, accountIds, edit);
  } catch (thrown) {
    logFailure(EDIT_NOT_WRITTEN, reasonFrom(thrown));
    return 'refused';
  }
}

export async function publishEdits(
  steps: EditWriteSteps,
  request: EditsToWrite,
): Promise<PublishedEdits> {
  const accountIds = new Map<string, SpaceAccountIds>();
  const sent: GardenEdit[] = [];
  const refused = new Set<string>();
  for (const edit of request.edits) {
    const outcome = await sendOrRefuse(steps, request, accountIds, edit);
    if (outcome === 'sent') sent.push(edit);
    else refused.add(edit.spaceId);
  }
  return { sent, refused: [...refused] };
}
