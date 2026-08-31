import { defaultUnitPreferences } from '@trellis/domain';

import { now } from '../clock';
import { deviceDateOf } from '../day/calendar';
import { loadSeason } from '../day/season';
import { CROP_CATALOGUE } from '../generated/crop-catalogue';
import { NO_ANSWERS, type OnboardingAnswers } from './answers';
import { depthBands, lengthBands } from './bands';
import { shortlistFrom } from './facts';
import { questionsFor } from './questions';
import { routesAfterPicks } from './route';
import {
  FLOW_KINDS,
  GROWING_ROUTE,
  ONBOARDING_ROUTES,
  OVERLAY_ROUTE,
  type FlowKind,
  type OnboardingRoute,
} from './steps';
import {
  startFor,
  useOnboarding as useRealOnboarding,
  type FlowOptions,
  type OnboardingHandle,
  type OnboardingState,
} from './use-onboarding.ts';

/**
 * Onboarding, opened on any one of its screens, so the harness can photograph
 * them.
 *
 * `metro.config.js` resolves this file in place of `use-onboarding.ts` when the
 * visual harness asks it to, and never otherwise. Without it only the first
 * screen has a picture: every screen after it is behind a device location fix
 * and two network lookups, and a browser has neither.
 *
 * **It delegates unless it is asked not to.** Off the flag this is the real
 * hook with the real starting state, so a build without this file walks exactly
 * what a gardener walks.
 *
 * What it does not stand in for is the flow itself. The reducer, the route
 * table and every screen are the real ones: this changes only where the flow is
 * standing when the shutter opens.
 *
 * **The import above names its own file, and every stand-in does.** It is the
 * one request in this app that carries an extension, because it is the one
 * request the resolver must not redirect back to the file making it. See
 * `namesItsOwnFile` in `metro.config.js` for why the rule is written against
 * the request rather than against the file that wrote it.
 */

/** Where the harness names the screen it wants. Device storage, as the others are. */
export const HARNESS_ONBOARDING_KEY = 'trellis.harness.onboarding.v1';

/** What sits between a route and the question index in the flag's value. */
const FLAG_SEPARATOR = ':';

/** How many parts a flag has when it names a question of step three. */
const FLAG_PARTS_WITH_QUESTION = 2;

/**
 * What sits between the flow and the screen, where the flag names a flow.
 *
 * A second separator rather than a third part of the first, because the two say
 * different kinds of thing: `another-space/Grow` is a screen of a named flow,
 * and `Question:2` is a screen with an index into it. A flag that names no flow
 * takes the one the screen asked for, which is setting up.
 */
const FLAG_FLOW_SEPARATOR = '/';

/** How many parts a flag has when it names a flow as well as a screen. */
const FLAG_PARTS_WITH_FLOW = 2;

/**
 * The place the seeded season was derived for, which is a real derived cell.
 *
 * The same Minneapolis garden every other harness fixture stands on, so a
 * photograph of step 1c shows a zone and two frost dates that were derived from
 * the ERA5-Land archive rather than typed here.
 */
const SEEDED_PLACE = { location: loadSeason().spaces[0].location, climate: loadSeason().climate };

/**
 * Which band table the seeded answers are picked from.
 *
 * The seeded garden's own country decides it, by the same rule the app reads
 * when it opens: Minneapolis is in the United States, so the app draws feet and
 * inches, and an answer stored as a metric band's id would not be in the table
 * the app looks it up in.
 *
 * **That is not a cosmetic mismatch and it is why this is derived rather than
 * written.** `bandById` falls back to the first band when it does not recognise
 * an id, which is the shallowest one, so a metric depth read against the
 * imperial table becomes a bed under four inches deep and every crop in the
 * catalogue struggles. The shortlist screen photographed its own empty state on
 * 2026-08-12, and the picture was of a defect in this file rather than in the
 * screen. Nothing here may name a unit system directly.
 */
const SEEDED_UNITS = defaultUnitPreferences(SEEDED_PLACE.location.country);

