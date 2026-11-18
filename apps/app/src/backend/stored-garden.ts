import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  climateCellFrom,
  gardenSpaceFrom,
  storedCellRowSchema,
  storedGreenhouseRowSchema,
  storedProfileRowSchema,
  storedSpaceIdentityRowSchema,
  storedSpaceRowSchema,
  type StoredGreenhouseRow,
  type StoredProfileRow,
  type StoredSpaceRow,
} from '@trellis/db/garden-read';
import type { ClimateCell, GardenSpace, Location, TimeInvestment } from '@trellis/domain';
import { z } from 'zod';

import type { MintedGarden } from '../model/account-id-ledger';
import { reasonOf } from '../model/log';
import { readWasAnswered, type ReadAnswer } from './replies';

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

export type AccountContainerRow = z.infer<typeof accountContainerRowSchema>;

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

export type GardenReadFault =
  'never_delivered' | 'refused' | 'not_ready' | 'unreadable' | 'nothing_there' | 'no_forecast';

export interface GardenRowReads {
  readonly readSpaces: () => PromiseLike<ReadAnswer>;
  readonly readGreenhouses: () => PromiseLike<ReadAnswer>;
  readonly readProfile: () => PromiseLike<ReadAnswer>;
  readonly readCell: (cellKey: string) => PromiseLike<ReadAnswer>;
}

export interface RestoredAccountIds {
  readonly spaceId: string;
  readonly minted: MintedGarden;
}

export interface StoredGarden {
  readonly spaces: readonly GardenSpace[];
  readonly crops: ReadonlyMap<string, CropRecord>;
  readonly accountIds: readonly RestoredAccountIds[];
  readonly place: Pick<Location, 'latitude' | 'longitude' | 'timezone'>;
  readonly investment: TimeInvestment;
  readonly cell: ClimateCell;
}

const storedSpaceRowsSchema = z.array(storedSpaceRowSchema);
const storedGreenhouseRowsSchema = z.array(storedGreenhouseRowSchema);
const storedCellRowsSchema = z.array(storedCellRowSchema);
const storedProfileRowsSchema = z.array(storedProfileRowSchema);

const NO_CELL = 'the place this garden sits in names no climate cell';

const NO_PROFILE = 'this gardener has no profile row, so nothing knows what their week holds';

export class GardenReadFailed extends Error {
  readonly fault: GardenReadFault;

  constructor(fault: GardenReadFault, reason: string) {
    super(reason);
    this.name = 'GardenReadFailed';
    this.fault = fault;
  }
}

export function faultOf(thrown: unknown): {
  readonly fault: GardenReadFault;
  readonly reason: string;
} {
  if (thrown instanceof GardenReadFailed) return { fault: thrown.fault, reason: thrown.message };
  return { fault: 'unreadable', reason: reasonOf(thrown) };
}

const INSUFFICIENT_PRIVILEGE = '42501';

const POSTGREST_REQUEST_REFUSED_PREFIX = 'PGRST1';

const REFUSES_THIS_READ_FOR_GOOD = [INSUFFICIENT_PRIVILEGE, POSTGREST_REQUEST_REFUSED_PREFIX];

/**
 * Reads an answered error as a refusal that will stand, or as a read that may yet succeed. Any other
 * code may clear with no change to the request: a JWT PostgREST found invalid (`PGRST301`), an
 * unknown column (`42703`), or a table its schema cache has not caught up with (`PGRST205`).
 */
function faultOfAnsweredRead(code: string | undefined): GardenReadFault {
  const named = code ?? '';
  return REFUSES_THIS_READ_FOR_GOOD.some((refusal) => named.startsWith(refusal))
    ? 'refused'
    : 'not_ready';
}

async function answered(call: () => PromiseLike<ReadAnswer>): Promise<unknown> {
  const reply = await asked(call);
  if (reply.error === null) return reply.data;
  const fault = readWasAnswered(reply) ? faultOfAnsweredRead(reply.error.code) : 'never_delivered';
  throw new GardenReadFailed(fault, reply.error.message);
}

async function asked(call: () => PromiseLike<ReadAnswer>): Promise<ReadAnswer> {
  try {
    return await call();
  } catch (thrown) {
    throw new GardenReadFailed('never_delivered', faultOf(thrown).reason);
  }
}

function grownCrops(
  spaces: readonly StoredSpaceRow[],
  catalogue: Readonly<Record<string, CropRecord>>,
): ReadonlyMap<string, CropRecord> {
  const grown = new Map<string, CropRecord>();
  for (const space of spaces) {
    for (const planting of space.plantings) {
      const record = catalogue[planting.crops.slug];
      if (record !== undefined) grown.set(planting.crops.slug, record);
    }
  }
  return grown;
}

