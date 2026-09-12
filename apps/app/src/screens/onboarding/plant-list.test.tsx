import { fireEvent, render, screen } from '@testing-library/react-native';
import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  TIME_INVESTMENT_BY_WEEKLY_BAND,
  defaultUnitPreferences,
  type ClimateCell,
  type UnitPreferences,
} from '@trellis/domain';
import { Text } from 'react-native';
import { describe, expect, it, vi } from 'vitest';

import { loadSeason } from '../../day/season';
import { CROP_CATALOGUE } from '../../generated/crop-catalogue';
import { NO_ANSWERS, type OnboardingAnswers } from '../../onboarding/answers';
import { depthBands, lengthBands } from '../../onboarding/bands';
import { refusingCondition } from '../../onboarding/conditions';
import { CANNOT_PLAN_THIS_ONE, GROW_IT, GROW_IT_ANYWAY } from '../../onboarding/copy';
import { shortlistFrom } from '../../onboarding/facts';
import type { CatalogueRow, Shortlist } from '../../onboarding/shortlist';
import { useOnboarding } from '../../onboarding/use-onboarding';
import { ThemeProvider } from '../../theme';
import { SeededSeasonProvider } from '../../use-season.test-helper';
import { PlantsBody } from './crops';

/**
 * What a press on the plant list actually does, on the screen and in the flow.
 *
 * Both of the list's presses, because both are one act and one mount fixture
 * reaches them: `GROW_IT_ANYWAY` on a crop that will struggle here, and
 * `GROW_IT` on one that fits.
 *
 * `onboarding/grow-anyway.ts` holds the refusal rule and `grow-anyway.test.ts`
 * proves it against the real narrowing. What no pure module can prove is the
 * half that was wrong: a rule that refuses a press is worth nothing if the
 * control still writes the pick, and a refusal nobody draws is a button that
 * silently does nothing, which is its own defect. So this presses the real
 * control, on the real rows, through the real flow.
 *
 * **Whether a row has a control at all is the same kind of claim**, and it is
 * the one the tenth walkthrough found false: the fitting group carried none, so
 * a gardener could insist on a crop the app says will fail and could not reach a
 * cucumber it says will thrive. A pure module can say which group a crop is in
 * and cannot say whether the gardener can press it. See `PlantCard` in
 * `crops.tsx` for what the captain settled on 21 August 2026.
 *
 * It is one drawn test and it earns its place on that ground alone, the same
 * ground `use-onboarding.test.tsx` earns its own on.
 */

/** The one call setting up makes to the database, stood down. Nothing here finishes. */
vi.mock('../../onboarding/post-garden', () => ({
  postGarden: () => Promise.resolve({ error: null }),
}));

/** The device's own location, stood down. Nothing here presses the control that reads a fix. */
vi.mock('expo-location', () => ({
  Accuracy: { Low: 1 },
  getCurrentPositionAsync: () => Promise.reject(new Error('no device here')),
  requestForegroundPermissionsAsync: () => Promise.resolve({ granted: false }),
  reverseGeocodeAsync: () => Promise.resolve([]),
}));

/** The theme, fixed, so no sensor and no device storage is read to draw a card. */
vi.mock('../../use-theme', () => ({
  useTheme: () => ({
    choice: 'system',
    scheme: 'light',
    ready: true,
    setChoice: () => undefined,
  }),
}));

/** Where the probe writes the ticks out, so a refused press can be seen to change nothing. */
const PICKS = 'picks';

/** The real derived Minneapolis cell, which is what the seeded season carries. */
const MINNEAPOLIS: ClimateCell = loadSeason().climate;

/** The account settings that place decides, which is imperial and Fahrenheit. */
const UNITS: UnitPreferences = defaultUnitPreferences(loadSeason().spaces[0].location.country);

/** Every curated crop, which is what the app carries onto the phone. */
const CATALOGUE: readonly CropRecord[] = Object.values(CROP_CATALOGUE);

/** The day the garden is set up on, at noon so no timezone moves the date. */
const SETTING_UP = new Date('2027-03-01T12:00:00.000Z');

/** One open raised bed in Minneapolis, eight to twelve inches deep, sunny, for food. */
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

