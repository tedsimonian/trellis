import type { MintedGarden } from '@trellis/db/garden-write';
import type { GardenSpace } from '@trellis/domain';

import { reasonOf } from '../crash/log';
import { plantingAccountIdFor } from '../model/account-id-ledger';
import { mintedForSpace, type SpaceAccountIdSteps } from '../garden/writes/space-account-ids';
import type { EndSessionCall, SignOutOutcome } from '../account/sign-out';

import { signInStayed } from './copy';
import type { Removal } from '../model/what-goes';

export interface RemovalCallAnswer {
  readonly error: { readonly message: string } | null;
}

export type PurgeAccountCall = () => PromiseLike<RemovalCallAnswer>;

export type DeleteSignInIdentityCall = () => PromiseLike<RemovalCallAnswer>;

export type ArchiveSpaceCall = (space: string) => PromiseLike<RemovalCallAnswer>;

export type ArchiveContainerCall = (
  container: string,
  on: string,
) => PromiseLike<RemovalCallAnswer>;

export type RemovePlantingCall = (planting: string, on: string) => PromiseLike<RemovalCallAnswer>;

export type LeaveNoteCall = (sentence: string) => void;

export interface RemovalSteps extends SpaceAccountIdSteps {
  readonly purgeAccount: PurgeAccountCall;
  readonly deleteSignInIdentity: DeleteSignInIdentityCall;
  readonly archiveSpace: ArchiveSpaceCall;
  readonly archiveContainer: ArchiveContainerCall;
  readonly removePlanting: RemovePlantingCall;
  readonly leaveNote: LeaveNoteCall;
  readonly endSession: EndSessionCall;
}

export type RemovalOutcome =
  | {
      readonly kind: 'removed';
      readonly unfinished: readonly string[];
    }
  | { readonly kind: 'failed'; readonly reason: string };

const HANDSET_NOTE_NOT_SAID =
  'The sign-out had a note about this handset, and the sign-in identity was said instead.';

const THE_BED_IS_NOT_NAMED =
  'The account holds no bed I can name for that space, so nothing was taken out.';

const THE_THING_IN_THE_BED_IS_NOT_NAMED =
  'The account names that bed and not the thing being taken out of it, so nothing was taken out.';

export interface RemovalGarden {
  readonly spaces: readonly GardenSpace[];
  readonly cellKey: string;
}

export interface RemovalRequest {
  readonly steps: RemovalSteps;
  readonly removal: Removal;
  readonly garden: RemovalGarden;
  readonly on: string;
  readonly provider: string;
}

type OneThing = Exclude<Removal, { readonly kind: 'account' }>;

type OneThingRequest = Omit<RemovalRequest, 'removal' | 'provider'> & {
  readonly removal: OneThing;
};

async function answered(call: () => PromiseLike<RemovalCallAnswer>): Promise<RemovalOutcome> {
  try {
    const { error } = await call();
    if (error === null) return { kind: 'removed', unfinished: [] };
    return { kind: 'failed', reason: error.message };
  } catch (error: unknown) {
    return { kind: 'failed', reason: reasonOf(error) };
  }
}

function reasonsFrom(signedOut: SignOutOutcome, aNoteIsWaiting: boolean): readonly string[] {
  if (signedOut.kind === 'failed') return [signedOut.message];
  if (signedOut.note !== null && aNoteIsWaiting) return [HANDSET_NOTE_NOT_SAID];
  return [];
}

async function handOverTheDeparture(
  steps: RemovalSteps,
  aNoteIsWaiting: boolean,
): Promise<readonly string[]> {
  try {
    return reasonsFrom(await steps.endSession(), aNoteIsWaiting);
  } catch (error: unknown) {
    return [reasonOf(error)];
  }
}

async function deleteAccount(steps: RemovalSteps, provider: string): Promise<RemovalOutcome> {
  const purged = await answered(steps.purgeAccount);
  if (purged.kind === 'failed') return purged;

  const signInIdentity = await answered(steps.deleteSignInIdentity);
  if (signInIdentity.kind === 'failed') steps.leaveNote(signInStayed(provider));

  const handset = await handOverTheDeparture(steps, signInIdentity.kind === 'failed');
  if (signInIdentity.kind === 'failed') {
    return { kind: 'removed', unfinished: [signInIdentity.reason, ...handset] };
  }
  return { kind: 'removed', unfinished: handset };
}

async function guarded(act: () => Promise<RemovalOutcome>): Promise<RemovalOutcome> {
  try {
    return await act();
  } catch (error: unknown) {
    return { kind: 'failed', reason: reasonOf(error) };
  }
}

async function namedSpace(
  steps: RemovalSteps,
  garden: RemovalGarden,
  spaceId: string,
): Promise<MintedGarden | null> {
  const space = garden.spaces.find((one) => one.id === spaceId);
  if (space === undefined) return null;
  return await mintedForSpace(steps, space, garden.cellKey);
}

function accountIdentifierFor(minted: MintedGarden, removal: OneThing): string | null {
  if (removal.kind === 'space') return minted.space;
  if (removal.kind === 'container') return minted.containers[removal.containerId] ?? null;
  return plantingAccountIdFor(minted, removal.plantingId);
}

function removalCall(
  { steps, removal, on }: OneThingRequest,
  id: string,
): () => PromiseLike<RemovalCallAnswer> {
  if (removal.kind === 'space') return () => steps.archiveSpace(id);
  if (removal.kind === 'container') return () => steps.archiveContainer(id, on);
  return () => steps.removePlanting(id, on);
}

async function takeOneThingOut(request: OneThingRequest): Promise<RemovalOutcome> {
  const { steps, removal, garden } = request;
  const minted = await namedSpace(steps, garden, removal.spaceId);
  if (minted === null) return { kind: 'failed', reason: THE_BED_IS_NOT_NAMED };
  const id = accountIdentifierFor(minted, removal);
  if (id === null) return { kind: 'failed', reason: THE_THING_IN_THE_BED_IS_NOT_NAMED };
  return await answered(removalCall(request, id));
}

export async function performRemoval({
  steps,
  removal,
  garden,
  on,
  provider,
}: RemovalRequest): Promise<RemovalOutcome> {
  if (removal.kind === 'account') return await deleteAccount(steps, provider);
  return await guarded(() => takeOneThingOut({ steps, removal, garden, on }));
}