const PULLED_OUT = 'removed';

function withoutWhatIsGone(space: StoredSpaceRow): StoredSpaceRow {
  const containers = space.containers.filter((row) => row.archived_at === null);
  const live = new Set(containers.map((row) => row.id));
  return {
    ...space,
    containers,
    plantings: space.plantings.filter(
      (row) => row.status !== PULLED_OUT && live.has(row.container_id),
    ),
  };
}

function withKnownCrops(
  space: StoredSpaceRow,
  grown: ReadonlyMap<string, CropRecord>,
): StoredSpaceRow {
  return { ...space, plantings: space.plantings.filter((row) => grown.has(row.crops.slug)) };
}

function byCreation(left: StoredSpaceRow, right: StoredSpaceRow): number {
  return left.created_at < right.created_at ? -1 : Number(left.created_at > right.created_at);
}

function spacesFrom(
  rows: readonly StoredSpaceRow[],
  greenhouses: readonly StoredGreenhouseRow[],
  grown: ReadonlyMap<string, CropRecord>,
): readonly GardenSpace[] {
  const glass = new Map(greenhouses.map((row) => [row.garden_space_id, row]));
  return [...rows]
    .sort(byCreation)
    .map((space) => gardenSpaceFrom(withKnownCrops(space, grown), glass.get(space.id) ?? null));
}

function accountIdsFor(spaces: readonly StoredSpaceRow[]): readonly RestoredAccountIds[] {
  return spaces.map((space) => ({
    spaceId: space.id,
    minted: {
      space: space.id,
      location: space.locations.id,
      containers: Object.fromEntries(space.containers.map((row) => [row.id, row.id])),
      plantings: Object.fromEntries(space.plantings.map((row) => [row.id, row.id])),
    },
  }));
}

function investmentFrom(rows: unknown): TimeInvestment {
  const [profile]: readonly (StoredProfileRow | undefined)[] = storedProfileRowsSchema.parse(rows);
  if (profile === undefined) throw new GardenReadFailed('nothing_there', NO_PROFILE);
  return {
    amount: profile.time_investment_amount,
    unit: profile.time_investment_unit,
    period: profile.time_investment_period,
  };
}

function onlyCell(rows: unknown): ClimateCell {
  const [cell] = storedCellRowsSchema.parse(rows);
  if (cell === undefined) throw new GardenReadFailed('nothing_there', NO_CELL);
  return climateCellFrom(cell);
}

interface AccountRows {
  readonly spaces: readonly StoredSpaceRow[];
  readonly greenhouses: readonly StoredGreenhouseRow[];
  readonly place: StoredGarden['place'];
  readonly investment: TimeInvestment;
  readonly cell: ClimateCell;
}

async function accountRowsFrom(
  reads: GardenRowReads,
  rows: readonly StoredSpaceRow[],
): Promise<AccountRows> {
  const [first] = rows;
  const cellKey = first === undefined ? null : first.locations.climate_cell_key;
  if (first === undefined || cellKey === null) throw new GardenReadFailed('nothing_there', NO_CELL);
  const [greenhouses, profile, cell] = await Promise.all([
    answered(reads.readGreenhouses),
    answered(reads.readProfile),
    answered(() => reads.readCell(cellKey)),
  ]);
  return {
    spaces: rows,
    greenhouses: storedGreenhouseRowsSchema.parse(greenhouses),
    place: {
      latitude: first.locations.latitude,
      longitude: first.locations.longitude,
      timezone: first.locations.timezone,
    },
    investment: investmentFrom(profile),
    cell: onlyCell(cell),
  };
}

function storedGardenFrom(
  account: AccountRows,
  catalogue: Readonly<Record<string, CropRecord>>,
): StoredGarden {
  const spaceRows = account.spaces.map(withoutWhatIsGone);
  const crops = grownCrops(spaceRows, catalogue);
  return {
    spaces: spacesFrom(spaceRows, account.greenhouses, crops),
    crops,
    accountIds: accountIdsFor(spaceRows),
    place: account.place,
    investment: account.investment,
    cell: account.cell,
  };
}

/**
 * Reads back the garden the account stores, keeping only the plants whose crop the catalogue
 * holds. Answers null when the account holds no space. A failed read throws a
 * {@link GardenReadFailed} that names its fault; rows that do not parse throw as they are.
 */
export async function readStoredGarden(
  reads: GardenRowReads,
  catalogue: Readonly<Record<string, CropRecord>>,
): Promise<StoredGarden | null> {
  const rows = await answered(reads.readSpaces);
  const spaceRows = storedSpaceRowsSchema.parse(rows);
  if (spaceRows.length === 0) return null;
  return storedGardenFrom(await accountRowsFrom(reads, spaceRows), catalogue);
}
