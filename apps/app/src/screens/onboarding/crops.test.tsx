import { render, screen } from '@testing-library/react-native';
import type { CropRecord } from '@trellis/crop-schema/pure';
import type { ColorScheme } from '@trellis/design-tokens';
import { defaultUnitPreferences, type ClimateCell, type UnitPreferences } from '@trellis/domain';
import { describe, expect, it, vi } from 'vitest';

import { loadSeason } from '../../day/season';
import { CROP_CATALOGUE } from '../../generated/crop-catalogue';
import { NO_ANSWERS, type OnboardingAnswers } from '../../onboarding/answers';
import { depthBands, lengthBands } from '../../onboarding/bands';
import { ALREADY_TICKED, GROW_IT_ANYWAY, groupHeading } from '../../onboarding/copy';
import { shortlistFrom } from '../../onboarding/facts';
import { firstCursor } from '../../onboarding/flow';
import type { OnboardingHandle } from '../../onboarding/use-onboarding';
import { ThemeProvider } from '../../theme';
import { PlantsScreen, ShortlistScreen } from './crops';

/**
 * The two screens that draw a crop, held to what the gardener ticked.
 *
 * `onboarding/chosen.ts` decides which group every crop is in and
 * `chosen.test.ts` proves it. This is the other half, and it is the half that
 * was actually wrong on 14 August 2026: the table was right and the screens
 * ignored it, which is the same shape as the have-or-need mark on 2026-08-10.
 *
 * The captain hit it setting a garden up in mid-August: "if you select one from
 * a list, it does not show up, it just shows plant the ticked". Late in the
 * season every crop has run out of year, so the shortlist offers nothing;
 * pressing "Grow it anyway" behind the escape route added the crop, closed the
 * list, and landed the gardener back on a screen that drew only what had been
 * offered. The count on the button was the whole of the visible consequence.
 *
 * Nothing here is invented: the catalogue is the one that ships on the phone,
 * the cell is the derived Minneapolis one, and the crop that is grown anyway is
 * whichever one the real narrowing puts first.
 */

/** The palette. Nothing here depends on which one is drawn. */
const palette = vi.hoisted<{ scheme: ColorScheme }>(() => ({ scheme: 'light' }));

/** The theme, stated rather than resolved, so no sensor and no storage is read. */
vi.mock('../../use-theme', () => ({
  useTheme: () => ({
    choice: 'system',
    scheme: palette.scheme,
    ready: true,
    setChoice: () => undefined,
  }),
}));

/**
 * Late enough that nothing in the catalogue can still be started.
 *
 * The same instant `chosen.test.ts` and `out-of-season.test.ts` name, because it
 * is the same claim about the same catalogue and three dates would drift.
 */
const OUT_OF_SEASON = new Date('2026-11-20T00:00:00.000Z');

/**
 * The day, fixed.
 *
 * Both screens narrow against the instant the app holds, which is the one thing
 * about them that is not a pure function of their props. `use-clock.test.tsx` is
 * where the clock itself is proved.
 */
vi.mock('../../use-clock', () => ({ useClock: () => OUT_OF_SEASON }));

/** The real derived Minneapolis cell, which is what the seeded season carries. */
const MINNEAPOLIS: ClimateCell = loadSeason().climate;

/** The account settings that place decides, which is imperial and Fahrenheit. */
const UNITS: UnitPreferences = defaultUnitPreferences(loadSeason().spaces[0].location.country);

/** Every curated crop, which is what the app carries onto the phone. */
const CATALOGUE: readonly CropRecord[] = Object.values(CROP_CATALOGUE);

/** One raised bed, sunny, for food: the same garden every other fixture narrows. */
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
  beside: 'one_side',
  above: 'open_sky',
  aspect: 'south',
  purpose: 'food',
  timeBudget: 'thirty_minutes',
};

/**
 * The crop the gardener grows anyway, which the narrowing chooses.
 *
 * The first of the struggling ones on this date, so the fixture cannot go stale
 * against a catalogue that gains or loses a record.
 */
