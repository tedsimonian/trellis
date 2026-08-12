import { tokens } from '@trellis/design-tokens';
import {
  ENUM_DEFINITIONS,
  FORECAST_HORIZON_DAYS,
  GROWING_MEDIUM_NAMES,
  HARDENING_FULL_DAY_HOURS,
  HEAT_RELIEF_VALUES,
  parseIsoDate,
  type SlotValue,
  type TaskCandidate,
  type UnitPreferences,
} from '@trellis/domain';
import { HARDENING_OFF_DAYS_BOUND } from '@trellis/crop-schema';
import { describe, expect, it } from 'vitest';

import { namePhrase, ripenessDetail } from './crop-copy.js';
import { synthesise } from './synthesise.js';
import { heatReliefSteps, TEMPLATES, type TaskTemplate } from './templates.js';
import { COMPLETION_VERB_BY_FAMILY } from './verbs.js';
import { IMPERIAL_UNITS, METRIC_UNITS, realCrops } from './fixtures.test-helper.js';

/**
 * The design system's two copy caps, made real.
 *
 * `renderRule.taskHeadlineMaxChars` and `renderRule.cardBodyMaxChars` are the
 * lengths the task card is drawn to hold. They are read from
 * `@trellis/design-tokens` and never restated here, so moving either one in the
 * design system moves this gate with it and a template that no longer fits fails
 * the build rather than overflowing a card nobody has drawn yet.
 *
 * The diary's two fields are held to the same two caps. The diary headline is
 * the same kind of line as the task headline, drawn at the same size band one
 * entry down the same lane, so it takes the headline cap. The diary note has a
 * ceiling of two lines in the design system and no character count anywhere in
 * the token document, so it takes the card body's cap, which is the nearest
 * length the system does state. Both are noted in `CLAUDE.md` as a gap waiting
 * on the system rather than a number chosen here.
 *
 * A test rather than a lint rule, because neither string exists in the source. A
 * template is a sentence with slots in it, and its length is only known once a
 * plant name, a container label and a figure in the gardener's own units have
 * been written into it. So the gate synthesises a real task from every template
 * and measures what a person would actually read.
 *
 * `instructions` is deliberately not capped. It is the full instruction, which
 * the design system puts behind a disclosure or in the task detail view, and it
 * is the whole value of the product. The card body exists so that no card ever
 * has to truncate it.
 */

/** The caps, read from the design system rather than restated. */
const HEADLINE_MAX_CHARS = tokens.renderRule.taskHeadlineMaxChars;
const CARD_BODY_MAX_CHARS = tokens.renderRule.cardBodyMaxChars;

/**
 * The longest container label in the committed fixture gardens, which is
 * `data/fixtures/flagstaff-raised-bed.yaml`.
 *
 * The one slot value here that no gate can bound, because a gardener types their
 * own container labels and may type a long one. That is exactly why no headline
 * carries this slot: a headline holding free text has no length a cap can hold
 * it to. The card body does carry it, so it is measured against the longest
 * label the repository has ever seen a person write, and a longer one is the
 * drawn card's problem to handle rather than the copy's.
 */
const LONGEST_FIXTURE_CONTAINER_LABEL = 'raised bed by the porch';

/**
 * Figures at the top of the range a curated record states, in the units the
 * records use.
 *
 * They are here to make the rendered string long rather than to be right about
 * any one crop: a spacing of 45 cm reads `18 in`, and a sowing depth of 6 mm
 * reads `1/4 in`, so the gate sees what the conversion layer will actually print
 * on both settings. The generator's own figures are checked against the crop
 * records by `validate.ts`, which is a different job from this one.
 */
