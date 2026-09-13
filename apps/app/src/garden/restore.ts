import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  climateCellFrom,
  gardenSpaceFrom,
  heldCellSchema,
  heldGreenhouseSchema,
  heldProfileSchema,
  heldSpaceSchema,
  type HeldGreenhouse,
  type HeldSpace,
  type MintedGarden,
} from '@trellis/db/garden';
import type { ClimateCell, Forecast, GardenSpace, TimeInvestment } from '@trellis/domain';
import { z } from 'zod';

import { deviceDateOf } from '../day/calendar';
import type { WireSeededSeason } from '../generated/seeded-season';
import { readWasAnswered } from '../unit-preferences';
import { plannedSeason, type PlaceRequest } from '../onboarding/season-for';
import { wireOf } from '../season/wire';

import type { GardenReadFault } from './read-failure';

/**
 * Reading a gardener's garden back out of the database, which is what a phone
 * that has never seen it before does after signing in.
 *
 * Setting up writes the device copy first and the database after, because a
 * gardener who has just finished setting up must lose nothing to a database
 * that is briefly not there. That order has one cost, and this is it: a handset
 * is the only thing that has ever read a garden, so replacing the handset lost
 * the garden from the gardener's side even though every row of it was still
 * there. This is the read that closes that.
 *
 * **Nothing here is a fallback and nothing here invents a garden.** Every space,
 * container and plant comes out of the gardener's own rows, and the plan over
 * them is the same engine setting up runs, against a fresh forecast for the
 * place those rows name. The only thing this asks the network for that the rows
 * do not hold is the weather, which is a fact about the sky rather than about
 * the garden.
 *
 * **Three answers, and the difference between two of them is the whole point.**
 * A read that found no space at all means the gardener has no garden yet, and
 * setting up is where they belong. A read that failed means nothing is known,
 * and a gardener with a garden must never be sent through setting up because a
 * phone was on a train. `garden/use-restore.ts` keeps them apart on the screen.
 *
 * The rules are here and every call is passed in, which is the split
 * `onboarding/publish.ts` and `garden/publish-planting.ts` both keep.
 */

/**
 * Whatever one read answered with.
 *
 * The status and the code are here because the three fields together are the
 * only way to tell a database that refused a read from a request that never
 * reached one. This client is built without `throwOnError`, so a dropped request
 * and a request that ran out of time are both caught by `PostgrestBuilder` and
 * answered as a reply of their own, at status 0 with an empty code, which is the
 * same shape a real refusal arrives in. Reading the message alone told a gardener
 * standing in range that they were out of it.
 *
 * It is `AccountReply` in `unit-preferences.ts` with the rows beside it, and the
 * question put to it is that module's own `readWasAnswered` rather than a second
 * reading: a second list of statuses and codes here is a second place for the two
 * to disagree about one wire. It is that predicate and not `askingWasAnswered`
 * beside it, because these are four plain table reads with no function in front
 * of them, so a 401 and a 403 are the database answering rather than a request
 * stopped at a door.
 */
export interface ReadAnswer {
  readonly data: unknown;
  readonly error: { readonly message: string; readonly code?: string } | null;
  /** What the reply came back at. Zero is this client answering for a request that did not. */
  readonly status: number;
}

/** Everything this needs from outside the app. */
export interface GardenReadSteps {
  /** The gardener's own live spaces, each with its place, containers and plants. */
  readonly readSpaces: () => PromiseLike<ReadAnswer>;
  /** The greenhouse profile of every space of theirs that is under glass. */
  readonly readGreenhouses: () => PromiseLike<ReadAnswer>;
  /** Their own profile row, for the week they said they have. */
  readonly readProfile: () => PromiseLike<ReadAnswer>;
  /** The measured climate cell their garden's place sits in. */
  readonly readCell: (cellKey: string) => PromiseLike<ReadAnswer>;
  /** A fresh forecast for that place, reaching forward from today. */
  readonly readForecast: (place: PlaceRequest, now: Date) => PromiseLike<Forecast>;
}

