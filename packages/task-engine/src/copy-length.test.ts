import { tokens } from '@trellis/design-tokens';
import {
  ENUM_DEFINITIONS,
  GROWING_MEDIUM_NAMES,
  parseIsoDate,
  type SlotValue,
  type TaskCandidate,
  type UnitPreferences,
} from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { namePhrase, ripenessDetail } from './crop-copy.js';
import { synthesise } from './synthesise.js';
import { TEMPLATES, type TaskTemplate } from './templates.js';
import { COMPLETION_WORDS_BY_FAMILY } from './verbs.js';
import {
  candidateForTemplate,
  IMPERIAL_UNITS,
  METRIC_UNITS,
  realCrops,
} from './fixtures.test-helper.js';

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

/** The longest verb the confirmation family can put in its question. */
function longestCompletionVerb(): string {
  return longest(Object.values(COMPLETION_WORDS_BY_FAMILY).map((words) => words.asked));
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
 * The longest question any curated record would put on a stage question's card.
 *
 * Read from the records for the reason the ripeness detail is: the card body of
 * the six stage questions is the curated prompt and nothing else, so the cap has
 * to be measured against the longest of the 125 rather than against a stand-in.
 * A crop curated with a longer question moves this gate the day it lands.
 *
 * Both of a stage's conditions, because a stage that carries a second one for a
 * plant sown where it will grow puts that question on the same card.
 */
async function longestCuratedObservation(): Promise<string> {
  const crops = await realCrops();
  return longest(
    [...crops.values()].flatMap((crop) =>
      crop.stages.flatMap((stage) =>
        [stage.entry_condition, stage.entry_condition_direct_sown].flatMap((condition) =>
          condition?.kind === 'user_observation' ? [condition.prompt] : [],
        ),
      ),
    ),
  );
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
  readonly observation: string;
}

/** Reads all four at once, so a test measures one consistent worst case. */
async function curatedLongest(): Promise<CuratedLongest> {
  return {
    plantName: await longestCuratedPlantName(),
    faultPhrase: await longestCuratedFaultPhrase(),
    ripenessDetail: await longestCuratedRipenessDetail(),
    observation: await longestCuratedObservation(),
  };
}

/**
 * The four slot values this gate reads from the curated records.
 *
 * Everything else comes from `TEMPLATE_SLOT_VALUES` in the shared fixtures,
 * which already holds each slot at the longest value it may carry. These four
 * are the ones a curated record decides, so they are read rather than typed and
 * a longer plant name moves the gate the day it lands.
 */
function curatedOverrides(curated: CuratedLongest): Readonly<Record<string, SlotValue>> {
  return {
    plant_name: curated.plantName,
    container_label: LONGEST_FIXTURE_CONTAINER_LABEL,
    support_kind: longestSupportKind(),
    medium_name: longestGrowingMediumName(),
    fault_names: curated.faultPhrase,
    ripeness_detail: curated.ripenessDetail,
    observation: curated.observation,
    // The longest completion verb in the table, because that is what the
    // confirmation's headline is built from and it is the only slot in it that
    // varies. Read off the table rather than typed, so a longer verb added to a
    // new family is measured the day it lands.
    job: longestCompletionVerb(),
  };
}

/** A candidate at the longest value every slot may hold. */
function candidateFor(template: TaskTemplate, curated: CuratedLongest): TaskCandidate {
  return candidateForTemplate(template, curatedOverrides(curated));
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
      'Grafted',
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
      'Potted',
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