const REPRESENTATIVE_FIGURES: Readonly<Record<string, SlotValue>> = {
  sow_depth: 6,
  spacing: 45,
  soil_temp: 14,
  soil_temp_min: 10,
  weeks_to_planting_out: 6,
  days_since_last_sowing: 10,
  // The longest hardening-off run the crop schema's own bound permits, so the
  // card is measured against the longest day number and day count a curated
  // record could ever put on it rather than against the fourteen days every
  // record states today.
  hardening_days: HARDENING_OFF_DAYS_BOUND.max,
  hardening_day: HARDENING_OFF_DAYS_BOUND.max,
  // The most hours a day of the run can ever ask for, which is where the ramp
  // stops climbing.
  outdoor_hours: HARDENING_FULL_DAY_HOURS.max,
  // A date slot as the generator actually writes one, which is an ISO date and
  // not a friendlier short form. Measuring the short form would let a template
  // pass here and overflow the card in the simulator.
  planting_out_date: '2027-05-12',
  needed_by: '2027-04-19',
  // Every plant of one crop in a space, because the acquisition task counts
  // across plantings rather than per planting. Forty is the largest planting
  // quantity in the committed fixture gardens.
  plant_count: 40,
  // The whole of a raised bed, which is the largest container volume the
  // committed fixture gardens hold.
  medium_volume: 340,
  water_depth: 25,
  water_per_area: 25,
  rain_depth: 2,
  frost_probability_percent: 65,
  temperature_min: -1,
  day_temp_min: 21,
  day_temp_max: 27,
  night_temp_min: 16,
  night_temp_max: 18,
  damage_temp_min: 10,
  // The longest a heat run can be is the whole forecast horizon, and the peak
  // is picked to render at its widest: 37.8 C is 100 F, which is the only
  // three-digit figure the imperial reading of this slot can produce.
  // The two figures the ventilation task states, both at their widest reading.
  // 37.8 C is 100 F, the only three-digit figure the imperial reading of an
  // outdoor maximum can produce, and the ceiling is the highest ventilation
  // trigger any curated greenhouse target carries.
  outdoor_max: 37.8,
  crop_ceiling: 27,
  run_days: FORECAST_HORIZON_DAYS,
  peak_temperature: 37.8,
  onset_temperature: 26.7,
  relief_steps: heatReliefSteps(HEAT_RELIEF_VALUES),
  // The day the missed job's window closed, written the way the generator
  // writes every other date slot, which is an ISO date.
  closed_on: '2027-04-19',
};

/** The longest verb the confirmation family can put in its question. */
function longestCompletionVerb(): string {
  return longest(Object.values(COMPLETION_VERB_BY_FAMILY));
}

/** The longest of a set of curated strings, which is the one the caps have to hold. */
function longest(values: readonly string[]): string {
  return values.reduce((winner, value) => (value.length > winner.length ? value : winner), '');
}

/** The longest plant name any curated record would put in a task, as the generator writes it. */
async function longestCuratedPlantName(): Promise<string> {
  const crops = await realCrops();
  return longest([...crops.values()].map((crop) => crop.common_name.toLowerCase()));
}

/**
 * The longest watering-fault phrase any curated record would put on a card.
 *
 * Read from the records and joined by the same function the generator uses, so
 * the gate measures the sentence a gardener will actually be shown rather than
 * a stand-in for it. A crop that gains a third fault moves this gate with it.
 */
async function longestCuratedFaultPhrase(): Promise<string> {
  const crops = await realCrops();
  return longest([...crops.values()].map((crop) => namePhrase(crop.water.consistency_faults)));
}

/**
 * The longest ripeness detail any curated record would put in an instruction.
 *
 * Uncapped by design, and measured anyway: the last assertion below proves the
 * long form is still longer than a card could hold, and it is the ripeness cues
 * that make it so on most crops.
 */
async function longestCuratedRipenessDetail(): Promise<string> {
  const crops = await realCrops();
  return longest([...crops.values()].map((crop) => ripenessDetail(crop)));
}

/** The longest fill name the product has a word for, which is what the slot may carry. */
function longestGrowingMediumName(): string {
  return Object.values(GROWING_MEDIUM_NAMES).reduce(
    (longest, name) => (name.length > longest.length ? name : longest),
    '',
  );
}