/** One space's identities, as the ledger records them. */
export interface RestoredIdentity {
  /** The identifier the device now knows the space by, which is the row's own. */
  readonly spaceId: string;
  readonly minted: MintedGarden;
}

/** What one attempt at reading a garden back produced. */
export type GardenRestoreOutcome =
  | {
      readonly kind: 'restored';
      /** The garden, planned from today, in the shape the device stores. */
      readonly wire: WireSeededSeason;
      /** What the database calls each space, ready for the ledger. */
      readonly identities: readonly RestoredIdentity[];
      /**
       * The measured cell the garden's place sits in, as the column holds it.
       *
       * Carried out rather than left inside, because the season keeps only the
       * guarded reading and a handset that has just read a garden back has no
       * other way to learn the measurement. It is what a space added to this
       * garden afterwards is handed over with. See `garden/measured-cells.ts`.
       */
      readonly measured: ClimateCell;
    }
  /** The database answered, and this gardener owns no garden. Setting up is next. */
  | { readonly kind: 'no-garden' }
  /**
   * Nothing could be read, so nothing is known.
   *
   * **Two fields, and only one of them reaches a gardener.** The fault is what
   * decides what they are told and whether there is anything to press, and
   * `garden/read-failure.ts` is where it becomes both. The reason is
   * for a log alone: it is prose written by whatever refused, so it names a
   * table, a code or a network stack, and `voice-rules.html` bans the words a
   * platform would use for any of them.
   */
  | {
      readonly kind: 'out-of-reach';
      /**
       * What actually went wrong, which is what decides the sentence.
       *
       * There are more faults than there are sentences, and
       * `garden/read-failure.ts` is the one place the first becomes the second. It is on the outcome rather than
       * worked out afterwards from the reason, because the reason is prose
       * written by whatever refused and a fault read off prose stops being read
       * the day somebody rewords a message.
       */
      readonly fault: GardenReadFault;
      readonly reason: string;
    };

/** What a garden is read against. */
export interface GardenRestoreRequest {
  /** The moment the caller considers now, injected rather than read. */
  readonly now: Date;
  /** Every curated crop the app carries, keyed by slug. */
  readonly catalogue: Readonly<Record<string, CropRecord>>;
}

const heldSpacesSchema = z.array(heldSpaceSchema);
const heldGreenhousesSchema = z.array(heldGreenhouseSchema);
const heldCellsSchema = z.array(heldCellSchema);
const heldProfilesSchema = z.array(heldProfileSchema);

/** Said when the garden's place names no cell, so nothing can be planned against it. */
const NO_CELL = 'the place this garden sits in names no climate cell';

/** Said when the gardener's own profile row did not come back. */
const NO_PROFILE = 'this gardener has no profile row, so nothing knows what their week holds';

/**
 * Something that went wrong, carrying which fault it is.
 *
 * A class rather than a field on a plain `Error`, so that a fault is claimed
 * where it happens and cannot be inferred later from a message. Anything thrown
 * that is not one of these is a fault this module did not raise, and
 * `faultOf` says what becomes of it.
 */
class GardenReadFailed extends Error {
  readonly fault: GardenReadFault;

  constructor(fault: GardenReadFault, reason: string) {
    super(reason);
    this.name = 'GardenReadFailed';
    this.fault = fault;
  }
}

/**
 * Which fault a thrown thing is, and the line that goes with it.
 *
 * Everything this module raises names its own fault. Everything else reaching
 * here is `unreadable`, and that is a true statement rather than a catch-all: by
 * the time anything else can throw, every read has already reported, so what is
 * left is turning rows into a garden. A schema that refuses a row, a domain shape
 * that will not take one and a curated record that is not what a planting names
 * are all the same sentence to a gardener, which is that the database answered and
 * this build cannot use the answer.
 *
 * @param thrown - Whatever came out of the read.
 * @returns The fault, and one line worth keeping.
 */
