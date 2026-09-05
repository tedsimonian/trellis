import { render, screen, userEvent, waitFor, within } from '@testing-library/react-native';
import type { ColorScheme } from '@trellis/design-tokens';
import {
  WEEKLY_TIME_BUDGET_VALUES,
  defaultUnitPreferences,
  type Location,
  type WeeklyTimeBudget,
} from '@trellis/domain';
import type { EdgeInsets } from 'react-native-safe-area-context';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { BACK } from '../day/copy';
import { ONE_MORE } from '../garden/copy';
import { SEEDED_SEASON, type WireSeededSeason } from '../generated/seeded-season';
import {
  ALREADY_GROWING_LABEL,
  BEARING_MEANING,
  BEARING_NAME,
  COULD_NOT_LOOK,
  COULD_NOT_PLACE_YOU,
  FIND_THIS_PLACE,
  FOUND_YOU,
  HOW_MANY_OF_THEM,
  IS_ANYTHING_GROWING_IN_IT,
  IT_IS_GROWING_HERE,
  LOCATION_REFUSED,
  NEXT,
  OUTDOORS,
  THAT_IS_RIGHT,
  TOWN_FIELD_LABEL,
  TELL_ME_WHERE_YOU_LIVE,
  THESE_THREE_STAY,
  THREE_ANSWERS_I_WILL_HOLD_YOU_TO,
  TIME_BUDGET_ANSWER,
  TYPE_A_POSTCODE,
  USE_MY_LOCATION,
  WHERE_DO_YOU_LIVE,
  WHICH_TOWN,
  WHICH_WAY_DOES_IT_FACE,
  plantLabel,
} from '../onboarding/copy';
import { TIME_BUDGET_OPENS_AT, sunHoursFrom } from '../onboarding/answers';
import { COUNT_OPENS_AT } from '../onboarding/questions';
import type * as SeasonForModule from '../onboarding/season-for';
import { ThemeProvider } from '../theme';
import { SHEET_SURFACE_ID } from '../ui/sheet';
import { SeasonContextForTests, type SeasonHandle } from '../use-season';
import { OnboardingScreen } from './onboarding-screen';

/**
 * Setting up a garden, walked the way a person walks it.
 *
 * Every other test of this flow either calls the reducer directly or opens a
 * screen by name, and both are shortcuts a gardener does not have. That is how
 * a completely unreachable route survived nine slices: the visual harness could
 * reach the screen that takes a typed town, `flow.test.ts` could reach it by
 * handing `backFrom` a state only that screen produces, and no gardener could
 * reach it at all, because both ways out of step one led somewhere else.
 *
 * So this file presses controls. It seeds no answer, it names no route, and it
 * starts where a gardener starts, which is a fresh install on the first screen.
 * The branch it walks is the one a Play Store reviewer walks, because reviewers
 * deny a location permission as a matter of course: refuse, type a town, and
 * come out the other end with a garden.
 *
 * Five things are stood in for and all five are outside the app: the device's
 * own location, the geocoder, the climate archive, the forecast, and the
 * database the finished garden is written to. Everything between them is the
 * real reducer, the real route table and the real screens.
 */

/** The module the two network reads below stand in for, keeping the rest of it. */
type SeasonFor = typeof SeasonForModule;

/** The palette, fixed rather than read off a sensor and device storage. */
const palette = vi.hoisted<{ scheme: ColorScheme }>(() => ({ scheme: 'light' }));

/**
 * Whether the climate archive answers at all, swapped per test.
 *
 * `packages/climate` already asks three times before it gives up, and that retry
 * is proved where it lives, in `archive.test.ts`. What this file is for is the
 * other half: what a gardener is left holding once all three have blinked.
 */
const archive = vi.hoisted<{ dark: boolean }>(() => ({ dark: false }));

/**
 * The day this walk happens on.
 *
 * The first day of the committed forecast, so the plan the flow builds at the
 * end of it is built against weather that reaches forward from today rather
 * than weather that has already happened. A walk that read the real clock would
 * pass or fail on the date the suite happened to run.
 */
const TODAY = new Date('2026-08-09T09:00:00.000Z');

/** The place the geocoder answers with, which is the garden the seed was built for. */
const MINNEAPOLIS: Location = {
  latitude: 44.98,
  longitude: -93.27,
  label: 'Minneapolis, Minnesota',
  country: 'US',
  timezone: 'America/Chicago',
  source: 'manual',
};