/**
 * Which band each dimension is answered with, as an index into its own table.
 *
 * Indices rather than ids, because the table is chosen above and an index is
 * what "the second band" means in either of them.
 *
 * **The bed those three indices draw is an imperial one**, because the table
 * they index is chosen by the seeded garden's own country and that garden is
 * in Minneapolis. The second length band is 3 ft to 6 ft, taken at its middle;
 * the first width band is open at the bottom and taken at its boundary; the
 * third depth band is 8 in to 12 in, taken at its middle. So the read-back
 * states a bed of 4.5 ft by 3 ft, 10 in of soil and 1.5 yd² of growing area
 * each, and it draws its shallow verdict rather than its deep-enough one.
 *
 * **That verdict is a fact about the catalogue rather than about these three
 * indices, and no other answer would change it.** `deepestRooting` reads every
 * curated record, the deepest of them wants 61 cm, and the deepest band either
 * table offers is 12 in. Until 18 August 2026 this caption claimed a metric
 * bed "deep enough for everything the shortlist offers", which was the bed the
 * prototype draws rather than the bed this fixture shows, and was a depth no
 * answer to the size questions can reach.
 */
const SEEDED_BANDS = { length: 1, width: 0, depth: 2 } as const;

/**
 * Everything a gardener would have said, up to the point of choosing crops.
 *
 * Two raised beds, open on one side and under open sky, facing south, for food,
 * with half an hour a week.
 */
const ANSWERED: OnboardingAnswers = {
  ...NO_ANSWERS,
  place: SEEDED_PLACE,
  exposure: 'outdoor',
  containerKind: 'raised_bed',
  count: 2,
  lengthBandId: lengthBands(SEEDED_UNITS.length)[SEEDED_BANDS.length]?.id ?? '',
  widthBandId: lengthBands(SEEDED_UNITS.length)[SEEDED_BANDS.width]?.id ?? '',
  depthBandId: depthBands(SEEDED_UNITS.length)[SEEDED_BANDS.depth]?.id ?? '',
  // The band that holds the seeded garden's own `sun_hours_estimate`, so the
  // photographed read-back states the figure the seeded space really carries.
  sunHours: '6h_to_8h',
  beside: 'one_side',
  above: 'open_sky',
  aspect: 'south',
  purpose: 'food',
  timeBudget: 'thirty_minutes',
};

/**
 * How many of the shortlist are already ticked when the shutter opens.
 *
 * Three, because both cards draw the flow that way: `scenario-onboarding.html`
 * shows step 7 with three of its four ticked and one not, and
 * `scenario-plant-list.html` heads its first group "Already ticked &middot; 3".
 * A picture with none ticked shows neither the chosen row nor that whole group,
 * so two surfaces would be photographs of a state no card draws.
 */
const SEEDED_PICKS = 3;

/**
 * Which crops those are, read off the shortlist rather than written here.
 *
 * The list is derived from the curated catalogue, so naming slugs would go
 * stale the moment a record lands that outranks one of them and the harness
 * would tick crops that are not on the list.
 *
 * @param answers - Everything answered before the shortlist.
 * @returns The slugs of the first few crops it offers.
 */
function pickedFrom(answers: OnboardingAnswers): readonly string[] {
  const shortlist = shortlistFrom(answers, SEEDED_UNITS, Object.values(CROP_CATALOGUE), TODAY);
  return (shortlist?.offered ?? []).slice(0, SEEDED_PICKS).map((row) => row.crop.slug);
}

/**
 * The day the seeded answers are picked against, which is the device's own.
 *
 * The shortlist narrows to what can still be sown, so which crops it offers is a
 * question about today as well as about the bed. Ticking three crops chosen
 * against any other day would photograph three ticks against four different
 * rows. Read through `clock.ts`, which is the app's one reader of the wall
 * clock, so this is the same instant the screen itself draws with.
 */
const TODAY = new Date(`${deviceDateOf(now())}T00:00:00.000Z`);

/** Which crops the shutter opens with ticked. */
const SEEDED_PICKED = pickedFrom(ANSWERED);

