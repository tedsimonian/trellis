import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  climateCellFrom,
  gardenSpaceFrom,
  storedCellRowSchema,
  storedGreenhouseRowSchema,
  storedProfileRowSchema,
  type StoredProfileRow,
  storedSpaceRowSchema,
  type StoredGreenhouseRow,
  type StoredSpaceRow,
} from '@trellis/db/garden-read';
import type { MintedGarden } from '@trellis/db/garden-write';
import type { ClimateCell, Forecast, GardenSpace, TimeInvestment } from '@trellis/domain';
import { z } from 'zod';

import { deviceDateOf } from '../../model/calendar';
import type { WireSeededSeason } from '../../model/wire-season';
import { readWasAnswered } from '../../account/unit-preferences';
import { plannedSeason, type PlaceRequest } from '../../season/season-for';
import { wireOf } from '../../season/wire';

import type { GardenReadFault } from './read-failure';

export interface ReadAnswer {
  readonly data: unknown;
  readonly error: { readonly message: string; readonly code?: string } | null;
  readonly status: number;
}

export interface GardenReadSteps {
  readonly readSpaces: () => PromiseLike<ReadAnswer>;
  readonly readGreenhouses: () => PromiseLike<ReadAnswer>;
  readonly readProfile: () => PromiseLike<ReadAnswer>;
  readonly readCell: (cellKey: string) => PromiseLike<ReadAnswer>;
  readonly readForecast: (place: PlaceRequest, now: Date) => PromiseLike<Forecast>;
}

export interface RestoredAccountIds {
  readonly spaceId: string;
  readonly minted: MintedGarden;
}

export type GardenRestoreOutcome =
  | {
      readonly kind: 'restored';
      readonly wire: WireSeededSeason;
      readonly accountIds: readonly RestoredAccountIds[];
      readonly measured: ClimateCell;
    }
  | { readonly kind: 'no-garden' }
  | {
      readonly kind: 'out-of-reach';
      readonly fault: GardenReadFault;
      readonly reason: string;
    };

export interface GardenRestoreRequest {
  readonly now: Date;
  readonly catalogue: Readonly<Record<string, CropRecord>>;
}

const storedSpaceRowsSchema = z.array(storedSpaceRowSchema);
const storedGreenhouseRowsSchema = z.array(storedGreenhouseRowSchema);
const storedCellRowsSchema = z.array(storedCellRowSchema);
const storedProfileRowsSchema = z.array(storedProfileRowSchema);

const NO_CELL = 'the place this garden sits in names no climate cell';

const NO_PROFILE = 'this gardener has no profile row, so nothing knows what their week holds';

class GardenReadFailed extends Error {
  readonly fault: GardenReadFault;

  constructor(fault: GardenReadFault, reason: string) {
    super(reason);
    this.name = 'GardenReadFailed';
    this.fault = fault;
  }
}

function faultOf(thrown: unknown): { readonly fault: GardenReadFault; readonly reason: string } {
  if (thrown instanceof GardenReadFailed) return { fault: thrown.fault, reason: thrown.message };
  const reason = thrown instanceof Error ? thrown.message : String(thrown);
  return { fault: 'unreadable', reason };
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

interface AccountGarden {
  readonly spaces: readonly StoredSpaceRow[];
  readonly greenhouses: readonly StoredGreenhouseRow[];
  readonly place: PlaceRequest;
  readonly investment: TimeInvestment;
  readonly cell: ClimateCell;
}

async function accountGardenFrom(
  steps: GardenReadSteps,
  rows: readonly StoredSpaceRow[],
): Promise<AccountGarden> {
  const [first] = rows;
  const cellKey = first === undefined ? null : first.locations.climate_cell_key;
  if (first === undefined || cellKey === null) throw new GardenReadFailed('nothing_there', NO_CELL);
  const [greenhouses, profile, cell] = await Promise.all([
    answered(steps.readGreenhouses),
    answered(steps.readProfile),
    answered(() => steps.readCell(cellKey)),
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

async function forecastOf(
  garden: AccountGarden,
  request: GardenRestoreRequest,
  steps: GardenReadSteps,
): Promise<Forecast> {
  try {
    return await steps.readForecast(garden.place, request.now);
  } catch (thrown) {
    throw new GardenReadFailed('no_forecast', faultOf(thrown).reason);
  }
}

async function plannedFrom(
  garden: AccountGarden,
  request: GardenRestoreRequest,
  steps: GardenReadSteps,
): Promise<GardenRestoreOutcome> {
  const spaceRows = garden.spaces.map(withoutWhatIsGone);
  const grown = grownCrops(spaceRows, request.catalogue);
  const spaces = spacesFrom(spaceRows, garden.greenhouses, grown);
  const forecast = await forecastOf(garden, request, steps);
  const planned = plannedSeason({
    spaces,
    crops: grown,
    forecast,
    climate: garden.cell,
    timeInvestment: garden.investment,
    today: deviceDateOf(request.now),
  });
  return {
    kind: 'restored',
    wire: wireOf({ spaces, crops: grown, planned }),
    accountIds: accountIdsFor(spaceRows),
    measured: garden.cell,
  };
}

export function readIsWanted(reading: boolean, hasGarden: boolean): boolean {
  return !reading && !hasGarden;
}

export async function restoreGarden(
  steps: GardenReadSteps,
  request: GardenRestoreRequest,
): Promise<GardenRestoreOutcome> {
  try {
    const rows = await answered(steps.readSpaces);
    const spaceRows = storedSpaceRowsSchema.parse(rows);
    if (spaceRows.length === 0) return { kind: 'no-garden' };
    return await plannedFrom(await accountGardenFrom(steps, spaceRows), request, steps);
  } catch (thrown) {
    return { kind: 'out-of-reach', ...faultOf(thrown) };
  }
}
