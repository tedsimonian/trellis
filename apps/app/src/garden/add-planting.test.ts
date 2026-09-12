import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  TIME_INVESTMENT_BY_WEEKLY_BAND,
  defaultUnitPreferences,
  type ClimateCell,
  type Container,
  type GardenSpace,
} from '@trellis/domain';
import { capacityFor } from '@trellis/task-engine';
import { describe, expect, it } from 'vitest';

import { CROP_CATALOGUE } from '../generated/crop-catalogue';
import {
  GROWING_CONDITIONS,
  type ConditionReport,
  type GrowingCondition,
} from '../onboarding/conditions';
import type { Shortlist, Struggle, StruggleKind } from '../onboarding/shortlist';
import {
  containerForCrop,
  containerNameFor,
  plantingFor,
  namesOf,
  plantingsFor,
  roomForPicks,
  shortlistForSpace,
  unplacedIn,
} from './add-planting';
import { sourceForPick } from '../onboarding/space';
import { cropOf, curatedCrop, gardenSpaceOf } from './garden.test-helper';

/**
 * The three things the one-question flow works out rather than asks.
 *
 * `scenario-add-planting.html` keeps the count at one question by answering the
 * container and the beginning itself, so each of those answers is a decision
 * with nothing on the screen to argue with it. That is exactly what a pure test
 * is for, and it is why none of this lives in the screen.
 */

/** Every curated crop, which is what the narrowing is computed from. */
const CATALOGUE: readonly CropRecord[] = Object.values(CROP_CATALOGUE);

/** A radish, which every curated record in this file is a variation of. */
const RADISH = cropOf('radish', 'Radish', 'root');

/**
 * The curated radish, which is only ever sown where it will grow.
 *
 * Its record states no planting-out date and no hardening-off run, which is the
 * whole of what dates a job to buy plants, so nobody can be sent to a garden
 * centre for one and turning a late pick of it into a bought plant would write a
 * planting no rule could ever speak for. Fourteen of the thirty-five curated
 * records are in that state.
 */
const CURATED_RADISH = curatedCrop('radish');

/**
 * A cherry tomato, which is raised under cover and therefore can be bought.
 *
 * The record states both figures the bought-plant job is dated from, so this is
 * the crop the escape route really can turn into a tray.
 */
const CHERRY_TOMATO = curatedCrop('cherry-tomato');

/** The gardener's units, which only ever reach a sentence nothing here reads. */
const METRIC = defaultUnitPreferences('DE');

/** Today, in the middle of a season that rules nothing out. */
const TODAY = '2027-05-20';

/** A cell with a long enough season that no crop is ruled out by the calendar. */
const CELL: ClimateCell = {
  cell_key: 'test',
  latitude: 45,
  longitude: -93,
  hardiness_zone: '5a',
  zone_source: 'derived',
  mean_annual_extreme_min_c: -28.8,
  last_spring_frost: { p10_day_of_year: 55, p50_day_of_year: 60, p90_day_of_year: 65 },
  first_autumn_frost: { p10_day_of_year: 355, p50_day_of_year: 360, p90_day_of_year: 365 },
  growing_season_days: 300,
  soil_temp_10c_day_of_year: 60,
  source_note: 'Inline test fixture.',
  computed_at: '2026-08-13T00:00:00.000Z',
};

/** One way a crop does not fit, as a row carries it. */
function struggleOf(kind: StruggleKind): Struggle {
  return { kind, reason: 'Inline test fixture.' };
}

/** The one condition a stated row crosses, and how it crosses it. */
interface CrossedCondition {
  readonly condition: GrowingCondition;
  readonly struggle: Struggle;
}

/**
 * Every condition answered, for a row this file states rather than compares.
 *
 * A report is always the whole `GROWING_CONDITIONS` set, so a fixture states all
 * of them: met throughout for a crop the bed suits, and one named row crossed
 * under the struggle the caller gave for a crop it does not. Which condition
 * reports which kind of struggle is `conditionsFor`'s own business, so the
 * crossed row is named by the caller rather than derived here; a table of that
 * mapping in a test fixture would be a second answer to a question the narrowing
 * already answers.
 *
 * @param crossed - The condition this row crosses, or null where it crosses none.
 * @returns One verdict per condition, and the status they add up to.
 */
