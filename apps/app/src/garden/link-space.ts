import { heldSpaceIdentitySchema, type MintedGarden } from '@trellis/db/garden';
import type { Container, GardenSpace } from '@trellis/domain';
import { z } from 'zod';

import { accountNameFor, type AccountNames } from '../model/identities';

const heldContainerSchema = z.object({
  id: z.string().min(1),
  kind: z.string().min(1),
  label: z.string(),
  depth_cm: z.number(),
  quantity: z.number(),
});

const heldSpaceSchema = heldSpaceIdentitySchema.extend({
  // PostgREST hands a to-one embed over as an object rather than as an array.
  // https://docs.postgrest.org/en/v12/references/api/resource_embedding.html
  locations: z.object({ id: z.string().min(1), climate_cell_key: z.string().nullable() }),
  containers: z.array(heldContainerSchema),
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

// `containers.depth_cm` is a Postgres `real`, so a figure comes back near rather than equal to
// the one written.
const DEPTH_DECIMALS = 1;

function containerFingerprint(
  kind: string,
  label: string,
  depthCm: number,
  quantity: number,
): string {
  return [kind, label, depthCm.toFixed(DEPTH_DECIMALS), String(quantity)].join(FIELD_SEPARATOR);
}

function unmistakableContainers(held: readonly HeldContainer[]): ReadonlyMap<string, string> {
  const seen = new Map<string, string | null>();
  for (const row of held) {
    const print = containerFingerprint(row.kind, row.label, row.depth_cm, row.quantity);
    seen.set(print, seen.has(print) ? null : row.id);
  }
  return new Map(
    [...seen].flatMap(([print, id]) => (id === null ? [] : [[print, id] as [string, string]])),
  );
}

function linkedContainers(
  device: readonly Container[],
  held: readonly HeldContainer[],
  names: AccountNames,
): Readonly<Record<string, string>> {
  const answering = unmistakableContainers(held);
  return Object.fromEntries(
    device.flatMap((container) => {
      const label = accountNameFor(names, container.id, container.label);
      const found = answering.get(
        containerFingerprint(container.kind, label, container.depth_cm, container.quantity),
      );
      return found === undefined ? [] : [[container.id, found] as [string, string]];
    }),
  );
}

export function deviceSpaceFingerprint(
  space: GardenSpace,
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

export function recogniseSpace(
  space: GardenSpace,
  cellKey: string,
  held: readonly HeldSpace[],
  names: AccountNames,
): SpaceRecognition {
  const want = deviceSpaceFingerprint(space, cellKey, names);
  const answering = held.filter(
    (row) =>
      spaceFingerprint(row.name, row.exposure, row.placement, row.locations.climate_cell_key) ===
      want,
  );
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
  space: GardenSpace,
  cellKey: string,
  held: readonly HeldSpace[],
  names: AccountNames,
): MintedGarden | null {
  const found = recogniseSpace(space, cellKey, held, names);
  return found.kind === 'linked' ? found.minted : null;
}