/** A phone that reserves nothing for itself, so nothing is drawn off screen. */
const NO_INSETS: EdgeInsets = { top: 0, left: 0, right: 0, bottom: 0 };

vi.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => NO_INSETS,
}));

vi.mock('../use-theme', () => ({
  useTheme: () => ({
    choice: 'system',
    scheme: palette.scheme,
    ready: true,
    setChoice: () => undefined,
  }),
}));

vi.mock('../use-clock', () => ({ useClock: () => TODAY }));

/**
 * A phone whose owner said no.
 *
 * `requestForegroundPermissionsAsync` is the only one of these the walk reaches:
 * a refusal is answered before a fix is asked for, and the other two are here so
 * that a change which started asking anyway fails loudly rather than quietly.
 */
vi.mock('expo-location', () => ({
  Accuracy: { Low: 1 },
  requestForegroundPermissionsAsync: () => Promise.resolve({ granted: false }),
  getCurrentPositionAsync: () => Promise.reject(new Error('The phone was never asked.')),
  reverseGeocodeAsync: () => Promise.reject(new Error('The phone was never asked.')),
}));

vi.mock('../onboarding/geocode', () => ({
  searchPlaces: () => Promise.resolve([MINNEAPOLIS]),
  placeFromDevice: () => Promise.reject(new Error('The phone was never asked.')),
}));

/**
 * The database, which answers that it wrote the garden.
 *
 * `post-garden.ts` holds the Supabase client, which reads its address out of
 * the build's own manifest and cannot be loaded without one. What matters here
 * is that the walk ends with a garden whatever the database says, and
 * `onboarding/finish.test.tsx` is where both of its answers are pressed.
 */
vi.mock('../onboarding/post-garden', () => ({
  postGarden: () => Promise.resolve({ error: null }),
}));

/**
 * The archive and the forecast, answered from the committed recording.
 *
 * `plannedSeason` is deliberately left alone: the season this walk ends on is
 * built by the real engine over a real derived cell and a real recorded
 * forecast, so what lands in the store is what a phone would have written.
 */
vi.mock('../onboarding/season-for', async (importOriginal) => ({
  ...(await importOriginal<SeasonFor>()),
  climateFor: () =>
    archive.dark
      ? Promise.reject(new Error('The archive did not answer in 3 attempts.'))
      : Promise.resolve(SEEDED_SEASON.climate),
  forecastFor: () => Promise.resolve(SEEDED_SEASON.forecast),
}));

/** The gardener's units, which is what a United States place defaults to. */
const UNITS = defaultUnitPreferences(MINNEAPOLIS.country);

/**
 * How many screens a walk may pass through before it is a loop rather than a flow.
 *
 * The first flow is seven steps and step 3 takes seven screens of its own, so
 * twenty is well clear of any honest walk and well short of running forever.
 */
const WALK_CEILING = 20;

/** Whatever onboarding wrote, or nothing, which is what the walk ends by reading. */
let planted: WireSeededSeason | null = null;

/** A store that records the one write onboarding makes and holds no season of its own. */
function emptyStore(): SeasonHandle {
  return {
    season: null,
    reading: false,
    plant: (season) => {
      planted = season;
    },
    setPurpose: () => undefined,
    setSpaceName: () => undefined,
    setContainerLabel: () => undefined,
    rest: () => undefined,
    restContainer: () => undefined,
    restWhileAway: () => undefined,
    sayRestOffered: () => undefined,
    sayStillTending: () => undefined,
    setSun: () => undefined,
    setFitting: () => undefined,
    setContainerSize: () => undefined,
    setContainerCount: () => undefined,
    setContainerFilled: () => undefined,
    addContainer: () => undefined,
    movePlanting: () => undefined,
    setCount: () => undefined,
    addPlanting: () => undefined,
    sow: () => undefined,
    stock: () => undefined,
    setSupplyMark: () => undefined,
    observe: () => undefined,
    work: () => undefined,
    settle: () => undefined,
    pick: () => undefined,
    water: () => undefined,
    shade: () => undefined,
    grow: () => undefined,
    addSpace: () => undefined,
    refreshForecast: () => undefined,
    remove: () => undefined,
    sayPlanMoved: () => undefined,
    saveFailed: false,
  };
}

/** Opens the app the way a fresh install opens it, with no garden behind it. */
async function openTheApp(): Promise<void> {
  await render(
    <ThemeProvider>
      <SeasonContextForTests.Provider value={emptyStore()}>
        <OnboardingScreen units={UNITS} />
      </SeasonContextForTests.Provider>
    </ThemeProvider>,
  );
}

