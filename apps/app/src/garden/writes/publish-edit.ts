import { climateCellKey } from '@trellis/climate/pure';
import type { MintedGarden } from '@trellis/db/garden-write';
import type { ClimateCell, GardenSpace, Location } from '@trellis/domain';

import { logFailure, reasonOf } from '../../model/log';

import type { EditOf, GardenEdit } from '../sync/garden-edit';
import { plantingAccountIdFor, withPlantingAccountIds } from '../../model/account-id-ledger';
import type { RpcAnswer } from './rpc-answer';
import { mintedForSpace, type SpaceAccountIdSteps } from '../../account/space-account-ids';

export type SingleIdKind = Exclude<GardenEdit['kind'], 'moved' | 'place'>;

type SingleIdEdit = EditOf<SingleIdKind>;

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

export interface EditWriteSteps extends SpaceAccountIdSteps {
  readonly posts: EditPosts;
  readonly readCell: (cellKey: string) => PromiseLike<ClimateCell | null>;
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

type SendOutcome = 'sent' | 'unaddressed' | 'refused';

function landed(answer: RpcAnswer): SendOutcome {
  if (answer.error === null) return 'sent';
  logFailure(EDIT_NOT_WRITTEN, answer.error.message);
  return 'refused';
}

function unaddressed(reason: string): SendOutcome {
  logFailure(EDIT_NOT_WRITTEN, reason);
  return 'unaddressed';
}

function postEdit(posts: EditPosts, accountId: string, edit: SingleIdEdit): PromiseLike<RpcAnswer> {
  const post = posts[edit.kind] as SingleIdPost<SingleIdKind>;
  return post(accountId, edit);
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

interface MovedPlanting {
  readonly edit: EditOf<'moved'>;
  readonly plantingAccountId: string;
}

async function rememberMovedPlanting(
  steps: EditWriteSteps,
  minted: MintedGarden,
  { edit, plantingAccountId }: MovedPlanting,
): Promise<void> {
  if (plantingAccountIdFor(minted, edit.plantingId) !== null) return;
  await steps.remember(
    edit.spaceId,
    withPlantingAccountIds(minted, { [edit.plantingId]: plantingAccountId }),
  );
}

async function sendMove(
  steps: EditWriteSteps,
  minted: MintedGarden,
  edit: EditOf<'moved'>,
): Promise<SendOutcome> {
  const planting = await plantingAccountIdInAnyLedger(steps, minted, edit.plantingId);
  if (planting === null) return unaddressed(NO_PLANTING_ACCOUNT_ID);
  const container = minted.containers[edit.containerId];
  if (container === undefined) return unaddressed(NO_CONTAINER_ACCOUNT_ID);
  const outcome = landed(await steps.posts.moved(planting, container));
  if (outcome === 'sent')
    await rememberMovedPlanting(steps, minted, { edit, plantingAccountId: planting });
  return outcome;
}

async function sendPlace(
  steps: EditWriteSteps,
  minted: MintedGarden,
  edit: EditOf<'place'>,
): Promise<SendOutcome> {
  const cell = await steps.readCell(
    climateCellKey(edit.location.latitude, edit.location.longitude),
  );
  if (cell === null) return unaddressed(NO_MEASURED_CELL);
  return landed(await steps.posts.place(minted.space, edit.location, cell));
}

type PlantEdit = Extract<SingleIdEdit, { readonly plantingId: string }>;

async function sendAboutAPlant(
  steps: EditWriteSteps,
  minted: MintedGarden,
  edit: PlantEdit,
): Promise<SendOutcome> {
  const planting = await plantingAccountIdInAnyLedger(steps, minted, edit.plantingId);
  if (planting === null && edit.kind === 'gone') return 'sent';
  if (planting === null) return unaddressed(NO_PLANTING_ACCOUNT_ID);
  return landed(await postEdit(steps.posts, planting, edit));
}

type ContainerEdit = Extract<SingleIdEdit, { readonly containerId: string }>;

async function sendAboutAContainer(
  steps: EditWriteSteps,
  minted: MintedGarden,
  edit: ContainerEdit,
): Promise<SendOutcome> {
  const container = minted.containers[edit.containerId];
  if (container === undefined) return unaddressed(NO_CONTAINER_ACCOUNT_ID);
  const outcome = landed(await postEdit(steps.posts, container, edit));
  if (outcome === 'sent' && edit.kind === 'label') await steps.forgetAccountName(edit.containerId);
  return outcome;
}

type SpaceEdit = Exclude<SingleIdEdit, PlantEdit | ContainerEdit>;

async function sendAboutTheSpace(
  steps: EditWriteSteps,
  minted: MintedGarden,
  edit: SpaceEdit,
): Promise<SendOutcome> {
  const outcome = landed(await postEdit(steps.posts, minted.space, edit));
  if (outcome === 'sent' && edit.kind === 'name') await steps.forgetAccountName(edit.spaceId);
  return outcome;
}

async function sendSingleIdEdit(
  steps: EditWriteSteps,
  minted: MintedGarden,
  edit: SingleIdEdit,
): Promise<SendOutcome> {
  if ('plantingId' in edit) return await sendAboutAPlant(steps, minted, edit);
  if ('containerId' in edit) return await sendAboutAContainer(steps, minted, edit);
  return await sendAboutTheSpace(steps, minted, edit);
}

async function sendAddressed(
  steps: EditWriteSteps,
  minted: MintedGarden,
  edit: GardenEdit,
): Promise<SendOutcome> {
  if (edit.kind === 'moved') return await sendMove(steps, minted, edit);
  if (edit.kind === 'place') return await sendPlace(steps, minted, edit);
  return await sendSingleIdEdit(steps, minted, edit);
}

const MINT_UNREACHED = 'unreached';

type SpaceAccountIds = MintedGarden | null | typeof MINT_UNREACHED;

interface EditRun {
  readonly steps: EditWriteSteps;
  readonly request: EditsToWrite;
  readonly accountIdsBySpace: Map<string, SpaceAccountIds>;
}

async function mintOnce(run: EditRun, spaceId: string): Promise<SpaceAccountIds> {
  const space = run.request.spaces.find((one) => one.id === spaceId);
  if (space === undefined) return null;
  try {
    return await mintedForSpace(run.steps, space, run.request.cellKey);
  } catch (thrown) {
    logFailure(EDIT_NOT_WRITTEN, reasonOf(thrown));
    return MINT_UNREACHED;
  }
}

async function accountIdsFor(run: EditRun, spaceId: string): Promise<SpaceAccountIds> {
  const cached = run.accountIdsBySpace.get(spaceId);
  if (cached !== undefined) return cached;
  const minted = await mintOnce(run, spaceId);
  run.accountIdsBySpace.set(spaceId, minted);
  return minted;
}

async function sendOne(run: EditRun, edit: GardenEdit): Promise<SendOutcome> {
  const minted = await accountIdsFor(run, edit.spaceId);
  if (minted === MINT_UNREACHED) return 'refused';
  if (minted === null) return unaddressed(NO_SPACE_ACCOUNT_ID);
  return await sendAddressed(run.steps, minted, edit);
}

export interface PublishedEdits {
  readonly sent: readonly GardenEdit[];
  readonly refused: readonly string[];
}

async function sendOrRefuse(run: EditRun, edit: GardenEdit): Promise<SendOutcome> {
  try {
    return await sendOne(run, edit);
  } catch (thrown) {
    logFailure(EDIT_NOT_WRITTEN, reasonOf(thrown));
    return 'refused';
  }
}

export async function publishEdits(
  steps: EditWriteSteps,
  request: EditsToWrite,
): Promise<PublishedEdits> {
  const run: EditRun = { steps, request, accountIdsBySpace: new Map() };
  const sent: GardenEdit[] = [];
  const refused = new Set<string>();
  for (const edit of request.edits) {
    const outcome = await sendOrRefuse(run, edit);
    if (outcome === 'sent') sent.push(edit);
    else refused.add(edit.spaceId);
  }
  return { sent, refused: [...refused] };
}