/**
 * Everything a gardener would have said by the last screen.
 *
 * **The routes are seeded off the picks rather than left empty**, because a
 * gardener holding three ticks holds one route answer per tick: the reducer
 * writes them the moment a crop is ticked, so an empty list beside three picks
 * is a state the flow cannot reach and the shortlist's own foot would be drawn
 * from it. They are built by the same `routesAfterPicks` the reducer calls,
 * against the same day the ticks were chosen against, so the recommendation in
 * the picture is the one the product really makes for that bed on that day.
 *
 * The judgement carries no soil reading, which is what setting up carries: the
 * forecast arrives with the garden, so there is none to read until the garden
 * exists and `judgementFrom` says so where the real flow builds one.
 *
 * **Whether there is a route question at all moves with the day**, as the ticks
 * themselves already do: measured over the 2027 Minneapolis year, the shortlist
 * offers something on 242 days and one of its crops carries a route question on
 * 227 of them, the fifteen exceptions running 16 to 30 August. So the shortlist
 * is photographed with its stepping-forward control on most of the year and with
 * the control that plants the garden inside that fortnight, which is what a
 * gardener really meets on each of those days. That is the same day-dependence
 * this fixture already has rather than a new one: the frozen reading beside it
 * says "starting in August" and ticks one crop, because August is when it was
 * taken.
 */
const SEEDED_ANSWERS: OnboardingAnswers = {
  ...ANSWERED,
  picks: SEEDED_PICKED,
  routes: routesAfterPicks({
    held: [],
    picks: SEEDED_PICKED,
    catalogue: Object.values(CROP_CATALOGUE),
    judgement:
      ANSWERED.place === null || ANSWERED.exposure === null
        ? null
        : {
            climate: ANSWERED.place.climate,
            exposure: ANSWERED.exposure,
            at: TODAY,
            soilTemperatureC: null,
          },
  }),
};

/** Whether this is a route the flow has, so a mistyped flag draws nothing odd. */
function isRoute(name: string | undefined): name is OnboardingRoute {
  return name !== undefined && (ONBOARDING_ROUTES as readonly string[]).includes(name);
}

/** Whether this is one of the two flows, for the same reason. */
function isFlowKind(name: string | undefined): name is FlowKind {
  return name !== undefined && (FLOW_KINDS as readonly string[]).includes(name);
}

/**
 * What the harness wrote, or null where it wrote nothing.
 *
 * `localStorage` and not `AsyncStorage`, because this is answered while the
 * first state is being built and an asynchronous read would draw the first
 * screen for a frame first.
 */
function flagRead(): string | null {
  try {
    return globalThis.localStorage.getItem(HARNESS_ONBOARDING_KEY);
  } catch {
    return null;
  }
}

/** Which question of step three a flag names, which is the first unless it says. */
function questionIn(parts: readonly string[]): number {
  const asked = parts.length === FLAG_PARTS_WITH_QUESTION ? Number(parts[1]) : 0;
  return Number.isNaN(asked) ? 0 : asked;
}

/** Which flow a flag names, and the rest of it. */
interface FlaggedFlow {
  readonly kind: FlowKind | null;
  readonly screen: string;
}

/**
 * The flow half of a flag and the screen half, split.
 *
 * @param flag - Whatever the harness wrote.
 * @returns The flow it named, or null, and the screen part.
 */
function flowIn(flag: string): FlaggedFlow {
  const parts = flag.split(FLAG_FLOW_SEPARATOR);
  const [named, rest] = parts;
  if (parts.length !== FLAG_PARTS_WITH_FLOW || !isFlowKind(named) || rest === undefined) {
    return { kind: null, screen: flag };
  }
  return { kind: named, screen: rest };
}

/** Which flow and which screen the harness asked for. */
interface Asked {
  readonly kind: FlowKind;
  readonly state: OnboardingState;
}