function reportOf(crossed: CrossedCondition | null): ConditionReport {
  const verdicts = GROWING_CONDITIONS.map((condition) =>
    crossed !== null && crossed.condition === condition
      ? { condition, mark: 'unmet' as const, struggle: crossed.struggle }
      : { condition, mark: 'met' as const, struggle: null },
  );
  return { verdicts, status: crossed === null ? 'fits_here' : 'will_struggle' };
}

describe('which container a crop goes in', () => {
  it('takes the one standing the fewest plants, which is the closest thing to room left', () => {
    const space = gardenSpaceOf({
      id: 'space',
      containers: [{ id: 'full' }, { id: 'emptier' }],
      plantings: [
        { id: 'a', container: 'full', crop: 'radish', quantity: 12 },
        { id: 'b', container: 'emptier', crop: 'radish', quantity: 2 },
      ],
    });
    expect(containerForCrop(space, RADISH)?.id).toBe('emptier');
  });

  it('takes the larger of two that stand the same, because that is the one with more in it to spare', () => {
    const space = gardenSpaceOf({
      id: 'space',
      containers: [
        { id: 'small', volumeL: 40 },
        { id: 'large', volumeL: 340 },
      ],
    });
    expect(containerForCrop(space, RADISH)?.id).toBe('large');
  });

  it('counts what a record stands for, so two beds of one record hold twice as much', () => {
    const space = gardenSpaceOf({
      id: 'space',
      containers: [
        { id: 'one', volumeL: 200 },
        { id: 'pair', volumeL: 150, quantity: 2 },
      ],
    });
    expect(containerForCrop(space, RADISH)?.id).toBe('pair');
  });

  it('answers nothing where the crop suits none of them, rather than choosing one anyway', () => {
    expect(containerForCrop(tooShallow(), deepRooted())).toBeNull();
  });
});

describe('what the containers in a space are called', () => {
  it('uses the one name where every container is the same kind', () => {
    const space = gardenSpaceOf({
      id: 'space',
      containers: [
        { id: 'a', kind: 'pot' },
        { id: 'b', kind: 'pot' },
      ],
    });
    expect(containerNameFor(space)).toBe('a pot');
  });

  it('names the deepest where they differ, which is the one the gardener would reach for', () => {
    const space = gardenSpaceOf({
      id: 'space',
      containers: [
        { id: 'tray', kind: 'windowsill_tray', depthCm: 5 },
        { id: 'bed', kind: 'raised_bed', depthCm: 40 },
      ],
    });
    expect(containerNameFor(space)).toBe('a raised bed');
  });

  it('names the one the gardener chose, whatever else the bed holds', () => {
    // The two readings above are the flow guessing which container a refusal
    // should name. A flow opened from one container's own screen is not
    // guessing, so the refusal names that container and no other.
    const space = gardenSpaceOf({
      id: 'space',
      containers: [
        { id: 'bed', kind: 'raised_bed', depthCm: 40 },
        { id: 'pot', kind: 'pot', depthCm: 30 },
      ],
    });
    expect(containerNameFor(space, containerOf(space, 'pot'))).toBe('a pot');
  });
});

describe('whether a pick is a seed or a plant somebody else raised', () => {
  it('is a seed where the crop was offered rather than chosen anyway', () => {
    expect(sourceForPick(RADISH, null)).toBe('seed');
  });

  it.each<StruggleKind>(['no_sowing_left', 'too_late_this_year', 'sown_outdoors_only'])(
    'is a bought plant behind %s, because there is no way to sow it this year',
    (kind) => {
      expect(sourceForPick(CHERRY_TOMATO, struggleOf(kind))).toBe('seedling');
    },
  );

  it('stays a seed where no record could ever date the plants', () => {
    // Radish is sown where it grows and nowhere else, so it states neither the
    // day the plants go out nor the run they do first, and those two figures are
    // the whole of what dates a job to buy them. A bought radish is a planting
    // with no sowing rule and no acquisition behind it, which is the empty plan
    // this escape route exists to end rather than to move somewhere else. The
    // gardener gets the sowing they insisted on instead; see `insisted.ts`.
    expect(sourceForPick(CURATED_RADISH, struggleOf('no_sowing_left'))).toBe('seed');
  });

  it('stays a seed behind runs_past_your_season, because the route in is still open', () => {
    // The card's own reasoning: that refusal shortens the crop rather than
    // closing the sowing, so choosing it anyway is a gardener taking a short
    // crop rather than one who came home with a tray.
    expect(sourceForPick(CHERRY_TOMATO, struggleOf('runs_past_your_season'))).toBe('seed');
  });

  it('is a bought plant whatever the date says, where no record ever sows the crop', () => {
    const bought = {
      ...RADISH,
      sowing: { ...RADISH.sowing, propagation_methods: ['bare_root'] },
    } as CropRecord;
    expect(sourceForPick(bought, null)).toBe('seedling');
  });
});

