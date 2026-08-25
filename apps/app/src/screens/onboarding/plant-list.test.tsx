import { fireEvent, render, screen } from '@testing-library/react-native';
import type { CropRecord } from '@trellis/crop-schema/pure';
import { defaultUnitPreferences, type ClimateCell, type UnitPreferences } from '@trellis/domain';
import { Text } from 'react-native';
import { describe, expect, it, vi } from 'vitest';

import { loadSeason } from '../../day/season';
import { CROP_CATALOGUE } from '../../generated/crop-catalogue';
import { NO_ANSWERS, type OnboardingAnswers } from '../../onboarding/answers';
import { depthBands, lengthBands } from '../../onboarding/bands';
import { CANNOT_PLAN_THIS_ONE, GROW_IT, GROW_IT_ANYWAY } from '../../onboarding/copy';
import { plantListGroups } from '../../onboarding/chosen';
import { shortlistFrom } from '../../onboarding/facts';
import type { Shortlist } from '../../onboarding/shortlist';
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
  beside: 'one_side',
  above: 'open_sky',
  aspect: 'south',
  purpose: 'food',
  timeBudget: 'thirty_minutes',
};

/** The narrowing the plant list is drawn from, computed once against that day. */
function narrowing(): Shortlist {
  const shortlist = shortlistFrom(ANSWERED, UNITS, CATALOGUE, SETTING_UP);
  if (shortlist === null) throw new Error('These answers do not narrow anything.');
  return shortlist;
}

/**
 * Presses this crop's own "Grow it anyway", on the page as it now stands.
 *
 * The struggling group is drawn in the narrowing's own order and every row in it
 * carries one control, so the row's place in that group is the control's place
 * on the page. A crop whose press was already refused has no control left, so it
 * is taken out of the count as well: two rows away from the page's real order is
 * a test that presses the wrong crop and still passes.
 *
 * The group is read against no picks, because no test that presses this control
 * ticks anything first. A tick moves a crop into the first group, where no
 * control is offered at all.
 *
 * @param slug - The crop.
 * @param refused - Crops whose control the refusal has already replaced.
 */
async function pressGrowAnyway(slug: string, refused: readonly string[] = []): Promise<void> {
  const { struggles } = plantListGroups(narrowing(), []);
  const drawn = struggles.filter((row) => !refused.includes(row.crop.slug));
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
        aspect="south"
        climate={MINNEAPOLIS}
        onGrow={flow.grow}
        onOpenPlants={() => undefined}
        onToggle={flow.toggle}
        picks={flow.state.answers.picks}
        purpose="food"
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
 * The same arithmetic the struggling control's helper does, against the other
 * group: the fitting group is drawn in the narrowing's own order, every row in
 * it carries one control, so the row's place in the group is the control's place
 * on the page. What is already taken has to come out of the count, because a
 * taken crop leaves this group for the first one; that is `plantListGroups`'
 * own rule and passing the picks in is how this helper reads it rather than
 * restating it.
 *
 * @param slug - The crop.
 * @param taken - Crops already pressed, which have left this group.
 */
async function pressGrowIt(slug: string, taken: readonly string[] = []): Promise<void> {
  const { fits } = plantListGroups(narrowing(), taken);
  const index = fits.findIndex((row) => row.crop.slug === slug);
  if (index < 0) throw new Error(`${slug} has no control on this page.`);
  const control = screen.getAllByText(GROW_IT)[index];
  if (control === undefined) throw new Error(`No control is drawn at ${String(index)}.`);
  await fireEvent.press(control);
}

describe('a crop on the list of what fits, which the shortlist left off', () => {
  it('carries a control of its own, one per fitting row', async () => {
    await drawProbe();

    // Every row of the group, and not one more. The fitting group is where the
    // crops a gardener came looking for are, and before 21 August 2026 it drew
    // no control at all while the struggling group drew one on every row.
    expect(screen.getAllByText(GROW_IT)).toHaveLength(narrowing().fits.length);
  });

  it('does not take the struggling group word, which would say there is something to overrule', async () => {
    await drawProbe();

    // The struggling word stays on the struggling group and reaches no further.
    // A crop that fits has already been judged to suit the place, so "anyway"
    // on it would put an argument in front of a press that has none. The two
    // words are the only difference between the two presses, so this is the one
    // assertion that can tell them apart on the page.
    expect(screen.queryAllByText(GROW_IT_ANYWAY)).toHaveLength(narrowing().struggles.length);
  });

  it('is in the picks after one press, and offers no refusal', async () => {
    await drawProbe();

    await pressGrowIt('cucumber');

    expect(screen.getByTestId(PICKS)).toHaveTextContent('cucumber');
    // A fitting row has no struggle, so the one refusal this screen can draw is
    // unreachable from it; see `refusesGrowAnyway`.
    expect(screen.queryByText(CANNOT_PLAN_THIS_ONE)).toBeNull();
  });

  it('leaves the fitting group once it is taken, so the control cannot be pressed twice', async () => {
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
  it('says so, in the words the row already used, and ticks nothing', async () => {
    await drawProbe();
    const before = screen.getAllByText(GROW_IT_ANYWAY).length;

    await pressGrowAnyway('sweet-pepper');

    expect(screen.getByText(CANNOT_PLAN_THIS_ONE)).toBeTruthy();
    // The row's own sentence, which is now on the card twice: once as the reason
    // it is in this group, and once as the answer to the press.
    const reason = narrowing().struggles.find((row) => row.crop.slug === 'sweet-pepper')?.reason;
    expect(screen.getAllByText(reason ?? '')).toHaveLength(2);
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