/** The narrowing the plant list is drawn from, computed once against that day. */
function narrowing(): Shortlist {
  const shortlist = shortlistFrom(ANSWERED, UNITS, CATALOGUE, SETTING_UP);
  if (shortlist === null) throw new Error('These answers do not narrow anything.');
  return shortlist;
}

/**
 * What this crop's card says when a press on it is refused.
 *
 * Read off the same report the card is drawn from, through the same function
 * the press itself hands over, because a card is coded by its status and the
 * struggle it offers has to be the one that status was decided on. Reading the
 * first crossed condition instead would name a different sentence for any crop
 * whose first cross is one the gardener may press through.
 *
 * @param slug - The crop.
 * @returns The refusing condition's own sentence.
 */
function refusalFor(slug: string): string {
  const row = narrowing().catalogue.find((each) => each.crop.slug === slug);
  if (row === undefined) throw new Error(`${slug} is not in the catalogue.`);
  const refusal = refusingCondition(row.report);
  if (refusal === null) throw new Error(`Nothing refuses ${slug} here.`);
  return refusal.reason;
}

/**
 * The rows drawing one word of the control, in the order the page draws them.
 *
 * The catalogue lists every plant there is, sorted by the crop's own name, and
 * the word on a row's control is read off that row's status: `GROW_IT` where the
 * crop fits here and `GROW_IT_ANYWAY` on every other row. So a row's place among
 * the rows sharing its word is that control's place on the page, and a test that
 * counts two rows wrong presses the wrong crop and still passes.
 *
 * A row whose control is no longer drawn comes out of the count. There are two
 * ways that happens and both are asserted elsewhere in this file: a crop already
 * ticked draws the line saying so where its control was, and a crop whose press
 * was refused draws the failure card there.
 *
 * @param fitting - True for the rows labelled `GROW_IT`, false for the rest.
 * @param without - Crops whose control the page no longer draws.
 * @returns The rows, in the order the page draws them.
 */
function controlRows(fitting: boolean, without: readonly string[]): readonly CatalogueRow[] {
  return narrowing().catalogue.filter(
    (row) => (row.report.status === 'fits_here') === fitting && !without.includes(row.crop.slug),
  );
}

/**
 * Presses this crop's own "Grow it anyway", on the page as it now stands.
 *
 * @param slug - The crop.
 * @param refused - Crops whose control the refusal has already replaced.
 */
async function pressGrowAnyway(slug: string, refused: readonly string[] = []): Promise<void> {
  const drawn = controlRows(false, refused);
  const index = drawn.findIndex((row) => row.crop.slug === slug);
  if (index < 0) throw new Error(`${slug} has no control on this page.`);
  const control = screen.getAllByText(GROW_IT_ANYWAY)[index];
  if (control === undefined) throw new Error(`No control is drawn at ${String(index)}.`);
  await fireEvent.press(control);
}

/** The plant list, drawn over a real flow so a press goes where a gardener's would. */
function Probe(): React.JSX.Element {
  const flow = useOnboarding({
    units: UNITS,
    kind: 'first-garden',
    carried: null,
    gardenCell: null,
    room: { containers: null, plantings: null },
  });
  return (
    <>
      <Text testID={PICKS}>{flow.state.answers.picks.join(' ')}</Text>
      <PlantsBody
        climate={MINNEAPOLIS}
        onGrow={flow.grow}
        onSeeEverything={() => undefined}
        onToggle={flow.toggle}
        picks={flow.state.answers.picks}
        roomLeft={null}
        shortlist={narrowing()}
        today={SETTING_UP.toISOString().slice(0, 10)}
      />
    </>
  );
}

/** The plant list on the display. */
async function drawProbe(): Promise<void> {
  await render(
    <ThemeProvider>
      <SeededSeasonProvider>
        <Probe />
      </SeededSeasonProvider>
    </ThemeProvider>,
  );
}

/**
 * Presses this crop's own "Grow it", on the page as it now stands.
 *
 * The same reading against the other word, with the crops already ticked taken
 * out, because a ticked card draws no control for a second press to land on.
 *
 * @param slug - The crop.
 * @param taken - Crops already pressed, whose cards say so instead.
 */
