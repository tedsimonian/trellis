import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  calendarDay,
  defaultUnitPreferences,
  formatIsoDate,
  type ClimateCell,
  type CropCategory,
  type Location,
} from '@trellis/domain';

import { lastSowingBeforeTheCropEnds } from '@trellis/task-engine';

import { CROP_CATALOGUE } from '../../generated/crop-catalogue';
import {
  answersAfter,
  NO_ANSWERS,
  type OnboardingAnswers,
  type PurposeAnswer,
  sunHoursFrom,
} from '../../model/onboarding-answers';
import { shortlistFrom } from './shortlist-from';
import { conditionGroups, plantsInsteadIn, type ConditionReport } from './conditions';
import { shortlistFor, type Shortlist } from './shortlist';

const TODAY = calendarDay('2027-04-20');
const FOR_EATING: readonly CropCategory[] = [
  'vegetable_leaf',
  'vegetable_root',
  'vegetable_fruit',
  'legume',
  'herb',
  'soft_fruit',
  'tree_fruit',
];

const units = defaultUnitPreferences('US');

const MINNEAPOLIS: Location = {
  label: 'Minneapolis, Minnesota',
  latitude: 44.98,
  longitude: -93.26,
  timezone: 'America/Chicago',
  country: 'US',
  source: 'manual',
};

const MINNEAPOLIS_CLIMATE: ClimateCell = {
  cell_key: '44.98,-93.26',
  latitude: 44.98,
  longitude: -93.26,
  hardiness_zone: '5a',
  zone_source: 'usda_phzm',
  mean_annual_extreme_min_c: -28.8,
  last_spring_frost: { p10_day_of_year: 99, p50_day_of_year: 111, p90_day_of_year: 123 },
  first_autumn_frost: { p10_day_of_year: 268, p50_day_of_year: 287, p90_day_of_year: 299 },
  growing_season_days: 176,
  soil_temp_10c_day_of_year: 101,
  warm_nights_day_of_year: null,
  warm_soil_day_of_year: null,
  warm_soil_never: null,
  source_note: 'Minneapolis, 1995 to 2024.',
  computed_at: '2026-08-07T00:00:00.000Z',
};

const FULL_SUN: Partial<OnboardingAnswers> = { exposure: 'outdoor', sunHours: 'over_8h' };

function shortlistOf(purpose: PurposeAnswer | null, space = FULL_SUN, today = TODAY): Shortlist {
  const answers = answersAfter(NO_ANSWERS, {
    place: { location: MINNEAPOLIS, climate: MINNEAPOLIS_CLIMATE },
    ...space,
    purpose,
  });
  const shortlist = shortlistFrom(
    answers,
    units,
    Object.values(CROP_CATALOGUE),
    new Date(`${today}T12:00:00Z`),
  );
  assert.ok(shortlist);
  return shortlist;
}

function offeredFor(purpose: PurposeAnswer | null, space = FULL_SUN): readonly CropCategory[] {
  return shortlistOf(purpose, space).offered.map((row) => row.crop.crop_category);
}

void test('a food garden is offered food only', () => {
  const offered = offeredFor('food');
  assert.ok(offered.length > 0);
  assert.ok(offered.every((category) => FOR_EATING.includes(category)));
});

void test('a flower garden is offered flowers only', () => {
  const offered = offeredFor('flowers');
  assert.ok(offered.length > 0);
  assert.ok(offered.every((category) => !FOR_EATING.includes(category)));
});

void test('both offers food first and keeps places for flowers', () => {
  const offered = offeredFor('both');
  const flowers = offered.filter((category) => !FOR_EATING.includes(category));
  const firstFlower = offered.findIndex((category) => !FOR_EATING.includes(category));
  const lastFood = offered.findLastIndex((category) => FOR_EATING.includes(category));
  assert.ok(lastFood >= 0);
  assert.equal(flowers.length, offered.length >= 6 ? 2 : 1);
  assert.ok(firstFlower > lastFood);
});

void test('a crop left off for the goal says the goal is why', () => {
  const calendula = shortlistOf('food').fits.find((row) => row.crop.slug === 'calendula');
  assert.ok(calendula);
  assert.match(calendula.reason, /Not suggested: you chose food\./);
});