/**
 * Opens the app and reads the screen that says what stays as you set it.
 *
 * That screen is where setting up now begins, per `scenario-what-is-fixed.html`
 * and the captain's ruling of 24 August 2026: a gardener is told which three
 * answers are fixed for the life of the bed **before** they are asked any of
 * them. It asks nothing, so every walk below steps straight through it and the
 * describe at the foot of this file is where it is read.
 */
async function firstLaunch(): Promise<void> {
  await openTheApp();
  await press(TELL_ME_WHERE_YOU_LIVE);
}

/** Presses the control with these words on it, wherever on the screen it is. */
async function press(label: string): Promise<void> {
  await userEvent.press(screen.getByRole('button', { name: label }));
}

/**
 * Presses the last answer on the screen in front of the gardener.
 *
 * The last rather than the first, and rather than one named per screen: naming
 * one per screen would be this test carrying its own copy of tables that
 * `questions.ts` already owns, and the first answer is the smallest and
 * shallowest one every question offers. A gardener who takes every smallest
 * answer describes a bed almost nothing grows in and lands on "Nothing I have
 * curated suits this bed yet", which is a real screen and a true one, but it is
 * not the walk this file is about.
 */
async function answerTheQuestion(): Promise<void> {
  const offered = screen
    .queryAllByRole('button')
    .filter((control) => control.props['accessibilityLabel'] !== BACK);
  const last = offered.at(-1);
  if (last === undefined) throw new Error('The screen offered nothing to press.');
  await userEvent.press(last);
}

/**
 * The widest week the catalogue offers, which is the band every walk answers
 * step 6 with.
 *
 * Read off the vocabulary rather than written down, for the reason
 * `answerTheQuestion` gives about the tables it refuses to copy. A vocabulary
 * always has a last value, and where it holds one that value is also the first.
 */
const WIDEST_WEEK: WeeklyTimeBudget = WEEKLY_TIME_BUDGET_VALUES.at(-1) ?? TIME_BUDGET_OPENS_AT;

/**
 * Answers step 6 with the widest week, which is three presses rather than one.
 *
 * Named rather than left to `answerTheQuestion`, and that is the exception the
 * rule above needs since 5 September 2026: the bands became a drop-down that
 * day, so the last control on step 6 is the `Next` under the row, and pressing
 * it records the band the row already states, which is the lowest. The walk
 * would still reach a planted garden, on a shortlist narrowed from the widest
 * week's crops to the narrowest week's, and nothing would have failed to say
 * the coverage had moved.
 *
 * The row states the band nobody has answered yet, the sheet is where a band is
 * chosen, and `Next` is what leaves the step, because a sheet in this product
 * records without moving a flow on.
 */
async function answerTheTimeBudget(): Promise<void> {
  await press(TIME_BUDGET_ANSWER[TIME_BUDGET_OPENS_AT]);
  await userEvent.press(
    within(screen.getByTestId(SHEET_SURFACE_ID)).getByRole('button', {
      name: TIME_BUDGET_ANSWER[WIDEST_WEEK],
    }),
  );
  await press(NEXT);
}

/**
 * A count no list of four answers could ever have been given.
 *
 * Seven is the captain's own example of the ruling of 25 August 2026: the
 * question offered one, two, three and `Four or more`, and the open answer was
 * stored as the four it opened at, so a gardener with seven pots was planned
 * for as having four.
 */
const SEVEN_OF_THEM = 7;

/** Answers whatever is asked until the question about how many is the one in front. */
async function answerUntilTheCount(): Promise<void> {
  for (let screensPassed = 0; screensPassed < WALK_CEILING; screensPassed += 1) {
    if (screen.queryByText(HOW_MANY_OF_THEM) !== null) return;
    await answerTheQuestion();
  }
  throw new Error('The flow never asked how many of them there are.');
}

/** Answers whatever is asked until the question about what is in it is the one in front. */
async function answerUntilTheGrowingQuestion(): Promise<void> {
  for (let screensPassed = 0; screensPassed < WALK_CEILING; screensPassed += 1) {
    if (screen.queryByText(IS_ANYTHING_GROWING_IN_IT) !== null) return;
    await answerTheQuestion();
  }
  throw new Error('The flow never asked whether anything is growing in it.');
}

/** Answers whatever is asked until the read-back offers to confirm it all. */
async function answerUntilTheReadBack(): Promise<void> {
  for (let screensPassed = 0; screensPassed < WALK_CEILING; screensPassed += 1) {
    if (screen.queryByText(THAT_IS_RIGHT) !== null) return;
    await answerTheQuestion();
  }
  throw new Error('The flow never reached the read-back.');
}