async function pressGrowIt(slug: string, taken: readonly string[] = []): Promise<void> {
  const drawn = controlRows(true, taken);
  const index = drawn.findIndex((row) => row.crop.slug === slug);
  if (index < 0) throw new Error(`${slug} has no control on this page.`);
  const control = screen.getAllByText(GROW_IT)[index];
  if (control === undefined) throw new Error(`No control is drawn at ${String(index)}.`);
  await fireEvent.press(control);
}

describe('a crop on the catalogue that fits here, which the shortlist left off', () => {
  it('carries a control of its own, one per fitting row', async () => {
    await drawProbe();

    // Every row that fits, and not one more. Those are where the crops a
    // gardener came looking for are, and before 21 August 2026 they drew no
    // control at all while every struggling row drew one.
    expect(screen.getAllByText(GROW_IT)).toHaveLength(controlRows(true, []).length);
  });

  it('does not take the struggling word, which would say there is something to overrule', async () => {
    await drawProbe();

    // The struggling word stays on the rows that struggle and reaches no
    // further. A crop that fits has already been judged to suit the place, so
    // "anyway" on it would put an argument in front of a press that has none.
    // The two words are the only difference between the two presses, so this is
    // the one assertion that can tell them apart on the page.
    expect(screen.queryAllByText(GROW_IT_ANYWAY)).toHaveLength(controlRows(false, []).length);
  });

  it('is in the picks after one press, and offers no refusal', async () => {
    await drawProbe();

    await pressGrowIt('cucumber');

    expect(screen.getByTestId(PICKS)).toHaveTextContent('cucumber');
    // A fitting row has no struggle, so the one refusal this screen can draw is
    // unreachable from it; see `refusesGrowAnyway`.
    expect(screen.queryByText(CANNOT_PLAN_THIS_ONE)).toBeNull();
  });

  it('stops offering the control once it is taken, so it cannot be pressed twice', async () => {
    await drawProbe();
    const before = screen.getAllByText(GROW_IT).length;

    await pressGrowIt('cucumber');

    expect(screen.getAllByText(GROW_IT)).toHaveLength(before - 1);
  });

  it('takes a second crop after the first, so one press closes nothing', async () => {
    await drawProbe();

    await pressGrowIt('cucumber');
    await pressGrowIt('lettuce', ['cucumber']);

    expect(screen.getByTestId(PICKS)).toHaveTextContent('cucumber lettuce');
  });
});

describe('pressing Grow it anyway on a crop with no route out of the tray', () => {
  it('says so, in the words the crossed condition carries, and ticks nothing', async () => {
    await drawProbe();
    const before = screen.getAllByText(GROW_IT_ANYWAY).length;

    await pressGrowAnyway('sweet-pepper');

    expect(screen.getByText(CANNOT_PLAN_THIS_ONE)).toBeTruthy();
    // The refusing condition's own sentence, drawn once. It was on the card
    // twice until 11 September 2026, once as the prose saying why the crop was
    // in the struggling group and once as the answer to the press, and the
    // catalogue card carries no prose at all, so the answer is the one place a
    // gardener reads it. The sentence itself did not change.
    expect(screen.getAllByText(refusalFor('sweet-pepper'))).toHaveLength(1);
    expect(screen.getByTestId(PICKS)).toHaveTextContent('');
    // The control is gone with the answer, because the refusal offers no retry:
    // pressing again would ask the same question and get the same answer.
    expect(screen.getAllByText(GROW_IT_ANYWAY)).toHaveLength(before - 1);
  });
});

describe('pressing it on a crop refused for anything else', () => {
  it('plants it, which is the whole point of the control', async () => {
    await drawProbe();

    await pressGrowAnyway('pea');

    expect(screen.getByTestId(PICKS)).toHaveTextContent('pea');
    expect(screen.queryByText(CANNOT_PLAN_THIS_ONE)).toBeNull();
  });

  it('still works after a refusal, so one refused press disables nothing', async () => {
    await drawProbe();
    await pressGrowAnyway('sweet-pepper');

    await pressGrowAnyway('pea', ['sweet-pepper']);

    expect(screen.getByTestId(PICKS)).toHaveTextContent('pea');
  });
});
