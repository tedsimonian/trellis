import type { StartingRoute } from '@trellis/task-engine';
import { TIME_INVESTMENT_BY_WEEKLY_BAND, defaultUnitPreferences, redrawn } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { CROP_CATALOGUE } from '../generated/crop-catalogue';
import { loadSeason } from '../day/season';
import { NO_ANSWERS, type OnboardingAnswers } from './answers';
import { depthBands, lengthBands } from './bands';
import { isComplete, raisedUnderCoverFor, spaceFrom, type CompletedAnswers } from './space';

/**
 * The one durable thing onboarding produces, and every field it fills in
 * without being told.
 *
 * `spaceFrom` ends on the real schema, so a space this module could not legally
 * build fails here rather than three screens later. That is most of what these
 * tests are: the schema is the assertion and this proves the answers reach it.
 */

const METRIC = defaultUnitPreferences('DE');
const IMPERIAL = defaultUnitPreferences('US');

/** The place a test garden is in, taken from the seeded season's own cell. */
const PLACE = { location: loadSeason().spaces[0].location, climate: loadSeason().climate };

/** The day the plantings were planned on. */
const PLANNED_ON = '2027-04-15';

/** Everything the outdoor branch asks for, answered. */
const OUTDOOR: CompletedAnswers = {
  ...NO_ANSWERS,
  place: PLACE,
  exposure: 'outdoor',
  containerKind: 'raised_bed',
  count: 2,
  lengthBandId: lengthBands('metric')[1]?.id ?? '',
  // The bottom band, `under-1m`, which is planned at half a metre: the middle of
  // nought to one rather than the metre it used to claim.
  widthBandId: lengthBands('metric')[0]?.id ?? '',
  depthBandId: depthBands('metric')[2]?.id ?? '',
  sunHours: '6h_to_8h',
  timeInvestment: TIME_INVESTMENT_BY_WEEKLY_BAND.thirty_minutes,
  picks: ['radish'],
};

/** The space those answers build. */
function build(answers: CompletedAnswers, units = METRIC) {
  return spaceFrom({
    id: 'space-under-test',
    answers,
    units,
    plannedOn: PLANNED_ON,
    catalogue: CROP_CATALOGUE,
  });
}

describe('what setting up stopped asking on 5 September 2026', () => {
  /**
   * Four answers left the flow with the captain's playtest, and this is what a
   * space carries in place of each. Every one of them is a column that still
   * stands and a row on the bed's own settings that still answers it, so the
   * loss is what a bed built here says on the day it is built rather than what
   * the account can hold.
   */
  it('writes every pick planned, rather than standing some of them in the bed', () => {
    // What was already growing in it was the second screen of the last question
    // and is not asked now, so a plant the gardener is looking at is written
    // exactly as a plant they chose off the list. The named loss: it enters the
    // garden `planned` rather than `active` and `seedling`, so the sowing job it
    // does not need is offered and the plant's real stage is learned from the
    // engine's own observation card. `garden/already-growing.ts` is still the
    // way in from the Garden tab, through the flow that adds a container.
    const space = build({ ...OUTDOOR, picks: ['radish', 'lettuce'] });

    expect(space.plantings.map((planting) => planting.crop_slug)).toStrictEqual([
      'radish',
      'lettuce',
    ]);
    for (const planting of space.plantings) {
      expect(planting.status).toBe('planned');
      expect(planting.source).toBe('seed');
      expect(planting.started_on).toBeUndefined();
    }
  });

  it('writes no purpose, so the column is absent rather than guessed at', () => {
    // Setting up passes a literal `trying_it` to the shortlist instead, which
    // offers every category ordered easiest first, so the list it draws does not
    // move. The bed's own settings are where a gardener says what it is for, and
    // `garden/add-planting.ts` reads that answer back, taking an absent one as
    // `trying_it` for the same reason.
    expect(build(OUTDOOR).purpose).toBeUndefined();
  });

  it('writes no bearing, because nothing asks which way the bed faces', () => {
    // The named loss with no way out of it: the aspect row on the bed's own
    // settings is read-only by the captain's ruling of 24 August 2026, so a bed
    // described from now on reads *Not sure* for the life of the space.
    // `the-fourth-bearing.test.ts` states that from the other end.
    expect(build(OUTDOOR).aspect_degrees).toBeUndefined();
  });

  it('claims no shade, which is the honest answer for a bed nobody asked about', () => {
    // What is beside the bed and what is overhead were two questions and are
    // none. The column is NOT NULL, so it takes the value that claims nothing:
    // the sun-hours band is the whole of what is known about the light. No
    // engine rule reads `shade_level`, and `set_space_sun` is where it is
    // changed from.
    expect(build(OUTDOOR).shade_level).toBe('none');
  });
});

