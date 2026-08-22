import type { CropRecord } from '@trellis/crop-schema/pure';
import type { Justification, TaskCandidate, UnitPreferences } from '@trellis/domain';
import { nextSowWindow, sowDirectFields, sowingOutlookFor, synthesise } from '@trellis/task-engine';
import { describe, expect, it } from 'vitest';

import type { TableFigure } from '../figures';
import { CROP_CATALOGUE } from '../generated/crop-catalogue';
import { figuresFrom, taskDetail } from './detail';
import { loadSeason, type Season } from './season';
import { IMPERIAL, METRIC, seasonOf } from './season.test-helper';

/**
 * The figures table, and the two sentences either side of it.
 *
 * Every assertion here rests on a real curated record, because the whole claim
 * the screen makes is that the figure on it was published by somebody. Radish is
 * the crop the seeded garden direct sows, so it carries all four of the
 * questions; cherry tomato is started under cover and set out, so it is the
 * record that is short of two of them, and that is the case the table has to
 * draw rather than fill in.
 */

/** The day the seeded season is written around, which every window here sits inside. */
const AT = new Date('2026-08-12T09:30:00.000Z');

/**
 * The space every job here belongs to, which is the seeded garden's own.
 *
 * The screen resolves a job's crop record through the space the job names, so a
 * candidate stood on the seeded season has to name that season's space. A
 * candidate in somebody else's garden correctly draws no figures at all.
 */
const SEEDED_SPACE_ID = loadSeason().spaces[0].id;

/** The planting of the crop this garden direct sows. */
const RADISH_PLANTING = 'planting-radish-first';

/** The planting of the crop it starts under cover, which the table is short on. */
const TOMATO_PLANTING = 'planting-cherry-tomato';

/** The one curated record every spacing assertion below is read out of. */
function cropRecord(slug: string): CropRecord {
  const crop = loadSeason().crops.get(slug);
  if (crop === undefined) throw new Error(`The seeded season carries no ${slug} record.`);
  return crop;
}

/** A justification carrying the paths a test wants cited, and nothing else. */
function justificationCiting(cropFields: readonly string[]): Justification {
  return {
    crop_fields: cropFields,
    crop_version: 1,
    weather_rows: [],
    observations: [],
    precondition: 'The test says so.',
  };
}

/** What a test says about one job on this screen. Everything else is filled in. */
interface DetailSpec {
  readonly templateId: string;
  readonly family: TaskCandidate['family'];
  readonly planting: string;
  readonly slots: TaskCandidate['slot_values'];
  readonly cropFields: readonly string[];
}

/** One candidate, in the shape the generator produces. */
function candidateOf(spec: DetailSpec): TaskCandidate {
  return {
    id: `candidate-${spec.templateId}`,
    garden_space_id: SEEDED_SPACE_ID,
    planting_id: spec.planting,
    subject_task_id: null,
    family: spec.family,
    rule_id: spec.templateId,
    template_id: spec.templateId,
    slot_values: spec.slots,
    urgency: 3,
    weather_dependent: false,
    window_start: new Date('2026-08-11T00:00:00.000Z'),
    window_end: new Date('2026-08-18T00:00:00.000Z'),
    justification: justificationCiting(spec.cropFields),
  };
}

/** A season of one day holding that one job, over the seeded garden and its records. */
function seasonWith(spec: DetailSpec): Season {
  return seasonOf([{ date: '2026-08-12', released: [candidateOf(spec)] }]);
}

/** The whole screen for that one job, as the gardener's units write it. */
function detailOf(spec: DetailSpec, units: UnitPreferences = METRIC) {
  const season = seasonWith(spec);
  const candidate = season.days[0]?.released[0];
  if (candidate === undefined) throw new Error('The hand-built season lost its candidate.');
  return taskDetail(season, synthesise(candidate, AT, units), AT, units);
}

/** The thinning job the seeded garden actually released, which cites one spacing. */
const THINNING: DetailSpec = {
  templateId: 'thin.seedlings',
  family: 'thin',
  planting: RADISH_PLANTING,
  slots: { plant_name: 'radish', spacing: 10.2 },
  cropFields: ['sowing.spacing_in_row_cm'],
};

