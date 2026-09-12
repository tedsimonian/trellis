import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  TIME_INVESTMENT_BY_WEEKLY_BAND,
  defaultUnitPreferences,
  type ClimateCell,
} from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { loadSeason } from '../day/season';
import { CROP_CATALOGUE } from '../generated/crop-catalogue';
import { NO_ANSWERS, type OnboardingAnswers } from './answers';
import { depthBands, lengthBands } from './bands';
import {
  CATALOGUE_FILTERS,
  catalogueArrangement,
  catalogueColumns,
  catalogueCounts,
  gridLines,
  matchesSearch,
  narrowedCatalogue,
  searchedCatalogue,
} from './catalogue';
import { CROP_STATUSES } from './conditions';
import { shortlistFrom } from './facts';
import type { CatalogueRow, Shortlist } from './shortlist';

/**
 * Narrowing and arranging every plant there is.
 *
 * The captain's playtest of 11 September 2026 asked for four things and this
 * file holds the three of them that are arithmetic: "We want to list every
 * plant there is", "have it filterable and searchable", and "make it a grid
 * format so we can see more at one time, but on smaller screens make it a
 * list". The fourth is the colour, which is a table in `crops.tsx` rather than
 * a calculation.
 *
 * Every fixture is the real narrowing over the real curated catalogue and the
 * real derived Minneapolis cell, which is `chosen.test.ts`'s own rule: a claim
 * about what a gardener is shown has to be made against the catalogue that
 * really ships.
 */

/** The real derived Minneapolis cell, which is what the seeded season carries. */
const MINNEAPOLIS: ClimateCell = loadSeason().climate;

/** The account settings that place decides, which is imperial and Fahrenheit. */
const UNITS = defaultUnitPreferences(loadSeason().spaces[0].location.country);

/** Every curated crop, which is what the app carries onto the phone. */
const CATALOGUE: readonly CropRecord[] = Object.values(CROP_CATALOGUE);

/**
 * Everything a gardener says before the crops: one raised bed, sunny, for food.
 *
 * The same answers `chosen.test.ts` narrows against, so the two files are
 * talking about one garden.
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

/** A day the shortlist still has something to offer, which is the spring. */
const IN_SEASON = new Date('2027-04-15T00:00:00.000Z');

/**
 * The day a crop the three lists drop is still in the catalogue.
 *
 * The same May `conditions.test.ts` names. On this date `speakableIn` silences
 * two crops, so the shortlist's own three lists are two crops short of the
 * catalogue and this is the day that difference can be measured.
 */
const MAY = new Date('2027-05-10T00:00:00.000Z');

/**
 * The narrowing on a given day.
 *
 * @param at - The day the shortlist is asked on.
 * @returns The shortlist.
 * @throws {Error} When the answers above stop being enough to narrow with.
 */
function narrowingOn(at: Date): Shortlist {
  const shortlist = shortlistFrom(ANSWERED, UNITS, CATALOGUE, at);
  if (shortlist === null) throw new Error('The seeded answers no longer narrow anything.');
  return shortlist;
}

/** Every plant there is, answered against that garden. */
function everyPlant(at: Date = IN_SEASON): readonly CatalogueRow[] {
  return narrowingOn(at).catalogue;
}

/**
 * The slugs of a run of rows, in the order they were given.
 *
 * Typed on the one field it reads rather than on either row, because a
 * shortlist row and a catalogue row are two shapes and this compares the crops
 * on both of them.
 */
function slugsOf(rows: readonly { readonly crop: CropRecord }[]): readonly string[] {
  return rows.map((row) => row.crop.slug);
}

describe('the catalogue is every plant there is', () => {
  it('holds one row per curated crop, whatever the day', () => {
    expect(everyPlant(IN_SEASON)).toHaveLength(CATALOGUE.length);
    expect(everyPlant(MAY)).toHaveLength(CATALOGUE.length);
  });

  it('keeps a crop the three lists have dropped', () => {
    // `speakableIn` takes a crop the product could build no sowing job for off
    // the offered, fitting and struggling lists, and a screen promising every
    // plant there is cannot keep that silence. On this day in May two crops are
    // in exactly that state, so the three lists are short and this is not.
    const shortlist = narrowingOn(MAY);
    const spoken = new Set([...slugsOf(shortlist.fits), ...slugsOf(shortlist.struggles)]);
    const silenced = slugsOf(shortlist.catalogue).filter((slug) => !spoken.has(slug));

    expect(silenced.length).toBeGreaterThan(0);
    expect(shortlist.fits.length + shortlist.struggles.length).toBeLessThan(
      shortlist.catalogue.length,
    );
  });

  it('is sorted by the name a gardener would look it up under', () => {
    const names = everyPlant().map((row) => row.crop.common_name);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
  });
});