describe('the planting the flow writes', () => {
  it('starts the plants the bed holds at the stage their own beginning puts them at', () => {
    const space = oneBed();
    const sown = plantingFor({ space, crop: RADISH, struggle: null, today: TODAY });
    const bought = plantingFor({
      space,
      crop: CHERRY_TOMATO,
      struggle: struggleOf('no_sowing_left'),
      today: TODAY,
    });

    expect(sown).toMatchObject({
      container_id: 'bed',
      crop_slug: 'radish',
      // Derived, never one: that bed is 340 litres over 60 cm of depth, so
      // 5,666.67 square centimetres of ground, and radish stands 10.2 cm apart.
      quantity: 54,
      source: 'seed',
      status: 'planned',
      current_stage_key: 'sown',
      stage_entered_on: TODAY,
    });
    // The half three weather rules read: a bought plant standing at `sown` is a
    // tray of seedlings the frost rule believes is a bare row of seed.
    expect(bought).toMatchObject({ source: 'seedling', current_stage_key: 'seedling' });
  });

  it('says where the seed went for a crop whose record settles it', () => {
    // Radish is only ever sown where it grows, and a bought plant was raised by
    // somebody else whatever the record says. Both are decided here rather than
    // asked, for the reason the container and the beginning are.
    const space = oneBed();
    const sown = plantingFor({ space, crop: RADISH, struggle: null, today: TODAY });
    const bought = plantingFor({
      space,
      crop: CHERRY_TOMATO,
      struggle: struggleOf('no_sowing_left'),
      today: TODAY,
    });

    expect(sown?.raised_under_cover).toBe(false);
    expect(bought?.raised_under_cover).toBe(true);
  });

  it('says nothing about a seed of a crop that can be started either way', () => {
    // Basil, broccoli, cabbage and cauliflower. Nothing about the crop or the
    // space can tell which route the gardener will take, and a guess would go
    // into the field the engine trusts over the crop record. The sowing job they
    // press Done on is what answers it; see `season/sown.ts`.
    const eitherWay = {
      ...RADISH,
      sowing: { ...RADISH.sowing, propagation_methods: ['direct_sow', 'sow_indoor_transplant'] },
    } as CropRecord;
    const planted = plantingFor({ space: oneBed(), crop: eitherWay, struggle: null, today: TODAY });

    expect(planted?.raised_under_cover).toBeUndefined();
  });

  it('answers nothing where nothing in the space could hold it', () => {
    expect(
      plantingFor({ space: tooShallow(), crop: deepRooted(), struggle: null, today: TODAY }),
    ).toBeNull();
  });
});