/**
 * Ends the shortlist, answering how each crop is started on the way.
 *
 * The last screen of setting up used to be the shortlist, so its own control
 * planted the garden. A crop the product can start more than one way now has a
 * screen of its own after it, and how many of those there are depends on what
 * the gardener ticked and on the day the walk runs, so the walk looks for the
 * control that ends the flow rather than counting screens.
 *
 * Each route question is answered by taking whatever it offers last, which is
 * the same rule `answerTheQuestion` keeps and is deliberately not the
 * recommendation: a walk that only ever pressed the marked answer would never
 * prove that a gardener may take another one.
 *
 * @param picks - How many crops were ticked, which the ending control counts.
 */
async function finishTheShortlist(picks: number): Promise<void> {
  if (screen.queryByRole('button', { name: plantLabel(picks) }) === null) await press(NEXT);
  for (let screensPassed = 0; screensPassed < WALK_CEILING; screensPassed += 1) {
    if (screen.queryByRole('button', { name: plantLabel(picks) }) !== null) {
      await press(plantLabel(picks));
      return;
    }
    await answerTheQuestion();
  }
  throw new Error('The flow never offered the control that plants the garden.');
}

/** Types a town into the one field this flow has, and asks it to be looked up. */
async function findTheTown(): Promise<void> {
  await userEvent.type(screen.getByLabelText(TOWN_FIELD_LABEL), 'Minneapolis');
  await press(FIND_THIS_PLACE);
  await waitFor(() => {
    expect(screen.getByText(FOUND_YOU)).toBeTruthy();
  });
}

beforeEach(() => {
  planted = null;
  archive.dark = false;
});

