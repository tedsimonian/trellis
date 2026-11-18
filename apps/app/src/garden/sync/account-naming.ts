import type { MintedGarden } from '@trellis/db/garden-write';
import type { Planting } from '@trellis/domain';

import {
  mintedFor,
  placeFor,
  type AccountNames,
  type AccountIds,
} from '../../model/account-id-ledger';
import {
  deviceSpaceFingerprint,
  rowsExactlyFor,
  recogniseSpace,
  type AccountPlantingRow,
  type AccountSpaceRow,
  type SpaceRecognition,
  type SpaceToRecognise,
} from './link-space';

export type PlantingToName = Pick<Planting, 'id' | 'container_id'>;

export interface SpaceOfPlantings<P extends PlantingToName> {
  readonly id: string;
  readonly plantings: readonly P[];
}

export interface AccountSpace {
  readonly id: string;
  readonly plantings: readonly AccountPlantingRow[];
}

export interface AccountView {
  readonly accountIds: AccountIds;
  readonly accountRows: readonly AccountSpaceRow[];
  readonly names: AccountNames;
  readonly cellKey: string | null;
}

export interface MeasuredAccountView extends AccountView {
  readonly cellKey: string;
}

export interface OwedPlanting<P extends PlantingToName = Planting> {
  readonly spaceId: string;
  readonly minted: MintedGarden;
  readonly planting: P;
}

export type PlantingNaming =
  | { readonly kind: 'linked'; readonly id: string }
  | { readonly kind: 'absent' }
  | { readonly kind: 'unnameable' };

const ABSENT: PlantingNaming = { kind: 'absent' };

const UNNAMEABLE: PlantingNaming = { kind: 'unnameable' };

export function owedPlantings<P extends PlantingToName>(
  spaces: readonly SpaceOfPlantings<P>[],
  accountIds: AccountIds,
): readonly OwedPlanting<P>[] {
  const named = namedPlantings(accountIds);
  return spaces.flatMap((space) => {
    const minted = mintedFor(accountIds, space.id);
    if (minted === null) return [];
    return space.plantings
      .filter((planting) => !named.has(planting.id))
      .map((planting) => ({ spaceId: space.id, minted, planting }));
  });
}

function namedPlantings(accountIds: AccountIds): ReadonlySet<string> {
  return new Set(
    Object.values(accountIds).flatMap((minted) => Object.keys(minted.plantings ?? {})),
  );
}

export function claimedPlantings(accountIds: AccountIds): ReadonlySet<string> {
  return new Set(
    Object.values(accountIds).flatMap((minted) => Object.values(minted.plantings ?? {})),
  );
}

function accountPlantingsOf(
  minted: MintedGarden,
  accountSpaces: readonly AccountSpace[],
): readonly AccountPlantingRow[] | null {
  return accountSpaces.find((space) => space.id === minted.space)?.plantings ?? null;
}

function writtenBy(planting: PlantingToName): (row: AccountPlantingRow) => boolean {
  return (row) => row.device_id === planting.id || row.id === planting.id;
}

function unnamedIn(
  container: string,
  claimed: ReadonlySet<string>,
): (row: AccountPlantingRow) => boolean {
  return (row) => row.device_id === null && row.container_id === container && !claimed.has(row.id);
}

function namingAmong(
  rows: readonly AccountPlantingRow[],
  planting: PlantingToName,
  container: string,
  claimed: ReadonlySet<string>,
): PlantingNaming {
  const written = rows.find(writtenBy(planting));
  if (written !== undefined) return { kind: 'linked', id: written.id };
  return rows.some(unnamedIn(container, claimed)) ? UNNAMEABLE : ABSENT;
}

export function namingFor(
  minted: MintedGarden,
  planting: PlantingToName,
  accountSpaces: readonly AccountSpace[],
  claimed: ReadonlySet<string>,
): PlantingNaming {
  const container = minted.containers[planting.container_id];
  const rows = accountPlantingsOf(minted, accountSpaces);
  if (container === undefined || rows === null) return UNNAMEABLE;
  return namingAmong(rows, planting, container, claimed);
}

export function nameablePlantings(
  spaces: readonly SpaceOfPlantings<PlantingToName>[],
  account: AccountView,
): ReadonlySet<string> {
  if (account.cellKey === null) return new Set();
  const { accountIds, accountRows } = account;
  const claimed = claimedPlantings(accountIds);
  return new Set(
    owedPlantings(spaces, accountIds)
      .filter(
        (owed) => namingFor(owed.minted, owed.planting, accountRows, claimed).kind !== 'unnameable',
      )
      .map((owed) => owed.planting.id),
  );
}

export function outstandingSpaces<S extends SpaceToRecognise>(
  spaces: readonly S[],
  accountIds: AccountIds,
): readonly S[] {
  return spaces.filter((space) => mintedFor(accountIds, space.id) === null);
}

function fingerprintCounts(
  spaces: readonly SpaceToRecognise[],
  cellKey: string,
  names: AccountNames,
): ReadonlyMap<string, number> {
  const counted = new Map<string, number>();
  for (const space of spaces) {
    const print = deviceSpaceFingerprint(space, cellKey, names);
    counted.set(print, (counted.get(print) ?? 0) + 1);
  }
  return counted;
}

function unclaimedRows(
  accountRows: readonly AccountSpaceRow[],
  accountIds: AccountIds,
): readonly AccountSpaceRow[] {
  const known = new Set(Object.values(accountIds).map((minted) => minted.space));
  return accountRows.filter((row) => !known.has(row.id));
}

export interface CatchUpBatch<S extends SpaceToRecognise> {
  readonly names: AccountNames;
  readonly cellKey: string;
  readonly tryable: readonly S[];
  readonly pool: readonly AccountSpaceRow[];
  readonly alike: readonly string[];
  readonly place: string | null;
}

export function catchUpBatch<S extends SpaceToRecognise>(
  outstanding: readonly S[],
  account: MeasuredAccountView,
): CatchUpBatch<S> {
  const { accountIds, names, cellKey } = account;
  const counted = fingerprintCounts(outstanding, cellKey, names);
  const pool = unclaimedRows(account.accountRows, accountIds);
  const alone = (space: S): boolean =>
    rowsExactlyFor(space, pool).length > 0 ||
    counted.get(deviceSpaceFingerprint(space, cellKey, names)) === 1;
  return {
    tryable: outstanding.filter(alone),
    pool,
    alike: outstanding.filter((space) => !alone(space)).map((space) => space.id),
    place: placeFor(accountIds),
    names,
    cellKey,
  };
}

export function spaceNamingFor<S extends SpaceToRecognise>(
  space: S,
  batch: CatchUpBatch<S>,
): SpaceRecognition {
  return recogniseSpace(space, batch.cellKey, batch.pool, batch.names);
}

export function nameableSpaces(
  spaces: readonly SpaceToRecognise[],
  account: AccountView,
): ReadonlySet<string> {
  const { cellKey } = account;
  if (cellKey === null) return new Set();
  const batch = catchUpBatch(outstandingSpaces(spaces, account.accountIds), {
    ...account,
    cellKey,
  });
  return new Set(
    batch.tryable
      .filter((space) => spaceNamingFor(space, batch).kind !== 'alike')
      .map((space) => space.id),
  );
}
