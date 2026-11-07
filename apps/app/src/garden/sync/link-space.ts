import type { MintedGarden } from '@trellis/db/garden-write';
import { storedSpaceIdentityRowSchema } from '@trellis/db/garden-read';
import type { Container, GardenSpace } from '@trellis/domain';

export type SpaceToRecognise = Pick<
  GardenSpace,
  'id' | 'name' | 'exposure' | 'placement' | 'containers'
>;
import { z } from 'zod';

import { accountNameFor, type AccountNames } from '../../model/identities';

const heldContainerSchema = z.object({
  id: z.string().min(1),
  device_id: z.string().nullable(),
  kind: z.string().min(1),
  label: z.string(),
});

const heldPlantingSchema = z.object({
  id: z.string().min(1),
  container_id: z.string().min(1),
  device_id: z.string().nullable(),
});

export type HeldPlanting = z.infer<typeof heldPlantingSchema>;

const heldSpaceSchema = storedSpaceIdentityRowSchema.extend({
  device_id: z.string().nullable(),
  // PostgREST hands a to-one embed over as an object rather than as an array.
  // https://docs.postgrest.org/en/v12/references/api/resource_embedding.html
  locations: z.object({ id: z.string().min(1), climate_cell_key: z.string().nullable() }),
  containers: z.array(heldContainerSchema),
  plantings: z.array(heldPlantingSchema).default([]),
});

const heldSpacesSchema = z.array(heldSpaceSchema);

type HeldContainer = z.infer<typeof heldContainerSchema>;

export type HeldSpace = z.infer<typeof heldSpaceSchema>;

export function heldSpacesFrom(rows: unknown): readonly HeldSpace[] {
  const parsed = heldSpacesSchema.safeParse(rows);
  return parsed.success ? parsed.data : [];
}

const FIELD_SEPARATOR = '\u0000';

function spaceFingerprint(
  name: string,
  exposure: string,
  placement: string,
  cellKey: string | null,
): string {
  return [name, exposure, placement, cellKey ?? ''].join(FIELD_SEPARATOR);
}

function containerFingerprint(kind: string, label: string): string {
  return [kind, label].join(FIELD_SEPARATOR);
}

type Pair = readonly [string, string];

function answeringOnce(pairs: readonly Pair[]): ReadonlyMap<string, string> {
  const seen = new Map<string, string | null>();
  for (const [name, id] of pairs) seen.set(name, seen.has(name) ? null : id);
  return new Map([...seen].flatMap(([name, id]) => (id === null ? [] : [[name, id] as Pair])));
}

function unmistakableContainers(held: readonly HeldContainer[]): ReadonlyMap<string, string> {
  return answeringOnce(held.map((row) => [containerFingerprint(row.kind, row.label), row.id]));
}

function namesTheDeviceGave(row: HeldContainer): readonly Pair[] {
  const own: Pair = [row.id, row.id];
  return row.device_id === null ? [own] : [own, [row.device_id, row.id]];
}

function linkedContainers(
  device: readonly Container[],
  held: readonly HeldContainer[],
  names: AccountNames,
): Readonly<Record<string, string>> {
  const exact = answeringOnce(held.flatMap(namesTheDeviceGave));
  const exactly = device.flatMap((container) => {
    const found = exact.get(container.id);
    return found === undefined ? [] : [[container.id, found] as Pair];
  });
  const claimed = new Set(exactly.map(([, id]) => id));
  const answering = unmistakableContainers(held.filter((row) => !claimed.has(row.id)));
  const described = device.flatMap((container) => {
    if (exact.has(container.id)) return [];
    const label = accountNameFor(names, container.id, container.label);
    const found = answering.get(containerFingerprint(container.kind, label));
    return found === undefined ? [] : [[container.id, found] as Pair];
  });
  return Object.fromEntries([...exactly, ...described]);
}

export function deviceSpaceFingerprint(
  space: SpaceToRecognise,
  cellKey: string,
  names: AccountNames,
): string {
  return spaceFingerprint(
    accountNameFor(names, space.id, space.name),
    space.exposure,
    space.placement,
    cellKey,
  );
}

export type SpaceRecognition =
  | { readonly kind: 'linked'; readonly minted: MintedGarden }
  | { readonly kind: 'absent' }
  | { readonly kind: 'alike' };

const ABSENT: SpaceRecognition = { kind: 'absent' };
const ALIKE: SpaceRecognition = { kind: 'alike' };

export function heldExactly(
  space: SpaceToRecognise,
  held: readonly HeldSpace[],
): readonly HeldSpace[] {
  return held.filter((row) => row.id === space.id || row.device_id === space.id);
}

function heldAlike(
  space: SpaceToRecognise,
  cellKey: string,
  held: readonly HeldSpace[],
  names: AccountNames,
): readonly HeldSpace[] {
  const want = deviceSpaceFingerprint(space, cellKey, names);
  return held.filter(
    (row) =>
      spaceFingerprint(row.name, row.exposure, row.placement, row.locations.climate_cell_key) ===
      want,
  );
}

export function recogniseSpace(
  space: SpaceToRecognise,
  cellKey: string,
  held: readonly HeldSpace[],
  names: AccountNames,
): SpaceRecognition {
  const exact = heldExactly(space, held);
  const answering = exact.length > 0 ? exact : heldAlike(space, cellKey, held, names);
  const [only] = answering;
  if (only === undefined) return ABSENT;
  if (answering.length > 1) return ALIKE;
  return {
    kind: 'linked',
    minted: {
      space: only.id,
      location: only.locations.id,
      containers: linkedContainers(space.containers, only.containers, names),
    },
  };
}

export function linkSpace(
  space: SpaceToRecognise,
  cellKey: string,
  held: readonly HeldSpace[],
  names: AccountNames,
): MintedGarden | null {
  const found = recogniseSpace(space, cellKey, held, names);
  return found.kind === 'linked' ? found.minted : null;
}
