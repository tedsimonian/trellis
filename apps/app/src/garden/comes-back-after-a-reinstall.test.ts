import type { CropRecord } from '@trellis/crop-schema/pure';
import { createProbeDatabase } from '@trellis/db';
import {
  bandNamed,
  bedVolumeLitres,
  defaultUnitPreferences,
  figureOf,
  jobDoneOn,
  minutesAWeekOf,
  readForecast,
  readinessMarkFor,
  TIME_INVESTMENT_BY_WEEKLY_BAND,
  watersThePlant,
  withJobDone,
  withShadeUp,
  withSupplyMark,
  withWatering,
  type ClimateCell,
  type Container,
  type ContainerDepthBand,
  type ContainerLengthBand,
  type Forecast,
  type GardenSpace,
  type Planting,
  type StageKey,
  type TimeInvestment,
} from '@trellis/domain';
import {
  generateCandidates,
  hardeningChain,
  oneTimeJobIsDone,
  plantingAfterHardeningDay,
  projectedPlantingOut,
  shadeStandingUntil,
  validateCandidates,
  type GenerationContext,
} from '@trellis/task-engine';
import { beforeAll, describe, expect, it } from 'vitest';

import { loadSeason } from '../day/season';
import { CROP_CATALOGUE } from '../generated/crop-catalogue';
import {
  mintedIn,
  writeGarden,
  writeSpace,
  type AddSpaceCall,
  type CreateGardenCall,
  type GardenWriteOutcome,
} from '../onboarding/publish';
import { plantingFor } from './add-planting';
import { settleHandset, type ClaimSteps } from './claim';
import {
  editsOwed,
  knownAfter,
  sizeOfContainer,
  NOTHING_PUBLISHED,
  type GardenEdit,
  type PublishedAnswers,
} from './edits';
import { curatedCrop, gardenSpaceOf } from './garden.test-helper';
import {
  accountNamesIn,
  claimedBy,
  placeFor,
  withAccountName,
  withoutAccountName,
  withSpaceIdentity,
  NO_LEDGER,
  type GardenIdentities,
  type GardenLedger,
} from './identities';
import {
  publishEdits,
  type AdvancePlantingStageCall,
  type EditWriteSteps,
  type EndPlantingCall,
  type SetContainerFilledCall,
  type SetContainerRestingCall,
  type SetContainerLabelCall,
  type SetHardeningProgressCall,
  type SetEmptyHandedPickingsCall,
  type SetPlantingShadeUpCall,
  type SetStillPickingCall,
  type SetPlantingContainerCall,
  type SetPlantingCountCall,
  type SetPlantingCoverCall,
  type SetPlantingWateredCall,
  type SetJobDoneCall,
  type SetSupplyMarkCall,
  type SetPlantingSownCall,
  type SetSpaceNameCall,
  type RecordRestWhileAwayCall,
  type SetSpaceRestingCall,
  type SetSpaceSunCall,
  type SetStillTendingCall,
  type SetGreenhouseThermometerCall,
  type SetGreenhouseVentilationCall,
  type SetContainerSizeCall,
  type SetContainerQuantityCall,
  type RecordRestOfferCall,
} from './publish-edit';
import { withMeasuredCell, NO_MEASURED_CELLS, type MeasuredCells } from './measured-cells';
import {
  publishPlantings,
  type AddPlantingCall,
  type PlantingWriteSteps,
} from './publish-planting';
import {
  readIsWanted,
  restoreGarden,
  type GardenReadSteps,
  type GardenRestoreOutcome,
  type ReadAnswer,
} from './restore';

/**
 * A gardener's garden coming back to them after a reinstall, against a real
 * database.
 *
 * Nothing is stood in for on the database side. The migrations are applied to an
 * in-process PostgreSQL, `create_garden` is the real function, every read runs
 * as the signed-in role under the real row level security, and what comes back
 * is what those rows hold. What stands in for a device is a variable, which is
 * what makes throwing it away meaningful.
 *
 * The app's own modules are what is driven: `writeGarden` is setting up's write,
 * `settleHandset` is the question asked of the handset before anything reads it,
 * `restoreGarden` is the read, and `publishPlantings` is the write that proves
 * the garden which came back can be added to. Nothing here restates a rule any
 * of them holds.
 *
 * **Thirteen blocks.** A phone that has never seen the garden. A gardener who has
 * none. A phone that already holds it. A phone holding somebody else's. A read
 * that did not happen, which must never look like a gardener with no garden.
 * A whole bed described after setting up, which is the one a gardener adds
 * to a garden they already have rather than at the end of the first flow. The
 * two answers a gardener changes about a garden they already have, which move a
 * row rather than add one. The seed the gardener put in the ground, which
 * moves a row nothing else in the product has ever moved. Where that seed
 * went, which is the one answer that appears on a row rather than moving on
 * it, because nothing knew it when the row was written. What the gardener
 * calls a bed, which is the one answer that moves a column the phone recognises
 * the bed by, so the older name has to travel with it. What they already have
 * for a plant. A job that only ever happens once being finished, which
 * nothing but a send can establish either and which is what stops a stake
 * settled on one handset being asked for again on the next. And what the
 * gardener did on the day, which is the day a plant got water and how far its
 * hardening-off run has come: the two answers that are counted rather than
 * settled, and the block that counts the mornings a card is handed over on
 * either side of a reinstall rather than only reading the column back.
 *
 * The garden set up with no network at all is deliberately not here. That
 * garden never reached the database, so no read can find it, and catching it up
 * is its own piece of work.
 */

/** The day the plant added after setting up is added. */
const TODAY = '2026-08-18';

/** The moment the read considers now, which only the forecast would use. */
const NOW = new Date(`${TODAY}T09:00:00Z`);

/** The bed every garden below is one raised bed of. */
const CONTAINER_LABEL = 'one raised bed';

/**
 * What every bed below is described as being for.
 *
 * Nothing changes it any more: the question left the product on the captain's
 * playtest of 11 September 2026 and the column stayed, so this is what
 * `create_garden` is given and what a read has to come back with.
 */
const FIRST_PURPOSE = 'food';

/** The crop this project has published, which is the only one any garden here plants. */
const RADISH: CropRecord = curatedCrop('radish');

/** The curated record behind it, keyed the way every write takes it. */
const CROPS: ReadonlyMap<string, CropRecord> = new Map([[RADISH.slug, RADISH]]);

/**
 * The week the gardener said they have, which is not the column's own default.
 *
 * The band's own investment rather than three parts written out here, so a
 * garden written below states exactly the week setting up's own sheet would
 * have written for it.
 */
const INVESTMENT: TimeInvestment = TIME_INVESTMENT_BY_WEEKLY_BAND.thirty_minutes;

/**
 * What that week comes to, which is the grain a day being planned is read in.
 *
 * The gardener's answer is three parts and the planner reads one figure, so the
 * crossing is made here once rather than in each context built below.
 */
const MINUTES_A_WEEK: number = minutesAWeekOf(INVESTMENT);

/** The template a staking card is written from, which is what the record is keyed on. */
const STAKE_TEMPLATE = 'support.stake';

/** The day the stake went in, which is the day the gardener answered for. */
const THE_DAY_IT_WENT_IN = '2026-08-16';

/** A day well before that, for the answer given about work already behind them. */
const A_FORTNIGHT_BEFORE = '2026-08-02';

/** The day the seed went in, for a plant that is up and growing by today. */
const GROWING_SINCE = '2026-07-20';

/** Where a plant that is up and growing stands, which is where radish wants water. */
const GROWING_STAGE: StageKey = 'vegetative';

/** The day before today, which is when the gardener says they watered. */
const THE_DAY_IT_GOT_WATER = '2026-08-17';

/**
 * The day the shade over a bed comes off.
 *
 * Ahead of `TODAY` rather than behind it, which is what tells this answer apart
 * from every other on this road: the cloth is standing until then. It is the
 * last day of the run in the committed recording beside the seeded fixture, so
 * it is a real spell rather than a day chosen here.
 */
const THE_DAY_THE_CLOTH_COMES_OFF = '2026-08-21';

/**
 * How many mornings a card is counted over.
 *
 * The whole of radish's own cadence, which is three days at every stage that
 * wants water at all, so the run covers both the mornings a record holds the
 * card back and the morning it is due again.
 */
const MORNINGS_COUNTED = 3;

/** The two mornings the record covers, which is that cadence less the day it is due. */
const MORNINGS_HELD = ['2026-08-18', '2026-08-19'];

/** The morning the plant is due again, which is three days after it got water. */
const THE_MORNING_IT_IS_DUE = '2026-08-20';

/** One day, for stepping a morning at a time. */
const MS_PER_DAY = 86_400_000;

/** How many characters of an ISO instant are its calendar date. */
const ISO_DATE_LENGTH = 10;

/** How many days of the hardening-off run the gardener had done before the reinstall. */
const DAYS_OF_THE_RUN_DONE = 4;

/** The whole run, which is what every transplanted record states. */
const A_FORTNIGHT = 14;

/** A real derived cell and a real recorded forecast, taken off the seeded season. */
const CELL: ClimateCell = loadSeason().climate;
const FORECAST: Forecast = loadSeason().forecast;

/** The probe database, as the type its own constructor answers with. */
type ProbeDatabase = Awaited<ReturnType<typeof createProbeDatabase>>;

/**
 * One garden of one bed, holding one radish the gardener chose at setting up.
 *
 * Chosen and not yet in the ground, which is what every flow in the product
 * writes a planting as: `onboarding/space.ts` and `garden/add-planting.ts` both
 * state `planned`, and the only thing that has ever moved one across is the
 * gardener answering its sowing job Done.
 */
function spaceOf(id: string, name: string): GardenSpace {
  return gardenSpaceOf({
    id,
    name,
    purpose: FIRST_PURPOSE,
    containers: [{ id: `${id}-bed`, label: CONTAINER_LABEL }],
    plantings: [
      { id: `${id}-radish`, container: `${id}-bed`, crop: RADISH.slug, status: 'planned' },
    ],
  });
}

/** Becomes the signed-in gardener, which is who every call below is made as. */
async function signIn(db: ProbeDatabase, profile: string): Promise<void> {
  await db.exec(`RESET ROLE;`);
  await db.exec(`SELECT set_config('request.jwt.claim.sub', '${profile}', false);`);
  await db.exec(`SET ROLE authenticated;`);
}

/** The gardeners the probe database was seeded with, in a fixed order. */
async function gardeners(db: ProbeDatabase): Promise<readonly string[]> {
  const rows = await db.query<{ id: string }>(`SELECT id::text AS id FROM profiles ORDER BY id;`);
  return rows.rows.map((row) => row.id);
}

/** `create_garden`, called the way the phone calls it. */
function createGardenOver(db: ProbeDatabase): CreateGardenCall {
  return async (garden) => {
    const rows = await db.query<{ minted: unknown }>(`SELECT create_garden($1::jsonb) AS minted;`, [
      JSON.stringify(garden),
    ]);
    return { data: rows.rows[0]?.minted ?? null, error: null };
  };
}

/** `add_space`, called the way the phone calls it. */
function addSpaceOver(db: ProbeDatabase): AddSpaceCall {
  return async (space) => {
    const rows = await db.query<{ minted: unknown }>(`SELECT add_space($1::jsonb) AS minted;`, [
      JSON.stringify(space),
    ]);
    return { data: rows.rows[0]?.minted ?? null, error: null };
  };
}

/** `add_planting`, called the way the phone calls it, answering as it does. */
function addPlantingOver(db: ProbeDatabase): AddPlantingCall {
  return async (planting) => {
    const rows = await db.query<{ minted: string }>(
      `SELECT add_planting($1::jsonb)::text AS minted;`,
      [JSON.stringify(planting)],
    );
    return { data: rows.rows[0]?.minted ?? null, error: null };
  };
}

/** `set_space_sun`, called the way the phone calls it. */
function setSunOver(db: ProbeDatabase): SetSpaceSunCall {
  return async (spaceId, hours, shade) => {
    await db.query(`SELECT set_space_sun($1::uuid, $2::real, $3::shade_level);`, [
      spaceId,
      hours,
      shade,
    ]);
    return { error: null };
  };
}

/** `set_greenhouse_thermometer`, called the way the phone calls it. */
function setThermometerOver(db: ProbeDatabase): SetGreenhouseThermometerCall {
  return async (spaceId, thermometer) => {
    await db.query(`SELECT set_greenhouse_thermometer($1::uuid, $2::greenhouse_thermometer);`, [
      spaceId,
      thermometer,
    ]);
    return { error: null };
  };
}

/** `set_greenhouse_ventilation`, called the way the phone calls it. */
function setVentsOver(db: ProbeDatabase): SetGreenhouseVentilationCall {
  return async (spaceId, ventilation) => {
    await db.query(`SELECT set_greenhouse_ventilation($1::uuid, $2::greenhouse_ventilation);`, [
      spaceId,
      ventilation,
    ]);
    return { error: null };
  };
}

/**
 * `set_container_size`, called the way the phone calls it.
 *
 * Every side goes as the pair the account keeps, which is the band the gardener
 * pressed beside the figure it means. A stand-in that sent the figures alone
 * would be claiming the phone writes a size with its answers thrown away, which
 * is the one thing
 * `0056_what_the_gardener_said_about_a_container.sql` exists to stop.
 */
function setContainerSizeOver(db: ProbeDatabase): SetContainerSizeCall {
  return async (containerId, size) => {
    await db.query(
      `SELECT set_container_size($1::uuid, $2::real, $3::container_depth_band,
                                 $4::real, $5::container_length_band,
                                 $6::real, $7::container_length_band, $8::real);`,
      [
        containerId,
        size.depthCm,
        size.depthBand,
        size.lengthCm,
        size.lengthBand,
        size.widthCm,
        size.widthBand,
        size.volumeL,
      ],
    );
    return { error: null };
  };
}

/** `set_container_quantity`, called the way the phone calls it. */
function setContainerCountOver(db: ProbeDatabase): SetContainerQuantityCall {
  return async (containerId, quantity) => {
    await db.query(`SELECT set_container_quantity($1::uuid, $2::smallint);`, [
      containerId,
      quantity,
    ]);
    return { error: null };
  };
}

/** `set_space_resting`, called the way the phone calls it. */
function setRestingOver(db: ProbeDatabase): SetSpaceRestingCall {
  return async (spaceId, since) => {
    await db.query(`SELECT set_space_resting($1::uuid, $2::date);`, [spaceId, since]);
    return { error: null };
  };
}

/** `record_rest_while_away`, called the way the phone calls it. */
function recordRestWhileAwayOver(db: ProbeDatabase): RecordRestWhileAwayCall {
  return async (spaceId, on) => {
    await db.query(`SELECT record_rest_while_away($1::uuid, $2::date);`, [spaceId, on]);
    return { error: null };
  };
}

/** `set_container_resting`, called the way the phone calls it. */
function setContainerRestingOver(db: ProbeDatabase): SetContainerRestingCall {
  return async (containerId, since) => {
    await db.query(`SELECT set_container_resting($1::uuid, $2::date);`, [containerId, since]);
    return { error: null };
  };
}

/** `record_rest_offer`, called the way the phone calls it. */
function recordRestOfferOver(db: ProbeDatabase): RecordRestOfferCall {
  return async (spaceId, on) => {
    await db.query(`SELECT record_rest_offer($1::uuid, $2::date);`, [spaceId, on]);
    return { error: null };
  };
}

/** `set_still_tending`, called the way the phone calls it. */
function setStillTendingOver(db: ProbeDatabase): SetStillTendingCall {
  return async (spaceId, on) => {
    await db.query(`SELECT set_still_tending($1::uuid, $2::date);`, [spaceId, on]);
    return { error: null };
  };
}

/** `set_space_name`, called the way the phone calls it. */
function setSpaceNameOver(db: ProbeDatabase): SetSpaceNameCall {
  return async (spaceId, name) => {
    await db.query(`SELECT set_space_name($1::uuid, $2::text);`, [spaceId, name]);
    return { error: null };
  };
}

/** `set_container_label`, called the way the phone calls it. */
function setContainerLabelOver(db: ProbeDatabase): SetContainerLabelCall {
  return async (containerId, label) => {
    await db.query(`SELECT set_container_label($1::uuid, $2::text);`, [containerId, label]);
    return { error: null };
  };
}

/** `set_container_already_filled`, called the way the phone calls it. */
function setContainerFilledOver(db: ProbeDatabase): SetContainerFilledCall {
  return async (containerId, filled) => {
    await db.query(`SELECT set_container_already_filled($1::uuid, $2::boolean);`, [
      containerId,
      String(filled),
    ]);
    return { error: null };
  };
}