describe('what the gardener said, in the shape the schema holds', () => {
  it('names the space the phrase the gardener just confirmed', () => {
    expect(build(OUTDOOR).name).toBe('Two raised beds');
    expect(build({ ...OUTDOOR, count: 1 }).name).toBe('One raised bed');
  });

  it('takes the name the gardener typed, where they were asked for one', () => {
    // The second flow's own step. The first flow never asks, so its answers
    // carry no name and the phrase stands.
    expect(build({ ...OUTDOOR, name: 'The sunny corner' }).name).toBe('The sunny corner');
  });

  it('falls back to the phrase when the gardener clears the name field', () => {
    // A field cleared and pressed past is no answer at all, not a blank name on
    // the card that opens the space.
    expect(build({ ...OUTDOOR, name: '   ' }).name).toBe('Two raised beds');
  });

  it('labels the container by what is in it, never by the name of the space', () => {
    // A gardener who called their space "the sunny corner" has named a place
    // rather than described a container.
    const space = build({ ...OUTDOOR, name: 'The sunny corner' });

    expect(space.containers[0]?.label).toBe('two raised beds');
  });

  it('counts the containers rather than making one of each', () => {
    const space = build(OUTDOOR);
    expect(space.containers).toHaveLength(1);
    expect(space.containers[0]?.quantity).toBe(2);
  });

  it('keeps every band the gardener pressed beside the figure it means', () => {
    // The figure is a derivation and the band is what it was derived from, so a
    // write that kept the figure alone could never be corrected the day the rule
    // behind it moved. It moved once already, on 12 September 2026.
    //
    // An absent band is not a silence either: `sizeAnswerFor` reads one as the
    // gardener having stated that figure themselves, which of a bed described by
    // pressing three bands is a claim that is not true.
    const bed = build(OUTDOOR).containers[0];

    expect({
      depth: bed?.depth_band,
      length: bed?.length_band,
      width: bed?.width_band,
    }).toEqual({
      depth: OUTDOOR.depthBandId,
      length: OUTDOOR.lengthBandId,
      width: OUTDOOR.widthBandId,
    });
    // And every figure beside them is that band's own. `redrawn` works all three
    // out again from the answers alone, so a bed it leaves untouched is a bed
    // whose figures this flow really derived rather than wrote down.
    expect(bed === undefined ? null : redrawn(bed)).toEqual(bed);
  });

  it('asks a pot how deep it is and keeps that band, and no band for a side nobody asked about', () => {
    // A pot is never asked how long or how wide it is, so it carries neither the
    // figure nor the answer. That is a third state and it is an absence of both
    // rather than a band with nothing beside it.
    const pot = build({ ...OUTDOOR, containerKind: 'pot', lengthBandId: null, widthBandId: null })
      .containers[0];

    expect(pot?.depth_band).toBe(OUTDOOR.depthBandId);
    expect([pot?.length_band, pot?.width_band, pot?.length_cm, pot?.width_cm]).toEqual([
      undefined,
      undefined,
      undefined,
      undefined,
    ]);
  });

  it('turns a band into the figure at its middle', () => {
    // The third metric depth band is 20 cm to 30 cm, so its figure is 25.
    expect(build(OUTDOOR).containers[0]?.depth_cm).toBe(25);
  });

  it('takes a band that is open at the top at its boundary', () => {
    const deepest = depthBands('metric')[4]?.id ?? '';
    expect(build({ ...OUTDOOR, depthBandId: deepest }).containers[0]?.depth_cm).toBe(60);
  });

  it('gives a bed a volume and gives a pot none', () => {
    expect(build(OUTDOOR).containers[0]?.volume_l).toBeGreaterThan(0);
    const pot = build({ ...OUTDOOR, containerKind: 'pot', lengthBandId: null, widthBandId: null });
    expect(pot.containers[0]?.volume_l).toBeUndefined();
  });

  it('reads the band table for the gardener own units', () => {
    const imperial: CompletedAnswers = {
      ...OUTDOOR,
      lengthBandId: lengthBands('imperial')[1]?.id ?? '',
      widthBandId: lengthBands('imperial')[0]?.id ?? '',
      depthBandId: depthBands('imperial')[2]?.id ?? '',
    };
    // The same three answers, one place along each table. Metric reads 1.5 m by
    // 0.5 m by 25 cm, and imperial reads 4 ft 6 in by 1 ft 6 in by 10 in, because
    // the two tables are chosen per unit system rather than converted.
    expect(build(OUTDOOR).containers[0]?.volume_l).toBe(187.5);
    expect(build(imperial, IMPERIAL).containers[0]?.volume_l).toBeCloseTo(159.28, 1);
  });
});