/** A direct sowing of the same crop, which is the job that cites all four. */
const DIRECT_SOWING: DetailSpec = {
  templateId: 'sow.direct.open_window',
  family: 'sow.direct',
  planting: RADISH_PLANTING,
  slots: {
    plant_name: 'radish',
    container_label: 'the back raised bed',
    sow_depth: 12.7,
    spacing: 10.2,
    soil_temp: 18,
    soil_temp_min: 4.4,
  },
  cropFields: [
    'sowing.sow_depth_mm',
    'sowing.sow_spacing_cm',
    'sowing.spacing_in_row_cm',
    'sowing.days_to_maturity',
  ],
};

/**
 * The figure a row states, which is its measured run.
 *
 * @param row - The row, or nothing where the table drew none.
 * @returns The figure, or the empty string where the row states none.
 */
function figureOf(row: TableFigure | undefined): string {
  return (row?.answer ?? []).find((run) => run.measured)?.text ?? '';
}

/**
 * What follows that figure, with the comma joining it taken back off.
 *
 * @param row - The row, or nothing where the table drew none.
 * @returns The qualifier, or null where nothing qualifies the figure.
 */
function qualifierOf(row: TableFigure | undefined): string | null {
  const run = (row?.answer ?? []).find((each) => !each.measured);
  return run === undefined ? null : run.text.replace(/^, /u, '');
}

describe('the figures table', () => {
  it('draws a row for every dimension the justification cites', () => {
    const rows = figuresFrom(
      ['sowing.sow_depth_mm', 'sowing.sow_spacing_cm'],
      cropRecord('radish'),
      'sow.direct',
      METRIC,
    );

    expect(rows.map((row) => row.name)).toStrictEqual(['How deep', 'How far apart']);
  });

  it('draws nothing for a path the justification does not cite', () => {
    // The whole rule the screen rests on. A second list of what a template ought
    // to show is a list that drifts away from the citations, so there is not
    // one: an uncited figure is absent however well the record carries it.
    const rows = figuresFrom([], cropRecord('radish'), 'sow.direct', METRIC);

    expect(rows).toStrictEqual([]);
  });

  it('keeps its own order rather than the order the rule reasoned in', () => {
    const rows = figuresFrom(
      ['sowing.days_to_maturity', 'sowing.sow_depth_mm'],
      cropRecord('radish'),
      'sow.direct',
      METRIC,
    );

    expect(rows.map((row) => row.name)).toStrictEqual(['How deep', 'Ready in']);
  });

  it('states both ends of a published range and never a midpoint', () => {
    // Read as the conversion layer writes it, which is how every other figure
    // in the product reaches a gardener: the record's 2.5 to 5.1 cm rounds the
    // way a person would say it rather than the way the source stored it.
    const rows = figuresFrom(['sowing.sow_spacing_cm'], cropRecord('radish'), 'sow.direct', METRIC);

    expect(figureOf(rows[0])).toBe('2.5 cm to 5 cm');
  });

  it('collapses a range whose ends meet, because that is one figure', () => {
    const rows = figuresFrom(
      ['sowing.sow_depth_mm'],
      cropRecord('cherry-tomato'),
      'transplant',
      METRIC,
    );

    expect(figureOf(rows[0])).toBe('13 mm');
  });

  it('writes every figure in the gardener own units', () => {
    const rows = figuresFrom(
      ['sowing.sow_spacing_cm'],
      cropRecord('radish'),
      'sow.direct',
      IMPERIAL,
    );

    expect(figureOf(rows[0])).toBe('1 in to 2 in');
  });

  it('counts days in days, because a day is the same word in both unit systems', () => {
    const rows = figuresFrom(
      ['sowing.days_to_maturity'],
      cropRecord('radish'),
      'sow.direct',
      IMPERIAL,
    );

    expect(figureOf(rows[0])).toBe('25 to 45 days');
  });

  it('calls the standing spacing a thinning distance on a job that thins to it', () => {
    const rows = figuresFrom(['sowing.spacing_in_row_cm'], cropRecord('radish'), 'thin', METRIC);

    expect(rows[0]?.name).toBe('Thin to');
    expect(figureOf(rows[0])).toBe('2.5 cm to 10 cm');
    expect(qualifierOf(rows[0])).toBe('once the first true leaves open');
  });

  it('calls the same field a distance apart on a job that sets plants out at it', () => {
    // Asking a gardener planting out to thin to a distance is asking them to
    // pull up plants they have just put in.
    const rows = figuresFrom(
      ['sowing.spacing_in_row_cm'],
      cropRecord('cherry-tomato'),
      'transplant',
      METRIC,
    );

    expect(rows[0]?.name).toBe('How far apart');
    expect(qualifierOf(rows[0])).toBeNull();
  });

  it('leaves out a figure the record does not publish rather than filling it in', () => {
    // Cherry tomato is never direct sown, so it has no gap between one seed and
    // the next, and the linter over the records enforces that it states none.
    const rows = figuresFrom(
      ['sowing.sow_spacing_cm', 'sowing.spacing_in_row_cm'],
      cropRecord('cherry-tomato'),
      'transplant',
      METRIC,
    );

    expect(rows.map((row) => row.name)).toStrictEqual(['How far apart']);
  });

  it('leaves out how long it takes when the record counts it from somewhere else', () => {
    // Cherry tomato counts its days from the plant going out, so stating them
    // on the sowing job would have a gardener looking for fruit months early.
    const rows = figuresFrom(
      ['sowing.days_to_maturity'],
      cropRecord('cherry-tomato'),
      'sow.indoor',
      METRIC,
    );

    expect(rows).toStrictEqual([]);
  });

  it('states it on the job the record counts from', () => {
    const rows = figuresFrom(
      ['sowing.days_to_maturity'],
      cropRecord('cherry-tomato'),
      'transplant',
      METRIC,
    );

    expect(figureOf(rows[0])).toBe('55 to 70 days');
  });
});