/** `set_planting_quantity`, called the way the phone calls it. */
function setCountOver(db: ProbeDatabase): SetPlantingCountCall {
  return async (plantingId, count) => {
    await db.query(`SELECT set_planting_quantity($1::uuid, $2::smallint);`, [
      plantingId,
      String(count),
    ]);
    return { error: null };
  };
}

/** `set_planting_container`, called the way the phone calls it. */
function setContainerOver(db: ProbeDatabase): SetPlantingContainerCall {
  return async (plantingId, containerId) => {
    await db.query(`SELECT set_planting_container($1::uuid, $2::uuid);`, [plantingId, containerId]);
    return { error: null };
  };
}

/** `set_planting_sown`, called the way the phone calls it. */
function setSownOver(db: ProbeDatabase): SetPlantingSownCall {
  return async (plantingId, startedAt) => {
    await db.query(`SELECT set_planting_sown($1::uuid, $2::timestamptz);`, [plantingId, startedAt]);
    return { error: null };
  };
}

/** `advance_planting_stage`, called the way the phone calls it. */
function advanceStageOver(db: ProbeDatabase): AdvancePlantingStageCall {
  return async (plantingId, stageKey, enteredAt) => {
    await db.query(`SELECT advance_planting_stage($1::uuid, $2::stage_key, $3::timestamptz);`, [
      plantingId,
      stageKey,
      enteredAt,
    ]);
    return { error: null };
  };
}

/** `set_supply_mark`, called the way the phone calls it. */
function setMarkOver(db: ProbeDatabase): SetSupplyMarkCall {
  return async (plantingId, supply, mark) => {
    await db.query(`SELECT set_supply_mark($1::uuid, $2::supply_kind, $3::readiness_mark);`, [
      plantingId,
      supply,
      mark,
    ]);
    return { error: null };
  };
}

/**
 * `set_job_done`, called the way the phone calls it.
 *
 * A `date` and not a `timestamptz`, which is the one thing that tells this call
 * apart from the three around it: the day the gardener says the work happened
 * travels as itself.
 */
function setJobDoneOver(db: ProbeDatabase): SetJobDoneCall {
  return async (plantingId, templateId, doneOn) => {
    await db.query(`SELECT set_job_done($1::uuid, $2::text, $3::date);`, [
      plantingId,
      templateId,
      doneOn,
    ]);
    return { error: null };
  };
}

/**
 * `set_planting_watered`, called the way the phone calls it.
 *
 * A `date`, like the call above it: the day the gardener says they watered
 * travels as itself.
 */
function setWateredOver(db: ProbeDatabase): SetPlantingWateredCall {
  return async (plantingId, on) => {
    await db.query(`SELECT set_planting_watered($1::uuid, $2::date);`, [plantingId, on]);
    return { error: null };
  };
}

/**
 * `set_hardening_progress`, called the way the phone calls it.
 *
 * The count that stands and the day it reached, together. The count is bound as
 * text and cast, because the query layer binds every parameter as text and
 * Postgres reads a number only once it is told to.
 */
function setHardenedOver(db: ProbeDatabase): SetHardeningProgressCall {
  return async (plantingId, days, on) => {
    await db.query(`SELECT set_hardening_progress($1::uuid, $2::text::smallint, $3::date);`, [
      plantingId,
      String(days),
      on,
    ]);
    return { error: null };
  };
}

/**
 * `set_planting_shade_up`, called the way the phone calls it.
 *
 * The one day the phone sends that is in the future: the cloth is standing until
 * then rather than having gone up then.
 */
function setShadedOver(db: ProbeDatabase): SetPlantingShadeUpCall {
  return async (plantingId, until) => {
    await db.query(`SELECT set_planting_shade_up($1::uuid, $2::date);`, [plantingId, until]);
    return { error: null };
  };
}

/** `end_planting`, called the way the phone calls it. */
/** The run of empty-handed pickings, through the real function. */
function setEmptyHandedOver(db: ProbeDatabase): SetEmptyHandedPickingsCall {
  return async (plantingId, run) => {
    await db.query(`SELECT set_planting_empty_handed_pickings($1::uuid, $2::integer);`, [
      plantingId,
      run,
    ]);
    return { error: null };
  };
}

/** The day the gardener said there was more to come, through the real function. */
function setStillPickingOver(db: ProbeDatabase): SetStillPickingCall {
  return async (plantingId, on) => {
    await db.query(`SELECT set_planting_still_picking($1::uuid, $2::date);`, [plantingId, on]);
    return { error: null };
  };
}

function setEndedOver(db: ProbeDatabase): EndPlantingCall {
  return async (plantingId, status, endedAt) => {
    await db.query(`SELECT end_planting($1::uuid, $2::planting_status, $3::timestamptz);`, [
      plantingId,
      status,
      endedAt,
    ]);
    return { error: null };
  };
}

/** What the account is told about where one plant was started, as real SQL. */
function setCoverOver(db: ProbeDatabase): SetPlantingCoverCall {
  return async (plantingId, raisedUnderCover) => {
    // The flag is cast from text rather than bound as a boolean, because the
    // query layer binds every parameter as text and Postgres reads `'true'` as
    // a boolean only once it is told to.
    await db.query(`SELECT set_planting_raised_under_cover($1::uuid, $2::text::boolean);`, [
      plantingId,
      String(raisedUnderCover),
    ]);
    return { error: null };
  };
}

/**
 * A read, as SQL that answers in PostgREST's own shape.
 *
 * An embedded parent comes back as an object and an embedded child as an array,
 * which is what `read-garden.ts` asks Supabase for and what the schemas in
 * `@trellis/db/garden` parse. A timestamp is handed over as the ISO string
 * Postgres renders it as in JSON, which is what PostgREST sends and what
 * `dayOf` inverts; `to_jsonb(...) #>> '{}'` is how a bare column is rendered the
 * same way an embedded one already is.
 *
 * Every one of them runs as the signed-in role, so the read policies decide
 * which rows come back rather than these queries.
 */
function answering(
  db: ProbeDatabase,
  sql: string,
  params: readonly string[] = [],
): () => Promise<ReadAnswer> {
  return async (): Promise<ReadAnswer> => {
    const rows = await db.query<Record<string, unknown>>(sql, [...params]);
    // 200, because this stands in for a read that reached the database and was
    // answered by it. What the wire said is what tells a refusal from a request
    // that never arrived, so a stand-in that left it out would be standing in for
    // nothing in particular. See `ReadAnswer` in `restore.ts`.
    return { data: rows.rows, error: null, status: 200 };
  };
}

const SPACES_SQL = `
  SELECT s.id::text AS id, s.name, s.exposure::text AS exposure,
         s.placement::text AS placement, s.purpose::text AS purpose,
         s.aspect_degrees, s.sun_hours_estimate,
         s.shade_level::text AS shade_level, s.grow_light::text AS grow_light,
         to_jsonb(s.created_at) #>> '{}' AS created_at,
         to_jsonb(s.resting_since) #>> '{}' AS resting_since,
         to_jsonb(s.rest_offered_on) #>> '{}' AS rest_offered_on,
         to_jsonb(s.still_tending_said_on) #>> '{}' AS still_tending_said_on,
         to_jsonb(s.rested_while_away_on) #>> '{}' AS rested_while_away_on,
         jsonb_build_object(
           'id', l.id::text,
           'label', l.label, 'latitude', l.latitude, 'longitude', l.longitude,
           'timezone', l.timezone, 'country', l.country, 'admin1', l.admin1,
           'source', l.source::text, 'climate_cell_key', l.climate_cell_key) AS locations,
         coalesce((SELECT jsonb_agg(jsonb_build_object(
                     'id', c.id::text, 'kind', c.kind::text, 'label', c.label,
                     'depth_cm', c.depth_cm, 'volume_l', c.volume_l,
                     'depth_band', c.depth_band::text,
                     'length_cm', c.length_cm, 'length_band', c.length_band::text,
                     'width_cm', c.width_cm, 'width_band', c.width_band::text,
                     'growing_medium', c.growing_medium::text,
                     'already_filled', c.already_filled,
                     'resting_since', to_jsonb(c.resting_since) #>> '{}',
                     'archived_at', to_jsonb(c.archived_at) #>> '{}',
                     'quantity', c.quantity))
                   FROM containers c WHERE c.garden_space_id = s.id), '[]'::jsonb) AS containers,
         coalesce((SELECT jsonb_agg(jsonb_build_object(
                     'id', p.id::text, 'container_id', p.container_id::text,
                     'cultivar', p.cultivar, 'quantity', p.quantity,
                     'source', p.source::text, 'status', p.status::text,
                     'current_stage_key', p.current_stage_key::text,
                     'stage_entered_at', p.stage_entered_at,
                     'started_at', p.started_at,
                     'planting_year_index', p.planting_year_index,
                     'raised_under_cover', p.raised_under_cover,
                     'last_watered_on', p.last_watered_on,
                     'hardening_off_days_done', p.hardening_off_days_done,
                     'last_hardened_off_on', p.last_hardened_off_on,
                     'shade_up_until', p.shade_up_until,
                     'empty_handed_pickings', p.empty_handed_pickings,
                     'still_picking_said_on', p.still_picking_said_on,
                     'crops', jsonb_build_object('slug', k.slug),
                     'planting_supply_marks',
                       coalesce((SELECT jsonb_agg(jsonb_build_object(
                                   'supply', m.supply::text, 'mark', m.mark::text))
                                 FROM planting_supply_marks m
                                WHERE m.planting_id = p.id), '[]'::jsonb),
                     'planting_jobs_done',
                       coalesce((SELECT jsonb_agg(jsonb_build_object(
                                   'template_id', j.template_id, 'done_on', j.done_on))
                                 FROM planting_jobs_done j
                                WHERE j.planting_id = p.id), '[]'::jsonb)))
                   FROM plantings p JOIN crops k ON k.id = p.crop_id
                  WHERE p.garden_space_id = s.id), '[]'::jsonb) AS plantings
    FROM garden_spaces s
    JOIN locations l ON l.id = s.location_id
   WHERE s.archived_at IS NULL;`;

const GREENHOUSES_SQL = `
  SELECT g.garden_space_id::text AS garden_space_id, g.structure::text AS structure,
         g.heating::text AS heating, g.heater_set_point_c,
         g.ventilation::text AS ventilation, g.shading::text AS shading,
         g.thermometer::text AS thermometer, g.glazing_layers, g.floor_area_m2
    FROM greenhouse_profiles g;`;

const PROFILE_SQL = `
  SELECT p.time_investment_amount,
         p.time_investment_unit::text AS time_investment_unit,
         p.time_investment_period::text AS time_investment_period
    FROM profiles p;`;

const CELL_SQL = `
  SELECT cc.cell_key, cc.latitude, cc.longitude, cc.hardiness_zone,
         cc.zone_source::text AS zone_source, cc.derived_hardiness_zone,
         cc.mean_annual_extreme_min_c,
         cc.last_frost_doy_p10, cc.last_frost_doy_p50, cc.last_frost_doy_p90,
         cc.first_frost_doy_p10, cc.first_frost_doy_p50, cc.first_frost_doy_p90,
         cc.growing_season_days, cc.soil_temp_10c_doy, cc.source_note,
         to_jsonb(cc.computed_at) #>> '{}' AS computed_at
    FROM climate_cells cc
   WHERE cc.cell_key = $1;`;

/** The four reads, and a forecast that is a committed recording rather than the sky. */
function readStepsOver(db: ProbeDatabase): GardenReadSteps {
  return {
    readSpaces: answering(db, SPACES_SQL),
    readGreenhouses: answering(db, GREENHOUSES_SQL),
    readProfile: answering(db, PROFILE_SQL),
    readCell: (cellKey: string) => answering(db, CELL_SQL, [cellKey])(),
    readForecast: () => Promise.resolve(FORECAST),
  };
}

/** A phone: a ledger, a season, the measurements, and the calls every write is made through. */
interface Device {
  readonly write: PlantingWriteSteps;
  readonly claim: ClaimSteps;
  /** What the ledger holds now, which a reinstall is the emptying of. */
  held: () => GardenLedger;
  /**
   * Writes down what the account still knows one thing by, the way the naming
   * screen does the moment before the device's own copy changes.
   */
  renameOnScreen: (id: string, wasCalled: string) => void;
  /** Drops that record, the way a rename that landed does. */
  forgetAccountName: (id: string) => Promise<void>;
  /** Whether this phone holds a garden to draw, which is what stops a second read. */
  hasGarden: () => boolean;
  /**
   * What this handset measured, by the key it measured for.
   *
   * A gardener key, so a sign-out and a reinstall both take it. It is what a
   * bed described after setting up is handed over with, because the season
   * carries the guarded reading and that is not a measurement; see
   * `garden/measured-cells.ts`.
   */
  measured: () => MeasuredCells;
  /** Writes one down, the way the place step of setting up does. */
  measure: (cell: ClimateCell) => void;
  /** Writes down the garden a read came back with, the way `use-restore.ts` does. */
  plant: (identities: GardenIdentities) => void;
  /** Throws everything away, which is what a reinstall does. */
  reinstall: () => void;
}

/** One phone, with the database calls behind it. */
function deviceOver(db: ProbeDatabase): Device {
  let ledger: GardenLedger = NO_LEDGER;
  let season = false;
  let measured: MeasuredCells = NO_MEASURED_CELLS;
  return {
    write: {
      readIdentities: () => Promise.resolve(ledger.spaces),
      readAccountNames: () => Promise.resolve(accountNamesIn(ledger)),
      readSpaces: answering(db, SPACES_SQL),
      addPlanting: addPlantingOver(db),
      remember: (spaceId, minted) => {
        ledger = withSpaceIdentity(ledger, spaceId, minted);
        return Promise.resolve();
      },
    },
    claim: {
      readLedger: () => Promise.resolve(ledger),
      forgetGardener: () => {
        ledger = NO_LEDGER;
        season = false;
        measured = NO_MEASURED_CELLS;
        return Promise.resolve(null);
      },
      claim: (profile: string) => {
        ledger = claimedBy(ledger, profile);
        return Promise.resolve(null);
      },
    },
    held: () => ledger,
    renameOnScreen: (id: string, wasCalled: string) => {
      ledger = withAccountName(ledger, id, wasCalled);
    },
    forgetAccountName: (id: string) => {
      ledger = withoutAccountName(ledger, id);
      return Promise.resolve();
    },
    hasGarden: () => season,
    measured: () => measured,
    measure: (cell: ClimateCell) => {
      measured = withMeasuredCell(measured, cell);
    },
    plant: (identities: GardenIdentities) => {
      for (const [spaceId, minted] of Object.entries(identities)) {
        ledger = withSpaceIdentity(ledger, spaceId, minted);
      }
      season = true;
    },
    reinstall: () => {
      ledger = NO_LEDGER;
      season = false;
      measured = NO_MEASURED_CELLS;
    },
  };
}

/** The days every plant in one space was stamped with, in order. */
async function plantingDaysIn(db: ProbeDatabase, spaceName: string): Promise<readonly string[]> {
  const rows = await db.query<{ day: string }>(
    `SELECT p.stage_entered_at::date::text AS day
       FROM plantings p
       JOIN garden_spaces s ON s.id = p.garden_space_id
      WHERE s.name = $1
      ORDER BY day;`,
    [spaceName],
  );
  return rows.rows.map((row) => row.day);
}

/**
 * Writes down what the account called a space, which is what both flows do
 * after the write and before anything else.
 *
 * @param device - The handset the identities are written down on.
 * @param space - The space.
 * @param written - What the write answered.
 * @throws {Error} When the write answered with no identities.
 */
async function recordHandOver(
  device: Device,
  space: GardenSpace,
  written: GardenWriteOutcome,
): Promise<void> {
  const minted = mintedIn(written);
  if (minted === null) throw new Error('the write answered with no identities.');
  await device.write.remember(space.id, minted);
  device.plant({ [space.id]: minted });
}

/** Sets a garden up the way onboarding does, and writes down what it was called. */
async function setUpGarden(db: ProbeDatabase, device: Device, space: GardenSpace): Promise<void> {
  // The place step derives the cell and writes it down before any of the rest
  // is answered, because nothing can state it again. `use-onboarding.ts` does
  // it in `settle`, and it is what a garden with no place behind it is handed
  // over with.
  device.measure(CELL);
  const written = await writeGarden(createGardenOver(db), {
    space,
    cell: CELL,
    crops: CROPS,
    timeInvestment: INVESTMENT,
  });
  await recordHandOver(device, space, written);
}