function faultOf(thrown: unknown): { readonly fault: GardenReadFault; readonly reason: string } {
  if (thrown instanceof GardenReadFailed) return { fault: thrown.fault, reason: thrown.message };
  const reason = thrown instanceof Error ? thrown.message : String(thrown);
  return { fault: 'unreadable', reason };
}

/**
 * The named reasons a reply the database wrote may take the control away.
 *
 * **The control is the rule and this list is the exception**, by firstmate's
 * ruling of 2 September 2026, taken after the boundary between the two had moved
 * three times in three days and each move rescued another shape from the wrong
 * side of it. Every reply the database writes keeps the control unless one of
 * these names it, a shape nobody here has ever seen included, because the two
 * mistakes do not cost the same: a press that does not help costs a gardener one
 * press, and a wrong dead end shuts them out of their own garden with nothing to
 * argue with. So an entry here is a deliberate act with a sentence attached, and
 * a reason nobody has modelled cannot acquire one by falling through.
 *
 * **It is read off the code and never off the status**, because a status is too
 * coarse to carry the difference. This boundary was drawn on the status number
 * three times and each drawing swept in something that clears: 404 alone is a
 * table that is genuinely absent and equally `PGRST205` for one a schema cache
 * has not caught up with, and 400 alone is a query this build got wrong and
 * equally a column a project behind on its migrations does not have yet.
 *
 * Each entry is a code, or the opening of a family of them.
 *
 * - `42501` is Postgres's own `insufficient_privilege`, which PostgREST answers
 *   at 403. It is a grant or a policy that will not let this gardener read the
 *   table, and it is the class of cause behind 1 September 2026. No amount of
 *   waiting grants a privilege.
 * - `PGRST1` opens PostgREST's own group for a request it will not accept: a
 *   query string it cannot parse, a body it cannot read, a range it cannot
 *   satisfy, a verb it does not take. The request is wrong in this build, so it
 *   is wrong on every attempt of it.
 *
 * **The JWT group is deliberately not here.** A 401 carrying `PGRST301` is a
 * token that has expired or has not been refreshed yet rather than a decision
 * about this gardener's rows, and this client refreshes a session on its own.
 *
 * **`42703` is deliberately not here either, and 13 September 2026 is when that
 * was asked.** The captain's build met a deployed project behind the
 * repository's migrations, which answered 400 carrying Postgres's own
 * `undefined_column` for a column `0056` adds. It reads as a definite no, and it
 * is still not one of these, because of what the two entries above have in
 * common: each is a request that is wrong in this build and therefore wrong on
 * every attempt of it. This one is not of that kind. The request is what the
 * build has always sent, and what is missing is on the server, which a
 * deployment puts there. That is a press that cannot work until somebody else
 * acts, and this list has no name for it; telling it apart from a press that can
 * never work would take a reading of the deployment that no phone can make. So
 * the rule above applies unchanged and the press is kept. What made that press
 * honest is the way out beside it; see `apps/app/src/way-out.ts`.
 *
 * https://docs.postgrest.org/en/v12/references/errors.html
 */
const REFUSES_THIS_READ_FOR_GOOD = ['42501', 'PGRST1'];

/**
 * Which fault a reply the database itself wrote is.
 *
 * The list above is the whole of what a refusal is, and everything else the
 * database answered with is `not_ready`.
 *
 * **The default is the decision rather than the leftover.** A reason the list
 * does not name may clear or may not, and the honest reading of that is that
 * nothing here knows which: `PGRST205` for a table the schema cache has not got
 * is one wire shape with two causes behind it, a cache reloading after a
 * migration and a table that really is not there, and no read this phone can
 * make tells them apart. So it takes the answer that leaves the gardener a way
 * forward, and the sentence that goes with it says the trouble is ours and
 * worth asking about again without promising it has already passed.
 *
 * @param code - What the reply named itself, which `readWasAnswered` has already
 *   found to be a code of its own rather than an empty one.
 * @returns The fault the gardener's sentence and control are decided from.
 */