void test('a food crop cut by list size says the list is full, not that its kind is taken', () => {
  const shortlist = shortlistOf('food');
  const offered = new Set(shortlist.offered.map((row) => row.crop.slug));
  const leftOff = shortlist.fits.filter(
    (row) => !offered.has(row.crop.slug) && FOR_EATING.includes(row.crop.crop_category),
  );
  assert.ok(leftOff.length > 0);
  for (const row of leftOff) {
    assert.match(row.reason, /Your time fits \d+ kinds of plant/);
    assert.doesNotMatch(row.reason, /already has/);
  }
});

void test('an indoor space is treated as food whatever was answered', () => {
  const offered = offeredFor('flowers', { exposure: 'indoor', growLight: 'yes' });
  assert.ok(offered.length > 0);
  assert.ok(offered.every((category) => FOR_EATING.includes(category)));
});

void test('a flower garden with only part sun is offered the flower that fits that light', () => {
  const shortlist = shortlistOf('flowers', { exposure: 'outdoor', sunHours: '4h_to_6h' });
  assert.deepEqual(
    shortlist.offered.map((row) => row.crop.slug),
    ['ageratum'],
  );
  assert.equal(shortlist.offeredNothingBecause, null);
});

void test('a flower garden set up in late August is still offered flowers', () => {
  const shortlist = shortlistOf('flowers', FULL_SUN, calendarDay('2027-08-25'));
  assert.ok(shortlist.offered.length > 0);
  assert.equal(shortlist.offeredNothingBecause, null);
});

function withoutYoungPlants(crop: CropRecord): CropRecord {
  const sowing = Object.fromEntries(
    Object.entries(crop.sowing).filter(([field]) => field !== 'hardening_off_days'),
  ) as CropRecord['sowing'];
  return { ...crop, sowing };
}

void test('a flower garden whose flowers are past sowing and not sold as plants is told the calendar, not the space', () => {
  const answers = answersAfter(NO_ANSWERS, {
    place: { location: MINNEAPOLIS, climate: MINNEAPOLIS_CLIMATE },
    ...FULL_SUN,
    purpose: 'flowers',
  });
  const shortlist = shortlistFrom(
    answers,
    units,
    Object.values(CROP_CATALOGUE)
      .filter((crop) => ['celosia', 'radish', 'lettuce'].includes(crop.slug))
      .map(withoutYoungPlants),
    new Date('2027-05-20T12:00:00Z'),
  );
  assert.ok(shortlist);
  assert.equal(shortlist.offered.length, 0);
  assert.ok(shortlist.fits.length > 0);
  assert.equal(shortlist.offeredNothingBecause, 'too_late_for_flowers');
});

void test('a windowsill with no grow light is offered herbs that may struggle', () => {
  const shortlist = shortlistOf('food', { exposure: 'indoor', growLight: 'no' });
  assert.equal(shortlist.offeredNothingBecause, null);
  assert.deepEqual(
    shortlist.offered.map((row) => row.crop.slug),
    ['basil', 'cilantro', 'dill', 'parsley'],
  );
  for (const row of shortlist.offered) {
    assert.equal(row.struggle?.kind, 'needs_a_grow_light');
    assert.equal(row.report.status, 'will_struggle');
  }
});

void test('a stored windowsill for flowers with no grow light is not offered herbs', () => {
  const shortlist = shortlistFor({
    catalogue: Object.values(CROP_CATALOGUE),
    facts: {
      exposure: 'indoor',
      containers: [],
      sunHours: undefined,
      light: { growLight: 'none' },
      climate: MINNEAPOLIS_CLIMATE,
      today: new Date(`${TODAY}T12:00:00Z`),
    },
    purpose: 'flowers',
    minutesAWeek: null,
    depthOf: String,
    containerName: 'pot',
  });
  assert.equal(shortlist.offered.length, 0);
  assert.equal(shortlist.offeredNothingBecause, 'not_enough_light');
});

void test('a shady space is offered the plants that need the least sun, never as a good fit', () => {
  const shortlist = shortlistOf('food', { exposure: 'outdoor', sunHours: 'under_4h' });
  assert.equal(shortlist.offeredNothingBecause, null);
  assert.ok(shortlist.offered.length > 0);
  const [first] = shortlist.offered;
  const least = Math.min(...shortlist.struggles.map((row) => row.crop.suitability.sun_hours_min));
  assert.equal(first?.crop.suitability.sun_hours_min, least);
  for (const row of shortlist.offered) {
    assert.equal(row.struggle?.kind, 'not_enough_sun');
    assert.equal(row.report.status, 'will_struggle');
  }
  assert.equal(shortlist.fits.length, 0);
});