/**
 * The seam between what a sowing rule cites and what the screen draws.
 *
 * Every other test in this file hands `figuresFrom` a list a person typed, which
 * proves the table and proves nothing about the rule feeding it. This one takes
 * the list the real rule really produces for a real record and draws it, because
 * the two halves drifting apart is the defect that put three figures on a card
 * the design system draws four on.
 */

/** The garden every window below is worked out for, which is the seeded one. */
const CELL = loadSeason().climate;

/** A day inside the curated band of all three crops here, in the seeded garden's year. */
const IN_THE_BAND = new Date('2027-03-25T00:00:00.000Z');

/** One curated record out of the whole catalogue, which is wider than the seeded garden. */
function catalogued(slug: string): CropRecord {
  const crop = CROP_CATALOGUE[slug];
  if (crop === undefined) throw new Error(`The catalogue has no ${slug} record.`);
  return crop;
}

/** The questions a direct sowing of this crop really answers on the detail screen. */
function questionsOnTheSowingCard(slug: string): readonly string[] {
  const crop = catalogued(slug);
  const weeks = crop.sowing.sow_outdoor_weeks_relative_to_last_frost;
  if (weeks === undefined) throw new Error(`${slug} states no outdoor sowing.`);
  const window = nextSowWindow(crop, CELL, IN_THE_BAND, weeks);
  if (window === null) throw new Error(`${slug} has no sowing window left.`);
  return figuresFrom(sowDirectFields(crop, window), crop, 'sow.direct', METRIC).map(
    (row) => row.name,
  );
}

describe('the figures a real sowing rule puts on the card', () => {
  it('draws all four, because how long the crop takes is the fourth', () => {
    expect(questionsOnTheSowingCard('radish')).toStrictEqual([
      'How deep',
      'How far apart',
      'Thin to',
      'Ready in',
    ]);
  });

  it('draws three for a record that will not stand behind the span, and keeps the crop', () => {
    // Sweet pea, the one crop in the set that is direct-sown and nothing else
    // and marks its days to maturity low. `harvestWindow` in the engine set the
    // shape this follows: a figure the job merely states is dropped when the
    // record marks it low, rather than cited and taken down with the whole task.
    // Citing it here would have ended the crop, so both halves are asserted
    // together: the card is short one figure and the crop is still sowable.
    expect(questionsOnTheSowingCard('sweet-pea')).toStrictEqual([
      'How deep',
      'How far apart',
      'Thin to',
    ]);
    expect(sowingOutlookFor(catalogued('sweet-pea'), CELL, IN_THE_BAND, 'outdoor').kind).toBe(
      'available',
    );
  });

  it('leaves the span off a record that counts it from planting out', () => {
    // Cabbage is direct-sown and counts its sixty to eighty days from the plant
    // going out, so the sowing job says nothing about the span. The row is
    // absent because the rule cites nothing for it, not because the table
    // second-guessed the rule.
    //
    // It is short of the seed spacing too, and for the older reason: no
    // consulted source publishes a distance between one cabbage seed and the
    // next, only a rate, so the record states none and the table draws none.
    expect(questionsOnTheSowingCard('cabbage')).toStrictEqual(['How deep', 'Thin to']);
  });
});