/**
 * Describes a whole new bed the way the Garden tab's own flow describes one.
 *
 * The place is not asked for a second time, and it is not written a second time
 * either: `onboarding/carry-over.ts` carries the gardener's answers over, and
 * the ledger names the `locations` row their garden already sits in, so the bed
 * joins it through `add_space`. That is the decision `handOver` in
 * `use-onboarding.ts` makes, made here the same way.
 *
 * No cell travels with it, because the place it joins already names one.
 *
 * @param db - The database.
 * @param device - The handset.
 * @param space - The bed the gardener described.
 * @throws {Error} When this handset can name no place the bed could join.
 */
async function describeAnotherBed(
  db: ProbeDatabase,
  device: Device,
  space: GardenSpace,
): Promise<void> {
  const place = placeFor(await device.write.readIdentities());
  if (place === null) throw new Error('This handset names no place a bed could join.');
  const written = await writeSpace(addSpaceOver(db), { space, location: place, crops: CROPS });
  await recordHandOver(device, space, written);
}

/**
 * Adds one plant to a space the way the Garden tab does.
 *
 * The plant is handed back because a count changed on it afterwards is about
 * that group, and the identity the write recorded for it is the one under the
 * device's own name for it.
 *
 * @param device - The handset.
 * @param space - The space it goes into, as the device held it before the add.
 * @returns The planting, as the device's own copy holds it.
 */
async function addRadishTo(device: Device, space: GardenSpace): Promise<Planting> {
  const planting = plantingFor({ space, crop: RADISH, struggle: null, today: TODAY });
  if (planting === null) throw new Error('No container in that bed could hold a radish.');
  const outcome = await publishPlantings(device.write, {
    space,
    cellKey: CELL.cell_key,
    plantings: [planting],
    crops: CROPS,
  });
  expect(outcome).toStrictEqual({ kind: 'written', count: 1 });
  return planting;
}

/** The garden as it stands once a plant has been added to a space. */
function holding(space: GardenSpace, planting: Planting): GardenSpace {
  return { ...space, plantings: [...space.plantings, planting] };
}

/** The day the gardener says the seed went in, wherever a case puts one in. */
const SOWN_ON = '2026-08-16';

/** A later day, for the case that proves a second send never overwrites the first. */
const SOWN_LATER = '2026-08-17';

/**
 * The same garden with one seed in the ground, as `season/sown.ts` leaves it.
 *
 * The status, the stage and both dates, which is the whole of what a completed
 * sowing job changes about a planting. The rule that derives it from the answer
 * log is `season/sown.ts` and it is proved in `season/sown.test.ts`; this is the
 * garden it hands on, in the same shape the gardener's own answers arrive in.
 *
 * @param space - The bed, as the device's own copy holds it.
 * @param plantingId - The plant whose seed went in.
 * @param on - The day the gardener says they sowed it.
 * @returns The bed, with that plant growing.
 */
function sownIn(space: GardenSpace, plantingId: string, on: string): GardenSpace {
  return {
    ...space,
    plantings: space.plantings.map((planting) =>
      planting.id === plantingId
        ? {
            ...planting,
            status: 'active' as const,
            current_stage_key: 'sown' as const,
            stage_entered_on: on,
            started_on: on,
          }
        : planting,
    ),
  };
}

/** The day the gardener looked at their plant and could see shoots. */
const LOOKED_ON = '2026-08-18';

/**
 * The same garden with one plant standing further along, as `season/observed.ts`
 * leaves it.
 *
 * The stage and the day it was reached, which is the whole of what answering a
 * question about a plant changes. The rule that derives it from the answer log
 * is `season/observed.ts` and it is proved in `season/observed.test.ts`; this is
 * the garden it hands on.
 *
 * @param space - The bed, as the device's own copy holds it.
 * @param plantingId - The plant the gardener looked at.
 * @param stageKey - The stage they say it has reached.
 * @param on - The day they looked.
 * @returns The bed, with that plant standing there.
 */
function grownIn(
  space: GardenSpace,
  plantingId: string,
  stageKey: 'germinated' | 'seedling',
  on: string,
): GardenSpace {
  return {
    ...space,
    plantings: space.plantings.map((planting) =>
      planting.id === plantingId
        ? { ...planting, current_stage_key: stageKey, stage_entered_on: on }
        : planting,
    ),
  };
}

/**
 * Every arrival the account has logged for the one plant in a bed, oldest first.
 *
 * Read as the owning role and never as the gardener, because the signed-in role
 * holds no privilege at all on `planting_stage_events` and is not meant to: the
 * reader that will choose its read privilege is the diary's first-of-the-year
 * badge and nothing builds it yet. The session is put back afterwards, so a case
 * carries on as the gardener it signed in as.
 *
 * @param db - The database.
 * @param spaceName - The bed the plant stands in.
 * @param gardener - The profile to sign back in as.
 * @returns The arrivals, oldest first.
 */
async function arrivalsLoggedFor(
  db: ProbeDatabase,
  spaceName: string,
  gardener: string,
): Promise<readonly { readonly from: string | null; readonly to: string; readonly on: string }[]> {
  await db.exec(`RESET ROLE;`);
  const rows = await db.query<{ from: string | null; to: string; on: string }>(
    `SELECT e.from_stage::text AS "from", e.to_stage::text AS "to",
            e.effective_at::date::text AS "on"
       FROM planting_stage_events e
       JOIN plantings p ON p.id = e.planting_id
       JOIN garden_spaces s ON s.id = p.garden_space_id
      WHERE s.name = $1
      ORDER BY e.effective_at, e.id;`,
    [spaceName],
  );
  await signIn(db, gardener);
  return rows.rows;
}

/** The calls a phone with no signal at all makes, which land nothing. */
function unreachable(device: Device): EditWriteSteps {
  const refused = (): Promise<{ error: { message: string } }> =>
    Promise.resolve({ error: { message: 'the network is not there' } });
  return {
    readIdentities: device.write.readIdentities,
    readAccountNames: device.write.readAccountNames,
    readSpaces: device.write.readSpaces,
    remember: device.write.remember,
    forgetAccountName: device.forgetAccountName,
    setName: refused,
    setLabel: refused,
    setFilled: refused,
    setContainerResting: refused,
    setCount: refused,
    setContainer: refused,
    setSown: refused,
    setStage: refused,
    setCover: refused,
    setMark: refused,
    setJobDone: refused,
    setSun: refused,
    setThermometer: refused,
    setVents: refused,
    setContainerSize: refused,
    setContainerCount: refused,
    setResting: refused,
    recordRestWhileAway: refused,
    recordRestOffer: refused,
    setStillTending: refused,
    setWatered: refused,
    setHardened: refused,
    setShaded: refused,
    setEmptyHanded: refused,
    setStillPicking: refused,
    setEnded: refused,
  };
}

/** What the account holds about the one plant in a bed. */
async function plantingHeldFor(
  db: ProbeDatabase,
  spaceName: string,
): Promise<{
  readonly status: string;
  readonly stage: string;
  readonly started: string | null;
}> {
  const rows = await db.query<{ status: string; stage: string; started: string | null }>(
    `SELECT p.status::text AS status, p.current_stage_key::text AS stage,
            p.started_at::date::text AS started
       FROM plantings p JOIN garden_spaces s ON s.id = p.garden_space_id
      WHERE s.name = $1;`,
    [spaceName],
  );
  const held = rows.rows[0];
  if (held === undefined) throw new Error(`The account holds no plant in ${spaceName}.`);
  return held;
}

/** The same garden with both answers moved, which is what the gardener changed. */
function answeredAgain(
  space: GardenSpace,
  name: string,
  counts: Readonly<Record<string, number>>,
): GardenSpace {
  return {
    ...space,
    name,
    plantings: space.plantings.map((planting) => ({
      ...planting,
      quantity: counts[planting.id] ?? planting.quantity,
    })),
  };
}

/** The calls a changed answer is written through, against the real database. */
function editStepsOver(db: ProbeDatabase, device: Device): EditWriteSteps {
  return {
    readIdentities: device.write.readIdentities,
    readAccountNames: device.write.readAccountNames,
    readSpaces: device.write.readSpaces,
    remember: device.write.remember,
    forgetAccountName: device.forgetAccountName,
    setName: setSpaceNameOver(db),
    setLabel: setContainerLabelOver(db),
    setFilled: setContainerFilledOver(db),
    setContainerResting: setContainerRestingOver(db),
    setCount: setCountOver(db),
    setContainer: setContainerOver(db),
    setSown: setSownOver(db),
    setStage: advanceStageOver(db),
    setCover: setCoverOver(db),
    setMark: setMarkOver(db),
    setJobDone: setJobDoneOver(db),
    setWatered: setWateredOver(db),
    setHardened: setHardenedOver(db),
    setShaded: setShadedOver(db),
    setEmptyHanded: setEmptyHandedOver(db),
    setStillPicking: setStillPickingOver(db),
    setEnded: setEndedOver(db),
    setSun: setSunOver(db),
    setThermometer: setThermometerOver(db),
    setVents: setVentsOver(db),
    setContainerSize: setContainerSizeOver(db),
    setContainerCount: setContainerCountOver(db),
    setResting: setRestingOver(db),
    recordRestWhileAway: recordRestWhileAwayOver(db),
    recordRestOffer: recordRestOfferOver(db),
    setStillTending: setStillTendingOver(db),
  };
}

/**
 * What the account calls one bed, by the identity the database minted.
 *
 * Named rather than found by name, because a rename is what these cases move
 * and looking the row up by what it is called would beg the question.
 *
 * @param db - The database.
 * @param spaceId - The `garden_spaces` row.
 * @returns The name it holds.
 * @throws {Error} When the signed-in gardener owns no such bed.
 */
async function nameHeldFor(db: ProbeDatabase, spaceId: string): Promise<string> {
  const rows = await db.query<{ name: string }>(`SELECT name FROM garden_spaces WHERE id = $1;`, [
    spaceId,
  ]);
  const held = rows.rows[0];
  if (held === undefined)
    throw new Error(`The account holds no bed with the identifier ${spaceId}.`);
  return held.name;
}

/** What the account holds about one bed and the single plant in it. */
async function answersHeldFor(
  db: ProbeDatabase,
  spaceName: string,
): Promise<{ readonly name: string; readonly quantity: number }> {
  const rows = await db.query<{ name: string; quantity: number }>(
    `SELECT s.name AS name, p.quantity
       FROM garden_spaces s JOIN plantings p ON p.garden_space_id = s.id
      WHERE s.name = $1;`,
    [spaceName],
  );
  const held = rows.rows[0];
  if (held === undefined) throw new Error(`The account holds no bed called ${spaceName}.`);
  return { name: held.name, quantity: held.quantity };
}

/** What one read came back with, in the shape it is only in when it found a garden. */
type RestoredGarden = Extract<GardenRestoreOutcome, { kind: 'restored' }>;

/**
 * The garden one read came back with, refusing anything else.
 *
 * @param outcome - What the read answered.
 * @returns The garden.
 * @throws {Error} When it answered anything but a garden.
 */
function restoredBy(outcome: GardenRestoreOutcome): RestoredGarden {
  if (outcome.kind !== 'restored') {
    const because = outcome.kind === 'out-of-reach' ? `: ${outcome.reason}` : '';
    throw new Error(`The read answered ${outcome.kind} rather than with a garden${because}`);
  }
  return outcome;
}

let db: ProbeDatabase;
let gardenerA: string;
let gardenerB: string;

/**
 * The bed one read came back with, by the name the gardener gave it.
 *
 * The whole read every time, because that is the only thing a reinstalled phone
 * can do: it holds nothing, so it asks for everything and picks its own bed out
 * of what arrives.
 *
 * @param name - What the gardener called the bed.
 * @returns The space, as the restore produced it.
 * @throws {Error} When the read came back without it.
 */
async function restoredSpace(name: string): Promise<GardenSpace> {
  const outcome = restoredBy(
    await restoreGarden(readStepsOver(db), { now: NOW, catalogue: CROP_CATALOGUE }),
  );
  const found = outcome.wire.spaces.find((held) => held.name === name);
  if (found === undefined) throw new Error('The read came back without that bed.');
  return found;
}

/**
 * The gardener answering a card that only ever happens once, all the way to the
 * account.
 *
 * Through the app's own modules and nothing else. `withJobDone` is the fold
 * `season/once.ts` makes into the season the device holds, `editsOwed` is what
 * notices the account has not heard it, and `publishEdits` is the send. Until
 * 21 August 2026 there was no such road: `garden/edits.ts` stated no edit of
 * that kind, so this helper called `set_job_done` directly and what it proved
 * was only that the read worked.
 *
 * @param device - The handset the answer is given on.
 * @param space - The bed as the account already holds it.
 * @param planting - The one plant the work was done to.
 * @param templateId - The template the answered card was written from.
 * @param on - The day the work happened.
 * @returns The garden the device now holds, and what reached the account.
 */
async function settleJob(
  device: Device,
  space: GardenSpace,
  planting: Planting,
  templateId: string,
  on: string,
): Promise<{ readonly held: GardenSpace; readonly sent: readonly GardenEdit[] }> {
  const held: GardenSpace = {
    ...space,
    plantings: space.plantings.map((one) =>
      one.id === planting.id ? withJobDone(one, templateId, on) : one,
    ),
  };
  const owed = editsOwed([held], knownAfter([space], NOTHING_PUBLISHED, []));
  const sent = await publishEdits(editStepsOver(db, device), {
    spaces: [held],
    cellKey: CELL.cell_key,
    edits: owed,
  });
  return { held, sent };
}

/**
 * The same bed once the seed went in and the plant is up and growing.
 *
 * Both answers below need one. A watering card is only ever offered for a plant
 * in the ground, and `plantingAfterHardeningDay` refuses to count a day onto
 * anything that is not `active`, so a bed of chosen-but-unsown plants is a
 * garden neither answer can happen in.
 *
 * @param space - The bed as setting up wrote it.
 * @returns The same bed with its plants growing.
 */
function growingIn(space: GardenSpace): GardenSpace {
  return {
    ...space,
    plantings: space.plantings.map((one) => ({
      ...one,
      status: 'active' as const,
      started_on: GROWING_SINCE,
      current_stage_key: GROWING_STAGE,
      stage_entered_on: GROWING_SINCE,
    })),
  };
}

/**
 * Every morning the real engine hands this bed a watering card, over the run of
 * days the crop's own cadence covers.
 *
 * The days rather than the cards, because the days are the claim: what the
 * gardener is asked, and on which mornings. The context is assembled here rather
 * than fetched, which is what `GenerationContext` is for: nothing is stood in
 * for except the clock, which the engine takes as an argument everywhere by
 * design. `watersThePlant` is the domain's own reader of which families these
 * are, so a fourth watering family is counted here without this file being told
 * about it.
 *
 * @param space - The bed, as the device or the read holds it.
 * @param from - The first morning counted, as `YYYY-MM-DD`.
 * @returns The mornings a card was handed over, in order.
 */
function wateringMorningsOver(space: GardenSpace, from: string): readonly string[] {
  const asked: string[] = [];
  for (let day = 0; day < MORNINGS_COUNTED; day += 1) {
    const date = new Date(Date.parse(`${from}T00:00:00Z`) + day * MS_PER_DAY)
      .toISOString()
      .slice(0, ISO_DATE_LENGTH);
    const context: GenerationContext = {
      at: new Date(`${date}T09:00:00.000Z`),
      today: date,
      units: defaultUnitPreferences('US'),
      space,
      crops: CROPS,
      climate: CELL,
      forecast: readForecast(FORECAST),
      // The seeded season's own week, and these three mornings are the first
      // three days of it, so every one of them is a day it was issued for.
      forecastReach: 'reaches_today',
      minutesAWeek: MINUTES_A_WEEK,
      openTasks: [],
      unanswered: [],
      releasedToday: 0,
      releasedThisWeek: 0,
    };
    const { validated } = validateCandidates(context, generateCandidates(context).candidates);
    if (validated.some((candidate) => watersThePlant(candidate.family))) asked.push(date);
  }
  return asked;
}

/**
 * The gardener answering, all the way to the account, whatever the answer was.
 *
 * The app's own modules and nothing else: `editsOwed` is what notices the
 * account has not heard it and `publishEdits` is the send. It refuses a run the
 * account did not take whole, because a case that silently sent nothing would
 * pass a reinstall assertion for the wrong reason.
 *
 * @param device - The handset the answer is given on.
 * @param before - The garden as the account already holds it.
 * @param after - The garden with the answer folded in.
 * @returns What reached the account, and what it is now known to hold.
 */
