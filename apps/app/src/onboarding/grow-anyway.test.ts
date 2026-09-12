import { readFile } from 'node:fs/promises';
import path from 'node:path';

import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  TIME_INVESTMENT_BY_WEEKLY_BAND,
  defaultUnitPreferences,
  forecastSchema,
  type ClimateCell,
  type Forecast,
  type UnitPreferences,
} from '@trellis/domain';
import { SEASON_FIXTURE_DIR } from '@trellis/weather';
import { describe, expect, it } from 'vitest';

import { loadSeason } from '../day/season';
import { CROP_CATALOGUE } from '../generated/crop-catalogue';
import { NO_ANSWERS, type OnboardingAnswers } from './answers';
import { depthBands, lengthBands } from './bands';
import { shortlistFrom } from './facts';
import { refusesGrowAnyway } from './grow-anyway';
import { plannedSeason } from './season-for';
import type { ShortlistRow, StruggleKind } from './shortlist';
import { isComplete, spaceFrom } from './space';

/**
 * Which refusals "Grow it anyway" may overrule, and what happens when it does.
 *
 * Nothing here is typed by hand except the list of kinds: the rows come out of
 * the real narrowing over the catalogue that ships on the phone, and the seasons
 * come out of the same engine the phone replays, over the committed 245 day
 * recording. So a change to a crop record or to `sowingOutlook` moves this test
 * rather than leaving it agreeing with itself.
 *
 * The measurement it holds is walkthrough 8's finding 3. A sweet pepper grown
 * anyway in an open Minneapolis bed drew two jobs telling the gardener to buy
 * seed and raised-bed mix, and then nothing at all for the remaining two hundred
 * days, because no sowing task can be built for a crop with no curated route out
 * of the tray. The second test below is that season, still measurable because
 * the picks are assembled here rather than pressed;
 * `screens/onboarding/plant-list.test.tsx` is where the press itself is refused.
 */

/** The real derived Minneapolis cell, which is what the seeded season carries. */
const MINNEAPOLIS: ClimateCell = loadSeason().climate;

/** The account settings that place decides, which is imperial and Fahrenheit. */
const UNITS: UnitPreferences = defaultUnitPreferences(loadSeason().spaces[0].location.country);

/** Every curated crop, which is what the app carries onto the phone. */
const CATALOGUE: readonly CropRecord[] = Object.values(CROP_CATALOGUE);

/** The first day of the recording, which is the day this garden is set up on. */
const FIRST_DAY = '2027-03-01';

/** Noon on that day, so no timezone this suite runs under moves the date. */
const SETTING_UP = new Date(`${FIRST_DAY}T12:00:00.000Z`);

/**
 * One open raised bed in Minneapolis, sunny, for food.
 *
 * The third depth band rather than the deepest, because a bed the gardener says
 * is eight to twelve inches deep is what puts a range of crops on the struggling
 * list for depth. That is the group this test needs beside the one crop that is
 * refused for a different reason altogether.
 */
const ANSWERED: OnboardingAnswers = {
  ...NO_ANSWERS,
  place: { location: loadSeason().spaces[0].location, climate: MINNEAPOLIS },
  exposure: 'outdoor',
  containerKind: 'raised_bed',
  count: 1,
  lengthBandId: lengthBands(UNITS.length)[1]?.id ?? '',
  widthBandId: lengthBands(UNITS.length)[0]?.id ?? '',
  depthBandId: depthBands(UNITS.length)[2]?.id ?? '',
  sunHours: '6h_to_8h',
  timeInvestment: TIME_INVESTMENT_BY_WEEKLY_BAND.thirty_minutes,
};

/** Every crop the narrowing refuses in that bed on that day, with its reason. */
function struggles(): readonly ShortlistRow[] {
  const shortlist = shortlistFrom(ANSWERED, UNITS, CATALOGUE, SETTING_UP);
  const rows = shortlist?.struggles ?? [];
  if (rows.length === 0) throw new Error('Nothing struggles in this bed in March.');
  return rows;
}

/** The one row this whole file is about, taken from the narrowing rather than named. */
function withNoRoute(): ShortlistRow {
  const row = struggles().find((each) => each.struggle?.kind === 'never_reaches_the_ground');
  if (row === undefined) throw new Error('No crop is refused for want of a route out of the tray.');
  return row;
}

/** The committed 245 day recording, which is what a season here is replayed over. */
async function recording(): Promise<Forecast> {
  const file = path.join(SEASON_FIXTURE_DIR, '44.98_-93.26_2027-03-01.json');
  return forecastSchema.parse(JSON.parse(await readFile(file, 'utf8')));
}