void test('a shady space is not offered again a plant already growing there', () => {
  const shadyFor = (alreadyHere: ReadonlySet<string> = new Set()): Shortlist =>
    shortlistFor({
      catalogue: Object.values(CROP_CATALOGUE),
      facts: {
        exposure: 'outdoor',
        containers: [],
        sunHours: sunHoursFrom('under_4h'),
        light: undefined,
        climate: MINNEAPOLIS_CLIMATE,
        today: new Date(`${TODAY}T12:00:00Z`),
      },
      purpose: 'food',
      minutesAWeek: null,
      depthOf: String,
      containerName: 'pot',
      alreadyHere,
    });
  const growing = new Set(shadyFor().offered.map((row) => row.crop.slug));
  assert.ok(growing.size > 0);
  for (const row of shadyFor(growing).offered) assert.ok(!growing.has(row.crop.slug));
});

void test('a windowsill with a grow light is offered plants that fit', () => {
  const shortlist = shortlistOf('food', { exposure: 'indoor', growLight: 'yes' });
  assert.ok(shortlist.offered.length > 0);
  assert.ok(shortlist.offered.every((row) => row.struggle === null));
});

void test('no offered plant is described as needing the whole summer', () => {
  for (const space of [FULL_SUN, { exposure: 'indoor', growLight: 'yes' } as const]) {
    for (const row of shortlistOf('food', space).offered) {
      assert.doesNotMatch(row.reason, /whole summer/);
    }
  }
});

void test('only an outdoor plant is described as handling a cold night', () => {
  assert.ok(
    shortlistOf('food').offered.some((row) => row.reason.includes('it can handle a cold night')),
  );
  for (const row of shortlistOf('food', { exposure: 'indoor', growLight: 'yes' }).offered) {
    assert.doesNotMatch(row.reason, /cold night/);
  }
});

const SOWING_WINDOW =
  /You can sow it from ([A-Za-z]+\u00A0\d+(?:, \d{4})?) to ([A-Za-z]+\u00A0\d+(?:, \d{4})?)\./u;

function dayIn2027(day: string | undefined): number {
  return Date.parse(`${(day ?? '').replace('\u00A0', ' ')} 2027`);
}

const MILLISECONDS_PER_WEEK = 7 * 24 * 60 * 60 * 1000;

function allRows(
  shortlist: Shortlist,
): readonly { readonly slug: string; readonly reason: string }[] {
  return [...shortlist.offered, ...shortlist.fits].map((row) => ({
    slug: row.crop.slug,
    reason: row.reason,
  }));
}

void test('a sowing window shorter than a week is not shown as a date range', () => {
  const windows = allRows(shortlistOf('both')).map((row) => SOWING_WINDOW.exec(row.reason));
  const spans = windows.flatMap((window) =>
    window === null ? [] : [dayIn2027(window[2]) - dayIn2027(window[1])],
  );
  assert.ok(spans.length > 0);
  assert.ok(spans.every((span) => span >= MILLISECONDS_PER_WEEK));
});

void test('a zone 5a garden is not told to sow sweet pea in autumn', () => {
  const sweetPea = allRows(shortlistOf('flowers')).filter((row) => row.slug === 'sweet-pea');
  assert.ok(sweetPea.length > 0);
  for (const row of sweetPea) assert.doesNotMatch(row.reason, /September/);
});

void test('a window that has closed for the year is shown as next year', () => {
  const july = allRows(shortlistOf('food', FULL_SUN, calendarDay('2027-07-10')));
  const basil = july.find((row) => row.slug === 'basil');
  assert.ok(basil);
  assert.match(
    basil.reason,
    /Next year, start the seeds indoors from March\u00A0\d+ to April\u00A0\d+\. Sow it outdoors from May\u00A0\d+ to July\u00A0\d+\./u,
  );
  const spring = allRows(shortlistOf('food'));
  for (const row of spring) assert.doesNotMatch(row.reason, /Next year/);
});

void test('seeds that can only be started indoors are told to start indoors', () => {
  const kale = allRows(shortlistOf('food', FULL_SUN, calendarDay('2027-01-15'))).find(
    (row) => row.slug === 'kale',
  );
  assert.ok(kale);
  assert.match(
    kale.reason,
    /You can start the seeds indoors from February\u00A03 to February\u00A017\./u,
  );
});