describe('everything the gardener ticked', () => {
  it('keeps their own order, and carries the record behind each one', () => {
    const space = oneBed();
    const basil = cropOf('basil', 'Basil', 'herb');
    const chosen = plantingsFor({
      space,
      picks: ['basil', 'radish'],
      shortlist: shortlistOf([RADISH, basil]),
      today: TODAY,
    });

    expect(chosen.plantings.map((planting) => planting.crop_slug)).toStrictEqual([
      'basil',
      'radish',
    ]);
    expect([...chosen.crops.keys()].sort()).toStrictEqual(['basil', 'radish']);
  });

  it('leaves out a crop the space cannot hold, and names it rather than dropping it silently', () => {
    // A bed no container of which suits the tick, which is firstmate's first
    // regression case. `gardenSpaceSchema` requires a container, so a bed with
    // none at all is unrepresentable; a bed whose every container refuses the
    // crop is the same fact in the shape this product can hold.
    const deep = deepRooted();
    const space = tooShallow();
    const chosen = plantingsFor({
      space,
      picks: [deep.slug],
      shortlist: shortlistOf([deep]),
      today: TODAY,
    });

    expect(chosen.plantings).toStrictEqual([]);
    expect(chosen.crops.size).toBe(0);
    expect(chosen.unplaced).toStrictEqual([{ crop: deep, reason: 'no_container_suits' }]);
    expect(namesOf(unplacedIn(space, [deep.slug], shortlistOf([deep])))).toStrictEqual([
      deep.common_name.toLowerCase(),
    ]);
  });

  it('is reached through the escape route, which draws that crop and offers to grow it', () => {
    // The claim `plantingsFor` used to make about itself, settled against the
    // real narrowing rather than a hand-built one. A crop no container in the
    // space suits is on `struggles`, which is the group the escape route draws
    // with the control that says yes anyway, so a gardener really can tick it
    // and the drop below is what happens next.
    const space = tooShallow();
    const deep = deepRooted();
    const shortlist = shortlistForSpace({ ...inputFor(space), catalogue: [deep] });

    expect(shortlist.struggles.map((row) => row.crop.slug)).toStrictEqual([deep.slug]);
    expect(shortlist.struggles[0]?.struggle?.kind).toBe('not_deep_enough');
    expect(containerForCrop(space, deep)).toBeNull();

    const chosen = plantingsFor({ space, picks: [deep.slug], shortlist, today: TODAY });
    expect(chosen.plantings).toStrictEqual([]);
    expect(chosen.unplaced.map((pick) => pick.crop.slug)).toStrictEqual([deep.slug]);
  });

  it('plants the ticks the bed can hold and names the ones it cannot', () => {
    // A bed whose containers hold some of the picks and not others, which is
    // firstmate's second regression case. The partial run really lands rather
    // than the whole press failing, and what was left out is said by name.
    const space = tooShallow();
    const deep = deepRooted();
    const shallow = shallowRooted();
    const tooShallowForIt = struggleOf('not_deep_enough');
    const shortlist: Shortlist = {
      ...shortlistOf([shallow]),
      struggles: [
        {
          crop: deep,
          reason: tooShallowForIt.reason,
          struggle: tooShallowForIt,
          report: reportOf({ condition: 'rooting_depth', struggle: tooShallowForIt }),
        },
      ],
    };
    const picks = [deep.slug, shallow.slug];
    const chosen = plantingsFor({ space, picks, shortlist, today: TODAY });

    expect(chosen.plantings.map((planting) => planting.crop_slug)).toStrictEqual([shallow.slug]);
    expect(chosen.unplaced.map((pick) => pick.crop.slug)).toStrictEqual([deep.slug]);
    expect(unplacedIn(space, picks, shortlist).map((pick) => pick.crop.slug)).toStrictEqual([
      deep.slug,
    ]);
  });

  it('says nothing about a slug the narrowing never offered, because nothing named it', () => {
    // A tick the screen cannot make: the escape route draws the catalogue, so
    // every slug a gardener can reach has a row behind it. Recording it would
    // put a crop the product cannot name into a sentence about the bed.
    const space = oneBed();
    expect(unplacedIn(space, ['sea-kale'], shortlistOf([RADISH]))).toStrictEqual([]);
  });

  it('ignores a slug the narrowing never offered', () => {
    const space = oneBed();
    expect(
      plantingsFor({ space, picks: ['sea-kale'], shortlist: shortlistOf([RADISH]), today: TODAY })
        .plantings,
    ).toStrictEqual([]);
  });
});