/** The longest value the support enumeration declares, which is what the slot may carry. */
function longestSupportKind(): string {
  const definition = ENUM_DEFINITIONS['support_required'];
  if (definition === undefined) throw new Error('The support_required enumeration is missing.');
  return definition.values
    .map((entry) => String(entry.value))
    .reduce((longest, value) => (value.length > longest.length ? value : longest), '');
}

/** The longest each curated slot value can be, read from the real records. */
interface CuratedLongest {
  readonly plantName: string;
  readonly faultPhrase: string;
  readonly ripenessDetail: string;
}

/** Reads all three at once, so a test measures one consistent worst case. */
async function curatedLongest(): Promise<CuratedLongest> {
  return {
    plantName: await longestCuratedPlantName(),
    faultPhrase: await longestCuratedFaultPhrase(),
    ripenessDetail: await longestCuratedRipenessDetail(),
  };
}

/** Every slot a template asks for, at the longest value that slot may hold. */
function slotValuesFor(template: TaskTemplate, curated: CuratedLongest): Record<string, SlotValue> {
  const source: Readonly<Record<string, SlotValue>> = {
    ...REPRESENTATIVE_FIGURES,
    plant_name: curated.plantName,
    container_label: LONGEST_FIXTURE_CONTAINER_LABEL,
    support_kind: longestSupportKind(),
    medium_name: longestGrowingMediumName(),
    fault_names: curated.faultPhrase,
    ripeness_detail: curated.ripenessDetail,
    // The longest completion verb in the table, because that is what the
    // confirmation's headline is built from and it is the only slot in it that
    // varies. Read off the table rather than typed, so a longer verb added to a
    // new family is measured the day it lands.
    job: longestCompletionVerb(),
  };
  const values: Record<string, SlotValue> = {};
  for (const slot of template.required_slots) {
    const value = source[slot];
    if (value === undefined) {
      throw new Error(
        `Template ${template.id} needs a ${slot} slot and this test has no value for it. ` +
          'Add one to REPRESENTATIVE_FIGURES, at the longest value that slot may hold.',
      );
    }
    values[slot] = value;
  }
  return values;
}

/** A candidate carrying nothing but what synthesis reads, so the copy is the only variable. */
function candidateFor(template: TaskTemplate, curated: CuratedLongest): TaskCandidate {
  return {
    id: `candidate-${template.id}`,
    garden_space_id: 'space-test',
    planting_id: 'planting-test',
    subject_task_id: null,
    family: template.family,
    rule_id: `rule-${template.id}`,
    template_id: template.id,
    slot_values: slotValuesFor(template, curated),
    urgency: 3,
    weather_dependent: false,
    window_start: parseIsoDate('2027-04-15'),
    window_end: parseIsoDate('2027-04-22'),
    justification: {
      crop_fields: [],
      crop_version: 1,
      weather_rows: [],
      observations: [],
      precondition: 'The copy-length gate does not re-test a precondition.',
    },
  };
}

/** Both settings, because a converted figure is not the same length as its source. */
const UNIT_SETTINGS: readonly { readonly name: string; readonly units: UnitPreferences }[] = [
  { name: 'metric and Celsius', units: METRIC_UNITS },
  { name: 'imperial and Fahrenheit', units: IMPERIAL_UNITS },
];