describe('the filters the gardener can narrow to', () => {
  it('opens on everything and then names each status in its own order', () => {
    expect(CATALOGUE_FILTERS).toEqual(['everything', ...CROP_STATUSES]);
  });

  it('counts each one over the whole catalogue, and the statuses add up to it', () => {
    const rows = everyPlant();
    const counts = catalogueCounts(rows, '');

    expect(counts.everything).toBe(rows.length);
    expect(counts.fits_here + counts.will_struggle + counts.cannot_grow_here).toBe(rows.length);
  });

  it('draws only the plants of the status the gardener pressed', () => {
    const rows = everyPlant();
    const struggling = narrowedCatalogue(rows, { filter: 'will_struggle', search: '' });

    expect(struggling.length).toBe(catalogueCounts(rows, '').will_struggle);
    expect(struggling.every((row) => row.report.status === 'will_struggle')).toBe(true);
  });

  it('never drops a plant for being a poor fit, which is the whole of the ask', () => {
    const rows = everyPlant();
    expect(narrowedCatalogue(rows, { filter: 'everything', search: '' })).toHaveLength(rows.length);
  });
});

describe('the search', () => {
  it('matches nothing typed against every plant', () => {
    const rows = everyPlant();
    expect(searchedCatalogue(rows, '')).toHaveLength(rows.length);
    expect(searchedCatalogue(rows, '   ')).toHaveLength(rows.length);
  });

  it('finds a plant by the name the catalogue calls it, whatever the gardener typed', () => {
    const rows = everyPlant();
    const row = rows.find((each) => each.crop.slug === 'radish');
    if (row === undefined) throw new Error('The curated catalogue no longer holds a radish.');

    expect(matchesSearch(row, row.crop.common_name)).toBe(true);
    expect(matchesSearch(row, row.crop.common_name.toUpperCase())).toBe(true);
    expect(matchesSearch(row, `  ${row.crop.common_name.toLowerCase()}  `)).toBe(true);
  });

  it('finds it by its botanical name too, because the catalogue publishes both', () => {
    const rows = everyPlant();
    const row = rows.find((each) => each.crop.slug === 'radish');
    if (row === undefined) throw new Error('The curated catalogue no longer holds a radish.');

    expect(matchesSearch(row, row.crop.scientific_name)).toBe(true);
    expect(searchedCatalogue(rows, row.crop.scientific_name).length).toBeGreaterThan(0);
  });

  it('leaves nothing where nothing answers to it', () => {
    expect(searchedCatalogue(everyPlant(), 'zzzz')).toHaveLength(0);
  });
});

describe('the search and the filter together', () => {
  it('searches first and filters second, so the counts speak for what is on screen', () => {
    const rows = everyPlant();
    const search = 'be';
    const searched = searchedCatalogue(rows, search);
    const counts = catalogueCounts(rows, search);

    // The counts on the filter row are counts of the searched plants, so a
    // gardener reading `Will struggle 3` finds three rows when they press it.
    expect(counts.everything).toBe(searched.length);
    for (const status of CROP_STATUSES) {
      expect(narrowedCatalogue(rows, { filter: status, search })).toHaveLength(counts[status]);
    }
  });
});

describe('grid on a wide screen, list on a narrow one', () => {
  // The container's own width and never the window's, which is what a surface
  // can read: `use-width.ts` deliberately publishes no band, and the captain's
  // unfolded panel is 587 of container inside a 707 window.
  it('is a list on the reference phone and at the narrowest width supported', () => {
    expect(catalogueArrangement(null, 320)).toBe('list');
    expect(catalogueArrangement(null, 372)).toBe('list');
    expect(catalogueColumns(null, 320)).toBe(1);
    expect(catalogueColumns(null, 372)).toBe(1);
  });

  it('is a grid on the captain’s unfolded panel, which is what the playtest asked for', () => {
    expect(catalogueArrangement(null, 587)).toBe('grid');
    expect(catalogueColumns(null, 587)).toBe(2);
  });

  it('adds a column as the container really gets wider', () => {
    expect(catalogueColumns(null, 720)).toBe(2);
    expect(catalogueColumns(null, 880)).toBe(3);
  });

  it('lets the gardener overrule the width in both directions', () => {
    // A grid pressed on a phone is really a grid, because one column is the
    // list they could have chosen instead.
    expect(catalogueColumns('grid', 372)).toBe(2);
    expect(catalogueColumns('list', 880)).toBe(1);
    expect(catalogueArrangement('list', 880)).toBe('list');
    expect(catalogueArrangement('grid', 320)).toBe('grid');
  });
});

describe('the lines of the grid', () => {
  it('loses no plant and repeats none', () => {
    const rows = everyPlant();
    for (const columns of [1, 2, 3, 4]) {
      const drawn = gridLines(rows, columns)
        .flat()
        .filter((cell): cell is CatalogueRow => cell !== null);
      expect(slugsOf(drawn)).toEqual(slugsOf(rows));
    }
  });

  it('pads a short last line, so one card never draws three cards wide', () => {
    const rows = everyPlant().slice(0, 4);
    const lines = gridLines(rows, 3);

    expect(lines).toHaveLength(2);
    expect(lines.every((line) => line.length === 3)).toBe(true);
    expect(lines[1]?.filter((cell) => cell === null)).toHaveLength(2);
  });

  it('draws nothing at all for nothing', () => {
    expect(gridLines([], 3)).toHaveLength(0);
  });
});
