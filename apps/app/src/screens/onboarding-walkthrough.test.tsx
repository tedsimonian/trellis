import { render, screen, userEvent, waitFor, within } from '@testing-library/react-native';
import type { ColorScheme } from '@trellis/design-tokens';
import {
  TIME_INVESTMENT_BY_WEEKLY_BAND,
  WEEKLY_TIME_BUDGET_VALUES,
  defaultUnitPreferences,
  type Location,
  type WeeklyTimeBudget,
} from '@trellis/domain';
import type { EdgeInsets } from 'react-native-safe-area-context';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { BACK } from '../day/copy';
import { ONE_MORE, SUN } from '../garden/copy';
import { SEEDED_SEASON, type WireSeededSeason } from '../generated/seeded-season';
import {
  CONTAINERS_TITLE,
  COULD_NOT_LOOK,
  COULD_NOT_PLACE_YOU,
  EVERY_PLANT_THERE_IS,
  FIND_THIS_PLACE,
  FOUND_YOU,
  GROW_IT,
  HOW_MANY,
  LOCATION_REFUSED,
  NEXT,
  OUTDOORS,
  PLANT_NONE_OF_THESE,
  PLANT_NOTHING_YET,
  SEE_EVERYTHING_ELSE,
  TIME_A_WEEK,
  TIME_BUDGET_ANSWER,
  TOWN_FIELD_LABEL,
  TYPE_A_POSTCODE,
  USE_MY_LOCATION,
  WHERE_DO_YOU_LIVE,
  WHERE_IT_GROWS,
  WHICH_TOWN,
  addPlantLabel,
  plantLabel,
  shortlistTitle,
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
 * **It is also where the cut of 5 September 2026 is measured.** The captain
 * asked for "way too many questions" to become five and a choice, and a claim
 * about how much a gardener is asked is a claim about presses rather than about
 * a table: `PRESSES_TO_THE_PLANTS` is that figure, counted off the real screens
 * by the walk itself.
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
 * Setting up is six steps and step 3 takes five screens of its own, so twenty is
 * well clear of any honest walk and well short of running forever.
 */
const WALK_CEILING = 20;

/** Whatever onboarding wrote, or nothing, which is what the walk ends by reading. */
let planted: WireSeededSeason | null = null;

/**
 * How many presses this walk has made.
 *
 * Every press in this file goes through `tap`, so the figure is the real one
 * rather than a count of the lines in a test. Typing is not counted, because a
 * town is typed once whatever else the flow asks.
 */
let presses = 0;

/** A store that records the one write onboarding makes and holds no season of its own. */
function emptyStore(): SeasonHandle {
  return {
    season: null,
    reading: false,
    plant: (season) => {
      planted = season;
    },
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

/**
 * Opens the app the way a fresh install opens it, with no garden behind it.
 *
 * It lands on the first question rather than on a screen about the questions.
 * A preface stood here until 5 September 2026, saying which three answers were
 * fixed for the life of the bed before a single one of them was asked; the
 * captain's playtest called the flow "too many words and too many information
 * in general", so the sentence moved onto the three screens that ask those
 * questions and the screen went.
 * `docs/design-requests/2026-09-05-onboarding-cut-to-the-bone.md` stages it.
 */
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
 * One control on the screen, named off the query that finds it.
 *
 * `react-test-renderer`'s own instance type is what the library answers with,
 * and this workspace does not carry that package's declarations, so the type is
 * read off the query rather than imported from a module nothing else names.
 */
type Control = ReturnType<typeof screen.getByRole>;

/** Presses one control, and counts it. */
async function tap(control: Control): Promise<void> {
  presses += 1;
  await userEvent.press(control);
}

/** Presses the control with these words on it, wherever on the screen it is. */
async function press(label: string): Promise<void> {
  await tap(screen.getByRole('button', { name: label }));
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
  await tap(last);
}

/**
 * The widest week the catalogue offers, which is the band every walk answers
 * step 4 with.
 *
 * Read off the vocabulary rather than written down, for the reason
 * `answerTheQuestion` gives about the tables it refuses to copy. A vocabulary
 * always has a last value, and where it holds one that value is also the first.
 */
const WIDEST_WEEK: WeeklyTimeBudget = WEEKLY_TIME_BUDGET_VALUES.at(-1) ?? TIME_BUDGET_OPENS_AT;

/**
 * Answers the week with the widest band, which is three presses rather than one.
 *
 * Named rather than left to `answerTheQuestion`, and that is the exception the
 * rule above needs since 5 September 2026: the bands became a drop-down that
 * day, so the last control on that step is the `Next` under the row, and
 * pressing it records the band the row already states, which is the lowest. The
 * walk would still reach a planted garden, on a shortlist narrowed from the
 * widest week's crops to the narrowest week's, and nothing would have failed to
 * say the coverage had moved.
 *
 * The row states the band nobody has answered yet, the sheet is where a band is
 * chosen, and `Next` is what leaves the step, because a sheet in this product
 * records without moving a flow on.
 */
async function answerTheTimeBudget(): Promise<void> {
  await press(TIME_BUDGET_ANSWER[TIME_BUDGET_OPENS_AT]);
  await tap(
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

/**
 * Answers whatever is asked until the screen with this heading is the one in
 * front.
 *
 * Named rather than counted, because how many screens stand between two of them
 * is a fact `questions.ts` owns and one this file must not restate: the last
 * container a gardener is offered outdoors is a grow bag, which is asked for one
 * size where a bed is asked for three, so a walk counting screens would count
 * the wrong number the day either of those tables moved.
 *
 * @param heading - The words on the screen being walked to.
 */
async function answerUntil(heading: string): Promise<void> {
  for (let screensPassed = 0; screensPassed < WALK_CEILING; screensPassed += 1) {
    if (screen.queryByText(heading) !== null) return;
    await answerTheQuestion();
  }
  throw new Error(`The flow never reached ${heading}.`);
}

/** Answers whatever is asked until the plant list is the screen in front. */
async function answerUntilThePlants(): Promise<void> {
  for (let screensPassed = 0; screensPassed < WALK_CEILING; screensPassed += 1) {
    if (screen.queryByText(EVERY_PLANT_THERE_IS) !== null) return;
    if (screen.queryByText(TIME_A_WEEK) !== null) {
      await answerTheTimeBudget();
      continue;
    }
    await answerTheQuestion();
  }
  throw new Error('The flow never reached the plants.');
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

/**
 * What the flow's own foot can be labelled, where that label opens on `Add`.
 *
 * `endingControl` in `onboarding/ending.ts` writes one of these four under the
 * shortlist, and every one of them opens on the same word a row's own control
 * does. They are taken from the copy module rather than matched by their shape,
 * because a sentence the product reworded would otherwise start reading as a
 * crop.
 */
const FOOT_LABELS: readonly string[] = [
  plantLabel(1),
  plantLabel(2),
  PLANT_NOTHING_YET,
  PLANT_NONE_OF_THESE,
];

/** What a row's own add control opens with, read off the copy that writes one. */
const ROW_ADDS = new RegExp(`^${addPlantLabel('')}`);

/**
 * The control on every shortlist row the gardener has not added yet.
 *
 * The rows stopped being tick boxes on 11 September 2026, on the captain's own
 * instruction that the whole row must not remove a crop, so a walk cannot ask
 * for a checkbox any more: each row carries a control of its own instead,
 * labelled for the crop it names. The flow's own foot is the one other control
 * on the screen whose label opens the same way, so it is taken out by identity
 * against `FOOT_LABELS` rather than by reading any label back off the tree.
 *
 * @returns Every row control that adds the crop it names, in the order drawn.
 */
function addControls(): readonly Control[] {
  const foot = new Set(FOOT_LABELS.flatMap((label) => screen.queryAllByLabelText(label)));
  return screen.queryAllByLabelText(ROW_ADDS).filter((control) => !foot.has(control));
}

/** Adds the first crop the shortlist offers, and says how many are now added. */
async function tickTheFirstCrop(): Promise<number> {
  const [first] = addControls();
  if (first === undefined) throw new Error('The shortlist offered nothing to plant.');
  await tap(first);
  return 1;
}

/** Types a town into the one field this flow has, and asks it to be looked up. */
async function findTheTown(): Promise<void> {
  await userEvent.type(screen.getByLabelText(TOWN_FIELD_LABEL), 'Minneapolis');
  await press(FIND_THIS_PLACE);
  await waitFor(() => {
    expect(screen.getByText(FOUND_YOU)).toBeTruthy();
  });
}

/** Refuses the location, types a town, and comes out on the place that was found. */
async function refuseAndTypeATown(): Promise<void> {
  await openTheApp();
  await press(USE_MY_LOCATION);
  await waitFor(() => {
    expect(screen.getByText(LOCATION_REFUSED)).toBeTruthy();
  });
  await press(TYPE_A_POSTCODE);
  await findTheTown();
}

beforeEach(() => {
  planted = null;
  presses = 0;
  archive.dark = false;
});

describe('a gardener who will not hand over their location', () => {
  it('is offered the town, and the town is a screen rather than a promise', async () => {
    await openTheApp();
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
    await refuseAndTypeATown();

    expect(screen.getByText(MINNEAPOLIS.label)).toBeTruthy();
    await press(NEXT);
    await press(OUTDOORS);
    await answerUntilThePlants();
    await press(NEXT);
    const picks = await tickTheFirstCrop();
    await finishTheShortlist(picks);

    await waitFor(() => {
      expect(planted).not.toBeNull();
    });
    const space = planted?.spaces[0];
    // The week the walk answered with, which is the one input in the product
    // that changes how much work a gardener is handed and therefore how many
    // crops the shortlist two screens later offers. It is asserted because the
    // step is answerable without touching it: pressing on records the lowest
    // band, and a walk that quietly fell to it would still plant a garden and
    // still pass.
    expect(planted?.timeInvestment).toBe(TIME_INVESTMENT_BY_WEEKLY_BAND[WIDEST_WEEK]);
    expect(space?.location.label).toBe(MINNEAPOLIS.label);
    expect(space?.location.source).toBe('manual');
    expect(space?.plantings).toHaveLength(picks);
    // The sun question's last answer is the vague one, so this walk is also the
    // proof that a gardener who has never watched their bed reaches a planted
    // garden rather than an empty shortlist. The bed it writes carries no figure
    // at all, which is the whole of what that answer means since 12 September
    // 2026: six hours used to be written onto it and stated back as though
    // somebody had counted them.
    expect(space?.sun_hours_estimate).toBeUndefined();
    expect(sunHoursFrom('not_sure')).toBeUndefined();
    // Every crop the narrowing offers has at least one route the product can
    // plan, so every planting setting up writes now says where its seed went.
    // Sixteen curated records could not say it for themselves, and before
    // 25 August 2026 those were left for whichever sowing job the gardener
    // happened to answer first, months later.
    for (const planting of space?.plantings ?? []) {
      expect(planting.raised_under_cover, planting.crop_slug).not.toBeUndefined();
    }
  });

  it('plants the count the gardener pressed, and not the one a list could hold', async () => {
    await refuseAndTypeATown();
    await press(NEXT);
    await press(OUTDOORS);

    // The panel opens on one and every press above it is a press a gardener can
    // make, so seven is reached by pressing rather than by seeding an answer.
    await answerUntil(HOW_MANY);
    for (let standing = COUNT_OPENS_AT; standing < SEVEN_OF_THEM; standing += 1) {
      await press(ONE_MORE);
    }

    await answerUntilThePlants();
    await press(NEXT);
    const picks = await tickTheFirstCrop();
    await finishTheShortlist(picks);

    await waitFor(() => {
      expect(planted).not.toBeNull();
    });
    expect(planted?.spaces[0]?.containers[0]?.quantity).toBe(SEVEN_OF_THEM);
  });
});

/**
 * How many presses stand between a fresh install and the first plant.
 *
 * Counted off the real screens by the walk itself rather than written down from
 * a table, and it is the whole of what the captain's instruction of 5 September
 * 2026 asked to be made smaller. The twelve are: refuse the location, ask for
 * the town, look the town up, take the place that was found, say where it
 * grows, what the container is, how many of them, how deep it is, then the row
 * that opens the weeks, the band on it, the way off that step, and how much sun.
 *
 * Typing the town itself is not one of them, because a town is typed once
 * whatever else the flow asks.
 *
 * **It is the shortest honest walk rather than the only one**, because the
 * container the walk takes is the last one offered, which outdoors is a grow
 * bag: a bed is asked for its length and its width as well, so a gardener
 * describing one makes two presses more. Neither figure is the flow asking a
 * question it did not ask before, which is what this is here to hold.
 */
const PRESSES_TO_THE_PLANTS = 12;

describe('what setting up asks before it shows a plant', () => {
  it('asks the captain’s five questions, in the captain’s own order', async () => {
    await openTheApp();
    expect(screen.getByText(WHERE_DO_YOU_LIVE)).toBeTruthy();

    await press(USE_MY_LOCATION);
    await waitFor(() => {
      expect(screen.getByText(LOCATION_REFUSED)).toBeTruthy();
    });
    await press(TYPE_A_POSTCODE);
    await findTheTown();
    await press(NEXT);

    expect(screen.getByText(WHERE_IT_GROWS)).toBeTruthy();
    await press(OUTDOORS);

    expect(screen.getByText(CONTAINERS_TITLE)).toBeTruthy();
    await answerUntil(HOW_MANY);
    // The counting panel's own way forward, and then however many sizes this
    // container was asked for, which is the rest of what "what the containers
    // you have" takes.
    await press(NEXT);
    await answerUntil(TIME_A_WEEK);

    expect(screen.getByText(TIME_A_WEEK)).toBeTruthy();
    await answerTheTimeBudget();

    expect(screen.getByText(SUN)).toBeTruthy();
    await answerTheQuestion();

    expect(screen.getByText(EVERY_PLANT_THERE_IS)).toBeTruthy();
    expect(presses).toBe(PRESSES_TO_THE_PLANTS);
  });

  /**
   * The sixth thing the captain asked for on 5 September 2026, in their own
   * words: "on the onboarding, you need a step before recommending plants and
   * allowing the user to select the plants they want".
   *
   * So the whole curated set is a step of the flow rather than an overlay
   * opened from the shortlist, and it stands in front of the shortlist rather
   * than behind it: the gardener chooses first, and the recommendation is what
   * they meet afterwards.
   */
  it('shows the whole catalogue before it recommends anything', async () => {
    await refuseAndTypeATown();
    await press(NEXT);
    await press(OUTDOORS);
    await answerUntilThePlants();

    // Every row on it carries the control that takes it, so a crop can be
    // chosen here and not only on the shortlist behind it.
    expect(screen.getAllByRole('button', { name: GROW_IT }).length).toBeGreaterThan(0);
    // Nothing is recommended yet: there are no rows to add from until the step
    // after this one.
    expect(addControls()).toHaveLength(0);

    await press(NEXT);
    expect(screen.getByText(shortlistTitle(addControls().length))).toBeTruthy();
  });

  it('lets a crop be taken off the whole catalogue and carries it on', async () => {
    await refuseAndTypeATown();
    await press(NEXT);
    await press(OUTDOORS);
    await answerUntilThePlants();

    const [first] = screen.getAllByRole('button', { name: GROW_IT });
    if (first === undefined) throw new Error('The plant list offered nothing to take.');
    await tap(first);
    await press(NEXT);
    await finishTheShortlist(1);

    await waitFor(() => {
      expect(planted).not.toBeNull();
    });
    expect(planted?.spaces[0]?.plantings).toHaveLength(1);
  });

  /**
   * The shortlist is a narrowing, so it still carries the way through to the
   * whole curated set: "A shortlist that cannot be escaped is a decision in
   * disguise", which `voice-rules.html` states as a rule of the product.
   *
   * What changed on 5 September 2026 is where that way through goes. The set
   * was drawn over the top of the shortlist until then; it is the step in front
   * of it now, so the way through is the way back.
   */
  it('still lets the shortlist reach everything, which is now the step behind it', async () => {
    await refuseAndTypeATown();
    await press(NEXT);
    await press(OUTDOORS);
    await answerUntilThePlants();
    await press(NEXT);

    await press(SEE_EVERYTHING_ELSE);
    expect(screen.getByText(EVERY_PLANT_THERE_IS)).toBeTruthy();
  });
});

describe('the first screen of all', () => {
  it('draws no way back, because there is nowhere behind it', async () => {
    await openTheApp();
    expect(screen.queryByLabelText(BACK)).toBeNull();
  });

  it('draws one the moment there is somewhere to go back to', async () => {
    await openTheApp();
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
    await openTheApp();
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