function faultOfAnsweredRead(code: string | undefined): GardenReadFault {
  const named = code ?? '';
  return REFUSES_THIS_READ_FOR_GOOD.some((refusal) => named.startsWith(refusal))
    ? 'refused'
    : 'not_ready';
}

/**
 * Whatever a read answered with, refusing a read that did not.
 *
 * Every way out is a different fault. A step that rejects never produced a
 * reply at all, so nothing was asked of the database. A reply the
 * client answered for itself is the same thing one layer up, and
 * `readWasAnswered` is what tells it from a real answer. A reply the database
 * itself wrote is then either one of the named refusals or something nothing
 * here can say will not clear, and `faultOfAnsweredRead` is where that is
 * claimed.
 *
 * **The split is claimed here and never inside the predicate.** Whether the
 * database wrote a reply is one question and what the reply means for this
 * gardener is another, and only this road asks the second: `askingWasAnswered`
 * beside it is about a write through a function, where a 401 leaves the press
 * owed rather than putting a screen in front of anybody. A status list inside a
 * predicate two roads read would answer one road's question for both of them.
 *
 * **A refusal includes the one the captain met.** A grant or a policy that will
 * not let this gardener read a table comes back at 403 carrying `42501`, and
 * that is the database answering with a definite no, so it is `refused` and
 * offers no control: pressing again re-runs the same read against the same
 * refusal, and there is no correct number of presses. Reading it as a request
 * that never arrived is what put the very class of cause behind the 1 September
 * 2026 incident on the sentence about being back in range.
 *
 * @param call - The read.
 * @returns The rows.
 * @throws {GardenReadFailed} When the read did not answer, which `restoreGarden`
 *   catches and turns into a garden that could not be read.
 */
async function answered(call: () => PromiseLike<ReadAnswer>): Promise<unknown> {
  const reply = await asked(call);
  if (reply.error === null) return reply.data;
  const fault = readWasAnswered(reply) ? faultOfAnsweredRead(reply.error.code) : 'never_delivered';
  throw new GardenReadFailed(fault, reply.error.message);
}

/**
 * One read, where a step that rejects is a request that never arrived.
 *
 * The client this app uses answers rather than rejecting, so nothing in the app
 * takes this path today. It is here because `GardenReadSteps` is an interface
 * anybody can implement and a rejection is the honest reading of one: a step that
 * threw produced no reply, so the database was never asked.
 *
 * @param call - The read.
 * @returns Its reply.
 * @throws {GardenReadFailed} When the step itself threw.
 */
async function asked(call: () => PromiseLike<ReadAnswer>): Promise<ReadAnswer> {
  try {
    return await call();
  } catch (thrown) {
    throw new GardenReadFailed('never_delivered', faultOf(thrown).reason);
  }
}

/**
 * The curated record behind every crop a garden plants, keyed by slug.
 *
 * A slug the app carries no record for is left out, and so is the plant naming
 * it. That is a build whose catalogue is older or newer than the crops this
 * project has published, not anything a gardener did, and the row stays exactly
 * where it is: the plant comes back the next time the app carries its record.
 * Refusing the whole garden over one crop would be the worse answer, because
 * there would be no way back from it.
 *
 * @param spaces - The spaces the database holds.
 * @param catalogue - Every curated record the app carries.
 * @returns The records, keyed by slug.
 */