describe('the container the gardener chose', () => {
  it('narrows the list to that one, so nothing is offered the container cannot hold', () => {
    // The bed holds one container deep enough for this crop and one that is
    // not, so which of the two the gardener is standing in front of is the
    // whole of the difference between the two readings.
    const space = twoContainers();
    const deep = deepRooted();
    const wholeBed = shortlistForSpace({ ...inputFor(space), catalogue: [deep] });
    const justTheShallowOne = shortlistForSpace({
      ...inputFor(space),
      catalogue: [deep],
      container: containerOf(space, 'shallow'),
    });

    expect(wholeBed.fits.map((row) => row.crop.slug)).toStrictEqual([deep.slug]);
    expect(wholeBed.struggles).toStrictEqual([]);
    expect(justTheShallowOne.fits).toStrictEqual([]);
    expect(justTheShallowOne.struggles[0]?.struggle?.kind).toBe('not_deep_enough');
  });

  it('plants into it whatever the crop says about it, and drops nothing', () => {
    // The row the gardener ticked said the container is too shallow and carried
    // the control that says yes anyway, which they pressed. The product
    // suggests and never gates, so this is the one place the flow does not ask
    // whether the container suits the crop.
    const space = twoContainers();
    const deep = deepRooted();
    const chosen = plantingsFor({
      space,
      container: containerOf(space, 'shallow'),
      picks: [deep.slug],
      shortlist: shortlistOf([deep]),
      today: TODAY,
    });

    // What the flow would have done left to itself, which is the contrast.
    expect(containerForCrop(space, deep)?.id).toBe('deep');
    expect(chosen.plantings.map((planting) => planting.container_id)).toStrictEqual(['shallow']);
    // Nothing at all is left out, so the card the screen draws before the press
    // and the plantings behind it read one answer about this tick.
    expect(chosen.unplaced).toStrictEqual([]);
    expect(
      unplacedIn(space, [deep.slug], shortlistOf([deep]), containerOf(space, 'shallow')),
    ).toStrictEqual([]);
  });

  it('shares that one container between every crop ticked into it', () => {
    const space = oneBed();
    const bed = containerOf(space, 'bed');
    const basil = cropOf('basil', 'Basil', 'herb');
    const cress = shallowRooted();
    const alone = plantingsFor({
      space,
      container: bed,
      picks: ['radish'],
      shortlist: shortlistOf([RADISH]),
      today: TODAY,
    });
    const together = plantingsFor({
      space,
      container: bed,
      picks: ['radish', 'basil', cress.slug],
      shortlist: shortlistOf([RADISH, basil, cress]),
      today: TODAY,
    });

    expect(together.plantings.map((planting) => planting.container_id)).toStrictEqual([
      'bed',
      'bed',
      'bed',
    ]);
    // That bed is 5,666.67 square centimetres of ground and radish stands
    // 10.2 cm apart, so it holds 54 of them on its own and 18 with two other
    // crops arriving beside it in the same press.
    expect(alone.plantings[0]?.quantity).toBe(54);
    expect(together.plantings[0]?.quantity).toBe(18);
  });
});