describe('a gardener who will not hand over their location', () => {
  it('is offered the town, and the town is a screen rather than a promise', async () => {
    await firstLaunch();
    await press(USE_MY_LOCATION);
    await waitFor(() => {
      expect(screen.getByText(LOCATION_REFUSED)).toBeTruthy();
    });

    // The refusal names this route in as many words: "Tell me the town
    // instead." Until 2026-08-13 the control under it cleared the answers and
    // stepped forward, which landed on the screen that states what was found,
    // with nothing found and nothing drawn.
    await press(TYPE_A_POSTCODE);
    expect(screen.getByText(WHICH_TOWN)).toBeTruthy();
    expect(screen.getByLabelText(TOWN_FIELD_LABEL)).toBeTruthy();
  });

  it('gets from first launch to a planted garden without ever giving one', async () => {
    await firstLaunch();
    await press(USE_MY_LOCATION);
    await waitFor(() => {
      expect(screen.getByText(LOCATION_REFUSED)).toBeTruthy();
    });
    await press(TYPE_A_POSTCODE);
    await findTheTown();

    expect(screen.getByText(MINNEAPOLIS.label)).toBeTruthy();
    await press(NEXT);
    await press(OUTDOORS);
    await answerUntilTheReadBack();
    await press(THAT_IS_RIGHT);
    // Step 4 agrees with the bearing the compass is already showing, step 5 is
    // one press, and step 6 is the drop-down.
    await press(NEXT);
    await answerTheQuestion();
    await answerTheTimeBudget();

    const [firstCrop] = screen.getAllByRole('checkbox');
    if (firstCrop === undefined) throw new Error('The shortlist offered nothing to plant.');
    await userEvent.press(firstCrop);
    await finishTheShortlist(1);

    await waitFor(() => {
      expect(planted).not.toBeNull();
    });
    const space = planted?.spaces[0];
    // The week the walk answered step 6 with, which is the one input in the
    // product that changes how much work a gardener is handed and therefore how
    // many crops the shortlist two screens later offers. It is asserted because
    // the step is answerable without touching it: pressing on records the
    // lowest band, and a walk that quietly fell to it would still plant a
    // garden and still pass.
    expect(planted?.timeBudget).toBe(WIDEST_WEEK);
    expect(space?.location.label).toBe(MINNEAPOLIS.label);
    expect(space?.location.source).toBe('manual');
    expect(space?.plantings).toHaveLength(1);
    // The sun question's last answer is the vague one, so this walk is also the
    // proof that a gardener who has never watched their bed reaches a planted
    // garden rather than an empty shortlist. The figure the space carries is
    // that band's own, which is what `ASSUMED_SUN_HOURS` stopped being on
    // 25 August 2026: a constant written onto every space, and now the meaning
    // of one answer out of five.
    expect(space?.sun_hours_estimate).toBe(sunHoursFrom('not_sure'));
    // Every crop the narrowing offers has at least one route the product can
    // plan, so every planting setting up writes now says where its seed went.
    // Sixteen curated records could not say it for themselves, and before
    // 25 August 2026 those were left for whichever sowing job the gardener
    // happened to answer first, months later.
    for (const planting of space?.plantings ?? []) {
      expect(planting.raised_under_cover, planting.crop_slug).not.toBeUndefined();
    }
  });

  it('reaches the list of what is already in the bed, and stands what it names in it', async () => {
    // The second half of question six. Nothing in the product asked it until
    // 29 August 2026, so a gardener describing a bed that already had something
    // in it had no way to say so and the product planned the bed as empty.
    //
    // This is a walk rather than a pure test because the claim is that the
    // screen can be reached by pressing: the list itself, what it holds and what
    // a name writes are all in `garden/already-growing.test.ts`.
    await firstLaunch();
    await press(USE_MY_LOCATION);
    await waitFor(() => {
      expect(screen.getByText(LOCATION_REFUSED)).toBeTruthy();
    });
    await press(TYPE_A_POSTCODE);
    await findTheTown();
    await press(NEXT);
    await press(OUTDOORS);
    await answerUntilTheGrowingQuestion();
    await press(ALREADY_GROWING_LABEL.yes);

    // Saying yes opens the list in place, over the question rather than after
    // it, which is the shape the escape route behind the shortlist already
    // takes.
    const [firstStanding] = screen.getAllByRole('button', { name: IT_IS_GROWING_HERE });
    if (firstStanding === undefined) throw new Error('The list offered nothing to name.');
    await userEvent.press(firstStanding);
    await press(NEXT);

    await answerUntilTheReadBack();
    await press(THAT_IS_RIGHT);
    await press(NEXT);
    await answerTheQuestion();
    await answerTheTimeBudget();
    const [firstCrop] = screen.getAllByRole('checkbox');
    if (firstCrop === undefined) throw new Error('The shortlist offered nothing to plant.');
    await userEvent.press(firstCrop);
    await finishTheShortlist(1);

    await waitFor(() => {
      expect(planted).not.toBeNull();
    });
    const plantings = planted?.spaces[0]?.plantings ?? [];
    // Two plants in one bed: the one that was already standing there and the
    // one the gardener chose to sow. The gardener is stating a fact about a bed
    // they are looking at, so the first is `active` and started today.
    expect(plantings).toHaveLength(2);
    expect(plantings[0]?.status).toBe('active');
    expect(plantings[0]?.source).toBe('seedling');
    expect(plantings[1]?.status).toBe('planned');
  });

  it('plants the count the gardener pressed, and not the one a list could hold', async () => {
    await firstLaunch();
    await press(USE_MY_LOCATION);
    await waitFor(() => {
      expect(screen.getByText(LOCATION_REFUSED)).toBeTruthy();
    });
    await press(TYPE_A_POSTCODE);
    await findTheTown();
    await press(NEXT);
    await press(OUTDOORS);

    // The panel opens on one and every press above it is a press a gardener can
    // make, so seven is reached by pressing rather than by seeding an answer.
    await answerUntilTheCount();
    for (let standing = COUNT_OPENS_AT; standing < SEVEN_OF_THEM; standing += 1) {
      await press(ONE_MORE);
    }

    await answerUntilTheReadBack();
    await press(THAT_IS_RIGHT);
    await press(NEXT);
    await answerTheQuestion();
    await answerTheTimeBudget();

    const [firstCrop] = screen.getAllByRole('checkbox');
    if (firstCrop === undefined) throw new Error('The shortlist offered nothing to plant.');
    await userEvent.press(firstCrop);
    await finishTheShortlist(1);

    await waitFor(() => {
      expect(planted).not.toBeNull();
    });
    expect(planted?.spaces[0]?.containers[0]?.quantity).toBe(SEVEN_OF_THEM);
  });
});