function grownCrops(
  spaces: readonly HeldSpace[],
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

/**
 * The status of a plant the gardener has taken out.
 *
 * `removed` alone, and never the other two terminal values. A plant that
 * finished or came to nothing is still in the bed and the product has words for
 * both: the plant's own row says the season for it is over.
 * A plant that was pulled is not there at all, which is the whole difference
 * `voice-is-it-finished.html` spends a rule on.
 */
const PULLED_OUT = 'removed';

/**
 * One space with everything the gardener no longer has taken out of it.
 *
 * The containers they took out and the plants they pulled. Both are kept in the
 * database rather than deleted, because `component-confirm-destructive.html`
 * promises the diary keeps everything that happened there and the book is
 * written from rows that hang off these; see `0037_before_something_is_gone.sql`
 * for why nothing but the account is ever really deleted. So the read is what
 * decides they are gone, exactly as an archived space has always been left out
 * of `readSpaces` rather than removed from the table.
 *
 * **A plant is read against the container it stood in as well as its own
 * status.** `archive_container` writes out only the plants that had not already
 * finished, so a crop the gardener harvested and then took the pot out from
 * behind keeps `harvested` and comes back naming a container this read has just
 * left out. That is not a chip drawn on nothing: `gardenSpaceSchema` refuses a
 * planting whose container is not in the space, so the whole read failed and the
 * gardener was shown the garden-out-of-reach screen with no way back to a garden
 * that was still there. The device already reads it this way, because
 * `withoutContainer` in `removal/gone.ts` drops every plant standing in the
 * container whatever state it was in, so this is the two halves agreeing rather
 * than a rule of its own.
 */
function withoutWhatIsGone(space: HeldSpace): HeldSpace {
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

/** One space with only the plants the app can draw left standing in it. */
function withKnownCrops(space: HeldSpace, grown: ReadonlyMap<string, CropRecord>): HeldSpace {
  return { ...space, plantings: space.plantings.filter((row) => grown.has(row.crops.slug)) };
}

/** Puts two spaces in the order the gardener added them. */
function byCreation(left: HeldSpace, right: HeldSpace): number {
  return left.created_at < right.created_at ? -1 : Number(left.created_at > right.created_at);
}

/**
 * The gardener's spaces, as the domain states them, in the order they were added.
 *
 * @param held - The space rows.
 * @param greenhouses - The greenhouse profile rows, for the spaces under glass.
 * @param grown - The curated record behind every crop the app can draw.
 * @returns The spaces.
 * @throws {Error} When a row does not make a space the domain accepts.
 */
function spacesFrom(
  held: readonly HeldSpace[],
  greenhouses: readonly HeldGreenhouse[],
  grown: ReadonlyMap<string, CropRecord>,
): readonly GardenSpace[] {
  const glass = new Map(greenhouses.map((row) => [row.garden_space_id, row]));
  return [...held]
    .sort(byCreation)
    .map((space) => gardenSpaceFrom(withKnownCrops(space, grown), glass.get(space.id) ?? null));
}

/**
 * What the database calls each space, in the shape the ledger keeps.
 *
 * Every identifier is the row's own, on both sides. A garden built on this
 * phone is keyed on identifiers the phone minted and needs a ledger to say what
 * the database calls them; a garden read back out of the database is keyed on
 * the database's own, so the ledger says each row is itself. That is not a
 * formality: it is what lets `garden/publish-planting.ts` write a plant into a
 * garden this phone has never set up, with no second mapping beside the one
 * that already exists.
 *
 * @param spaces - The space rows.
 * @returns One entry per space.
 */
function identitiesFor(spaces: readonly HeldSpace[]): readonly RestoredIdentity[] {
  return spaces.map((space) => ({
    spaceId: space.id,
    minted: {
      space: space.id,
      // The place the row sits in, which nothing on a handset that has only
      // ever read a garden could name. It is what a bed described afterwards
      // attaches to, instead of minting a second place for a garden that has
      // one; see `add_space` in `0021_add_space.sql`.
      location: space.locations.id,
      containers: Object.fromEntries(space.containers.map((row) => [row.id, row.id])),
      // The plants, the same way and for the same reason the containers are.
      // A count changed on one of them is written by identity, and a handset
      // that has only ever read this garden minted none; see
      // `0022_changing_a_bed_and_its_plants.sql`.
      plantings: Object.fromEntries(space.plantings.map((row) => [row.id, row.id])),
    },
  }));
}

/**
 * How much time the gardener said they would give, out of the three columns.
 *
 * The row is read rather than the season's own copy, because the account is
 * where that answer lives and this phone has never seen this garden.
 *
 * @param rows - The profile read, untyped.
 * @returns What they said.
 * @throws {GardenReadFailed} When the gardener has no profile row.
 */
function investmentFrom(rows: unknown): TimeInvestment {
  const [profile] = heldProfilesSchema.parse(rows);
  if (profile === undefined) throw new GardenReadFailed('nothing_there', NO_PROFILE);
  return {
    amount: profile.time_investment_amount,
    unit: profile.time_investment_unit,
    period: profile.time_investment_period,
  };
}

/** The measured cell the garden's place sits in. */
function onlyCell(rows: unknown): ClimateCell {
  const [cell] = heldCellsSchema.parse(rows);
  if (cell === undefined) throw new GardenReadFailed('nothing_there', NO_CELL);
  return climateCellFrom(cell);
}

/** Everything one read of the database produced, before any of it is a season. */
interface HeldGarden {
  readonly spaces: readonly HeldSpace[];
  readonly greenhouses: readonly HeldGreenhouse[];
  /**
   * Where the garden is, taken from the first space.
   *
   * One place for the whole garden, which is the same account fact
   * `onboarding/carry-over.ts` reads the same way: a gardener has one postcode
   * and every space of theirs carries it.
   */
  readonly place: PlaceRequest;
  /** How much time the gardener said they would give, as the three columns state it. */
  readonly investment: TimeInvestment;
  readonly cell: ClimateCell;
}

/**
 * Everything the database holds about this gardener's garden.
 *
 * The spaces first, because the cell the rest of the read needs is named by the
 * place they sit in. The other three are asked for together, because none of
 * them depends on another and a phone in a garden pays for every round trip.
 *
 * @param steps - The reads.
 * @param held - The spaces, already parsed.
 * @returns The garden.
 * @throws {Error} When a read failed or answered with something unreadable.
 */
async function heldGardenFrom(
  steps: GardenReadSteps,
  held: readonly HeldSpace[],
): Promise<HeldGarden> {
  const [first] = held;
  const cellKey = first === undefined ? null : first.locations.climate_cell_key;
  if (first === undefined || cellKey === null) throw new GardenReadFailed('nothing_there', NO_CELL);
  const [greenhouses, profile, cell] = await Promise.all([
    answered(steps.readGreenhouses),
    answered(steps.readProfile),
    answered(() => steps.readCell(cellKey)),
  ]);
  return {
    spaces: held,
    greenhouses: heldGreenhousesSchema.parse(greenhouses),
    place: {
      latitude: first.locations.latitude,
      longitude: first.locations.longitude,
      timezone: first.locations.timezone,
    },
    investment: investmentFrom(profile),
    cell: onlyCell(cell),
  };
}

/**
 * A fresh forecast for the place the garden's rows name.
 *
 * Wrapped so that the sky failing is its own fault. It is the one thing this
 * read asks for that no row holds, and it is the only failure on this road that
 * leaves the garden entirely known: every space, container and plant is in hand
 * and the plan over them is what is missing. A gardener told that their garden
 * could not be reached, over a garden that had been, is the same false sentence
 * this whole module exists to stop saying.
 *
 * @param garden - Everything the reads produced, for the place.
 * @param request - Now.
 * @param steps - The forecast call.
 * @returns The forecast.
 * @throws {GardenReadFailed} When it could not be fetched.
 */
async function forecastOf(
  garden: HeldGarden,
  request: GardenRestoreRequest,
  steps: GardenReadSteps,
): Promise<Forecast> {
  try {
    return await steps.readForecast(garden.place, request.now);
  } catch (thrown) {
    throw new GardenReadFailed('no_forecast', faultOf(thrown).reason);
  }
}

/**
 * The garden the database holds, planned from today.
 *
 * @param garden - Everything the read produced.
 * @param request - Now, and the crops the app carries.
 * @param steps - The forecast call.
 * @returns The garden, ready to store, and its identities.
 */
async function plannedFrom(
  garden: HeldGarden,
  request: GardenRestoreRequest,
  steps: GardenReadSteps,
): Promise<GardenRestoreOutcome> {
  // Everything the gardener has taken out is dropped before anything reads the
  // rows, so no later step has to remember: the crops the app has to carry, the
  // spaces it draws and the identities it writes down are all built from the
  // same garden.
  const held = garden.spaces.map(withoutWhatIsGone);
  const grown = grownCrops(held, request.catalogue);
  const spaces = spacesFrom(held, garden.greenhouses, grown);
  const forecast = await forecastOf(garden, request, steps);
  const planned = plannedSeason({
    spaces,
    crops: grown,
    forecast,
    // The measured cell, which is what the column holds. `plannedSeason` runs
    // the terrain guard over it, in the one place every plan runs it.
    climate: garden.cell,
    timeInvestment: garden.investment,
    today: deviceDateOf(request.now),
  });
  return {
    kind: 'restored',
    wire: wireOf({ spaces, crops: grown, planned }),
    identities: identitiesFor(held),
    measured: garden.cell,
  };
}

/**
 * Whether the database should be asked for a garden at all.
 *
 * **This is the rule that stops one garden becoming two.** The device has the
 * last word and is read first: nothing is asked while it is still answering,
 * and nothing at all once it holds a season. A phone that already has the
 * gardener's garden and reads a second copy of it out of the database would
 * draw the same beds twice, and every plant in them twice with it.
 *
 * It is here rather than inside the hook that calls it because it is a decision,
 * and every decision in this app is testable without a renderer behind it.
 *
 * @param reading - Whether the device is still answering.
 * @param hasGarden - Whether the device answered with a garden.
 * @returns Whether to read one out of the database.
 */
export function readIsWanted(reading: boolean, hasGarden: boolean): boolean {
  return !reading && !hasGarden;
}

/**
 * Reads this gardener's garden back, and never throws whatever happens.
 *
 * A phone in a garden with no signal is the ordinary case, and so is a hosted
 * database that is briefly not there. Both have to leave the gardener where
 * they were rather than in front of a question they have already answered.
 *
 * **A read that did not happen says which way it did not.** The outcome carries
 * the fault beside the reason, because one sentence stood for all of them until
 * 2 September 2026 and it blamed the gardener's own location for faults that had
 * nothing to do with where the gardener was standing.
 * `garden/read-failure.ts` is what a gardener reads off it.
 *
 * **A read that found rows it cannot understand is out of reach, not empty.**
 * That is the whole reason the two answers are told apart here rather than by a
 * count of spaces at the call site: rows that exist and will not parse mean the
 * database disagrees with this build, and offering setting up would invite a
 * gardener to write a second garden beside the one they already have.
 *
 * @param steps - The four reads and the forecast.
 * @param request - Now, and every curated crop the app carries.
 * @returns The garden, or the reason there is none to draw.
 */
export async function restoreGarden(
  steps: GardenReadSteps,
  request: GardenRestoreRequest,
): Promise<GardenRestoreOutcome> {
  try {
    const rows = await answered(steps.readSpaces);
    const held = heldSpacesSchema.parse(rows);
    if (held.length === 0) return { kind: 'no-garden' };
    return await plannedFrom(await heldGardenFrom(steps, held), request, steps);
  } catch (thrown) {
    return { kind: 'out-of-reach', ...faultOf(thrown) };
  }
}