describe('the whole screen for one job', () => {
  it('carries the job the card carried, word for word', () => {
    const detail = detailOf(THINNING);

    expect(detail.task.headline).toBe('Thin the radish seedlings');
  });

  it('carries the window bar the card carries, while the window is open', () => {
    expect(detailOf(THINNING).bar).not.toBeNull();
  });

  it('joins the instruction into one thing to do rather than a list of steps', () => {
    const detail = detailOf(THINNING);

    expect(detail.instruction).not.toContain('\n');
    expect(detail.instruction.length).toBeGreaterThan(0);
  });

  it('opens the technique behind the figure for a job that has one', () => {
    expect(detailOf(THINNING).technique?.question).toBe('How do I thin?');
  });

  it('carries the success criterion the catalogue wrote for this job', () => {
    const detail = detailOf(THINNING);

    expect(detail.task.success_criterion.length).toBeGreaterThan(0);
    expect(detail.task.success_criterion).not.toMatch(/[{}]/);
  });

  it('draws all four questions for a direct sowing of a crop that answers them', () => {
    const detail = detailOf(DIRECT_SOWING);

    expect(detail.figures.map((row) => row.name)).toStrictEqual([
      'How deep',
      'How far apart',
      'Thin to',
      'Ready in',
    ]);
  });

  it('says nothing about the timing on a job no weather forced', () => {
    // The clause is the one slot a model may ever write, and a template that
    // writes none leaves the control off rather than opening it onto silence.
    expect(detailOf(THINNING).whyNow).toBeNull();
  });

  it('lifts the timing sentence out of the instruction and into the reason', () => {
    // The candidate carries no clause, which is the shape the seeded season is
    // in: there is no model yet, so the clause is the template's own fallback
    // and synthesis writes it onto the task. The screen has to find it there.
    const watering: DetailSpec = {
      templateId: 'water.outdoor.dry_spell',
      family: 'water.outdoor',
      planting: RADISH_PLANTING,
      slots: {
        plant_name: 'radish',
        container_label: 'the back raised bed',
        water_depth: 16.3,
        water_per_area: 16.3,
        rain_depth: 0,
      },
      cropFields: [],
    };

    const detail = detailOf(watering);

    expect(detail.whyNow).not.toBeNull();
    expect(detail.instruction).not.toContain(detail.whyNow ?? 'nothing');
  });

  it('draws the rest of the screen for a job whose crop has no record at all', () => {
    // A missing record is not a reason to refuse the gardener the instruction,
    // the reason and the success criterion, which are the other four fifths of
    // the screen.
    const orphan: Season = { ...seasonWith(THINNING), crops: new Map() };
    const candidate = orphan.days[0]?.released[0];
    if (candidate === undefined) throw new Error('The hand-built season lost its candidate.');

    const detail = taskDetail(orphan, synthesise(candidate, AT, METRIC), AT, METRIC);

    expect(detail.figures).toStrictEqual([]);
    expect(detail.instruction.length).toBeGreaterThan(0);
  });

  it('draws no table for a job whose crop record is short of every figure', () => {
    const detail = detailOf({ ...THINNING, planting: TOMATO_PLANTING, cropFields: [] });

    expect(detail.figures).toStrictEqual([]);
  });
});

describe('the primary at the foot of the screen', () => {
  it('says the job own words, taken from the family the task belongs to', () => {
    // Two families, because the whole claim is that the words follow the job.
    expect(detailOf(DIRECT_SOWING).primaryLabel).toBe('I have sown them');
    expect(detailOf(THINNING).primaryLabel).toBe('I have thinned them');
  });

  it('says the same words for a job whose crop has no record at all', () => {
    // The label is a property of the kind of job, so nothing about a missing
    // crop record can take it away.
    const orphan: Season = { ...seasonWith(THINNING), crops: new Map() };
    const candidate = orphan.days[0]?.released[0];
    if (candidate === undefined) throw new Error('The hand-built season lost its candidate.');

    const detail = taskDetail(orphan, synthesise(candidate, AT, METRIC), AT, METRIC);

    expect(detail.primaryLabel).toBe('I have thinned them');
  });
});