describe('the design system copy-length caps', () => {
  for (const { name, units } of UNIT_SETTINGS) {
    describe(`read in ${name}`, () => {
      it.each(TEMPLATES.map((template) => [template.id, template] as const))(
        'keeps %s inside both caps',
        async (_id, template) => {
          const curated = await curatedLongest();
          const task = synthesise(
            candidateFor(template, curated),
            parseIsoDate('2027-04-15'),
            units,
          );

          expect(task.headline.length).toBeLessThanOrEqual(HEADLINE_MAX_CHARS);
          expect(task.card_body.length).toBeLessThanOrEqual(CARD_BODY_MAX_CHARS);
          // The diary pair is absent on `observe.confirm` and present everywhere
          // else, and `diaryPairOf` refuses a template carrying one of the two.
          // So a null pair here is that one template rather than a gap.
          expect(task.diary_headline === null).toBe(template.diary_headline === undefined);
          expect(task.diary_headline?.length ?? 0).toBeLessThanOrEqual(HEADLINE_MAX_CHARS);
          expect(task.diary_note?.length ?? 0).toBeLessThanOrEqual(CARD_BODY_MAX_CHARS);
        },
      );
    });
  }

  it('leaves no slot unfilled in any field a gardener reads', async () => {
    // Every written field, not only the capped four. The instructions and the
    // success criterion are the two the task detail view draws, and a brace
    // left showing on the one screen that explains a job would be the most
    // visible failure of the lot.
    const curated = await curatedLongest();
    for (const template of TEMPLATES) {
      const task = synthesise(candidateFor(template, curated), parseIsoDate('2027-04-15'), {
        length: 'metric',
        temperature: 'celsius',
      });
      expect(task.headline).not.toMatch(/[{}]/);
      expect(task.card_body).not.toMatch(/[{}]/);
      expect(task.diary_headline ?? '').not.toMatch(/[{}]/);
      expect(task.diary_note ?? '').not.toMatch(/[{}]/);
      expect(task.instructions).not.toMatch(/[{}]/);
      expect(task.success_criterion).not.toMatch(/[{}]/);
    }
  });

  it('carries no free text the gardener typed in any headline', () => {
    // The one bound this whole gate rests on. A container label is whatever a
    // person named their bed, so a headline holding one cannot be held to a
    // length at all, however short the template around it is. The diary's own
    // headline is the same line one surface over and carries the same bound.
    for (const template of TEMPLATES) {
      expect(template.headline).not.toContain('{container_label}');
      expect(template.diary_headline ?? '').not.toContain('{container_label}');
    }
  });

  it('writes every diary line in the past tense', () => {
    // The diary is the one surface in the product that reports rather than
    // asks, and a catalogue entry that slipped into the imperative would read
    // as a job the gardener still has to do. Every diary headline opens on a
    // past-tense verb, which is the part a gate can check; the rest of the
    // register is the design system's own do-and-do-not pair.
    const PAST_TENSE_OPENERS = [
      'Sowed',
      'Started',
      'Hardened',
      'Left',
      'Planted',
      'Watered',
      'Thinned',
      'Put',
      'Pinched',
      'Watched',
      'Covered',
      'Protected',
      'Held',
      'Opened',
      'Read',
      'Got',
      'Picked',
      // `cut` is its own past tense, so the flower harvest's diary line opens on
      // the same word the instruction does. It is the one opener in this list
      // that a reader could take either way, and English offers no other form.
      'Cut',
    ];
    for (const template of TEMPLATES) {
      // The one template with no diary line writes no diary entry, so there is
      // no tense for it to be in.
      if (template.diary_headline === undefined) continue;
      const opener = template.diary_headline.split(' ')[0] ?? '';
      expect(PAST_TENSE_OPENERS).toContain(opener);
    }
  });

  it('still carries the full instruction, longer than the card could hold', async () => {
    // The guard against the wrong fix. Shortening the instructions until they
    // fit a card would pass every assertion above and throw away the detail the
    // product exists to state, so at least one template has to be proof that the
    // long form is still there.
    const curated = await curatedLongest();
    const lengths = TEMPLATES.map(
      (template) =>
        synthesise(candidateFor(template, curated), parseIsoDate('2027-04-15'), METRIC_UNITS)
          .instructions.length,
    );
    expect(Math.max(...lengths)).toBeGreaterThan(CARD_BODY_MAX_CHARS);
  });
});