describe('how much room the bed has for each crop', () => {
  it('states the figure the press will really write, so the row and the planting agree', () => {
    // The one claim that matters: a gardener reads a number on the row, presses
    // the control beside it, and gets that many plants. Two derivations of one
    // figure is two numbers free to disagree, so this measures the row against
    // what `plantingsFor` writes rather than against arithmetic restated here.
    const space = oneBed();
    const shortlist = shortlistOf([RADISH]);
    const room = roomForPicks({ space, picks: ['radish'], shortlist });
    const chosen = plantingsFor({ space, picks: ['radish'], shortlist, today: TODAY });

    expect(room.get('radish')?.count).toBe(54);
    expect(chosen.plantings[0]?.quantity).toBe(54);
  });

  it('reads the same before the tick as after it, because the crop is counted either way', () => {
    // The share is the crops standing in the container plus this act's own
    // arrivals plus this crop itself, so ticking the crop the figure is about
    // cannot move it. A figure that fell the moment it was pressed would read as
    // the product taking room away for the act of choosing.
    const space = oneBed();
    const shortlist = shortlistOf([RADISH]);

    expect(roomForPicks({ space, picks: [], shortlist }).get('radish')?.count).toBe(
      roomForPicks({ space, picks: ['radish'], shortlist }).get('radish')?.count,
    );
  });

  it('falls as other crops are ticked into the same container, which is the bed being shared', () => {
    const space = oneBed();
    const basil = cropOf('basil', 'Basil', 'herb');
    const cress = shallowRooted();
    const shortlist = shortlistOf([RADISH, basil, cress]);

    expect(roomForPicks({ space, picks: ['radish'], shortlist }).get('radish')?.count).toBe(54);
    expect(
      roomForPicks({ space, picks: ['radish', 'basil', cress.slug], shortlist }).get('radish')
        ?.count,
    ).toBe(18);
  });

  it('names the ground it divided where the container states one, which is a bed', () => {
    const space = oneBed();
    expect(
      roomForPicks({ space, picks: [], shortlist: shortlistOf([RADISH]) }).get('radish'),
    ).toMatchObject({ basis: 'the_ground_at_its_spacing' });
  });

  it('names the containers themselves where none of them states ground to divide', () => {
    // A pot is round and a bag slumps, so neither is a box a volume divides out
    // of and the crop's own spacing has nothing to divide into. The answer is
    // then the container's own count, which is three bags holding one each.
    const space = gardenSpaceOf({
      id: 'space',
      containers: [{ id: 'bags', kind: 'grow_bag', quantity: 3, depthCm: 35 }],
    });
    const room = roomForPicks({ space, picks: [], shortlist: shortlistOf([RADISH]) });

    expect(room.get('radish')?.basis).toBe('one_for_each_container');
    expect(room.get('radish')?.count).toBe(3);
  });

  it('says nothing at all about a crop the space has nowhere to put', () => {
    // `unplacedIn` is what says that tick came to nothing, in the gardener's own
    // words and once. A figure here would be a claim about a container that was
    // never found.
    const deep = deepRooted();
    const room = roomForPicks({
      space: tooShallow(),
      picks: [deep.slug],
      shortlist: shortlistOf([deep]),
    });

    expect(room.has(deep.slug)).toBe(false);
  });

  it('counts against the container the gardener chose, whatever the bed would have chosen', () => {
    // The flow opened from one container's own screen never refuses a crop, so
    // the figure has to be about that container rather than about the one the
    // bed would have reached for. The crop is one both of them hold, so what
    // this measures is which container was counted rather than whether one was.
    const space = twoContainers();
    const cress = shallowRooted();
    const shortlist = shortlistOf([cress]);

    expect(roomForPicks({ space, picks: [], shortlist }).get(cress.slug)?.container.id).toBe(
      'deep',
    );
    expect(
      roomForPicks({ space, picks: [], shortlist, container: containerOf(space, 'shallow') }).get(
        cress.slug,
      )?.container.id,
    ).toBe('shallow');
  });

  it('says nothing at all where the container will not hold the crop', () => {
    // `capacityFor`'s own rule about its count, said on the row: the arithmetic
    // answers for a container of any area, so a figure here would say how many
    // of something fit somewhere the product has just said the crop will not
    // grow. The marks already on that row name the unmet condition, so the row
    // says it without borrowing a sentence.
    const space = twoContainers();
    const deep = deepRooted();
    const shortlist = shortlistOf([deep]);
    const chosen = containerOf(space, 'shallow');

    expect(capacityFor({ container: chosen, crop: deep, sharing: 1 }).holdsTheCrop).toBe(false);
    expect(roomForPicks({ space, picks: [], shortlist, container: chosen }).has(deep.slug)).toBe(
      false,
    );
  });
});