async function publishOwed(
  device: Device,
  before: readonly GardenSpace[],
  after: readonly GardenSpace[],
  known: PublishedAnswers,
): Promise<{ readonly sent: readonly GardenEdit[]; readonly known: PublishedAnswers }> {
  const owed = editsOwed(after, known);
  const sent = await publishEdits(editStepsOver(db, device), {
    spaces: [...after],
    cellKey: CELL.cell_key,
    edits: owed,
  });
  if (sent.length !== owed.length) {
    throw new Error(
      `The account took ${String(sent.length)} of ${String(owed.length)} answers: ` +
        `${owed.map((edit) => edit.kind).join(', ')}.`,
    );
  }
  return { sent, known: knownAfter([...before], known, sent) };
}

beforeAll(async () => {
  db = await createProbeDatabase();
  const [first, second] = await gardeners(db);
  if (first === undefined || second === undefined) {
    throw new Error('The probe database seeds two gardeners; it seeded fewer.');
  }
  gardenerA = first;
  gardenerB = second;

  // The probe database seeds one garden per gardener, so that the row level
  // security probes have something to be about. Neither is this slice's, and a
  // whole-garden read finds every space a gardener owns, so both are put behind
  // the gardener the same way the app would. Archived rather than deleted,
  // because that is the state a real garden reaches and the read has to skip.
  await db.exec(`RESET ROLE;`);
  await db.exec(`UPDATE garden_spaces SET archived_at = now();`);
});

describe('a phone that has never seen the garden', () => {
  it('finds the whole garden waiting for it', async () => {
    const space = spaceOf('space-reinstalled', 'The bed that was set up first');
    await signIn(db, gardenerA);

    const phone = deviceOver(db);
    await setUpGarden(db, phone, space);
    await addRadishTo(phone, space);

    // The reinstall. Everything the phone knew is gone: the ledger, and with it
    // the season every tab is drawn from.
    phone.reinstall();
    expect(phone.held()).toStrictEqual(NO_LEDGER);
    expect(phone.hasGarden()).toBe(false);

    // Signing in on the new handset. Nothing is claimed yet, so nothing is
    // thrown away, and the database is asked because the device holds nothing.
    expect(await settleHandset(phone.claim, gardenerA)).toBe('kept');
    expect(readIsWanted(false, phone.hasGarden())).toBe(true);

    const outcome = restoredBy(
      await restoreGarden(readStepsOver(db), { now: NOW, catalogue: CROP_CATALOGUE }),
    );

    // The garden, whole: the bed the gardener made, and both plants in it. The
    // one sown at setting up, and the one added afterwards which before this
    // slice reached the database and could never be read back out of it.
    const [restored] = outcome.wire.spaces;
    if (restored === undefined) throw new Error('The read came back with no space.');
    expect(outcome.wire.spaces).toHaveLength(1);
    expect(restored.name).toBe(space.name);
    expect(restored.containers.map((held) => held.label)).toStrictEqual([CONTAINER_LABEL]);
    expect(restored.plantings.map((held) => held.crop_slug)).toStrictEqual([
      RADISH.slug,
      RADISH.slug,
    ]);
    expect(restored.plantings.map((held) => held.stage_entered_on).sort()).toStrictEqual([
      TODAY,
      '2027-04-14',
    ]);

    // The week the gardener answered at setting up, not the column's default.
    // A default coming back would replan the whole season smaller than they
    // asked for, with nothing on any screen to say why.
    expect(outcome.wire.timeInvestment).toStrictEqual(INVESTMENT);
    expect(Object.keys(outcome.wire.crops)).toStrictEqual([RADISH.slug]);
    expect(outcome.wire.climate.cell_key).toBe(CELL.cell_key);

    // Every identifier is the database's own, on both sides, which is what lets
    // the next plant reach it with no second mapping beside the ledger.
    const [identity] = outcome.identities;
    if (identity === undefined) throw new Error('The read named no space.');
    expect(identity.spaceId).toBe(restored.id);
    expect(identity.minted.space).toBe(restored.id);
    expect(identity.minted.containers).toStrictEqual(
      Object.fromEntries(restored.containers.map((held) => [held.id, held.id])),
    );

    // And the proof that it is a garden and not a picture of one: a third plant
    // added to the garden that came back lands in the database.
    phone.plant(Object.fromEntries(outcome.identities.map((one) => [one.spaceId, one.minted])));
    await addRadishTo(phone, restored);
    expect(await plantingDaysIn(db, space.name)).toStrictEqual([TODAY, TODAY, '2027-04-14']);

    // The phone now holds the garden, so nothing asks the database again. That
    // is the whole of the rule that stops one garden becoming two.
    expect(readIsWanted(false, phone.hasGarden())).toBe(false);
  });

  it('leaves a plant standing whose crop this build does not carry', async () => {
    // A build whose catalogue is older or newer than the crops this project has
    // published. The row stays exactly where it is and comes back the next time
    // the app carries its record; refusing the whole garden over one crop would
    // leave no way back.
    await signIn(db, gardenerA);
    const outcome = restoredBy(await restoreGarden(readStepsOver(db), { now: NOW, catalogue: {} }));

    const [restored] = outcome.wire.spaces;
    if (restored === undefined) throw new Error('The read came back with no space.');
    expect(restored.containers).toHaveLength(1);
    expect(restored.plantings).toStrictEqual([]);
  });
});

describe('a gardener who has no garden', () => {
  it('is sent to setting up rather than told nothing could be read', async () => {
    await signIn(db, gardenerB);

    const outcome = await restoreGarden(readStepsOver(db), {
      now: NOW,
      catalogue: CROP_CATALOGUE,
    });

    expect(outcome).toStrictEqual({ kind: 'no-garden' });
  });
});

/** Which fault a read met, where it met one at all. */
function faultOf(outcome: GardenRestoreOutcome): string {
  return outcome.kind === 'out-of-reach' ? outcome.fault : outcome.kind;
}

describe('a read that did not happen', () => {
  it('is never mistaken for a gardener with no garden', async () => {
    await signIn(db, gardenerA);
    const phone = deviceOver(db);
    // A phone holding a season and no ledger, which is every garden written
    // before `create_garden` handed its identities back.
    phone.plant({});

    const refused: GardenReadSteps = {
      ...readStepsOver(db),
      // Status 0 with no code, which is what this client answers with for a
      // request that never reached the database. It is `never_delivered`, and the
      // sentence a gardener reads for it is the one about being back in range.
      readSpaces: () =>
        Promise.resolve({ data: null, error: { message: 'no signal', code: '' }, status: 0 }),
    };
    const timedOut: GardenReadSteps = {
      ...readStepsOver(db),
      readSpaces: () => Promise.reject(new Error('the request timed out')),
    };

    // Neither is `no-garden`, which is the one thing that must never happen: a
    // gardener with a season of work sent back through setting up because a
    // phone was on a train.
    expect(await restoreGarden(refused, { now: NOW, catalogue: CROP_CATALOGUE })).toStrictEqual({
      kind: 'out-of-reach',
      fault: 'never_delivered',
      reason: 'no signal',
    });
    expect(await restoreGarden(timedOut, { now: NOW, catalogue: CROP_CATALOGUE })).toStrictEqual({
      kind: 'out-of-reach',
      fault: 'never_delivered',
      reason: 'the request timed out',
    });

    // And the copy the phone already had is untouched, because nothing about a
    // failed read is written anywhere.
    expect(phone.hasGarden()).toBe(true);
    expect(await plantingDaysIn(db, 'The bed that was set up first')).toHaveLength(3);
  });

  /**
   * Which fault a read met, over the real garden and the real migrations.
   *
   * **This is the case the captain met on 1 September 2026 and it is a fault of
   * its own, which none of the causes anybody had enumerated describes.** Row level
   * security was on for `climate_cells` with no policy behind it, so the read
   * came back at HTTP 200, with no error and with no rows. Nothing refused
   * anything and nothing failed to parse; the read simply answered with none of
   * what a garden needs. A fix that only told a network failure from a refusal
   * would still have put this one in the wrong bucket, and the gardener would
   * still have been told to come back when they were in range.
   *
   * Each of these is the read really taking that path rather than a fault named
   * into an outcome, because the whole defect was that the app worked the fault
   * out correctly and then said something else.
   */
  it('says the read answered with none of the rows a garden needs', async () => {
    await signIn(db, gardenerA);
    // Exactly what the hosted project answered: 200, no error, nought rows.
    const noCell: GardenReadSteps = {
      ...readStepsOver(db),
      readCell: () => Promise.resolve({ data: [], error: null, status: 200 }),
    };

    const outcome = await restoreGarden(noCell, { now: NOW, catalogue: CROP_CATALOGUE });

    expect(outcome).toStrictEqual({
      kind: 'out-of-reach',
      fault: 'nothing_there',
      reason: 'the place this garden sits in names no climate cell',
    });
  });

  /**
   * The named reasons a read may lose the control, at the wire they arrive on.
   *
   * **The first is the class of cause behind 1 September 2026.** A grant or a
   * policy that will not let this gardener read a table is Postgres's own
   * `42501 insufficient_privilege`, and PostgREST answers it at 403. It was read
   * as a request that never arrived until 2 September 2026, because the question
   * put to the reply was `askingWasAnswered`, which is about a function and reads
   * that status as a request stopped at the door in front of one. There is no
   * function in front of a plain table read, so on this road it is the database
   * answering with a definite no, and the gardener was told to come back when
   * they were in range over a refusal no amount of waiting could ever clear.
   *
   * **The second is a request PostgREST will not accept at all**, which is its
   * own `PGRST1` group. Such a request is wrong in this build, so it is wrong on
   * every attempt of it, and no press changes that either.
   *
   * The named list is the whole of it, and the test under this one is the rest
   * of the partition. Read the pair together: a boundary drawn on the status
   * number was redrawn three times and swept in something clearable each time,
   * so what is named here is what may take the control away rather than what
   * may keep it.
   */
  it('says the database itself refused the read, for each reason a refusal names', async () => {
    await signIn(db, gardenerA);
    const refusedByAPolicy: GardenReadSteps = {
      ...readStepsOver(db),
      readSpaces: () =>
        Promise.resolve({
          data: null,
          error: { message: 'permission denied for table garden_spaces', code: '42501' },
          status: 403,
        }),
    };
    // PostgREST declining to parse what this build asked it for, at 400 with a
    // code out of its own request group.
    const aRequestPostgrestWillNotTake: GardenReadSteps = {
      ...readStepsOver(db),
      readSpaces: () =>
        Promise.resolve({
          data: null,
          error: {
            message: 'unexpected "n" expecting "not" or operator (eq, gt, ...)',
            code: 'PGRST100',
          },
          status: 400,
        }),
    };

    for (const steps of [refusedByAPolicy, aRequestPostgrestWillNotTake]) {
      expect(faultOf(await restoreGarden(steps, { now: NOW, catalogue: CROP_CATALOGUE }))).toBe(
        'refused',
      );
    }
  });

  /**
   * Everything else the database can answer, none of which is a refusal.
   *
   * **Being wrong about these costs more than being wrong the old way did**, so
   * this is where the whole rest of the partition is measured rather than the
   * shapes somebody happened to think of. The first three are the database
   * saying the trouble is at our end and is about to pass: a schema cache that
   * has not loaded and a pooler with no connection to hand over are PostgREST's
   * own connection layer at 503, and a session the client has not refreshed yet
   * is `PGRST301` at 401.
   *
   * The 404 pair is the interesting one, and it is why the rule is read off the
   * code rather than off the status. `PGRST205` is a table this build asks for
   * that PostgREST's schema cache has not caught up with, which is what a
   * project answers with in the window after a migration is applied by hand;
   * `42P01` is a table that really is not there. One status, two causes, and
   * nothing this phone can read tells them apart, so both take the answer that
   * leaves the gardener a way forward. `42703` is the same argument at 400: a
   * column a project behind on its migrations has not got yet looks exactly like
   * a column this build asked for by mistake.
   *
   * The last is the one nobody has modelled, and it is here because the default
   * is a decision rather than a leftover: a reply this build has never seen is
   * not known to be unclearable, and a wrong dead end shuts a gardener out of
   * their own garden while an unnecessary press costs them one press.
   */
  it('keeps every answer but a named refusal on the case that still offers a press', async () => {
    await signIn(db, gardenerA);
    const schemaCacheNotLoaded: GardenReadSteps = {
      ...readStepsOver(db),
      readSpaces: () =>
        Promise.resolve({
          data: null,
          error: { message: 'Could not query the database for the schema cache', code: 'PGRST002' },
          status: 503,
        }),
    };
    const noConnectionToHandOver: GardenReadSteps = {
      ...readStepsOver(db),
      readSpaces: () =>
        Promise.resolve({
          data: null,
          error: {
            message: 'Timed out acquiring connection from connection pool',
            code: 'PGRST003',
          },
          status: 503,
        }),
    };
    const sessionNotTaken: GardenReadSteps = {
      ...readStepsOver(db),
      readSpaces: () =>
        Promise.resolve({
          data: null,
          error: { message: 'JWSError JWSInvalidSignature', code: 'PGRST301' },
          status: 401,
        }),
    };
    const nobodyHasModelledThis: GardenReadSteps = {
      ...readStepsOver(db),
      readSpaces: () =>
        Promise.resolve({
          data: null,
          error: { message: 'the far end said something new', code: 'PGRSTXXX' },
          status: 418,
        }),
    };

    const tableNotInTheSchemaCache: GardenReadSteps = {
      ...readStepsOver(db),
      readSpaces: () =>
        Promise.resolve({
          data: null,
          error: {
            message: "Could not find the table 'public.garden_spaces' in the schema cache",
            code: 'PGRST205',
          },
          status: 404,
        }),
    };
    const noSuchTable: GardenReadSteps = {
      ...readStepsOver(db),
      readSpaces: () =>
        Promise.resolve({
          data: null,
          error: { message: 'relation "public.garden_spaces" does not exist', code: '42P01' },
          status: 404,
        }),
    };
    const noSuchColumn: GardenReadSteps = {
      ...readStepsOver(db),
      readSpaces: () =>
        Promise.resolve({
          data: null,
          error: { message: 'column garden_spaces.nothing does not exist', code: '42703' },
          status: 400,
        }),
    };

    for (const steps of [
      schemaCacheNotLoaded,
      noConnectionToHandOver,
      sessionNotTaken,
      tableNotInTheSchemaCache,
      noSuchTable,
      noSuchColumn,
      nobodyHasModelledThis,
    ]) {
      expect(faultOf(await restoreGarden(steps, { now: NOW, catalogue: CROP_CATALOGUE }))).toBe(
        'not_ready',
      );
    }
  });

  it('keeps a reply nothing at the far end wrote apart from that refusal', async () => {
    await signIn(db, gardenerA);
    // The other side of the same boundary. Status 0 with an empty code is this
    // client answering for a request that reached no database at all, which
    // `PostgrestBuilder` writes for a dropped connection and for a timeout
    // alike; a gateway's own page carries a status and no code, because its body
    // is not PostgREST's error shape. Neither was refused by anybody, and both
    // are what a phone in a garden gets.
    const droppedOnTheWay: GardenReadSteps = {
      ...readStepsOver(db),
      readSpaces: () =>
        Promise.resolve({
          data: null,
          error: { message: 'Network request failed', code: '' },
          status: 0,
        }),
    };
    const stoppedAtAGateway: GardenReadSteps = {
      ...readStepsOver(db),
      readSpaces: () =>
        Promise.resolve({
          data: null,
          error: { message: '<html>502 Bad Gateway</html>' },
          status: 502,
        }),
    };

    for (const steps of [droppedOnTheWay, stoppedAtAGateway]) {
      expect(faultOf(await restoreGarden(steps, { now: NOW, catalogue: CROP_CATALOGUE }))).toBe(
        'never_delivered',
      );
    }
  });

  it('says the rows that came back do not make a garden', async () => {
    await signIn(db, gardenerA);
    // A row the schema will not take, which is what a database that has moved
    // under this build answers with. It is not a refusal and it is not silence.
    const unreadable: GardenReadSteps = {
      ...readStepsOver(db),
      readSpaces: () =>
        Promise.resolve({
          data: [{ id: 'a space with nothing else on it' }],
          error: null,
          status: 200,
        }),
    };

    expect(faultOf(await restoreGarden(unreadable, { now: NOW, catalogue: CROP_CATALOGUE }))).toBe(
      'unreadable',
    );
  });

  it('says the garden was read and the sky was not', async () => {
    await signIn(db, gardenerA);
    // Every row of the garden is in hand and only the forecast is missing, which
    // is the one failure on this road that leaves the garden entirely known.
    const noSky: GardenReadSteps = {
      ...readStepsOver(db),
      readForecast: () => Promise.reject(new Error('the forecast could not be fetched')),
    };

    expect(await restoreGarden(noSky, { now: NOW, catalogue: CROP_CATALOGUE })).toStrictEqual({
      kind: 'out-of-reach',
      fault: 'no_forecast',
      reason: 'the forecast could not be fetched',
    });
  });

  it('is what a read half of which failed answers with too', async () => {
    // The spaces came back and the week did not. A garden planned against a
    // default week is a garden planned wrong, and there is nothing on any screen
    // that would say so, so nothing is drawn at all.
    await signIn(db, gardenerA);
    const halfRead: GardenReadSteps = {
      ...readStepsOver(db),
      readProfile: () =>
        Promise.resolve({ data: null, error: { message: 'no signal', code: '' }, status: 0 }),
    };

    expect((await restoreGarden(halfRead, { now: NOW, catalogue: CROP_CATALOGUE })).kind).toBe(
      'out-of-reach',
    );
  });
});