/**
 * The whole season a garden holding these crops is planned to, by family.
 *
 * The same two calls the flow makes when it finishes, in the same order: the
 * answers become a space, and the space is replayed by the engine. Nothing is
 * answered as the season runs, because what is counted here is what the product
 * offers rather than what a gardener does with it.
 *
 * @param picks - The crops the gardener ticked.
 * @returns How many cards each family drew, over the whole recording.
 */
async function seasonFor(picks: readonly string[]): Promise<ReadonlyMap<string, number>> {
  const answers = { ...ANSWERED, picks };
  if (!isComplete(answers)) throw new Error('These answers do not make a garden.');
  const space = spaceFrom({
    id: 'space-1',
    answers,
    units: UNITS,
    plannedOn: FIRST_DAY,
    catalogue: CROP_CATALOGUE,
  });
  const grown = new Map<string, CropRecord>();
  for (const slug of picks) {
    const record = CROP_CATALOGUE[slug];
    if (record !== undefined) grown.set(slug, record);
  }
  const planned = plannedSeason({
    spaces: [space],
    crops: grown,
    forecast: await recording(),
    climate: MINNEAPOLIS,
    timeInvestment: ANSWERED.timeInvestment ?? TIME_INVESTMENT_BY_WEEKLY_BAND.thirty_minutes,
    today: FIRST_DAY,
  });
  const families = new Map<string, number>();
  for (const day of planned.season.days) {
    for (const card of day.released) {
      families.set(card.family, (families.get(card.family) ?? 0) + 1);
    }
  }
  return families;
}

/** Every kind the narrowing can raise, so the table below cannot go stale quietly. */
const EVERY_KIND: readonly StruggleKind[] = [
  'runs_past_your_season',
  'too_late_this_year',
  'no_sowing_left',
  'needs_to_be_outside',
  'sown_outdoors_only',
  'never_reaches_the_ground',
  'wrong_container',
  'not_deep_enough',
  'not_enough_sun',
];

describe('a crop with no route out of the tray', () => {
  it('is the one refusal the gardener has nothing to overrule', () => {
    const refused = EVERY_KIND.filter((kind) => refusesGrowAnyway({ kind, reason: 'stated here' }));

    expect(refused).toEqual(['never_reaches_the_ground']);
  });

  it('is what the narrowing says about a sweet pepper in an open bed', () => {
    const row = withNoRoute();

    expect(row.crop.slug).toBe('sweet-pepper');
    expect(refusesGrowAnyway(row.struggle)).toBe(true);
  });

  it('would be asked for and never sown, which is why the press cannot stand', async () => {
    const families = await seasonFor([withNoRoute().crop.slug]);

    // Every card the whole season holds is a job to go and buy something for a
    // plant that will never be asked for: seed for the sweet pepper, and mix for
    // the bed it would have gone into. This is finding 3 measured, and it is
    // reachable here because these picks were assembled rather than pressed.
    expect([...families.keys()]).toEqual(['acquire']);
  });

  it('draws no card at all once the press is refused', async () => {
    // The refusal keeps it out of the picks, so the space carries no planting
    // for it and the engine is never asked about it. There is no second guard
    // over the acquisition family, and there must not be one: two rules for one
    // decision is a place for them to disagree later.
    const families = await seasonFor([]);

    expect([...families.keys()]).toEqual([]);
  });
});

describe('every other refusal', () => {
  it("is still the gardener's to overrule", () => {
    const others = struggles().filter((row) => row.struggle?.kind !== 'never_reaches_the_ground');

    expect(others.length).toBeGreaterThan(0);
    expect(others.filter((row) => refusesGrowAnyway(row.struggle))).toEqual([]);
  });

  it('covers more than one kind, so this is not one rule proved nine times', () => {
    const kinds = new Set(struggles().map((row) => row.struggle?.kind));

    expect(kinds.size).toBeGreaterThan(2);
  });

  it('plans a real season when they do overrule it', async () => {
    // A pea is refused for depth, which is the app judging a bed it has never
    // seen. Grown anyway it is sown, thinned, watered and picked like anything
    // else, because the engine reads the crop record rather than the shortlist.
    const pea = struggles().find((row) => row.crop.slug === 'pea');
    if (pea === undefined) throw new Error('The pea now fits this bed.');
    expect(pea.struggle?.kind).toBe('not_deep_enough');

    const families = await seasonFor(['pea']);

    expect(families.get('sow.direct') ?? 0).toBeGreaterThan(0);
  });
});