describe('the space as the narrowing sees it', () => {
  /**
   * The bed's own stored answer reaches nothing, and the place is the whole of
   * what this flow reads.
   *
   * This was the last caller that narrowed a list on what a bed is for, and the
   * captain ruled the question out after a bed is described on 11 September
   * 2026. So the two cases below are a pair rather than two claims: the first
   * says the answer moves nothing, and the second says the place still moves
   * everything, which is what stops the first being satisfied by a narrowing
   * that had stopped working altogether. Which crops every stored answer really
   * offers over the curated catalogue is measured in
   * `a-stored-answer-no-longer-narrows-the-list.test.ts`.
   */
  it('offers one list whatever the bed says it is for', () => {
    const food = shortlistForSpace(inputFor(gardenSpaceOf({ ...BED, purpose: 'food' })));
    const flowers = shortlistForSpace(inputFor(gardenSpaceOf({ ...BED, purpose: 'flowers' })));
    const unanswered = shortlistForSpace(inputFor(oneBed()));

    expect(offeredSlugs(food)).toStrictEqual(offeredSlugs(unanswered));
    expect(offeredSlugs(flowers)).toStrictEqual(offeredSlugs(unanswered));
  });

  it('offers a shallower bed a different list, which is what it does read', () => {
    const deep = shortlistForSpace(inputFor(oneBed()));
    const shallow = shortlistForSpace(inputFor(tooShallow()));

    expect(offeredSlugs(deep).length).toBeGreaterThan(0);
    expect(offeredSlugs(shallow)).not.toStrictEqual(offeredSlugs(deep));
  });
});

/** A bed deep and sunny enough that nothing about the place rules a crop out. */
const BED = { id: 'space', containers: [{ id: 'bed', depthCm: 60 }], sunHours: 8 } as const;

/** That bed, built. */
function oneBed(): GardenSpace {
  return gardenSpaceOf(BED);
}

/** A bed holding one container deep enough for anything and one that is not. */
function twoContainers(): GardenSpace {
  return gardenSpaceOf({
    id: 'space',
    containers: [
      { id: 'deep', depthCm: 60 },
      { id: 'shallow', depthCm: 10 },
    ],
    sunHours: 8,
  });
}

/**
 * One of a space's own containers, refusing an identifier it does not hold.
 *
 * Stated as a failure rather than a fallback, which is the rule every fixture
 * helper in this repository keeps: a test standing on a container the space
 * stopped holding should say so rather than quietly prove something else.
 *
 * @param space - The space.
 * @param id - Which of its containers.
 * @returns That container.
 * @throws {Error} When the space holds no such container.
 */
function containerOf(space: GardenSpace, id: string): Container {
  const container = space.containers.find((held) => held.id === id);
  if (container === undefined) throw new Error(`The fixture space holds no ${id}.`);
  return container;
}

/** A bed too shallow for the crop below, and right about everything else. */
function tooShallow(): GardenSpace {
  return gardenSpaceOf({ id: 'space', containers: [{ id: 'bed', depthCm: 10 }] });
}

/** A crop that needs more depth than that bed has. */
function deepRooted(): CropRecord {
  return {
    ...RADISH,
    slug: 'parsnip',
    common_name: 'Parsnip',
    suitability: { ...RADISH.suitability, container_depth_min_cm: 45 },
  };
}

/** A crop that bed is deep enough for, so a run of ticks is not all dropped. */
function shallowRooted(): CropRecord {
  return {
    ...RADISH,
    slug: 'cress',
    common_name: 'Cress',
    suitability: { ...RADISH.suitability, container_depth_min_cm: 5 },
  };
}

/**
 * A narrowing that offers exactly these crops and struggles none of them.
 *
 * `catalogue` is empty because nothing here answered a condition: the rows are
 * stated rather than compared, and every caller in this file reads the picks and
 * the containers they land in. A fixture that claimed a catalogue would be
 * claiming a comparison nobody made.
 */
function shortlistOf(crops: readonly CropRecord[]): Shortlist {
  const rows = crops.map((crop) => ({
    crop,
    reason: 'Inline test fixture.',
    struggle: null,
    report: reportOf(null),
  }));
  return {
    offered: rows,
    offeredNothingBecause: null,
    fits: rows,
    struggles: [],
    catalogue: [],
    size: rows.length,
  };
}

/** Everything a shortlist for an existing space is made from. */
function inputFor(space: GardenSpace) {
  return {
    space,
    catalogue: CATALOGUE,
    climate: CELL,
    timeInvestment: TIME_INVESTMENT_BY_WEEKLY_BAND.hour_plus,
    units: METRIC,
    today: new Date(`${TODAY}T00:00:00.000Z`),
  };
}

/** What a narrowing offered, as slugs. */
function offeredSlugs(shortlist: Shortlist): readonly string[] {
  return shortlist.offered.map((row) => row.crop.slug);
}