/**
 * Which screen of step three asks whether anything is already growing in it.
 *
 * Derived rather than written, because the number moves the day a question is
 * added or a container kind stops being asked one of the size questions, and a
 * number written here would quietly photograph the wrong screen instead of
 * failing.
 */
const GROWING_QUESTION_AT = questionsFor(
  ANSWERED.exposure ?? 'outdoor',
  ANSWERED.containerKind,
).findIndex((one) => one.id === 'alreadyGrowing');

/**
 * Which screen an overlay is drawn over, or null where the route is not one.
 *
 * Two of the routes are drawn over a screen rather than being one of their own,
 * which is what `onboarding-screen.tsx` reads `plantsOpen` and `growingOpen`
 * for: the escape route stands over the shortlist it was opened from, and the
 * list of what is already in the bed stands over question six.
 *
 * @param route - The screen the harness asked for.
 * @returns The screen it stands over, or null.
 */
function overlaidOn(route: OnboardingRoute): OnboardingRoute | null {
  if (route === OVERLAY_ROUTE) return 'Shortlist';
  return route === GROWING_ROUTE ? 'Question' : null;
}

/**
 * Which question of step three the flow is standing on.
 *
 * @param route - The screen the harness asked for.
 * @param question - What the flag named, where it named one.
 * @returns The index into the questions this bed is asked.
 */
function questionUnder(route: OnboardingRoute, question: number): number {
  return route === GROWING_ROUTE ? GROWING_QUESTION_AT : question;
}

/**
 * The answers the flow is holding when it opens on that screen.
 *
 * The list of what is already growing is behind one answer, so a flow standing
 * on it has given that answer. Nothing is named on it yet, which is the state a
 * gardener meets it in.
 *
 * @param route - The screen the harness asked for.
 * @returns The answers.
 */
function answersOn(route: OnboardingRoute): OnboardingAnswers {
  return route === GROWING_ROUTE ? { ...SEEDED_ANSWERS, alreadyGrowing: 'yes' } : SEEDED_ANSWERS;
}

/**
 * The flow, standing on one named screen with everything before it answered.
 *
 * @param options - Whatever the screen asked the real hook for.
 * @param kind - Which flow to walk.
 * @param route - The screen to stand on.
 * @param question - Which question of step three, where the screen is one.
 * @returns The state.
 */
function standingOn(
  options: FlowOptions,
  kind: FlowKind,
  route: OnboardingRoute,
  question: number,
): OnboardingState {
  return {
    ...startFor(kind, options.carried),
    cursor: { route: overlaidOn(route) ?? route, question: questionUnder(route, question) },
    answers: answersOn(route),
    plantsOpen: route === OVERLAY_ROUTE,
    growingOpen: route === GROWING_ROUTE,
  };
}

/**
 * The screen the harness asked for, or null where it asked for none.
 *
 * @param options - Whatever the screen asked the real hook for.
 * @returns The flow and the state to open it on, or null.
 */
function askedFor(options: FlowOptions): Asked | null {
  const flag = flagRead();
  if (flag === null) return null;
  const { kind, screen } = flowIn(flag);
  const parts = screen.split(FLAG_SEPARATOR);
  const [name] = parts;
  if (!isRoute(name)) return null;
  const asked = kind ?? options.kind;
  return { kind: asked, state: standingOn(options, asked, name, questionIn(parts)) };
}

/**
 * The flow, opened where the harness asked for.
 *
 * **The flag can name the flow as well as the screen**, because the same route
 * drawn under setting up and under adding a space differs in its step count and
 * in one line of prose, and both are surfaces a reviewer has to be able to see.
 * Only the screen that pushes the second flow can reach it in the product, and
 * that screen is behind a garden the browser has not got. A flag that names no
 * flow takes whichever one the calling screen asked for.
 *
 * @param options - Whatever the screen asked the real hook for.
 * @returns The real handle.
 */
export function useOnboarding(options: FlowOptions): OnboardingHandle {
  const asked = askedFor(options);
  return useRealOnboarding(
    asked === null ? options : { ...options, kind: asked.kind, start: asked.state },
  );
}

export type { OnboardingHandle };
