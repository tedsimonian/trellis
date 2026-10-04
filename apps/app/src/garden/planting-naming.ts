import type { MintedGarden } from '@trellis/db/garden';
import type { Planting } from '@trellis/domain';

import { mintedFor, plantingIdentityFor, type GardenIdentities } from '../model/identities';
import type { HeldPlanting } from './link-space';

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
  return spaces.flatMap((space) => {
    const minted = mintedFor(identities, space.id);
    if (minted === null) return [];
    return space.plantings
      .filter((planting) => plantingIdentityFor(minted, planting.id) === null)
      .map((planting) => ({ spaceId: space.id, minted, planting }));
  });
}

export function claimedPlantings(identities: GardenIdentities): ReadonlySet<string> {
  return new Set(
    Object.values(identities).flatMap((minted) => Object.values(minted.plantings ?? {})),
  );
}

function heldPlantingsOf(
  minted: MintedGarden,
  held: readonly AccountSpace[],
): readonly HeldPlanting[] {
  return held.find((space) => space.id === minted.space)?.plantings ?? [];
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

export function namingFor(
  minted: MintedGarden,
  planting: PlantingToName,
  held: readonly AccountSpace[],
  claimed: ReadonlySet<string>,
): PlantingNaming {
  const container = minted.containers[planting.container_id];
  if (container === undefined) return UNNAMEABLE;
  const rows = heldPlantingsOf(minted, held);
  const written = rows.find(writtenBy(planting));
  if (written !== undefined) return { kind: 'linked', id: written.id };
  return rows.some(unnamedIn(container, claimed)) ? UNNAMEABLE : ABSENT;
}

export function nameablePlantings(
  spaces: readonly SpaceOfPlantings<PlantingToName>[],
  identities: GardenIdentities,
  held: readonly AccountSpace[],
): ReadonlySet<string> {
  const claimed = claimedPlantings(identities);
  return new Set(
    owedPlantings(spaces, identities)
      .filter((owed) => namingFor(owed.minted, owed.planting, held, claimed).kind !== 'unnameable')
      .map((owed) => owed.planting.id),
  );
}
