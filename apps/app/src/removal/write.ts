import type { MintedGarden } from '@trellis/db/garden';
import type { GardenSpace } from '@trellis/domain';

import { plantingIdentityFor } from '../model/identities';
import { mintedForSpace, type SpaceIdentitySteps } from '../garden/space-identity';
import type { SignOutOutcome } from '../account/sign-out';

import { SIGN_IN_STAYED } from './copy';
import { isTheOnlySpace } from '../model/containers';
import type { Removal } from '../model/what-goes';

export interface RemovalCallAnswer {
  readonly error: { readonly message: string } | null;
}

export type PurgeAccountCall = () => PromiseLike<RemovalCallAnswer>;

export type DeleteIdentityCall = () => PromiseLike<RemovalCallAnswer>;

export type ArchiveSpaceCall = (space: string) => PromiseLike<RemovalCallAnswer>;

export type ArchiveContainerCall = (
  container: string,
  on: string,
) => PromiseLike<RemovalCallAnswer>;

export type RemovePlantingCall = (planting: string, on: string) => PromiseLike<RemovalCallAnswer>;

export type EndSessionCall = () => PromiseLike<SignOutOutcome>;

export type LeaveNoteCall = (sentence: string) => void;

export interface RemovalSteps extends SpaceIdentitySteps {
  readonly purgeAccount: PurgeAccountCall;
  readonly deleteIdentity: DeleteIdentityCall;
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

const UNKNOWN_REASON = 'The account answered with something I do not recognise.';

const HANDSET_NOTE_NOT_SAID =
  'The sign-out had a note about this handset, and the sign-in identity was said instead.';

const THE_BED_IS_NOT_NAMED =
  'The account holds no bed I can name for that space, so nothing was taken out.';

const THE_THING_IN_THE_BED_IS_NOT_NAMED =
  'The account names that bed and not the thing being taken out of it, so nothing was taken out.';

const THE_LAST_BED_STAYS =
  'That is the only garden space this handset holds, so nothing was taken out.';

export interface RemovalGarden {
  readonly spaces: readonly GardenSpace[];
  readonly cellKey: string;
}

type OneThing = Exclude<Removal, { readonly kind: 'account' }>;

// `@supabase/supabase-js` resolves to `{ error }` where the database refuses and rejects where it cannot be reached at all.
async function answered(call: () => PromiseLike<RemovalCallAnswer>): Promise<RemovalOutcome> {
  try {
    const { error } = await call();
    if (error === null) return { kind: 'removed', unfinished: [] };
    return { kind: 'failed', reason: error.message };
  } catch (error: unknown) {
    return {
      kind: 'failed',
      reason: error instanceof Error ? error.message : UNKNOWN_REASON,
    };
  }
}

function reasonOf(error: unknown): string {
  return error instanceof Error ? error.message : UNKNOWN_REASON;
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

// `supabase.auth.signOut` tells its subscribers before it resolves, so the sign-in screen has already mounted and read the note by the time the call returns.
async function deleteAccount(steps: RemovalSteps): Promise<RemovalOutcome> {
  const purged = await answered(steps.purgeAccount);
  if (purged.kind === 'failed') return purged;

  const identity = await answered(steps.deleteIdentity);
  if (identity.kind === 'failed') steps.leaveNote(SIGN_IN_STAYED);

  const handset = await handOverTheDeparture(steps, identity.kind === 'failed');
  if (identity.kind === 'failed') {
    return { kind: 'removed', unfinished: [identity.reason, ...handset] };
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
  return plantingIdentityFor(minted, removal.plantingId);
}

function removalCall(
  steps: RemovalSteps,
  removal: OneThing,
  id: string,
  on: string,
): () => PromiseLike<RemovalCallAnswer> {
  if (removal.kind === 'space') return () => steps.archiveSpace(id);
  if (removal.kind === 'container') return () => steps.archiveContainer(id, on);
  return () => steps.removePlanting(id, on);
}

function theLastBedStays(removal: OneThing, garden: RemovalGarden): boolean {
  return removal.kind === 'space' && isTheOnlySpace(garden.spaces);
}

// `archive_garden_space`, `archive_container` and `remove_planting` declare their identifier as a Postgres `uuid`, so anything else is refused at the cast as `22P02 invalid input syntax for type uuid` before the ownership check inside runs.
async function takeOneThingOut(
  steps: RemovalSteps,
  removal: OneThing,
  garden: RemovalGarden,
  on: string,
): Promise<RemovalOutcome> {
  if (theLastBedStays(removal, garden)) {
    return { kind: 'failed', reason: THE_LAST_BED_STAYS };
  }
  const minted = await namedSpace(steps, garden, removal.spaceId);
  if (minted === null) return { kind: 'failed', reason: THE_BED_IS_NOT_NAMED };
  const id = accountIdentifierFor(minted, removal);
  if (id === null) return { kind: 'failed', reason: THE_THING_IN_THE_BED_IS_NOT_NAMED };
  return await answered(removalCall(steps, removal, id, on));
}

export async function performRemoval(
  steps: RemovalSteps,
  removal: Removal,
  garden: RemovalGarden,
  on: string,
): Promise<RemovalOutcome> {
  if (removal.kind === 'account') return await deleteAccount(steps);
  return await guarded(() => takeOneThingOut(steps, removal, garden, on));
}