describe('a phone holding a garden already', () => {
  it('is not read into a second copy of the same garden', () => {
    // The device has the last word and is read first. A phone that already holds
    // the gardener's season asks the database nothing at all, whether it has
    // finished answering or not.
    expect(readIsWanted(true, false)).toBe(false);
    expect(readIsWanted(false, true)).toBe(false);
    expect(readIsWanted(false, false)).toBe(true);
  });

  it("shows one gardener nothing of another gardener's garden", async () => {
    const theirs = spaceOf('space-second-gardener', "The second gardener's bed");
    const phone = deviceOver(db);

    await signIn(db, gardenerA);
    await setUpGarden(db, phone, spaceOf('space-first-gardener', "The first gardener's bed"));
    expect(phone.hasGarden()).toBe(true);
    expect(await settleHandset(phone.claim, gardenerA)).toBe('kept');

    await signIn(db, gardenerB);
    await setUpGarden(db, deviceOver(db), theirs);

    // The same handset, a different account. Everything the first gardener told
    // this phone goes, because none of it is the second gardener's.
    expect(await settleHandset(phone.claim, gardenerB)).toBe('cleared');
    expect(phone.held()).toStrictEqual(claimedBy(NO_LEDGER, gardenerB));
    expect(phone.hasGarden()).toBe(false);

    const outcome = restoredBy(
      await restoreGarden(readStepsOver(db), { now: NOW, catalogue: CROP_CATALOGUE }),
    );
    expect(outcome.wire.spaces.map((held) => held.name)).toStrictEqual([theirs.name]);
  });
});

describe('an answer the gardener changed', () => {
  beforeAll(async () => {
    // Every garden the cases above wrote is put behind its gardener, for the
    // reason the seeded ones were: none of it is this case's, and a
    // whole-garden read finds every space a gardener owns.
    await db.exec(`RESET ROLE;`);
    await db.exec(`UPDATE garden_spaces SET archived_at = now() WHERE archived_at IS NULL;`);
  });

  it('is the answer the garden comes back with', async () => {
    await signIn(db, gardenerA);
    const space = spaceOf('space-answered-again', 'The bed whose answers moved');

    const [sown] = space.plantings;
    if (sown === undefined) throw new Error('The bed was set up holding no plant.');

    const phone = deviceOver(db);
    await setUpGarden(db, phone, space);
    // A second plant, added the way the Garden tab adds one. Its identity
    // reaches the ledger from `add_planting` rather than from the write that
    // set the garden up, so counting it again exercises the other of the two
    // ways a plant is ever named.
    const later = await addRadishTo(phone, space);
    const garden = holding(space, later);

    // What the account holds the moment the garden is written, which is what
    // the app marks without sending: a bed and a plant that have just appeared
    // were written whole by the flows above.
    const known = knownAfter([garden], NOTHING_PUBLISHED, []);

    // The two answers the Garden tab lets a gardener change from the bed
    // itself: the pencil beside its title, and the count the `Add more` form
    // behind a plant's own screen moves. It was the row at the foot of the space
    // and the counted field over each group until the captain's playtest of 11
    // September 2026, and the title is what carries the bed's half of the claim
    // now.
    const changed = answeredAgain(garden, 'The far beds', { [sown.id]: 4, [later.id]: 3 });
    const owed = editsOwed([changed], known);
    expect(owed).toStrictEqual([
      { kind: 'name', spaceId: changed.id, name: 'The far beds' },
      { kind: 'count', spaceId: changed.id, plantingId: sown.id, count: 4 },
      { kind: 'count', spaceId: changed.id, plantingId: later.id, count: 3 },
    ]);

    const sent = await publishEdits(editStepsOver(db, phone), {
      spaces: [changed],
      cellKey: CELL.cell_key,
      edits: owed,
    });
    expect(sent).toStrictEqual(owed);

    // The reinstall. Everything the phone knew is gone, including both answers.
    phone.reinstall();
    expect(await settleHandset(phone.claim, gardenerA)).toBe('kept');
    const outcome = restoredBy(
      await restoreGarden(readStepsOver(db), { now: NOW, catalogue: CROP_CATALOGUE }),
    );

    const [restored] = outcome.wire.spaces;
    if (restored === undefined) throw new Error('The read came back with no space.');
    expect(restored.name).toBe('The far beds');
    expect(restored.plantings.map((held) => held.quantity).sort()).toStrictEqual([3, 4]);
    // And the answers the gardener never changed are still the ones they gave,
    // so a change reached the two columns it named and nothing else.
    expect(restored.purpose).toBe(space.purpose);
    expect(restored.plantings.map((held) => held.crop_slug)).toStrictEqual([
      RADISH.slug,
      RADISH.slug,
    ]);
  });

  /**
   * How a bed answered in bands is described, and how it is described once the
   * gardener has measured its depth again.
   *
   * Three different bands, so a send that put an answer in the wrong place
   * would come back naming the wrong side rather than matching by accident.
   */
  const AS_DESCRIBED = { depth: '20cm-30cm', length: '1m-2m', width: 'under-1m' } as const;
  const MEASURED_AGAIN = { ...AS_DESCRIBED, depth: '30cm-60cm' } as const;

  /**
   * One bed as a gardener who pressed a band for every side leaves it.
   *
   * The figures are read off the bands through the product's own derivation
   * rather than written down beside them, because a figure typed out by hand is
   * one that can disagree with the answer above it, and a bed whose band and
   * figure disagree is the one state `containerSchema` and
   * `0056_what_the_gardener_said_about_a_container.sql` both say cannot exist.
   *
   * @param bed - The container as `spaceOf` built it, which states figures alone.
   * @param bands - The three answers.
   * @returns The bed, with all seven size columns on it.
   */
  function answeredInBands(
    bed: Container,
    bands: {
      readonly depth: ContainerDepthBand;
      readonly length: ContainerLengthBand;
      readonly width: ContainerLengthBand;
    },
  ): Container {
    const depthCm = figureOf(bandNamed('depth', bands.depth));
    const lengthCm = figureOf(bandNamed('length', bands.length));
    const widthCm = figureOf(bandNamed('width', bands.width));
    return {
      ...bed,
      depth_cm: depthCm,
      depth_band: bands.depth,
      length_cm: lengthCm,
      length_band: bands.length,
      width_cm: widthCm,
      width_band: bands.width,
      volume_l: bedVolumeLitres(lengthCm, widthCm, depthCm),
    };
  }

  it('is the band the gardener pressed, and not only the figure it means', async () => {
    // The one edit that carries an answer rather than a figure alone. A bed
    // whose bands did not survive the send would come back saying the gardener
    // had measured every side themselves, which is what `sizeAnswerFor` reads an
    // absent band as and is a claim about them that is not true.
    await signIn(db, gardenerA);
    const space = spaceOf('space-measured-again', 'The bed measured again');
    const [bed] = space.containers;
    if (bed === undefined) throw new Error('The bed was set up holding nothing to grow in.');

    const described: GardenSpace = { ...space, containers: [answeredInBands(bed, AS_DESCRIBED)] };
    const deeper = answeredInBands(bed, MEASURED_AGAIN);
    const resized: GardenSpace = { ...described, containers: [deeper] };

    const phone = deviceOver(db);
    await setUpGarden(db, phone, described);

    const owed = editsOwed([resized], knownAfter([described], NOTHING_PUBLISHED, []));
    expect(owed).toStrictEqual([
      {
        kind: 'containerSize',
        spaceId: space.id,
        containerId: bed.id,
        size: sizeOfContainer(deeper),
      },
    ]);

    const sent = await publishEdits(editStepsOver(db, phone), {
      spaces: [resized],
      cellKey: CELL.cell_key,
      edits: owed,
    });
    expect(sent).toStrictEqual(owed);

    // The reinstall. Everything the phone knew is gone, the bands included.
    phone.reinstall();
    expect(await settleHandset(phone.claim, gardenerA)).toBe('kept');
    const restored = await restoredSpace(space.name);
    const [held] = restored.containers;
    if (held === undefined) throw new Error('The bed came back holding nothing to grow in.');

    // All seven answers in one comparison, which is what makes this a claim
    // about the whole size rather than about the one side that moved: the two
    // the gardener never touched are still bands, and the depth is the band they
    // pressed rather than the band its figure happens to fall in.
    expect(sizeOfContainer(held)).toStrictEqual(sizeOfContainer(deeper));
  });

  it('stays on the handset where nothing there can name the plant', async () => {
    // A garden whose ledger was written before the plantings travelled, which
    // is every garden set up against a project without
    // `0022_changing_a_bed_and_its_plants.sql`. The bed is named and the plants
    // are not, so what the gardener calls the bed reaches the account and a
    // count does not.
    await signIn(db, gardenerA);
    const space = spaceOf('space-named-without-its-plants', 'The bed named before its plants were');
    const [sown] = space.plantings;
    if (sown === undefined) throw new Error('The bed was set up holding no plant.');

    const phone = deviceOver(db);
    await setUpGarden(db, phone, space);
    const named = phone.held().spaces[space.id];
    if (named === undefined) throw new Error('Setting up named no space.');
    await phone.write.remember(space.id, { ...named, plantings: undefined });

    const changed = answeredAgain(space, 'The bed under its second name', { [sown.id]: 7 });
    const owed = editsOwed([changed], knownAfter([space], NOTHING_PUBLISHED, []));
    const sent = await publishEdits(editStepsOver(db, phone), {
      spaces: [changed],
      cellKey: CELL.cell_key,
      edits: owed,
    });

    // The bed's own answer landed and the count did not, so the count is still
    // owed and the next change to any answer carries it again.
    expect(sent).toStrictEqual([
      { kind: 'name', spaceId: space.id, name: 'The bed under its second name' },
    ]);
    expect(await answersHeldFor(db, 'The bed under its second name')).toStrictEqual({
      name: 'The bed under its second name',
      quantity: 1,
    });
  });
});

describe('a seed the gardener put in the ground', () => {
  beforeAll(async () => {
    // Every garden the cases above wrote is put behind its gardener, for the
    // reason the seeded ones were: none of it is this case's, and a
    // whole-garden read finds every space a gardener owns.
    await db.exec(`RESET ROLE;`);
    await db.exec(`UPDATE garden_spaces SET archived_at = now() WHERE archived_at IS NULL;`);
  });

  it('is still in the ground after a reinstall', async () => {
    await signIn(db, gardenerA);
    const space = spaceOf('space-sown', 'The bed whose seed went in');
    const [chosen] = space.plantings;
    if (chosen === undefined) throw new Error('The bed was set up holding no plant.');

    const phone = deviceOver(db);
    await setUpGarden(db, phone, space);

    // What the account holds the moment the garden is written: a plant chosen
    // and nothing in the ground, which is what both flows write.
    expect(await plantingHeldFor(db, space.name)).toStrictEqual({
      status: 'planned',
      stage: 'sown',
      started: null,
    });

    // The answer. `season/sown.ts` is what turns a sowing job answered Done into
    // this planting, and `season/sown.test.ts` is where that rule is proved; the
    // garden it leaves behind is what this file is about.
    const growing = sownIn(space, chosen.id, SOWN_ON);
    const owed = editsOwed([growing], knownAfter([space], NOTHING_PUBLISHED, []));
    expect(owed).toStrictEqual([
      { kind: 'sown', spaceId: space.id, plantingId: chosen.id, on: SOWN_ON },
      // Where it stands travels beside it, and writes nothing: the stage a seed
      // enters is the one the row was already written with. It is sent all the
      // same, because the account holding a plant anywhere is only ever
      // something a send said; see `edits.ts`.
      { kind: 'stage', spaceId: space.id, plantingId: chosen.id, stageKey: 'sown', on: SOWN_ON },
    ]);

    const sent = await publishEdits(editStepsOver(db, phone), {
      spaces: [growing],
      cellKey: CELL.cell_key,
      edits: owed,
    });
    expect(sent).toStrictEqual(owed);
    expect(await plantingHeldFor(db, space.name)).toStrictEqual({
      status: 'active',
      stage: 'sown',
      started: SOWN_ON,
    });

    // The reinstall. Everything the phone knew is gone, including the answer
    // that put the seed in and the season derived from it.
    phone.reinstall();
    expect(await settleHandset(phone.claim, gardenerA)).toBe('kept');
    const outcome = restoredBy(
      await restoreGarden(readStepsOver(db), { now: NOW, catalogue: CROP_CATALOGUE }),
    );

    const [restored] = outcome.wire.spaces;
    if (restored === undefined) throw new Error('The read came back with no space.');
    const [plant] = restored.plantings;
    if (plant === undefined) throw new Error('The bed came back holding no plant.');
    expect(plant.status).toBe('active');
    expect(plant.current_stage_key).toBe('sown');
    expect(plant.started_on).toBe(SOWN_ON);
    expect(plant.stage_entered_on).toBe(SOWN_ON);
  });

  it('lands on the run after the one that had no signal', async () => {
    await signIn(db, gardenerA);
    const space = spaceOf('space-sown-offline', 'The bed answered with no signal');
    const [chosen] = space.plantings;
    if (chosen === undefined) throw new Error('The bed was set up holding no plant.');

    const phone = deviceOver(db);
    await setUpGarden(db, phone, space);
    const growing = sownIn(space, chosen.id, SOWN_ON);

    // The run in the garden, with nothing to send to. Nothing landed, so the
    // account is unchanged and the answer is still owed.
    const known = knownAfter([space], NOTHING_PUBLISHED, []);
    const offline = await publishEdits(unreachable(phone), {
      spaces: [growing],
      cellKey: CELL.cell_key,
      edits: editsOwed([growing], known),
    });
    expect(offline).toStrictEqual([]);
    expect(await plantingHeldFor(db, space.name)).toStrictEqual({
      status: 'planned',
      stage: 'sown',
      started: null,
    });

    // The run after it, with the signal back. The answer is owed because the
    // one before it landed nothing, and this time it lands.
    const afterOffline = knownAfter([growing], known, offline);
    const sent = await publishEdits(editStepsOver(db, phone), {
      spaces: [growing],
      cellKey: CELL.cell_key,
      edits: editsOwed([growing], afterOffline),
    });
    expect(sent).toStrictEqual([
      { kind: 'sown', spaceId: space.id, plantingId: chosen.id, on: SOWN_ON },
      { kind: 'stage', spaceId: space.id, plantingId: chosen.id, stageKey: 'sown', on: SOWN_ON },
    ]);
    expect(await plantingHeldFor(db, space.name)).toStrictEqual({
      status: 'active',
      stage: 'sown',
      started: SOWN_ON,
    });
  });

  it('is written once however many times it is sent', async () => {
    await signIn(db, gardenerA);
    const space = spaceOf('space-sown-twice', 'The bed told twice');
    const [chosen] = space.plantings;
    if (chosen === undefined) throw new Error('The bed was set up holding no plant.');

    const phone = deviceOver(db);
    await setUpGarden(db, phone, space);
    const growing = sownIn(space, chosen.id, SOWN_ON);
    const edits = editsOwed([growing], knownAfter([space], NOTHING_PUBLISHED, []));
    const steps = editStepsOver(db, phone);

    expect(
      await publishEdits(steps, { spaces: [growing], cellKey: CELL.cell_key, edits }),
    ).toStrictEqual(edits);
    // The same answer again, which is what a phone that could not tell whether
    // the first one landed sends. The function moves a plant that is still
    // chosen and leaves any other exactly as it is, so this writes nothing and
    // is not a refusal either.
    expect(
      await publishEdits(steps, { spaces: [growing], cellKey: CELL.cell_key, edits }),
    ).toStrictEqual(edits);

    expect(await plantingHeldFor(db, space.name)).toStrictEqual({
      status: 'active',
      stage: 'sown',
      started: SOWN_ON,
    });
    // And a second day never overwrites the first, because the plant is no
    // longer the one this function moves.
    const later = sownIn(space, chosen.id, SOWN_LATER);
    await publishEdits(steps, {
      spaces: [later],
      cellKey: CELL.cell_key,
      edits: editsOwed([later], knownAfter([space], NOTHING_PUBLISHED, [])),
    });
    expect((await plantingHeldFor(db, space.name)).started).toBe(SOWN_ON);
  });
});