describe('how many plants a first planting holds', () => {
  /**
   * The bed those answers describe: 1.5 m by 0.5 m by 25 cm, twice over, which
   * is 187.5 litres each and 1.5 square metres of ground between them. The width
   * answer is the bottom band on purpose, so every count here is one the bottom
   * band produced. Every figure
   * below is that area over the crop's own published standing spacing, and the
   * spacing is read back out of the catalogue in the same test that uses it, so
   * a re-curation fails here rather than quietly changing how much seed a
   * gardener is asked to buy. See `plantCountFor` in `@trellis/task-engine`.
   */
  it('derives it from the bed and the crop, rather than starting at one', () => {
    expect(CROP_CATALOGUE['radish']?.sowing.spacing_in_row_cm?.max).toBe(10.2);
    // 15,000 square centimetres over a 10.2 by 10.2 square is 144.2 plants.
    expect(build(OUTDOOR).plantings[0]?.quantity).toBe(144);
  });

  it('gives a crop that stands further apart far fewer of the same bed', () => {
    expect(CROP_CATALOGUE['cherry-tomato']?.sowing.spacing_in_row_cm?.max).toBe(61);
    // The same 15,000 over 61 squared is 4.0.
    const space = build({ ...OUTDOOR, picks: ['cherry-tomato'] });
    expect(space.plantings[0]?.quantity).toBe(4);
  });

  it('shares one bed between the crops the gardener ticked for it', () => {
    // Every pick goes into the one container this flow builds, so three crops
    // take a third of the bed each rather than three beds' worth between them.
    const space = build({ ...OUTDOOR, picks: ['radish', 'lettuce', 'cherry-tomato'] });
    const counts = Object.fromEntries(
      space.plantings.map((planting) => [planting.crop_slug, planting.quantity]),
    );
    expect(counts).toEqual({ radish: 48, lettuce: 5, 'cherry-tomato': 1 });
  });

  it('gives one plant per container where the container is not a box', () => {
    // A pot states no length and no width, so nothing divides an area out of
    // it. Two pots, two plants, and never a count nothing measured.
    const pots = build({ ...OUTDOOR, containerKind: 'pot', count: 2 });
    expect(pots.containers[0]?.volume_l).toBeUndefined();
    expect(pots.plantings[0]?.quantity).toBe(2);
  });
});

describe('what it never invents', () => {
  it('leaves the fill unsaid, because nobody asked what is in it', () => {
    expect(build(OUTDOOR).containers[0]?.growing_medium).toBeUndefined();
  });

  it('claims no grow light', () => {
    expect(build(OUTDOOR).grow_light).toBe('none');
  });

  it('starts every planting planned rather than in the ground', () => {
    const [planting] = build(OUTDOOR).plantings;
    expect(planting?.status).toBe('planned');
    expect(planting?.started_on).toBeUndefined();
    expect(planting?.stage_entered_on).toBe(PLANNED_ON);
  });

  it('reads how a crop begins off its own record', () => {
    expect(build(OUTDOOR).plantings[0]?.source).toBe('seed');
  });
});

