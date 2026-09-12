import { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';

import { byMigrationOrder, loadAuthShim, loadMigrations } from './migrations.js';

/**
 * The migration that takes back a sowing card the corrected rule would not write.
 *
 * Named rather than derived, because the whole of this file is the claim that
 * this one migration keeps every card a gardener's own answer stands behind and
 * takes back every card that answer contradicts. A file that worked out which
 * migration it was about could not say that about a particular one.
 */
const CLEAN_UP = '0057_one_planting_reaches_one_sowing_rule.sql';

/** The rule behind a card asking for a sowing in the bed. */
const IN_THE_BED = 'sow.direct.open_window';

/** The rule behind a card asking for a sowing under cover. */
const UNDER_COVER = 'sow.indoor.open_window';

/** A rule that is not a sowing at all, so the migration has something to leave alone. */
const A_WATERING = 'water.outdoor';

/**
 * One card, as this file describes it before any of it is SQL.
 *
 * `answer` is the planting's own `raised_under_cover`, and null is the third
 * state: nobody has said. Two cards naming the same planting are the doubled
 * case this branch exists to remove.
 */
interface Card {
  /** What the card is called here, which is its identifier and its failure message. */
  readonly name: string;
  /** Which plant it is about. */
  readonly plant: string;
  /** The gardener's answer about that plant, or null where they gave none. */
  readonly answer: boolean | null;
  /** The rule that wrote it. */
  readonly rule: string;
  /** The status it is in before the migration runs. */
  readonly status: 'released' | 'completed';
}

/**
 * Every card the migration is asked about, and the one plant each is on.
 *
 * The three doubled plants are the whole fault: a crop publishing both ways of
 * starting reached both rules, so a gardener could be holding a card for the bed
 * and a card for the tray at the same time. The three single cards are the cases
 * that have to survive it, and the completed card is the one that would make the
 * status lattice raise if the migration reached past the cards on the list.
 */
const CARDS: readonly Card[] = [
  { name: 'bed-said-bed', plant: 'said-bed', answer: false, rule: IN_THE_BED, status: 'released' },
  {
    name: 'tray-said-bed',
    plant: 'said-bed',
    answer: false,
    rule: UNDER_COVER,
    status: 'released',
  },
  { name: 'bed-said-tray', plant: 'said-tray', answer: true, rule: IN_THE_BED, status: 'released' },
  {
    name: 'tray-said-tray',
    plant: 'said-tray',
    answer: true,
    rule: UNDER_COVER,
    status: 'released',
  },
  { name: 'bed-said-none', plant: 'said-none', answer: null, rule: IN_THE_BED, status: 'released' },
  {
    name: 'tray-said-none',
    plant: 'said-none',
    answer: null,
    rule: UNDER_COVER,
    status: 'released',
  },
  {
    name: 'lone-no-answer',
    plant: 'lone-none',
    answer: null,
    rule: IN_THE_BED,
    status: 'released',
  },
  {
    name: 'lone-agrees',
    plant: 'lone-agrees',
    answer: false,
    rule: IN_THE_BED,
    status: 'released',
  },
  { name: 'watering', plant: 'said-bed', answer: false, rule: A_WATERING, status: 'released' },
  {
    name: 'already-done',
    plant: 'done-tray',
    answer: false,
    rule: UNDER_COVER,
    status: 'completed',
  },
];

/** Which plants the cards above stand on, in the order they are first named. */
const PLANTS: readonly string[] = [...new Set(CARDS.map((card) => card.plant))];

/** The one climate cell every space here shares, since nothing turns on the place. */
const CELL = 'one-sowing-card';

/** The crop, which publishes both ways of starting and is therefore where the two rules met. */
const CROP = 'f0000000-0000-0000-0000-00000000c40b';

/** The version the project has published, which a planting has to name. */
const PUBLISHED_VERSION = 1;

/** How many plants one planting stands for here, which nothing in this file reads. */
const ONE_PLANT = 1;

/**
 * A uuid nobody else in this file holds, derived from a name.
 *
 * A readable identifier matters more than a realistic one here, because every
 * failure in this file names a row and a uuid that says which row it is saves
 * reading the fixture to find out.
 *
 * @param prefix - Which table the row is in, as one hexadecimal digit.
 * @param at - Its place in the list it came from.
 * @returns The uuid.
 */
function idFor(prefix: string, at: number): string {
  const tail = String(at).padStart(2, '0');
  return `${prefix.repeat(8)}-${prefix.repeat(4)}-${prefix.repeat(4)}-${prefix.repeat(4)}-${prefix.repeat(10)}${tail}`;
}

/** The identifier of one plant, by the name the cards call it. */
function plantId(plant: string): string {
  return idFor('b', PLANTS.indexOf(plant));
}

/** The identifier of one card, by the name this file calls it. */
function cardId(card: Card): string {
  return idFor('d', CARDS.indexOf(card));
}

/** The identifier of the candidate one card was promoted from. */
function candidateId(card: Card): string {
  return idFor('c', CARDS.indexOf(card));
}

/** The garden a gardener who reached this defect would have, as the product wrote it. */
const GARDEN = `
INSERT INTO profiles (id, auth_user_id, timezone, first_auth_provider)
VALUES ('a1111111-1111-1111-1111-111111111111', 'a1111111-1111-1111-1111-111111111111',
        'America/Chicago', 'google');

INSERT INTO climate_cells (
  cell_key, latitude, longitude, hardiness_zone, zone_source,
  mean_annual_extreme_min_c,
  last_frost_doy_p10, last_frost_doy_p50, last_frost_doy_p90,
  first_frost_doy_p10, first_frost_doy_p50, first_frost_doy_p90,
  growing_season_days, source_note, computed_at
) VALUES (
  '${CELL}', 44.98, -93.26, '5a', 'usda_phzm', -29.2,
  105, 115, 125, 275, 285, 295, 167, 'fixture', now()
);

INSERT INTO locations (id, profile_id, label, latitude, longitude, timezone, country, source,
                       climate_cell_key)
VALUES ('a2222222-2222-2222-2222-222222222222', 'a1111111-1111-1111-1111-111111111111',
        'Minneapolis, MN', 44.98, -93.26, 'America/Chicago', 'US', 'manual', '${CELL}');

INSERT INTO garden_spaces (id, profile_id, name, exposure, placement, location_id,
                           sun_hours_estimate, shade_level)
VALUES ('a3333333-3333-3333-3333-333333333333', 'a1111111-1111-1111-1111-111111111111',
        'Back yard raised bed', 'outdoor', 'backyard', 'a2222222-2222-2222-2222-222222222222',
        7, 'none');

INSERT INTO containers (id, garden_space_id, kind, label, depth_cm, volume_l, quantity)
VALUES ('a4444444-4444-4444-4444-444444444444', 'a3333333-3333-3333-3333-333333333333',
        'raised_bed', 'back raised bed', 30, 340, 1);

INSERT INTO crops (
  id, slug, published_version, common_name, scientific_name, crop_family,
  crop_category, lifecycle, difficulty, sun_requirement, sun_hours_min,
  frost_tolerance, container_suitable, indoor_viable, daylength_sensitivity,
  support_required, suitability_confidence, propagation_methods,
  days_to_maturity_basis, sowing_confidence, water_need, water_confidence,
  harvest_method, harvest_confidence, document, last_reviewed
) VALUES (
  '${CROP}', 'basil', ${String(PUBLISHED_VERSION)}, 'Basil', 'Ocimum basilicum', 'other',
  'herb', 'annual', 2, 'full_sun', 6, 'very_tender', true, 'yes', 'day_neutral', 'none', 'high',
  '{direct_sow,sow_indoor_transplant}', 'transplant', 'high', 'moderate', 'high', 'cut_and_come_again',
  'high', '{}', '2026-08-01'
);
`;

/** One plant, carrying the gardener's answer or the absence of one. */
function plantRow(plant: string): string {
  const answer = CARDS.find((card) => card.plant === plant)?.answer ?? null;
  return `('${plantId(plant)}', 'a3333333-3333-3333-3333-333333333333',
           'a4444444-4444-4444-4444-444444444444', '${CROP}', ${String(PUBLISHED_VERSION)},
           ${String(ONE_PLANT)}, 'direct_sow', 'seed', 'sown', now() - interval '3 days',
           'planned', ${answer === null ? 'NULL' : String(answer)})`;
}

/** The candidate one card was promoted from, which is where its rule is written down. */
function candidateRow(card: Card): string {
  return `('${candidateId(card)}', 'a3333333-3333-3333-3333-333333333333', '${plantId(card.plant)}',
           '${card.rule}', '${card.rule}', '{}', 2, false,
           now() - interval '2 days', now() + interval '5 days', '{}', 'approved')`;
}

/** One card on the list, with the words a gardener would have read on it. */
function cardRow(card: Card): string {
  return `('${cardId(card)}', 'a3333333-3333-3333-3333-333333333333', '${plantId(card.plant)}',
           '${candidateId(card)}', '${card.rule}', '{}', 'Sow the basil (${card.name})',
           'A card.', 'Sow it.', 'Sowed the basil', 'A line.', 'Seedlings are up.', 2, false,
           now() - interval '2 days', now() + interval '5 days', '${card.status}',
           now() - interval '2 days')`;
}

/** Every plant and every card, as the product would have left them. */
const PLANTS_AND_CARDS = `
INSERT INTO plantings (id, garden_space_id, container_id, crop_id, crop_version, quantity,
                       propagation_method, source, current_stage_key, stage_entered_at, status,
                       raised_under_cover)
VALUES ${PLANTS.map(plantRow).join(', ')};

INSERT INTO task_candidates (id, garden_space_id, planting_id, rule_id, template_id, slot_values,
                             urgency, weather_dependent, window_start, window_end, justification,
                             status)
VALUES ${CARDS.map(candidateRow).join(', ')};

INSERT INTO tasks (id, garden_space_id, planting_id, candidate_id, template_id, slot_values,
                   headline, card_body, instructions, diary_headline, diary_note,
                   success_criterion, urgency, weather_dependent, window_start, window_end,
                   status, created_at)
VALUES ${CARDS.map(cardRow).join(', ')};
`;

/** One card, read back after the migration has run. */
interface Standing {
  readonly status: string;
  readonly reason: string | null;
  readonly headline: string | null;
  readonly body: string | null;
}

/**
 * What every card holds once the migration has run.
 *
 * The database is built the way a real one reached this migration: every
 * migration before it, then the garden the defect happened in, then the
 * migration itself. Inserting afterwards would measure nothing at all, because
 * a row written after the clean-up is a row the clean-up never saw.
 *
 * @returns Each card, keyed on the name this file calls it.
 */
async function afterTheCleanUp(): Promise<ReadonlyMap<string, Standing>> {
  const migrations = await loadMigrations();
  const database = new PGlite();
  try {
    await database.exec(await loadAuthShim());
    for (const migration of migrations)
      if (byMigrationOrder(migration.name, CLEAN_UP) < 0) await database.exec(migration.sql);
    await database.exec(GARDEN);
    await database.exec(PLANTS_AND_CARDS);

    const cleanUp = migrations.find((migration) => migration.name === CLEAN_UP);
    if (cleanUp === undefined) throw new Error(`supabase/migrations holds no ${CLEAN_UP}.`);
    await database.exec(cleanUp.sql);

    const rows = await database.query<Standing & { readonly id: string }>(
      `SELECT t.id, t.status::text AS status, e.reason::text AS reason,
              d.headline AS headline, d.body AS body
         FROM tasks t
         LEFT JOIN task_status_events e ON e.task_id = t.id AND e.to_status = 'cancelled'
         LEFT JOIN diary_entries d      ON d.task_id = t.id;`,
    );
    return new Map(
      rows.rows.map((row) => [
        CARDS.find((card) => cardId(card) === row.id)?.name ?? row.id,
        { status: row.status, reason: row.reason, headline: row.headline, body: row.body },
      ]),
    );
  } finally {
    await database.close();
  }
}

describe('the cards a plant was left holding', () => {
  let cards: ReadonlyMap<string, Standing> = new Map();

  beforeAll(async () => {
    cards = await afterTheCleanUp();
  });

  it('keeps the one the gardener answered for and takes back the other', () => {
    // Both plants held both cards. Their own answer is what decides, which is
    // the whole of the fix, so nothing here is a guess about what they meant.
    expect(cards.get('bed-said-bed')?.status).toBe('released');
    expect(cards.get('tray-said-bed')?.status).toBe('cancelled');
    expect(cards.get('bed-said-tray')?.status).toBe('cancelled');
    expect(cards.get('tray-said-tray')?.status).toBe('released');
  });

  it('takes back both where nobody has answered', () => {
    // Keeping one would be rule order deciding, in a migration's clothes.
    expect(cards.get('bed-said-none')?.status).toBe('cancelled');
    expect(cards.get('tray-said-none')?.status).toBe('cancelled');
  });

  it('leaves a lone card standing, answered or not', () => {
    // A crop whose record states one way of starting is never asked about, so a
    // plant carrying no answer is a question that was settled before anybody
    // could have been asked. Taking its card would leave a chosen crop with no
    // sowing at all.
    expect(cards.get('lone-no-answer')?.status).toBe('released');
    expect(cards.get('lone-agrees')?.status).toBe('released');
  });

  it('leaves every other kind of card alone', () => {
    // The watering card is on a plant that did lose one of its two sowings, so
    // this is the claim that the clean-up is bounded by the rule and not by the
    // plant.
    expect(cards.get('watering')?.status).toBe('released');
  });

  it('does not reach a card the gardener has already answered', () => {
    // The status lattice refuses a move out of `completed` by raising, so a
    // clean-up that read past the cards on the list would not quietly do the
    // wrong thing here: it would fail the migration.
    expect(cards.get('already-done')?.status).toBe('completed');
  });

  it('says in the book why each one went', () => {
    // A cancelled card does not silently vanish, which is `0015`'s own rule and
    // the reason `set_task_status` refuses a cancellation without both lines.
    const gone = [...cards].filter(([, card]) => card.status === 'cancelled');

    expect(gone).toHaveLength(4);
    for (const [name, card] of gone) {
      expect(card.reason, name).toBe('precondition_false');
      expect(card.headline, name).toMatch(/^We cancelled "/u);
      expect(card.body, name).toMatch(/\.$/u);
    }
  });

  it('tells the two cases apart in the words it leaves', () => {
    expect(cards.get('tray-said-bed')?.body).toBe(
      'you had already said where this one is started, and this card asked for the other way.',
    );
    expect(cards.get('bed-said-none')?.body).toBe(
      'this plant had two cards on it asking for two different ways of starting it, and only you can say which is yours.',
    );
  });
});