describe('a plant the gardener has looked at', () => {
  beforeAll(async () => {
    await db.exec(`RESET ROLE;`);
    await db.exec(`UPDATE garden_spaces SET archived_at = now() WHERE archived_at IS NULL;`);
  });

  it('is still standing where they said after a reinstall', async () => {
    // The gate the whole growth chain hangs on. Every curated record stops its
    // second stage on something only a person standing in the garden can know,
    // so the gardener's answer is the only thing that can move a plant past
    // `sown`. Without this write that answer went with the app, and a garden
    // read back put a plant that was already up back on the day it was sown and
    // asked whether its shoots had come.
    await signIn(db, gardenerA);
    const space = spaceOf('space-looked-at', 'The bed whose shoots came up');
    const [chosen] = space.plantings;
    if (chosen === undefined) throw new Error('The bed was set up holding no plant.');

    const phone = deviceOver(db);
    await setUpGarden(db, phone, space);
    const known = knownAfter([space], NOTHING_PUBLISHED, []);

    // The seed goes in, and then the gardener looks two days later and can see
    // shoots. Both answers are what the device's own season carries.
    const looked = grownIn(sownIn(space, chosen.id, SOWN_ON), chosen.id, 'germinated', LOOKED_ON);
    const owed = editsOwed([looked], known);
    expect(owed).toStrictEqual([
      { kind: 'sown', spaceId: space.id, plantingId: chosen.id, on: SOWN_ON },
      {
        kind: 'stage',
        spaceId: space.id,
        plantingId: chosen.id,
        stageKey: 'germinated',
        on: LOOKED_ON,
      },
    ]);

    const steps = editStepsOver(db, phone);
    expect(
      await publishEdits(steps, { spaces: [looked], cellKey: CELL.cell_key, edits: owed }),
    ).toStrictEqual(owed);
    expect(await plantingHeldFor(db, space.name)).toStrictEqual({
      status: 'active',
      stage: 'germinated',
      started: SOWN_ON,
    });
    // One arrival, from where the plant stood, on the day they looked. The
    // sowing writes none, because the stage a seed enters is the one the row was
    // written with; see `0026_what_a_plant_looks_like.sql`.
    expect(await arrivalsLoggedFor(db, space.name, gardenerA)).toStrictEqual([
      { from: 'sown', to: 'germinated', on: LOOKED_ON },
    ]);

    // The same answer again, which is what a phone that could not tell whether
    // the first one landed sends. It writes nothing and logs nothing.
    await publishEdits(steps, { spaces: [looked], cellKey: CELL.cell_key, edits: owed });
    expect(await arrivalsLoggedFor(db, space.name, gardenerA)).toHaveLength(1);

    // The reinstall. Everything the phone knew is gone, including the answer
    // that moved the plant and the season derived from it.
    phone.reinstall();
    expect(await settleHandset(phone.claim, gardenerA)).toBe('kept');
    const outcome = restoredBy(
      await restoreGarden(readStepsOver(db), { now: NOW, catalogue: CROP_CATALOGUE }),
    );
    const restored = outcome.wire.spaces.find((held) => held.name === space.name);
    if (restored === undefined) throw new Error('The read came back without that bed.');
    const [plant] = restored.plantings;
    if (plant === undefined) throw new Error('The bed came back holding no plant.');
    expect(plant.current_stage_key).toBe('germinated');
    expect(plant.stage_entered_on).toBe(LOOKED_ON);
    expect(plant.started_on).toBe(SOWN_ON);
  });

  it('is never pulled back to where it was', async () => {
    // A phone whose answers arrive out of order, or one that was restored from
    // an older read. The account holds the plant further along than the claim,
    // so nothing moves and nothing is logged, rather than the plant being told
    // its shoots have not come up yet.
    await signIn(db, gardenerA);
    const space = spaceOf('space-looked-at-twice', 'The bed told about twice');
    const [chosen] = space.plantings;
    if (chosen === undefined) throw new Error('The bed was set up holding no plant.');

    const phone = deviceOver(db);
    await setUpGarden(db, phone, space);
    const known = knownAfter([space], NOTHING_PUBLISHED, []);
    const seedling = grownIn(sownIn(space, chosen.id, SOWN_ON), chosen.id, 'seedling', LOOKED_ON);
    const steps = editStepsOver(db, phone);
    await publishEdits(steps, {
      spaces: [seedling],
      cellKey: CELL.cell_key,
      edits: editsOwed([seedling], known),
    });
    expect((await plantingHeldFor(db, space.name)).stage).toBe('seedling');

    const earlier = grownIn(sownIn(space, chosen.id, SOWN_ON), chosen.id, 'germinated', LOOKED_ON);
    const sent = await publishEdits(steps, {
      spaces: [earlier],
      cellKey: CELL.cell_key,
      edits: editsOwed([earlier], known),
    });

    // Answered rather than refused, so the answer leaves the outbox, and the
    // plant is exactly where it was.
    expect(sent.map((edit) => edit.kind)).toStrictEqual(['sown', 'stage']);
    expect((await plantingHeldFor(db, space.name)).stage).toBe('seedling');
    expect(await arrivalsLoggedFor(db, space.name, gardenerA)).toStrictEqual([
      { from: 'sown', to: 'seedling', on: LOOKED_ON },
    ]);
  });
});

describe('where a plant was raised', () => {
  beforeAll(async () => {
    // Every garden the cases above wrote is put behind its gardener, for the
    // reason the seeded ones were: none of it is this case's, and a
    // whole-garden read finds every space a gardener owns.
    await db.exec(`RESET ROLE;`);
    await db.exec(`UPDATE garden_spaces SET archived_at = now() WHERE archived_at IS NULL;`);
  });

  it('puts a tray back on the windowsill after a reinstall', async () => {
    // The gap `0024_how_a_planting_was_started.sql` closes. A crop that can be
    // sown either way is written knowing nothing about where the seed went, so
    // the planting carries no answer; the gardener answers it by pressing Done
    // on one sowing job rather than the other, which is what `season/sown.ts`
    // puts on the planting. Without this write that answer went with the app and
    // the tray on the windowsill was read as standing out in the frost again.
    await signIn(db, gardenerA);
    const space = spaceOf('space-raised-under-cover', 'The bed whose tray was on a sill');
    const [sown] = space.plantings;
    if (sown === undefined) throw new Error('The bed was set up holding no plant.');
    expect(sown.raised_under_cover).toBeUndefined();

    const phone = deviceOver(db);
    await setUpGarden(db, phone, space);
    const known = knownAfter([space], NOTHING_PUBLISHED, []);

    // What answering the indoor sowing job leaves on the planting.
    const answered: GardenSpace = {
      ...space,
      plantings: [{ ...sown, raised_under_cover: true }],
    };
    const owed = editsOwed([answered], known);
    expect(owed).toStrictEqual([
      { kind: 'cover', spaceId: space.id, plantingId: sown.id, raisedUnderCover: true },
    ]);

    const sent = await publishEdits(editStepsOver(db, phone), {
      spaces: [answered],
      cellKey: CELL.cell_key,
      edits: owed,
    });
    expect(sent).toStrictEqual(owed);

    phone.reinstall();
    expect(await settleHandset(phone.claim, gardenerA)).toBe('kept');
    const outcome = restoredBy(
      await restoreGarden(readStepsOver(db), { now: NOW, catalogue: CROP_CATALOGUE }),
    );
    const restored = outcome.wire.spaces.find((held) => held.name === space.name);
    if (restored === undefined) throw new Error('The read came back without that bed.');
    expect(restored.plantings.map((held) => held.raised_under_cover)).toStrictEqual([true]);
  });

  it('leaves a plant nobody has answered for saying nothing', async () => {
    // The other half, and it is what makes the reading of an old row safe: a
    // planting nothing has told the account about comes back with the field
    // absent rather than with a value nobody chose, so `isUnderCover` reads the
    // crop record for it exactly as it did before the column existed.
    await signIn(db, gardenerA);
    const space = spaceOf('space-cover-unanswered', 'The bed nobody was asked about');

    const phone = deviceOver(db);
    await setUpGarden(db, phone, space);

    phone.reinstall();
    expect(await settleHandset(phone.claim, gardenerA)).toBe('kept');
    const outcome = restoredBy(
      await restoreGarden(readStepsOver(db), { now: NOW, catalogue: CROP_CATALOGUE }),
    );
    const restored = outcome.wire.spaces.find((held) => held.name === space.name);
    if (restored === undefined) throw new Error('The read came back without that bed.');
    expect(restored.plantings.map((held) => held.raised_under_cover)).toStrictEqual([undefined]);
  });
});

describe('what the gardener already has', () => {
  beforeAll(async () => {
    // Every garden the cases above wrote is put behind its gardener, for the
    // reason the seeded ones were: none of it is this case's, and a
    // whole-garden read finds every space a gardener owns.
    await db.exec(`RESET ROLE;`);
    await db.exec(`UPDATE garden_spaces SET archived_at = now() WHERE archived_at IS NULL;`);
  });

  it('does not ask for the seed again after a reinstall', async () => {
    // The gap `0028_what_the_gardener_already_has.sql` closes, and it is the
    // whole reason the mark needed an account at all. The acquisition family
    // refuses to raise a job for a supply marked `have_it`, so a mark kept only
    // on the handset would put every seed job the gardener had already dealt
    // with back on their list the moment they signed in on another one.
    await signIn(db, gardenerA);
    const space = spaceOf('space-has-the-seed', 'The bed whose seed is in the shed');
    const [chosen] = space.plantings;
    if (chosen === undefined) throw new Error('The bed was set up holding no plant.');
    expect(chosen.supply_marks).toStrictEqual([]);

    const phone = deviceOver(db);
    await setUpGarden(db, phone, space);
    const known = knownAfter([space], NOTHING_PUBLISHED, []);

    // What answering the seed job Done leaves on the planting.
    const answered: GardenSpace = {
      ...space,
      plantings: [withSupplyMark(chosen, 'seed', 'have_it')],
    };
    const owed = editsOwed([answered], known);
    expect(owed).toStrictEqual([
      {
        kind: 'mark',
        spaceId: space.id,
        plantingId: chosen.id,
        supply: 'seed',
        mark: 'have_it',
      },
    ]);

    const sent = await publishEdits(editStepsOver(db, phone), {
      spaces: [answered],
      cellKey: CELL.cell_key,
      edits: owed,
    });
    expect(sent).toStrictEqual(owed);

    phone.reinstall();
    expect(await settleHandset(phone.claim, gardenerA)).toBe('kept');
    const outcome = restoredBy(
      await restoreGarden(readStepsOver(db), { now: NOW, catalogue: CROP_CATALOGUE }),
    );
    const restored = outcome.wire.spaces.find((held) => held.name === space.name);
    if (restored === undefined) throw new Error('The read came back without that bed.');
    expect(restored.plantings.map((held) => readinessMarkFor(held, 'seed'))).toStrictEqual([
      'have_it',
    ]);
  });

  it('carries the gardener changing their mind, which is what need it means', async () => {
    // The other half. A mark is what the gardener has rather than a record of
    // them having pressed something, so taking it back has to reach the account
    // too, and the job it closed has to become real again.
    await signIn(db, gardenerA);
    const space = spaceOf('space-packet-was-empty', 'The bed whose packet was empty');
    const [chosen] = space.plantings;
    if (chosen === undefined) throw new Error('The bed was set up holding no plant.');

    const phone = deviceOver(db);
    await setUpGarden(db, phone, space);
    const steps = editStepsOver(db, phone);
    const had: GardenSpace = {
      ...space,
      plantings: [withSupplyMark(chosen, 'seed', 'have_it')],
    };
    const first = editsOwed([had], knownAfter([space], NOTHING_PUBLISHED, []));
    await publishEdits(steps, { spaces: [had], cellKey: CELL.cell_key, edits: first });

    const wants: GardenSpace = {
      ...space,
      plantings: [withSupplyMark(chosen, 'seed', 'need_it')],
    };
    const second = editsOwed([wants], knownAfter([had], NOTHING_PUBLISHED, first));
    expect(second.map((edit) => edit.kind)).toStrictEqual(['mark']);
    await publishEdits(steps, { spaces: [wants], cellKey: CELL.cell_key, edits: second });

    phone.reinstall();
    expect(await settleHandset(phone.claim, gardenerA)).toBe('kept');
    const outcome = restoredBy(
      await restoreGarden(readStepsOver(db), { now: NOW, catalogue: CROP_CATALOGUE }),
    );
    const restored = outcome.wire.spaces.find((held) => held.name === space.name);
    if (restored === undefined) throw new Error('The read came back without that bed.');
    expect(restored.plantings.map((held) => readinessMarkFor(held, 'seed'))).toStrictEqual([
      'need_it',
    ]);
  });

  it('leaves a plant nobody has said anything about saying nothing', async () => {
    // The reading that keeps every garden written before this table safe: no
    // rows is `not_said` on every supply, which counts as outstanding rather
    // than as fine, so the job the gardener has never dealt with still stands.
    await signIn(db, gardenerA);
    const space = spaceOf('space-nothing-said', 'The bed nobody has stocked');

    const phone = deviceOver(db);
    await setUpGarden(db, phone, space);

    phone.reinstall();
    expect(await settleHandset(phone.claim, gardenerA)).toBe('kept');
    const outcome = restoredBy(
      await restoreGarden(readStepsOver(db), { now: NOW, catalogue: CROP_CATALOGUE }),
    );
    const restored = outcome.wire.spaces.find((held) => held.name === space.name);
    if (restored === undefined) throw new Error('The read came back without that bed.');
    expect(restored.plantings.map((held) => held.supply_marks)).toStrictEqual([[]]);
    expect(restored.plantings.map((held) => readinessMarkFor(held, 'seed'))).toStrictEqual([
      'not_said',
    ]);
  });
});