describe('the greenhouse, which the schema will not let through without a profile', () => {
  const GREENHOUSE: CompletedAnswers = {
    ...OUTDOOR,
    exposure: 'greenhouse',
    greenhouseStructure: 'polytunnel',
  };

  it('carries the structure the gardener chose', () => {
    expect(build(GREENHOUSE).greenhouse?.structure).toBe('polytunnel');
  });

  it('claims no heat, which is the direction that never promises protection', () => {
    const profile = build(GREENHOUSE).greenhouse;
    expect(profile?.heating).toBe('none');
    expect(profile?.heater_set_point_c).toBeUndefined();
    expect(profile?.thermometer).toBe('none');
  });

  it('sits its space inside a greenhouse', () => {
    expect(build(GREENHOUSE).placement).toBe('greenhouse_interior');
  });

  it('claims no shade under glass either, because the question is asked nowhere', () => {
    expect(build(GREENHOUSE).shade_level).toBe('none');
  });
});

describe('whether the flow has been told enough', () => {
  it('refuses a bed with no length', () => {
    expect(isComplete({ ...OUTDOOR, lengthBandId: null })).toBe(false);
  });

  it('accepts a pot with no length, because it was never asked for one', () => {
    const pot: OnboardingAnswers = {
      ...OUTDOOR,
      containerKind: 'pot',
      lengthBandId: null,
      widthBandId: null,
    };
    expect(isComplete(pot)).toBe(true);
  });

  it('refuses a greenhouse with no structure', () => {
    const greenhouse: OnboardingAnswers = { ...OUTDOOR, exposure: 'greenhouse' };
    expect(isComplete(greenhouse)).toBe(false);
  });

  it('refuses a space nobody said how much sun gets, which is a step of its own', () => {
    expect(isComplete({ ...OUTDOOR, sunHours: null })).toBe(false);
  });

  it('refuses a space nobody said how long their week is', () => {
    expect(isComplete({ ...OUTDOOR, timeInvestment: null })).toBe(false);
  });

  it('accepts a bed nobody asked what is overhead, because nothing asks any more', () => {
    // The one condition that has gone rather than moved. What is overhead was a
    // third conditional answer until 5 September 2026, and `shade_level` takes
    // an honest default now, so the six answers above are the whole of it.
    expect(isComplete(OUTDOOR)).toBe(true);
  });

  it('refuses a flow that has said nothing at all', () => {
    expect(isComplete(NO_ANSWERS)).toBe(false);
  });
});

describe('where a planting of each crop was raised', () => {
  /**
   * Whether a crop's own spine has a stage entered by being planted out.
   *
   * The only crops the answer can change anything for. A crop with no such stage
   * has no under-cover state to be in, so `isUnderCover` is false for it however
   * it was started.
   *
   * @param crop - The curated record.
   * @returns Whether the crop is ever planted out.
   */
  function isEverPlantedOut(crop: (typeof CROP_CATALOGUE)[string]): boolean {
    return crop.stages.some(
      (stage) =>
        stage.entry_condition.kind === 'task_completed' &&
        stage.entry_condition.family === 'transplant',
    );
  }

  it('is under cover for a plant somebody else raised', () => {
    // Whatever the record lists. The planting says somebody else did the sowing,
    // and they did it in a tray.
    expect(raisedUnderCoverFor(CROP_CATALOGUE['radish'], 'seedling')).toBe(true);
  });

  it('is under cover for a seed of a crop no record ever sows where it grows', () => {
    expect(raisedUnderCoverFor(CROP_CATALOGUE['cherry-tomato'], 'seed')).toBe(true);
  });

  it('is in the bed for a seed of a crop that is only ever sown where it grows', () => {
    expect(raisedUnderCoverFor(CROP_CATALOGUE['radish'], 'seed')).toBe(false);
  });

  it('says nothing at all where the crop names both routes', () => {
    expect(raisedUnderCoverFor(CROP_CATALOGUE['broccoli'], 'seed')).toBeUndefined();
  });

  it('leaves exactly sixteen crops for the gardener to answer, and they are the sixteen', () => {
    // Derived from the curated records rather than restated, so a record that
    // gains or loses a propagation method fails here and says which. These are
    // the whole of the gap `0024_how_a_planting_was_started.sql` closes, and the
    // sowing job the gardener answers is what closes it for them.
    //
    // Four when this was written. Twelve more joined on 21 August 2026, when
    // finding 1 of MVP walkthrough 7 gave every record that raises a plant under
    // cover a stage entered by a completed planting-out job: each of the twelve
    // publishes a direct sowing beside the tray, so each is now a crop the
    // record cannot settle on the gardener's behalf.
    const unanswered = Object.values(CROP_CATALOGUE)
      .filter(isEverPlantedOut)
      .filter((crop) => raisedUnderCoverFor(crop, 'seed') === undefined)
      .map((crop) => crop.slug)
      .sort();

    expect(unanswered).toStrictEqual([
      'basil',
      'broccoli',
      'cabbage',
      'calendula',
      'cantaloupe',
      'cauliflower',
      'cosmos',
      'courgette',
      'cucumber',
      'marigold',
      'mustard',
      'nasturtium',
      'squash',
      'sunflower',
      'watermelon',
      'zinnia',
    ]);
  });

  it('is on every planting onboarding writes for a crop the record settles', () => {
    const space = build({ ...OUTDOOR, picks: ['radish'] });

    expect(space.plantings.map((planting) => planting.raised_under_cover)).toStrictEqual([false]);
  });

  it('is absent on a planting onboarding writes for a crop nothing has answered', () => {
    // Which is a garden written before the question existed, and is what every
    // planting in the account still carries. The reading below is what settles
    // one now.
    const space = build({ ...OUTDOOR, picks: ['broccoli'] });

    expect(space.plantings.map((planting) => planting.raised_under_cover)).toStrictEqual([
      undefined,
    ]);
  });
});