describe('the compass, as it lands', () => {
  it('shows the bearing the card under it names, before anything is pressed', async () => {
    await firstLaunch();
    await press(USE_MY_LOCATION);
    await waitFor(() => {
      expect(screen.getByText(LOCATION_REFUSED)).toBeTruthy();
    });
    await press(TYPE_A_POSTCODE);
    await findTheTown();
    await press(NEXT);
    await press(OUTDOORS);
    await answerUntilTheReadBack();
    await press(THAT_IS_RIGHT);

    // `scenario-onboarding.html` draws this screen with south already filled,
    // over a card reading South facing, and Next commits south. The compass drew
    // nothing selected until 2026-08-13, so the screen stated two answers.
    expect(screen.getByText(WHICH_WAY_DOES_IT_FACE)).toBeTruthy();
    expect(screen.getByText(BEARING_MEANING.south)).toBeTruthy();
    expect(screen.getByLabelText(BEARING_NAME.south).props['accessibilityState']).toMatchObject({
      selected: true,
    });
    expect(screen.getByLabelText(BEARING_NAME.east).props['accessibilityState']).toMatchObject({
      selected: false,
    });
  });

  // The compass offered three bearings until 29 August 2026, so a gardener with
  // a north-facing bed had no answer to give and nothing said why. The route
  // under the compass was not it: "I am not sure" says the gardener does not
  // know which way the bed faces, and this gardener knows exactly.
  it('lets a north-facing bed be described, and says what that means for it', async () => {
    await firstLaunch();
    await press(USE_MY_LOCATION);
    await waitFor(() => {
      expect(screen.getByText(LOCATION_REFUSED)).toBeTruthy();
    });
    await press(TYPE_A_POSTCODE);
    await findTheTown();
    await press(NEXT);
    await press(OUTDOORS);
    await answerUntilTheReadBack();
    await press(THAT_IS_RIGHT);

    await press(BEARING_NAME.north);

    expect(screen.getByLabelText(BEARING_NAME.north).props['accessibilityState']).toMatchObject({
      selected: true,
    });
    expect(screen.getByLabelText(BEARING_NAME.south).props['accessibilityState']).toMatchObject({
      selected: false,
    });
    expect(screen.getByText(BEARING_MEANING.north)).toBeTruthy();
  });
});

describe('the screen before the first question', () => {
  it('says what stays as you set it, and asks nothing', async () => {
    await openTheApp();
    expect(screen.getByText(THREE_ANSWERS_I_WILL_HOLD_YOU_TO)).toBeTruthy();
    expect(screen.getByText(THESE_THREE_STAY)).toBeTruthy();
    // One control and no answer to give: the whole screen is a statement, so
    // the only thing on it is the way on to the first real question.
    expect(screen.getAllByRole('button')).toHaveLength(1);
  });

  it('leads to the first question, which is where the gardener lives', async () => {
    await openTheApp();
    await press(TELL_ME_WHERE_YOU_LIVE);
    expect(screen.getByText(WHERE_DO_YOU_LIVE)).toBeTruthy();
  });

  it('draws no way back, because there is nowhere behind it', async () => {
    await openTheApp();
    expect(screen.queryByLabelText(BACK)).toBeNull();
  });
});

describe('the first screen of all', () => {
  it('draws one the moment there is somewhere to go back to', async () => {
    await firstLaunch();
    await press(USE_MY_LOCATION);
    await waitFor(() => {
      expect(screen.getByText(LOCATION_REFUSED)).toBeTruthy();
    });
    await press(TYPE_A_POSTCODE);
    expect(screen.getByLabelText(BACK)).toBeTruthy();
  });
});

describe('a gardener setting up while the climate archive is dark', () => {
  it('is told, on the card the states card gives a failure, and keeps what they typed', async () => {
    archive.dark = true;
    await firstLaunch();
    await press(USE_MY_LOCATION);
    await waitFor(() => {
      expect(screen.getByText(LOCATION_REFUSED)).toBeTruthy();
    });
    await press(TYPE_A_POSTCODE);
    await userEvent.type(screen.getByLabelText(TOWN_FIELD_LABEL), 'Minneapolis');
    await press(FIND_THIS_PLACE);

    // The walkthrough of 17 August 2026 watched the archive host go dark for two
    // minutes. Three attempts now stand between that blink and this card, and
    // the gardener sees the control's own working state for the whole of them.
    // A host that stays dark still ends here, which is the point: the flow says
    // what happened and nothing behind it is lost.
    await waitFor(() => {
      expect(screen.getByText(COULD_NOT_PLACE_YOU)).toBeTruthy();
    });
    expect(screen.getByText(COULD_NOT_LOOK)).toBeTruthy();
    expect(screen.getByLabelText(TOWN_FIELD_LABEL).props['value']).toBe('Minneapolis');
    expect(screen.getByRole('button', { name: FIND_THIS_PLACE })).toBeTruthy();
  });
});