describe('a job that only ever happens once', () => {
  beforeAll(async () => {
    // Every garden the cases above wrote is put behind its gardener, for the
    // reason the seeded ones were: none of it is this case's, and a
    // whole-garden read finds every space a gardener owns.
    await db.exec(`RESET ROLE;`);
    await db.exec(`UPDATE garden_spaces SET archived_at = now() WHERE archived_at IS NULL;`);
  });

  it('does not ask for the stake again on the next handset', async () => {
    // The gap `0030_a_job_done_once_stays_done.sql` closes, and it is the same
    // gap `planting_supply_marks` closed above. `rejectForSettled` refuses a
    // `once_per_planting` candidate the plant already records, so a record kept
    // only on the handset put the staking card back on the list every seven days
    // the moment the gardener signed in on another one.
    await signIn(db, gardenerA);
    const space = spaceOf('space-staked', 'The bed whose tomato is tied up');
    const [chosen] = space.plantings;
    if (chosen === undefined) throw new Error('The bed was set up holding no plant.');
    expect(chosen.jobs_done).toStrictEqual([]);

    const phone = deviceOver(db);
    await setUpGarden(db, phone, space);
    const answered = await settleJob(phone, space, chosen, STAKE_TEMPLATE, THE_DAY_IT_WENT_IN);
    // One answer and one send. The fold puts a row on the plant and nothing
    // else about the garden moved, so this is the whole of what the account
    // had not heard.
    expect(answered.sent.map((edit) => edit.kind)).toStrictEqual(['jobDone']);

    phone.reinstall();
    expect(await settleHandset(phone.claim, gardenerA)).toBe('kept');
    const restored = await restoredSpace(space.name);
    expect(restored.plantings.map((held) => jobDoneOn(held, STAKE_TEMPLATE))).toStrictEqual([
      THE_DAY_IT_WENT_IN,
    ]);

    // The rule itself, over the garden the read produced rather than over the
    // one the answer was folded into. That is the whole defect: the fold is on
    // the device and this garden has never been on one.
    expect(restored.plantings.map((held) => oneTimeJobIsDone(held, 'support'))).toStrictEqual([
      true,
    ]);
  });

  it('keeps the day the work happened, not the day the read ran', async () => {
    // A one-time job carries a date the gardener chose, because a job answered
    // after its window has closed is asked which day it happened on. A read that
    // handed back the day it heard would file the diary entry on the wrong day.
    await signIn(db, gardenerA);
    const space = spaceOf('space-staked-late', 'The bed staked a fortnight ago');
    const [chosen] = space.plantings;
    if (chosen === undefined) throw new Error('The bed was set up holding no plant.');

    const phone = deviceOver(db);
    await setUpGarden(db, phone, space);
    await settleJob(phone, space, chosen, STAKE_TEMPLATE, A_FORTNIGHT_BEFORE);

    phone.reinstall();
    expect(await settleHandset(phone.claim, gardenerA)).toBe('kept');
    const restored = await restoredSpace(space.name);
    expect(restored.plantings.map((held) => held.jobs_done)).toStrictEqual([
      [{ template_id: STAKE_TEMPLATE, on: A_FORTNIGHT_BEFORE }],
    ]);
  });

  it('asks for the stake again when the answer never left the handset', async () => {
    // The failure the send exists to stop, proved rather than described. The
    // gardener answers the card on a phone with no signal at all: the fold
    // stands on their own garden, so this handset never asks again, and the
    // account hears nothing. A second handset then loads the garden fresh, with
    // no fold of its own anywhere in it, and is handed the same card back.
    await signIn(db, gardenerA);
    const space = spaceOf('space-staked-offline', 'The bed staked with no signal');
    const [chosen] = space.plantings;
    if (chosen === undefined) throw new Error('The bed was set up holding no plant.');

    const phone = deviceOver(db);
    await setUpGarden(db, phone, space);
    const held: GardenSpace = {
      ...space,
      plantings: [withJobDone(chosen, STAKE_TEMPLATE, THE_DAY_IT_WENT_IN)],
    };
    const owed = editsOwed([held], knownAfter([space], NOTHING_PUBLISHED, []));
    expect(owed.map((edit) => edit.kind)).toStrictEqual(['jobDone']);
    const sent = await publishEdits(unreachable(phone), {
      spaces: [held],
      cellKey: CELL.cell_key,
      edits: owed,
    });
    expect(sent).toStrictEqual([]);

    // The gardener's own garden keeps the answer whatever the network did, which
    // is the decision this file holds: a send that did not land leaves the fold
    // standing and the answer owed, so nobody is asked twice on the handset they
    // answered on merely because they were out of signal.
    expect(held.plantings.map((one) => oneTimeJobIsDone(one, 'support'))).toStrictEqual([true]);

    phone.reinstall();
    expect(await settleHandset(phone.claim, gardenerA)).toBe('kept');
    const restored = await restoredSpace(space.name);
    expect(restored.plantings.map((one) => one.jobs_done)).toStrictEqual([[]]);
    expect(restored.plantings.map((one) => oneTimeJobIsDone(one, 'support'))).toStrictEqual([
      false,
    ]);
  });

  it('leaves a plant nothing has been done to saying nothing', async () => {
    // The other half, and it is what keeps every garden written before this
    // table safe: no rows is an empty list, which is a plant with none of its
    // one-time jobs finished, so the card the gardener has never answered stands.
    await signIn(db, gardenerA);
    const space = spaceOf('space-unstaked', 'The bed whose tomato leans');

    const phone = deviceOver(db);
    await setUpGarden(db, phone, space);

    phone.reinstall();
    expect(await settleHandset(phone.claim, gardenerA)).toBe('kept');
    const restored = await restoredSpace(space.name);
    expect(restored.plantings.map((held) => held.jobs_done)).toStrictEqual([[]]);
    expect(restored.plantings.map((held) => oneTimeJobIsDone(held, 'support'))).toStrictEqual([
      false,
    ]);
  });
});

describe('what the gardener did on the day', () => {
  beforeAll(async () => {
    // Every garden the cases above wrote is put behind its gardener, for the
    // reason the seeded ones were: none of it is this case's, and a
    // whole-garden read finds every space a gardener owns.
    await db.exec(`RESET ROLE;`);
    await db.exec(`UPDATE garden_spaces SET archived_at = now() WHERE archived_at IS NULL;`);
  });

  it('does not ask for water again on the phone that reads the garden fresh', async () => {
    // The gap `0031_what_the_gardener_did_on_the_day.sql` closes, and it is the
    // same gap the two answers above closed. Both watering rules hold the next
    // card back while the plant was watered fewer days ago than its own stage's
    // cadence, and both read `last_watered_on`; a day kept only on the handset
    // put the card back on the list the first morning after a reinstall,
    // whatever the gardener had done the day before.
    await signIn(db, gardenerA);
    const chosen = spaceOf('space-watered', 'The bed that was watered yesterday');
    const phone = deviceOver(db);
    await setUpGarden(db, phone, chosen);

    // The seed goes in and the plant grows, through the app's own publish rather
    // than by writing rows: this is the road the Garden tab already walks.
    const grown = growingIn(chosen);
    const sown = await publishOwed(phone, [chosen], [grown], NOTHING_PUBLISHED);

    // What the gardener is handed before they answer anything, which is the
    // control: a card that never appears would prove nothing about a fix.
    // Every morning of the crop's own cadence, because nothing has been said.
    expect(wateringMorningsOver(grown, TODAY)).toStrictEqual([
      ...MORNINGS_HELD,
      THE_MORNING_IT_IS_DUE,
    ]);

    const drunk: GardenSpace = {
      ...grown,
      plantings: grown.plantings.map((one) => withWatering(one, THE_DAY_IT_GOT_WATER)),
    };
    const answered = await publishOwed(phone, [grown], [drunk], sown.known);
    expect(answered.sent.map((edit) => edit.kind)).toStrictEqual(['watered']);

    phone.reinstall();
    expect(await settleHandset(phone.claim, gardenerA)).toBe('kept');
    const restored = await restoredSpace(chosen.name);
    expect(restored.plantings.map((held) => held.last_watered_on)).toStrictEqual([
      THE_DAY_IT_GOT_WATER,
    ]);

    // The rules themselves, over the garden the read produced rather than over
    // the one the answer was folded into. That is the whole defect: the fold is
    // on the device and this garden has never been on one. The two mornings the
    // cadence covers are silent, and the card comes back on the morning the
    // plant is really due rather than never.
    expect(wateringMorningsOver(restored, TODAY)).toStrictEqual([THE_MORNING_IT_IS_DUE]);
  });

  it('asks for water again when the answer never left the handset', async () => {
    // The failure the send exists to stop, proved rather than described. The
    // gardener waters with no signal at all: the fold stands on their own
    // garden, so this handset holds the card back, and the account hears
    // nothing. A second handset then loads the garden fresh, with no fold of its
    // own anywhere in it, and is handed the card back the next morning.
    await signIn(db, gardenerA);
    const chosen = spaceOf('space-watered-offline', 'The bed watered with no signal');
    const phone = deviceOver(db);
    await setUpGarden(db, phone, chosen);

    const grown = growingIn(chosen);
    const sown = await publishOwed(phone, [chosen], [grown], NOTHING_PUBLISHED);

    const drunk: GardenSpace = {
      ...grown,
      plantings: grown.plantings.map((one) => withWatering(one, THE_DAY_IT_GOT_WATER)),
    };
    const owed = editsOwed([drunk], sown.known);
    expect(owed.map((edit) => edit.kind)).toStrictEqual(['watered']);
    const sent = await publishEdits(unreachable(phone), {
      spaces: [drunk],
      cellKey: CELL.cell_key,
      edits: owed,
    });
    expect(sent).toStrictEqual([]);

    // The gardener's own garden keeps the answer whatever the network did, which
    // is the decision this file holds: a send that did not land leaves the fold
    // standing and the answer owed, so nobody is asked twice on the handset they
    // answered on merely because they were out of signal.
    expect(wateringMorningsOver(drunk, TODAY)).toStrictEqual([THE_MORNING_IT_IS_DUE]);

    phone.reinstall();
    expect(await settleHandset(phone.claim, gardenerA)).toBe('kept');
    const restored = await restoredSpace(chosen.name);
    expect(restored.plantings.map((one) => one.last_watered_on)).toStrictEqual([undefined]);
    expect(wateringMorningsOver(restored, TODAY)).toStrictEqual([
      ...MORNINGS_HELD,
      THE_MORNING_IT_IS_DUE,
    ]);
  });

  it('keeps the day the plant got water, not the day the read ran', async () => {
    // A watering answered after its window has closed is asked which day it
    // happened on, and that is the day the cadence has to be counted from. A
    // read that handed back the day it heard would hold the next card for three
    // days the plant never had.
    await signIn(db, gardenerA);
    const chosen = spaceOf('space-watered-late', 'The bed watered a fortnight ago');
    const phone = deviceOver(db);
    await setUpGarden(db, phone, chosen);

    const grown = growingIn(chosen);
    const sown = await publishOwed(phone, [chosen], [grown], NOTHING_PUBLISHED);
    const drunk: GardenSpace = {
      ...grown,
      plantings: grown.plantings.map((one) => withWatering(one, A_FORTNIGHT_BEFORE)),
    };
    await publishOwed(phone, [grown], [drunk], sown.known);

    phone.reinstall();
    expect(await settleHandset(phone.claim, gardenerA)).toBe('kept');
    const restored = await restoredSpace(chosen.name);
    expect(restored.plantings.map((held) => held.last_watered_on)).toStrictEqual([
      A_FORTNIGHT_BEFORE,
    ]);
    // And the card is still asked for every morning, because a fortnight is
    // longer than any cadence this crop states. The day travelled; a hold the
    // day does not earn did not come with it.
    expect(wateringMorningsOver(restored, TODAY)).toStrictEqual([
      ...MORNINGS_HELD,
      THE_MORNING_IT_IS_DUE,
    ]);
  });

  it('leaves a plant nobody has watered saying nothing', async () => {
    // The other half, and it is what keeps every garden written before this
    // column safe: null is a plant that has never been watered, which is the
    // normal state on day one and is what `waterOutdoorHold` reads as "nobody
    // has said" rather than as "watered long ago".
    await signIn(db, gardenerA);
    const chosen = spaceOf('space-unwatered', 'The bed nobody has watered');
    const phone = deviceOver(db);
    await setUpGarden(db, phone, chosen);

    phone.reinstall();
    expect(await settleHandset(phone.claim, gardenerA)).toBe('kept');
    const restored = await restoredSpace(chosen.name);
    expect(restored.plantings.map((held) => held.last_watered_on)).toStrictEqual([undefined]);
  });

  it('resumes a hardening-off run at the next day rather than restarting it', async () => {
    // The second half of the same defect, and the more expensive one. The run is
    // a graduated fortnight, `hardeningChain` reads the count and the day off
    // the plant, and `plantOutDayFor` dates the move into the ground from what
    // is left of it. A count that came back zero asked for the whole fortnight
    // again and pushed planting out fourteen days later than the garden was.
    await signIn(db, gardenerA);
    const chosen = spaceOf('space-hardening', 'The bed part way through its run');
    const phone = deviceOver(db);
    await setUpGarden(db, phone, chosen);

    const grown = growingIn(chosen);
    const sown = await publishOwed(phone, [chosen], [grown], NOTHING_PUBLISHED);

    // Four days of the run, one card a day, answered the way the gardener
    // answers them: `plantingAfterHardeningDay` is the engine's own move and
    // `season/worked.ts` is what calls it on the phone.
    const days = ['2026-08-13', '2026-08-14', '2026-08-15', '2026-08-16'];
    expect(days).toHaveLength(DAYS_OF_THE_RUN_DONE);
    const partway: GardenSpace = {
      ...grown,
      plantings: grown.plantings.map((one) =>
        days.reduce((carried, day) => plantingAfterHardeningDay(carried, day), one),
      ),
    };
    const answered = await publishOwed(phone, [grown], [partway], sown.known);
    expect(answered.sent.map((edit) => edit.kind)).toStrictEqual(['hardened']);

    phone.reinstall();
    expect(await settleHandset(phone.claim, gardenerA)).toBe('kept');
    const restored = await restoredSpace(chosen.name);

    // Neither restarted nor skipped ahead: the run stands exactly where the
    // gardener left it, and the next card is day five of fourteen.
    const chain = hardeningChain(restored.plantings);
    expect(chain.daysDone).toBe(DAYS_OF_THE_RUN_DONE);
    expect(chain.lastStepOn).toStrictEqual(new Date(`${days.at(-1) ?? ''}T00:00:00.000Z`));

    // And the day the plants can go out moves by the days that are left rather
    // than by the whole fortnight, which is the figure the card states.
    const stepsLeft = A_FORTNIGHT - DAYS_OF_THE_RUN_DONE;
    const at = new Date(`${TODAY}T00:00:00.000Z`);
    expect(projectedPlantingOut(at, at, stepsLeft)).toStrictEqual(
      new Date(Date.parse(`${TODAY}T00:00:00.000Z`) + stepsLeft * MS_PER_DAY),
    );
  });

  it('leaves a run nobody has begun saying nothing', async () => {
    // The other half again, and it is the pair the check constraint states: a
    // run that has not begun is zero days done and no day at all, which is what
    // every planting is written into the account as.
    await signIn(db, gardenerA);
    const chosen = spaceOf('space-unhardened', 'The bed whose run has not started');
    const phone = deviceOver(db);
    await setUpGarden(db, phone, chosen);

    phone.reinstall();
    expect(await settleHandset(phone.claim, gardenerA)).toBe('kept');
    const restored = await restoredSpace(chosen.name);
    expect(restored.plantings.map((held) => held.hardening_off_days_done)).toStrictEqual([0]);
    expect(restored.plantings.map((held) => held.last_hardened_off_on)).toStrictEqual([undefined]);
    expect(hardeningChain(restored.plantings).daysDone).toBe(0);
  });

  it('brings the day the shade comes off back, so the bed is not shaded twice', async () => {
    // The gap `0032_what_the_shade_is_standing_until.sql` closes. It is the same
    // shape as the day above and one thing sets it apart: the day is in the
    // future, because the cloth is standing until then rather than having gone
    // up then. `ruleHeatProtect` stays silent while today is inside it, and a
    // day kept only on the handset put the cover card back on the list the first
    // morning after a reinstall, in the middle of the spell it was answered for.
    await signIn(db, gardenerA);
    const chosen = spaceOf('space-shaded', 'The bed under a cloth');
    const phone = deviceOver(db);
    await setUpGarden(db, phone, chosen);

    const grown = growingIn(chosen);
    const sown = await publishOwed(phone, [chosen], [grown], NOTHING_PUBLISHED);

    const covered: GardenSpace = {
      ...grown,
      plantings: grown.plantings.map((one) => withShadeUp(one, THE_DAY_THE_CLOTH_COMES_OFF)),
    };
    const answered = await publishOwed(phone, [grown], [covered], sown.known);
    expect(answered.sent.map((edit) => edit.kind)).toStrictEqual(['shaded']);

    phone.reinstall();
    expect(await settleHandset(phone.claim, gardenerA)).toBe('kept');
    const restored = await restoredSpace(chosen.name);
    expect(restored.plantings.map((held) => held.shade_up_until)).toStrictEqual([
      THE_DAY_THE_CLOTH_COMES_OFF,
    ]);

    // The rule's own reader, over the garden the read produced rather than over
    // the one the answer was folded into. That is the whole defect: the fold is
    // on the device and this garden has never been on one.
    expect(shadeStandingUntil(restored.plantings)).toBe(THE_DAY_THE_CLOTH_COMES_OFF);
  });

  it('leaves a plant with no cloth over it saying nothing', async () => {
    // The other half, and it is what keeps every garden written before this
    // column safe: null is a plant with no shade over it, which is the normal
    // state and is what `ruleHeatProtect` reads as "nothing is up" rather than
    // as "a cloth that came off long ago".
    await signIn(db, gardenerA);
    const chosen = spaceOf('space-unshaded', 'The bed in the open sun');
    const phone = deviceOver(db);
    await setUpGarden(db, phone, chosen);

    phone.reinstall();
    expect(await settleHandset(phone.claim, gardenerA)).toBe('kept');
    const restored = await restoredSpace(chosen.name);
    expect(restored.plantings.map((held) => held.shade_up_until)).toStrictEqual([undefined]);
    expect(shadeStandingUntil(restored.plantings)).toBeNull();
  });
});

