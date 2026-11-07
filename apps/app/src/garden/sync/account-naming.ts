import type { MintedGarden } from '@trellis/db/garden-write';
import type { Planting } from '@trellis/domain';

import {
  mintedFor,
  placeFor,
  NO_ACCOUNT_NAMES,
  type AccountNames,
  type GardenIdentities,
} from '../../model/identities';
import {
  deviceSpaceFingerprint,
  heldExactly,
  recogniseSpace,
  type HeldPlanting,
  type HeldSpace,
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
  readonly plantings: readonly HeldPlanting[];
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
  identities: GardenIdentities,
): readonly OwedPlanting<P>[] {
  const named = namedPlantings(identities);
  return spaces.flatMap((space) => {
    const minted = mintedFor(identities, space.id);
    if (minted === null) return [];
    return space.plantings
      .filter((planting) => !named.has(planting.id))
      .map((planting) => ({ spaceId: space.id, minted, planting }));
  });
}

function namedPlantings(identities: GardenIdentities): ReadonlySet<string> {
  return new Set(
    Object.values(identities).flatMap((minted) => Object.keys(minted.plantings ?? {})),
  );
}

export function claimedPlantings(identities: GardenIdentities): ReadonlySet<string> {
  return new Set(
    Object.values(identities).flatMap((minted) => Object.values(minted.plantings ?? {})),
  );
}

function heldPlantingsOf(
  minted: MintedGarden,
  held: readonly AccountSpace[],
): readonly HeldPlanting[] | null {
  return held.find((space) => space.id === minted.space)?.plantings ?? null;
}

function writtenBy(planting: PlantingToName): (row: HeldPlanting) => boolean {
  return (row) => row.device_id === planting.id || row.id === planting.id;
}

function unnamedIn(
  container: string,
  claimed: ReadonlySet<string>,
): (row: HeldPlanting) => boolean {
  return (row) => row.device_id === null && row.container_id === container && !claimed.has(row.id);
}

function namingAmong(
  rows: readonly HeldPlanting[],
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
  held: readonly AccountSpace[],
  claimed: ReadonlySet<string>,
): PlantingNaming {
  const container = minted.containers[planting.container_id];
  const rows = heldPlantingsOf(minted, held);
  if (container === undefined || rows === null) return UNNAMEABLE;
  return namingAmong(rows, planting, container, claimed);
}

export function nameablePlantings(
  spaces: readonly SpaceOfPlantings<PlantingToName>[],
  identities: GardenIdentities,
  held: readonly AccountSpace[],
  cellKey: string | null,
): ReadonlySet<string> {
  if (cellKey === null) return new Set();
  const claimed = claimedPlantings(identities);
  return new Set(
    owedPlantings(spaces, identities)
      .filter((owed) => namingFor(owed.minted, owed.planting, held, claimed).kind !== 'unnameable')
      .map((owed) => owed.planting.id),
  );
}

export function outstandingSpaces<S extends SpaceToRecognise>(
  spaces: readonly S[],
  identities: GardenIdentities,
): readonly S[] {
  return spaces.filter((space) => mintedFor(identities, space.id) === null);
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
  held: readonly HeldSpace[],
  identities: GardenIdentities,
): readonly HeldSpace[] {
  const known = new Set(Object.values(identities).map((minted) => minted.space));
  return held.filter((row) => !known.has(row.id));
}

export interface CatchUpPlan<S extends SpaceToRecognise> {
  readonly names: AccountNames;
  readonly cellKey: string;
  readonly tryable: readonly S[];
  readonly pool: readonly HeldSpace[];
  readonly alike: readonly string[];
  readonly place: string | null;
}

export function catchUpPlan<S extends SpaceToRecognise>(
  outstanding: readonly S[],
  identities: GardenIdentities,
  held: readonly HeldSpace[],
  cellKey: string,
  names: AccountNames = NO_ACCOUNT_NAMES,
): CatchUpPlan<S> {
  const counted = fingerprintCounts(outstanding, cellKey, names);
  const pool = unclaimedRows(held, identities);
  const alone = (space: S): boolean =>
    heldExactly(space, pool).length > 0 ||
    counted.get(deviceSpaceFingerprint(space, cellKey, names)) === 1;
  return {
    tryable: outstanding.filter(alone),
    pool,
    alike: outstanding.filter((space) => !alone(space)).map((space) => space.id),
    place: placeFor(identities),
    names,
    cellKey,
  };
}

export function spaceNamingFor<S extends SpaceToRecognise>(
  space: S,
  plan: CatchUpPlan<S>,
): SpaceRecognition {
  return recogniseSpace(space, plan.cellKey, plan.pool, plan.names);
}

export function nameableSpaces(
  spaces: readonly SpaceToRecognise[],
  identities: GardenIdentities,
  held: readonly HeldSpace[],
  names: AccountNames,
  cellKey: string | null,
): ReadonlySet<string> {
  if (cellKey === null) return new Set();
  const plan = catchUpPlan(outstandingSpaces(spaces, identities), identities, held, cellKey, names);
  return new Set(
    plan.tryable
      .filter((space) => spaceNamingFor(space, plan).kind !== 'alike')
      .map((space) => space.id),
  );
}