void test('a crop started indoors or sown outdoors gives each way its own dates', () => {
  const broccoli = allRows(shortlistOf('food', FULL_SUN, calendarDay('2027-01-15'))).find(
    (row) => row.slug === 'broccoli',
  );
  assert.ok(broccoli);
  assert.match(
    broccoli.reason,
    /Start the seeds indoors from February\u00A010 to February\u00A024\. Sow it outdoors from March\u00A031 to June\u00A018\./u,
  );
});

const TAMPA_CLIMATE: ClimateCell = {
  ...MINNEAPOLIS_CLIMATE,
  cell_key: '27.95,-82.46',
  latitude: 27.95,
  longitude: -82.46,
  hardiness_zone: '9b',
  mean_annual_extreme_min_c: -3.5,
  first_autumn_frost: { p10_day_of_year: 330, p50_day_of_year: 349, p90_day_of_year: 365 },
};

function lastKaleSowing(climate: ClimateCell): Date | null {
  const kale = Object.values(CROP_CATALOGUE).find((one) => one.slug === 'kale');
  assert.ok(kale);
  return lastSowingBeforeTheCropEnds({ crop: kale, climate, place: { exposure: 'outdoor' } }, 2026);
}

void test('a very hardy crop is not held to the first light frost where no hard freeze comes', () => {
  assert.equal(lastKaleSowing(TAMPA_CLIMATE), null);
});

void test('a very hardy crop is held to the first hard freeze where one comes', () => {
  assert.equal(formatIsoDate(lastKaleSowing(MINNEAPOLIS_CLIMATE) ?? new Date(0)), '2026-07-30');
});

const TAMPA: Location = {
  label: 'Tampa, Florida',
  latitude: 27.95,
  longitude: -82.46,
  timezone: 'America/New_York',
  country: 'US',
  source: 'manual',
};

const ZONE_7_CLIMATE: ClimateCell = {
  ...MINNEAPOLIS_CLIMATE,
  hardiness_zone: '7a',
  mean_annual_extreme_min_c: -15,
};

function toldTooLate(report: ConditionReport): boolean {
  return report.verdicts.some((verdict) => verdict.struggle?.kind === 'too_late_this_year');
}

void test('the plant list does not hold a very hardy crop as too late where no hard freeze comes', () => {
  const row = catalogueRowFor('kale', '2026-09-15', true, {
    location: TAMPA,
    climate: TAMPA_CLIMATE,
  });
  assert.equal(toldTooLate(row.report), false);
});

void test('the plant list does not hold an autumn sowing that overwinters to the days a harvest needs', () => {
  const row = catalogueRowFor('sweet-pea', '2026-09-15', true, {
    location: MINNEAPOLIS,
    climate: ZONE_7_CLIMATE,
  });
  assert.equal(toldTooLate(row.report), false);
});

function catalogueRowFor(
  slug: string,
  today: string,
  soldAsPlants = true,
  place = { location: MINNEAPOLIS, climate: MINNEAPOLIS_CLIMATE },
) {
  const answers = answersAfter(NO_ANSWERS, {
    place,
    ...FULL_SUN,
    purpose: 'food',
  });
  const crop = Object.values(CROP_CATALOGUE).find((one) => one.slug === slug);
  assert.ok(crop);
  const shortlist = shortlistFrom(
    answers,
    units,
    [soldAsPlants ? crop : withoutYoungPlants(crop)],
    new Date(`${today}T12:00:00Z`),
  );
  const row = shortlist?.catalogue[0];
  assert.ok(row);
  return row;
}

void test('a crop past its sowing date but inside its young-plant date is not marked as struggling', () => {
  const row = catalogueRowFor('cantaloupe', '2027-06-12');
  assert.equal(row.report.status, 'fits_here');
  assert.notEqual(plantsInsteadIn(row.report), null);
});

void test('a crop past its sowing date with no young plant to buy still struggles', () => {
  const row = catalogueRowFor('cantaloupe', '2027-06-12', false);
  assert.equal(row.report.status, 'will_struggle');
  assert.equal(plantsInsteadIn(row.report), null);
});

void test('a crop bought as a young plant says why when its row is opened', () => {
  const row = catalogueRowFor('cantaloupe', '2027-06-12');
  const { problems } = conditionGroups(row.report.verdicts, { exposure: 'outdoor' });
  assert.deepEqual(
    problems.map((problem) => problem.reason),
    [plantsInsteadIn(row.report)?.reason],
  );
});