describe('what the gardener calls a bed', () => {
  beforeAll(async () => {
    // Every garden the cases above wrote is put behind its gardener, for the
    // reason the seeded ones were: none of it is this case's, and a
    // whole-garden read finds every space a gardener owns.
    await db.exec(`RESET ROLE;`);
    await db.exec(`UPDATE garden_spaces SET archived_at = now() WHERE archived_at IS NULL;`);
  });

  it('is what the garden comes back called', async () => {
    await signIn(db, gardenerA);
    const space = spaceOf('space-misnamed', 'Raised bde');
    const [bed] = space.containers;
    if (bed === undefined) throw new Error('The bed was set up holding nothing to grow in.');

    const phone = deviceOver(db);
    await setUpGarden(db, phone, space);
    const known = knownAfter([space], NOTHING_PUBLISHED, []);

    // What the naming screen leaves behind: the record of what the account
    // still knows each thing by, written the moment before the device's own
    // copy changes, then the copy itself.
    phone.renameOnScreen(space.id, space.name);
    phone.renameOnScreen(bed.id, CONTAINER_LABEL);
    const renamed: GardenSpace = {
      ...space,
      name: 'Raised bed',
      containers: [{ ...bed, label: 'The long one' }],
    };

    const owed = editsOwed([renamed], known);
    expect(owed).toStrictEqual([
      { kind: 'name', spaceId: space.id, name: 'Raised bed' },
      { kind: 'label', spaceId: space.id, containerId: bed.id, label: 'The long one' },
    ]);

    const sent = await publishEdits(editStepsOver(db, phone), {
      spaces: [renamed],
      cellKey: CELL.cell_key,
      edits: owed,
    });
    expect(sent).toStrictEqual(owed);
    // Both records go once the account has caught up, so the next recognition
    // reads the name the account now holds.
    expect(phone.held().names).toStrictEqual({});

    // The reinstall. Everything the phone knew is gone, including both names.
    phone.reinstall();
    expect(await settleHandset(phone.claim, gardenerA)).toBe('kept');
    const outcome = restoredBy(
      await restoreGarden(readStepsOver(db), { now: NOW, catalogue: CROP_CATALOGUE }),
    );

    const [restored] = outcome.wire.spaces;
    if (restored === undefined) throw new Error('The read came back with no space.');
    expect(restored.name).toBe('Raised bed');
    expect(restored.containers.map((held) => held.label)).toStrictEqual(['The long one']);
    // And nothing behind the name moved with it: the plant the gardener chose
    // is still in the bed it was chosen for.
    expect(restored.plantings.map((held) => held.crop_slug)).toStrictEqual([RADISH.slug]);
  });

  it('reaches the bed the account still knows by the name it was given at first', async () => {
    // A garden whose ledger was written before the identities existed, which is
    // the one case that has to find the row by recognising it. A rename breaks
    // recognition by definition, because the name is one of the four things a
    // bed is recognised by, so what the account still calls it is what the
    // phone writes down and hands to the read. Without it this bed answers to
    // no row and `catch-up.ts` writes the whole garden a second time.
    await signIn(db, gardenerA);
    const space = spaceOf('space-renamed-unledgered', 'Bed by the fence');

    const phone = deviceOver(db);
    await setUpGarden(db, phone, space);
    const minted = phone.held().spaces[space.id];
    if (minted === undefined) throw new Error('Setting up named no space.');

    phone.renameOnScreen(space.id, space.name);
    const renamed: GardenSpace = { ...space, name: 'Bed by the shed' };
    const owed = editsOwed([renamed], knownAfter([space], NOTHING_PUBLISHED, []));

    // The same phone with the identities taken off it, which is the shape every
    // garden set up against a project without `0022` still has.
    const legacy: EditWriteSteps = {
      ...editStepsOver(db, phone),
      readIdentities: () => Promise.resolve({}),
    };
    const sent = await publishEdits(legacy, {
      spaces: [renamed],
      cellKey: CELL.cell_key,
      edits: owed,
    });

    expect(sent).toStrictEqual(owed);
    expect(await nameHeldFor(db, minted.space)).toBe('Bed by the shed');
  });

  it('reaches nothing at all where the phone never wrote the older name down', async () => {
    // The other half, and it is what makes the record load-bearing rather than
    // a convenience: a bed fingerprinted under a word the account never heard
    // answers to no row, so the rename stays owed and nothing else is touched.
    await signIn(db, gardenerA);
    const space = spaceOf('space-renamed-unrecorded', 'Bed by the wall');

    const phone = deviceOver(db);
    await setUpGarden(db, phone, space);
    const minted = phone.held().spaces[space.id];
    if (minted === undefined) throw new Error('Setting up named no space.');

    const renamed: GardenSpace = { ...space, name: 'Bed by the gate' };
    const owed = editsOwed([renamed], knownAfter([space], NOTHING_PUBLISHED, []));
    const legacy: EditWriteSteps = {
      ...editStepsOver(db, phone),
      readIdentities: () => Promise.resolve({}),
    };

    const sent = await publishEdits(legacy, {
      spaces: [renamed],
      cellKey: CELL.cell_key,
      edits: owed,
    });

    expect(sent).toStrictEqual([]);
    expect(await nameHeldFor(db, minted.space)).toBe(space.name);
  });
});

describe('a bed described after setting up', () => {
  beforeAll(async () => {
    // Every garden the cases above wrote is put behind its gardener, for the
    // reason the seeded ones were: none of it is this case's, and a whole-garden
    // read finds every space a gardener owns. Archived rather than deleted,
    // because that is the state a real garden reaches and the read has to skip.
    await db.exec(`RESET ROLE;`);
    await db.exec(`UPDATE garden_spaces SET archived_at = now() WHERE archived_at IS NULL;`);
  });

  it('comes back beside the bed that was there before it', async () => {
    await signIn(db, gardenerA);
    const first = spaceOf('space-set-up-first', 'The bed the garden started as');
    const second = spaceOf('space-described-later', 'The bed described afterwards');

    const phone = deviceOver(db);
    await setUpGarden(db, phone, first);
    await describeAnotherBed(db, phone, second);

    phone.reinstall();
    expect(phone.held()).toStrictEqual(NO_LEDGER);
    expect(phone.hasGarden()).toBe(false);

    expect(await settleHandset(phone.claim, gardenerA)).toBe('kept');
    const outcome = restoredBy(
      await restoreGarden(readStepsOver(db), { now: NOW, catalogue: CROP_CATALOGUE }),
    );

    // Both beds, in the order the gardener added them, and neither of the beds
    // the cases above retired. Each with its own container and its own plant,
    // because a bed that came back holding nothing would be a name and not a
    // bed.
    expect(outcome.wire.spaces.map((held) => held.name)).toStrictEqual([first.name, second.name]);
    for (const held of outcome.wire.spaces) {
      expect(held.containers.map((box) => box.label)).toStrictEqual([CONTAINER_LABEL]);
      expect(held.plantings.map((plant) => plant.crop_slug)).toStrictEqual([RADISH.slug]);
    }

    // And the proof the second bed is a bed and not a picture of one: a plant
    // added to it lands in the database, which needs the identities the read
    // handed back for that space rather than for the first one.
    const [, restored] = outcome.wire.spaces;
    if (restored === undefined) throw new Error('The read came back with one space.');
    phone.plant(Object.fromEntries(outcome.identities.map((one) => [one.spaceId, one.minted])));
    await addRadishTo(phone, restored);
    expect(await plantingDaysIn(db, second.name)).toStrictEqual([TODAY, '2027-04-14']);
  });

  it('reaches the account when it is described on a handset that has just read one back', async () => {
    // What the read hands over is the whole of this case. A phone that has only
    // ever read a garden back minted none of its identifiers, so without the
    // place that read names there is nothing for a bed to join and it would
    // stay on the handset. It measured nothing either, and no longer needs to:
    // the place it joins already names the cell.
    await signIn(db, gardenerA);
    const phone = deviceOver(db);

    const read = restoredBy(
      await restoreGarden(readStepsOver(db), { now: NOW, catalogue: CROP_CATALOGUE }),
    );
    phone.plant(Object.fromEntries(read.identities.map((one) => [one.spaceId, one.minted])));
    // The measurement the read hands back is what a garden with no place behind
    // it is caught up with, and `use-restore.ts` writes it down. Nothing here
    // does, which is what makes the next line a claim about the place alone.
    expect(read.measured.cell_key).toBe(CELL.cell_key);
    expect(phone.measured()).toStrictEqual(NO_MEASURED_CELLS);

    const third = spaceOf('space-described-on-a-new-handset', 'The bed described on the new phone');
    await describeAnotherBed(db, phone, third);

    // The second reinstall, and all three beds are still the gardener's.
    phone.reinstall();
    const again = restoredBy(
      await restoreGarden(readStepsOver(db), { now: NOW, catalogue: CROP_CATALOGUE }),
    );
    expect(again.wire.spaces.map((held) => held.name)).toContain(third.name);
    expect(again.wire.spaces).toHaveLength(3);
  });
});

describe('what the gardener takes out', () => {
  beforeAll(async () => {
    // Every garden the cases above wrote is put behind its gardener, for the
    // reason every block here does it: none of it is this case's, and a
    // whole-garden read finds every space a gardener owns.
    await db.exec(`RESET ROLE;`);
    await db.exec(`UPDATE garden_spaces SET archived_at = now() WHERE archived_at IS NULL;`);
  });

  /** A bed and a pot in one space, so a container can be taken out of it. */
  function spaceOfTwo(id: string, name: string): GardenSpace {
    return gardenSpaceOf({
      id,
      name,
      purpose: FIRST_PURPOSE,
      containers: [
        { id: `${id}-bed`, label: 'The long bed' },
        { id: `${id}-pot`, kind: 'pot', label: 'The pot by the door' },
      ],
      plantings: [
        { id: `${id}-in-the-bed`, container: `${id}-bed`, crop: RADISH.slug, status: 'planned' },
        { id: `${id}-in-the-pot`, container: `${id}-pot`, crop: RADISH.slug, status: 'planned' },
      ],
    });
  }

  /**
   * The row identifier the account minted for one container.
   *
   * Found by the space as well as by the label, because every case in this file
   * writes a garden of its own into one database and two of them describe a pot
   * by the same name.
   *
   * @param space - What the gardener calls the space it stands in.
   * @param label - What they call the container.
   * @returns The identifier.
   */
  async function containerIn(space: string, label: string): Promise<string> {
    const rows = await db.query<{ id: string }>(
      `SELECT c.id::text AS id FROM containers c
         JOIN garden_spaces s ON s.id = c.garden_space_id
        WHERE s.name = $1 AND c.label = $2 AND c.archived_at IS NULL;`,
      [space, label],
    );
    const [row] = rows.rows;
    if (row === undefined) throw new Error('The account holds no container by that name.');
    return row.id;
  }

  it('leaves an archived container and its plants out of the garden that comes back', async () => {
    // Nothing is deleted here: the container keeps its row and its plants are
    // written `removed`, which is the account's memory of what went. What makes
    // the bed stay gone on the next handset is the read, not a deletion.
    await signIn(db, gardenerA);
    const space = spaceOfTwo('space-with-a-pot', 'The bed and the pot');
    const phone = deviceOver(db);
    await setUpGarden(db, phone, space);
    const pot = await containerIn(space.name, 'The pot by the door');

    await db.query(`SELECT archive_container($1::uuid, $2::timestamptz);`, [
      pot,
      NOW.toISOString(),
    ]);

    phone.reinstall();
    expect(await settleHandset(phone.claim, gardenerA)).toBe('kept');
    const restored = await restoredSpace(space.name);
    expect(restored.containers.map((held) => held.label)).toStrictEqual(['The long bed']);
    // One plant, and it is the one that was standing in the bed. A plant left
    // behind in a container that has gone would draw a chip on nothing.
    expect(restored.plantings).toHaveLength(1);
  });

  it('brings back a garden whose archived container held a plant that had finished', async () => {
    // `archive_container` writes out the plants that had not already finished,
    // which is what its own `status NOT IN ('harvested','failed','removed')`
    // says: a plant that was picked keeps the record of having been picked. So a
    // container that goes can leave a `harvested` plant behind still naming it,
    // and the read has to drop that plant against the container rather than
    // against its status alone. Reading the status alone answered `out-of-reach`
    // for the whole garden, because `gardenSpaceSchema` refuses a planting whose
    // container is not in the space: the gardener met the bed-out-of-reach
    // screen with a garden standing perfectly well behind it.
    await signIn(db, gardenerA);
    const space = gardenSpaceOf({
      id: 'space-a-picked-plant-left',
      name: 'The bed a picked plant left',
      purpose: FIRST_PURPOSE,
      containers: [
        { id: 'picked-bed', label: 'The long bed' },
        { id: 'picked-pot', kind: 'pot', label: 'The pot that was picked' },
      ],
      plantings: [
        { id: 'picked-in-the-bed', container: 'picked-bed', crop: RADISH.slug, status: 'planned' },
        {
          id: 'picked-in-the-pot',
          container: 'picked-pot',
          crop: RADISH.slug,
          status: 'harvested',
        },
      ],
    });
    const phone = deviceOver(db);
    await setUpGarden(db, phone, space);
    const pot = await containerIn(space.name, 'The pot that was picked');

    await db.query(`SELECT archive_container($1::uuid, $2::timestamptz);`, [
      pot,
      NOW.toISOString(),
    ]);

    phone.reinstall();
    expect(await settleHandset(phone.claim, gardenerA)).toBe('kept');
    const restored = await restoredSpace(space.name);
    expect(restored.containers.map((held) => held.label)).toStrictEqual(['The long bed']);
    // The picked plant goes with the container it stood in, exactly as the plant
    // that was still growing beside it did.
    expect(restored.plantings).toHaveLength(1);
  });

  it('refuses the last thing in a space there is to plant in', async () => {
    // A space with nothing to plant in is a space the flow that adds a plant
    // cannot use, so the account refuses it rather than the app talking the
    // gardener out of it.
    await signIn(db, gardenerA);
    const space = spaceOf('space-with-one-bed', 'The bed on its own');
    const phone = deviceOver(db);
    await setUpGarden(db, phone, space);
    const only = await containerIn(space.name, CONTAINER_LABEL);

    await expect(
      db.query(`SELECT archive_container($1::uuid, $2::timestamptz);`, [only, NOW.toISOString()]),
    ).rejects.toThrow(/only thing in that space to plant in/u);
  });

  it('leaves a plant that came out of the garden that comes back', async () => {
    await signIn(db, gardenerA);
    const space = spaceOfTwo('space-a-plant-left', 'The bed a plant left');
    const phone = deviceOver(db);
    await setUpGarden(db, phone, space);
    const rows = await db.query<{ id: string }>(
      `SELECT p.id::text AS id FROM plantings p
         JOIN containers c ON c.id = p.container_id
         JOIN garden_spaces s ON s.id = p.garden_space_id
        WHERE s.name = $1 AND c.label = 'The pot by the door';`,
      [space.name],
    );
    const [pulled] = rows.rows;
    if (pulled === undefined) throw new Error('The account holds no plant in the pot.');

    await db.query(`SELECT remove_planting($1::uuid, $2::timestamptz);`, [
      pulled.id,
      NOW.toISOString(),
    ]);

    phone.reinstall();
    expect(await settleHandset(phone.claim, gardenerA)).toBe('kept');
    const restored = await restoredSpace(space.name);
    // The plant is gone and the pot it stood in is not: taking a plant out is
    // not taking the container out.
    expect(restored.plantings).toHaveLength(1);
    expect(restored.containers).toHaveLength(2);
  });

  it('leaves an archived space out of the garden that comes back', async () => {
    await signIn(db, gardenerA);
    const kept = spaceOf('space-that-stays', 'The bed that stays');
    const going = spaceOf('space-that-goes', 'The bed that goes');
    const phone = deviceOver(db);
    await setUpGarden(db, phone, kept);
    await describeAnotherBed(db, phone, going);
    const minted = phone.held().spaces[going.id];
    if (minted === undefined) throw new Error('The handset never wrote down the second bed.');

    await db.query(`SELECT archive_garden_space($1::uuid);`, [minted.space]);

    phone.reinstall();
    expect(await settleHandset(phone.claim, gardenerA)).toBe('kept');
    const outcome = restoredBy(
      await restoreGarden(readStepsOver(db), { now: NOW, catalogue: CROP_CATALOGUE }),
    );
    // Stated as what came back rather than as the whole list, because every
    // case in this block leaves its own garden standing behind it.
    const names = outcome.wire.spaces.map((held) => held.name);
    expect(names).toContain(kept.name);
    expect(names).not.toContain(going.name);
  });
});