describe('the sixteen the gardener now answers for themselves', () => {
  /** The crops whose own record cannot settle where the seed went. */
  const BOTH_ROUTES: readonly string[] = Object.values(CROP_CATALOGUE)
    .filter((crop) => raisedUnderCoverFor(crop, 'seed') === undefined)
    .map((crop) => crop.slug);

  /** The answers, with one crop picked and one route settled for it. */
  function answered(slug: string, route: StartingRoute): CompletedAnswers {
    return {
      ...OUTDOOR,
      picks: [slug],
      routes: [{ slug, route, asked: true }],
    };
  }

  it('writes the tray onto every one of them when that is what was pressed', () => {
    for (const slug of BOTH_ROUTES) {
      const space = build(answered(slug, 'under_cover'));
      expect(space.plantings[0]?.raised_under_cover, slug).toBe(true);
      expect(space.plantings[0]?.source, slug).toBe('seed');
    }
  });

  it('writes the bed onto every one of them when that is what was pressed', () => {
    for (const slug of BOTH_ROUTES) {
      const space = build(answered(slug, 'where_it_grows'));
      expect(space.plantings[0]?.raised_under_cover, slug).toBe(false);
      expect(space.plantings[0]?.source, slug).toBe('seed');
    }
  });

  it('writes a bought plant where that is what was pressed, whatever the record sows', () => {
    for (const slug of BOTH_ROUTES) {
      const space = build(answered(slug, 'bought_plants'));
      expect(space.plantings[0]?.source, slug).toBe('seedling');
      expect(space.plantings[0]?.raised_under_cover, slug).toBe(true);
    }
  });

  it('leaves none of them for a sowing job to settle months later', () => {
    // The defect this closes: every one of these was written with the column
    // absent, and whichever of the two sowing jobs the gardener answered first
    // decided it, with nothing on any screen having asked.
    for (const slug of BOTH_ROUTES) {
      const space = build(answered(slug, 'under_cover'));
      expect(space.plantings[0]?.raised_under_cover, slug).not.toBeUndefined();
    }
  });

  it('answers a crop the record could already settle, without contradicting it', () => {
    // A radish is only ever sown where it grows, so it is never asked about and
    // the answer the flow carries agrees with the record.
    const space = build(answered('radish', 'where_it_grows'));
    expect(space.plantings[0]?.raised_under_cover).toBe(false);
  });

  it('honours a route the gardener chose against the record own reading', () => {
    // The product suggests and never gates: a gardener who says they will buy
    // radish plants gets a planting that says so, and the acquisition job that
    // follows from it, rather than the sowing the record would have offered.
    const space = build(answered('radish', 'bought_plants'));
    expect(space.plantings[0]?.source).toBe('seedling');
  });
});
