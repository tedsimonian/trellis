import type { MintedGarden } from '@trellis/db/garden-write';
import { storedSpaceIdentityRowSchema } from '@trellis/db/garden-read';
import type { Container, GardenSpace } from '@trellis/domain';

export type SpaceToRecognise = Pick<
  GardenSpace,
  'id' | 'name' | 'exposure' | 'placement' | 'containers'
>;
import { z } from 'zod';

import { accountNameFor, type AccountNames } from '../../model/account-id-ledger';

const accountContainerRowSchema = z.object({
  id: z.string().min(1),
  device_id: z.string().nullable(),
  kind: z.string().min(1),
  label: z.string(),
});

const accountPlantingRowSchema = z.object({
  id: z.string().min(1),
  container_id: z.string().min(1),
  device_id: z.string().nullable(),
});

export type AccountPlantingRow = z.infer<typeof accountPlantingRowSchema>;

const accountSpaceRowSchema = storedSpaceIdentityRowSchema.extend({
  device_id: z.string().nullable(),
  locations: z.object({ id: z.string().min(1), climate_cell_key: z.string().nullable() }),
  containers: z.array(accountContainerRowSchema),
  plantings: z.array(accountPlantingRowSchema).default([]),
});

const accountSpaceRowsSchema = z.array(accountSpaceRowSchema);

type AccountContainerRow = z.infer<typeof accountContainerRowSchema>;

export type AccountSpaceRow = z.infer<typeof accountSpaceRowSchema>;

export type ReadSpacesCall = () => PromiseLike<{
  readonly data: unknown;
  readonly error: { readonly message: string } | null;
}>;

export function accountSpaceRowsFrom(rows: unknown): readonly AccountSpaceRow[] {
  const parsed = accountSpaceRowsSchema.safeParse(rows);
  return parsed.success ? parsed.data : [];
}

/**
 * Reads the account's spaces, and throws when the read fails, so a failed read never passes for
 * an account that holds none.
 */
export async function readAccountSpaces(read: ReadSpacesCall): Promise<readonly AccountSpaceRow[]> {
  const { data, error } = await read();
  if (error !== null) throw new Error(error.message);
  return accountSpaceRowsFrom(data);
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

function unmistakableContainers(rows: readonly AccountContainerRow[]): ReadonlyMap<string, string> {
  return answeringOnce(rows.map((row) => [containerFingerprint(row.kind, row.label), row.id]));
}

function namesTheDeviceGave(row: AccountContainerRow): readonly Pair[] {
  const own: Pair = [row.id, row.id];
  return row.device_id === null ? [own] : [own, [row.device_id, row.id]];
}

function linkedContainers(
  device: readonly Container[],
  rows: readonly AccountContainerRow[],
  names: AccountNames,
): Readonly<Record<string, string>> {
  const exact = answeringOnce(rows.flatMap(namesTheDeviceGave));
  const exactly = device.flatMap((container) => {
    const found = exact.get(container.id);
    return found === undefined ? [] : [[container.id, found] as Pair];
  });
  const claimed = new Set(exactly.map(([, id]) => id));
  const answering = unmistakableContainers(rows.filter((row) => !claimed.has(row.id)));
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

export function rowsExactlyFor(
  space: SpaceToRecognise,
  rows: readonly AccountSpaceRow[],
): readonly AccountSpaceRow[] {
  return rows.filter((row) => row.id === space.id || row.device_id === space.id);
}

function rowsAlikeFor(
  space: SpaceToRecognise,
  cellKey: string,
  rows: readonly AccountSpaceRow[],
  names: AccountNames,
): readonly AccountSpaceRow[] {
  const want = deviceSpaceFingerprint(space, cellKey, names);
  return rows.filter(
    (row) =>
      spaceFingerprint(row.name, row.exposure, row.placement, row.locations.climate_cell_key) ===
      want,
  );
}

export function recogniseSpace(
  space: SpaceToRecognise,
  cellKey: string,
  rows: readonly AccountSpaceRow[],
  names: AccountNames,
): SpaceRecognition {
  const exact = rowsExactlyFor(space, rows);
  const answering = exact.length > 0 ? exact : rowsAlikeFor(space, cellKey, rows, names);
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
  rows: readonly AccountSpaceRow[],
  names: AccountNames,
): MintedGarden | null {
  const found = recogniseSpace(space, cellKey, rows, names);
  return found.kind === 'linked' ? found.minted : null;
}