function struggling(): readonly CropRecord[] {
  const shortlist = shortlistFrom(ANSWERED, UNITS, CATALOGUE, OUT_OF_SEASON);
  const crops = shortlist?.struggles.map((row) => row.crop) ?? [];
  if (crops.length === 0) throw new Error('Nothing struggles in Minneapolis in November.');
  return crops;
}

/** The crop this file grows anyway, which is the first one that struggles. */
function grownAnyway(): CropRecord {
  const [crop] = struggling();
  if (crop === undefined) throw new Error('Nothing struggles in Minneapolis in November.');
  return crop;
}

/**
 * A flow standing on the shortlist, with whatever has been ticked.
 *
 * Built rather than driven, because what is under test is what the two screens
 * draw from a state and not how the state got there. `use-onboarding.test.ts`
 * is where the reducer is walked.
 *
 * @param picks - The slugs the gardener has ticked.
 * @returns The handle, with every act recorded and none of them pressed here.
 */
function flowWith(picks: readonly string[]): OnboardingHandle {
  return {
    // Built rather than taken from `startFor`, which lives beside the reducer
    // and would drag the device location, the geocoder and the archive into a
    // file that presses none of them.
    state: {
      kind: 'first-garden',
      cursor: firstCursor('first-garden'),
      answers: { ...ANSWERED, picks },
      phase: { kind: 'asking' },
      matches: [],
      town: '',
      plantsOpen: false,
      growingOpen: false,
    },
    catalogue: CATALOGUE,
    room: { containers: null, plantings: null },
    hasWayBack: true,
    back: vi.fn(),
    answer: vi.fn(),
    choose: vi.fn(),
    next: vi.fn(),
    useMyLocation: vi.fn(),
    typeATown: vi.fn(),
    setTown: vi.fn(),
    findTown: vi.fn(),
    takeMatch: vi.fn(),
    toggle: vi.fn(),
    openPlants: vi.fn(),
    openGrowing: vi.fn(),
    nameGrowing: vi.fn(),
    doneGrowing: vi.fn(),
    grow: vi.fn(),
    // Neither screen draws the route question, so it has nothing to ask.
    routeAsked: null,
    routeEndsTheFlow: false,
    chooseRoute: vi.fn(),
    finish: vi.fn(),
  };
}

describe('a crop the gardener grew anyway, late in the season', () => {
  it('is drawn on the shortlist, which had nothing of its own to offer', async () => {
    const crop = grownAnyway();
    await render(
      <ThemeProvider>
        <ShortlistScreen flow={flowWith([crop.slug])} units={UNITS} />
      </ThemeProvider>,
    );

    expect(screen.getByText(groupHeading(ALREADY_TICKED, 1))).toBeTruthy();
    expect(screen.getByText(crop.common_name)).toBeTruthy();
  });

  it('is not drawn there while nothing has been ticked', async () => {
    const crop = grownAnyway();
    await render(
      <ThemeProvider>
        <ShortlistScreen flow={flowWith([])} units={UNITS} />
      </ThemeProvider>,
    );

    expect(screen.queryByText(groupHeading(ALREADY_TICKED, 1))).toBeNull();
    expect(screen.queryByText(crop.common_name)).toBeNull();
  });

  it('moves into the plant list first group, and stops offering the control it came from', async () => {
    const crop = grownAnyway();
    await render(
      <ThemeProvider>
        <PlantsScreen flow={flowWith([crop.slug])} units={UNITS} />
      </ThemeProvider>,
    );

    // One heading with a count of one, and every other crop still struggling
    // behind it. Before this fix the group was built out of the fitting crops
    // alone, so a crop grown anyway stayed where it was and still offered the
    // control that had just been pressed.
    expect(screen.getByText(groupHeading(ALREADY_TICKED, 1))).toBeTruthy();
    expect(screen.getAllByText(crop.common_name)).toHaveLength(1);
    // Counted off the struggles list rather than off the catalogue, because
    // `speakableIn` leaves out a crop the product could build no sowing job for
    // and such a crop is drawn on no list at all, so it never had a control to
    // offer. See `onboarding/silenced-sowing.test.ts`.
    const anyway = screen.getAllByText(GROW_IT_ANYWAY).length;
    expect(anyway).toBe(struggling().length - 1);
  });
});
