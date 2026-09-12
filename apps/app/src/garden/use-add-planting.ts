import type { CropRecord } from '@trellis/crop-schema/pure';
import type {
  ClimateCell,
  Container,
  GardenSpace,
  TimeInvestment,
  UnitPreferences,
} from '@trellis/domain';
import type { StartingRoute } from '@trellis/task-engine';
import { useState } from 'react';

import { dayStartOf, deviceDateOf } from '../day/calendar';
import { refusesPick } from '../entitlement/caps';
import { CROP_CATALOGUE } from '../generated/crop-catalogue';
import { togglePick, withPick, type StartingAnswer } from '../onboarding/answers';
import { refusesGrowAnyway, type GrowOutcome, type GrowRequest } from '../onboarding/grow-anyway';
import { COULD_NOT_FINISH } from '../onboarding/copy';
import { nowhereToPutAnyLine, roomOnTheRowLine } from './copy';
import {
  routeChosen,
  routeAsk,
  routesAfterPicks,
  routesToAsk,
  type RouteJudgement,
  type RouteAsk,
} from '../onboarding/route';
import { forecastFor } from '../onboarding/season-for';
import type { Shortlist } from '../onboarding/shortlist';
import type { Phase } from '../onboarding/use-onboarding';
import { useClock } from '../use-clock';
import { useSeasonStore } from '../use-season';
import {
  namesOf,
  plantingsFor,
  roomForPicks,
  shortlistForSpace,
  unplacedIn,
  type UnplacedPick,
} from './add-planting';
import { readAccountNames, readIdentities, rememberSpace } from './identity-store';
import { postPlanting, readOwnSpaces } from './post-planting';
import { publishPlantings } from './publish-planting';

/**
 * The flow that puts one plant in a space the gardener already has.
 *
 * The edge, in the shape every other boundary in this app keeps: the rules are
 * `garden/add-planting.ts` and `garden/publish-planting.ts`, which are pure, and
 * the things that reach outside the app are here. Seven of the eight questions
 * adding a space asks are already answered by the space itself, so no location
 * is read and no town is looked up: what is left is a forecast, the store, and
 * the write that puts the plants in the database.
 *
 * **The device first and the database after, which is onboarding's own order.**
 * The gardener sees the plant in their bed whatever the network is doing, and
 * the write that follows cannot fail the flow and says nothing. What it needs to
 * address a plant is what the database calls this space and its containers, and
 * that is read rather than worked out; see `garden/identities.ts`.
 *
 * One question means one state and no cursor. `scenario-add-planting.html` says
 * so as a rule rather than as a simplification: "One question makes no promise
 * to keep, and a bar reading 1 of 1 is a progress bar that has never not been
 * full." So there is no reducer, no step table and no way back through the flow;
 * the way out is the app bar the screen is pushed under.
 */

/** Everything the screen reads, and every handler it calls. */
export interface AddPlantingHandle {
  /** The narrowing, computed for this bed on this day. */
  readonly shortlist: Shortlist;
  /** What the gardener has added, in the order they added them. */
  readonly picks: readonly string[];
  /**
   * The crops this bed has nowhere to put, in the order they were added.
   *
   * Read while the gardener is still choosing rather than after they press, so
   * the control and the card above it are true before the act. A crop can only
   * get here through the escape route behind the shortlist, which is the one
   * door that draws a crop no container in this bed suits and offers to grow it
   * anyway.
   */
  readonly cannotPlace: readonly UnplacedPick[];
  /**
   * How much room the container has for each crop, keyed on slug, as a row says it.
   *
   * The captain's last ask of 11 September 2026: "we need a way for them to add
   * it to a container, and know how many they can plant based on the container
   * restrictions and the plant guide." A finished sentence rather than a figure,
   * because a bare number says how many and never why, and which of the two
   * facts decided it is the half a gardener cannot work out for themselves; see
   * `CAPACITY_BASES` in `packages/task-engine/src/capacity.ts`.
   *
   * Every row the space can place carries one, whether or not the crop is on
   * the list already, and the figure a row states before it is added is the
   * figure it states after, because the crop is counted into its own share
   * either way. A crop the space has nowhere to put carries none, which is
   * `cannotPlace`'s own answer.
   */
  readonly room: ReadonlyMap<string, string>;
  /** Whether the escape route behind the shortlist is open. */
  readonly plantsOpen: boolean;
  /** What the flow is doing, which is what the control at its foot draws. */
  readonly phase: Phase;
  /** The day the phone thinks it is, as its own calendar states it. */
  readonly today: string;
  /** Adds or removes one crop, unless the plan has no room for another. */
  readonly toggle: (slug: string) => void;
  /**
   * Says yes to a crop off the catalogue, and answers what the press did.
   *
   * One act at every status the catalogue draws, the same as setting up; see
   * `PlantCard` in `screens/onboarding/crops.tsx`. The crop and its struggle
   * rather than the slug, because two of the struggles cannot be overruled at
   * all. `onboarding/grow-anyway.ts` holds that rule and the shape for both
   * flows, so setting a garden up and adding to one later refuse the same
   * press.
   */
  readonly grow: (asked: GrowRequest) => GrowOutcome;
  /** Opens or closes the screen behind the escape route. */
  readonly openPlants: (open: boolean) => void;
  /**
   * The route question on screen, or null while the shortlist is.
   *
   * Null also where the crop being asked about has no curated record at all,
   * which the screen draws as the ruled card rather than as nothing; that is the
   * same rule every pushed screen in this app keeps. See `missing-answer.ts`.
   */
  readonly routeAsked: RouteAsk | null;
  /** Records how the crop on screen is started, and moves to the next question. */
  readonly chooseRoute: (route: StartingRoute) => void;
  /** The way back off a route question, or null where the shortlist is on screen. */
  readonly backFromRoute: (() => void) | null;
  /** Writes the plants and rebuilds the plan around them. */
  readonly finish: () => void;
  /**
   * Drops the failure this flow is holding, once the message saying it has gone.
   *
   * A message is gone for good once it leaves and is keyed on its own words, so
   * a caller keeping a failure in state of its own clears that state here rather
   * than in each handler before the next attempt; `onGone` in `ui/statements.tsx`
   * is where that rule is argued for. This flow keeps one, and what it costs to
   * keep a spent one is not a card nobody can see: a failed phase outranks the
   * bed's own sentence about the crops it has nowhere to put, so leaving it
   * standing after the message had gone would leave a shut control, or fewer
   * plants than the gardener added, explained by nothing at all.
   */
  readonly failureGone: () => void;
}

/** What the flow is opened with. */
export interface AddPlantingOptions {
  /** The space the plants are going into. */
  readonly space: GardenSpace;
  /**
   * The container they are going into, or null where the flow chooses.
   *
   * Null is the bed's own control, which is what this flow has always done:
   * every crop is put in whichever container in the bed suits it best. A
   * container is one container's own screen, where the question the gardener is
   * being asked is which crops go in *this* one, so it narrows the list as well
   * as taking the write: a bed too shallow for a crop is one thing, and the one
   * container the gardener is standing in front of being too shallow is another,
   * and recommending a crop the write is about to refuse would be the product
   * arguing with itself.
   */
  readonly container: Container | null;
  /** The cell the season was planned against, after the terrain guard. */
  readonly climate: ClimateCell;
  /** What the gardener said they would give, which sets the list's length. */
  readonly timeInvestment: TimeInvestment;
  /** The gardener's own units, which every figure in a reason is written in. */
  readonly units: UnitPreferences;
  /** How many more plantings the plan holds, or null where it sets no ceiling. */
  readonly roomLeft: number | null;
  /**
   * Today's soil reading off the season's own forecast, or null where it has none.
   *
   * The third thing the route recommendation reads, beside the crop record and
   * the guarded cell. Null is nobody having measured rather than cold ground, so
   * the sentence about the soil is withheld rather than written as a warning;
   * see `soilSentence` in `onboarding/route.ts`. Open-Meteo serves this field as
   * null whenever it likes and a forecast reaches seven days, so a plan that
   * reaches past the recording is a plan with no reading on most of its days.
   */
  readonly soilTemperatureC: number | null;
  /** What landing back on the space does. */
  readonly onFinished: () => void;
}

/** Every curated crop, which is what the narrowing is computed from. */
const CATALOGUE: readonly CropRecord[] = Object.values(CROP_CATALOGUE);

/**
 * The flow.
 *
 * @param options - The space, its cell, the week, the units, the room and the way out.
 * @returns Everything the screen reads and every handler it calls.
 */
export function useAddPlanting(options: AddPlantingOptions): AddPlantingHandle {
  const { space, container, climate, timeInvestment, units, roomLeft, onFinished } = options;
  const [picks, setPicks] = useState<readonly string[]>([]);
  const [plantsOpen, setPlantsOpen] = useState(false);
  const [phase, setPhase] = useState<Phase>({ kind: 'asking' });
  const [routes, setRoutes] = useState<readonly StartingAnswer[]>([]);
  const [asking, setAsking] = useState<number | null>(null);
  const clock = useClock();
  const store = useSeasonStore();
  const today = deviceDateOf(clock);
  const shortlist = shortlistForSpace({
    space,
    container,
    catalogue: CATALOGUE,
    climate,
    timeInvestment,
    units,
    today: dayStartOf(today),
  });
  // The three things a recommendation reads, gathered in one place so the
  // question the gardener is asked and the answer written onto the planting are
  // built from the same reading. The bed already answered where it is and what
  // is over it, so nothing here is asked twice.
  //
  // The day rather than the instant, which is the same frame the shortlist above
  // is asked in and the frame every window bound in the engine sits on.
  // `startingRoutesFor` asks whether each way of starting the crop has shut, and
  // a raw device instant compared against a window placed at a UTC midnight
  // calls the whole of the gardener's own closing day gone from the evening
  // onward west of UTC.
  const judgement: RouteJudgement = {
    climate,
    exposure: space.exposure,
    at: dayStartOf(today),
    soilTemperatureC: options.soilTemperatureC,
  };

  /**
   * Writes the plants to the device and rebuilds the plan around them.
   *
   * A fresh forecast rather than the one the season already holds, for the
   * reason adding a space fetches one: a plan rebuilt from today has to be
   * rebuilt against the weather from today. The store is what rebuilds, so it
   * reads whatever season React is actually holding rather than the one this
   * render was drawn with.
   *
   * A crop no container in this space could hold is left out by `plantingsFor`
   * and named on the way, so nothing at all to plant is the one refusal this
   * screen can reach without the network. The two say different sentences,
   * because they are different facts: one is the bed in front of the gardener
   * and the other is a request that did not get an answer. Until 11 September
   * 2026 both said the network's, so a gardener whose bed could hold none of
   * what they ticked was told to try again when they had signal.
   *
   * A container the gardener chose leaves nothing out at all, so this flow
   * cannot reach that refusal from a container's own screen: they said where
   * the plant goes and then chose the crop off a list narrowed to that one
   * container, and the product suggests rather than gates. `placePicks` is
   * where that is argued for.
   *
   * The database write is last and is outside the guard above, so a failure
   * there cannot set a phase on a screen the gardener has already left.
   *
   * The settled routes are handed in rather than read off the state, because
   * this runs from the press that answered the last of them and that answer is
   * not in React's own copy yet. It is the same reason `setCount` on the season
   * store is handed a function rather than a total.
   *
   * @param settled - How the gardener said each crop is started.
   */
  const plant = async (settled: readonly StartingAnswer[]): Promise<void> => {
    const chosen = plantingsFor({
      space,
      container,
      picks,
      shortlist,
      today,
      routes: settled,
    });
    if (chosen.plantings.length === 0) {
      // Nothing here touched the network, so nothing here may ask the gardener
      // about their signal. The control is shut at this count, so the only way
      // to arrive is a caller reaching `finish` around it, and the sentence is
      // the same one the card over that shut control already carries.
      setPhase({ kind: 'failed', message: nowhereToPutAnyLine(namesOf(chosen.unplaced)) });
      return;
    }
    setPhase({ kind: 'working' });
    try {
      const forecast = await forecastFor(space.location, clock);
      store.addPlanting({ spaceId: space.id, ...chosen, forecast, today });
      onFinished();
    } catch {
      setPhase({ kind: 'failed', message: COULD_NOT_FINISH });
      return;
    }
    // After the device holds them, and never before. Nothing is said about a
    // write that did not happen, because the plants are in the gardener's own
    // garden either way and there is nothing they could do about the rest.
    await publishPlantings(
      {
        readIdentities,
        readAccountNames,
        readSpaces: readOwnSpaces,
        addPlanting: postPlanting,
        remember: rememberSpace,
      },
      {
        space,
        cellKey: climate.cell_key,
        plantings: chosen.plantings,
        crops: chosen.crops,
      },
    );
  };

  /**
   * Whichever crops are on the list afterwards, with any stale failure cleared.
   *
   * The routes are settled here rather than when the question is reached, so a
   * crop removed and added again keeps the answer the gardener already gave and
   * a crop with one plannable route is never asked about at all.
   *
   * @param next - What is on the list now.
   */
  const added = (next: readonly string[]): void => {
    setPicks(next);
    setPhase({ kind: 'asking' });
    setRoutes(routesAfterPicks({ held: routes, picks: next, catalogue: CATALOGUE, judgement }));
  };

  /** The route question on screen, or null while the shortlist is. */
  const askedNow = (): RouteAsk | null => {
    if (asking === null) return null;
    const answer = routesToAsk(routes)[asking];
    return answer === undefined ? null : routeAsk(answer, CATALOGUE, judgement);
  };

  /**
   * Records how one crop is started, then asks about the next or writes them.
   *
   * @param route - What the gardener pressed.
   */
  const choose = (route: StartingRoute): void => {
    if (asking === null) return;
    const asked = routesToAsk(routes);
    const answer = asked[asking];
    if (answer === undefined) return;
    const next = routeChosen(routes, answer.slug, route);
    setRoutes(next);
    if (asking + 1 < asked.length) setAsking(asking + 1);
    else {
      setAsking(null);
      void plant(next);
    }
  };

  return {
    shortlist,
    picks,
    room: new Map(
      [...roomForPicks({ space, picks, shortlist, container })].map(([slug, held]) => [
        slug,
        roomOnTheRowLine(held.count, held.basis),
      ]),
    ),
    cannotPlace: unplacedIn(space, picks, shortlist, container),
    plantsOpen,
    phase,
    today,
    toggle: (slug) => {
      if (refusesPick(picks, slug, roomLeft)) return;
      added(togglePick(picks, slug));
    },
    grow: (asked) => {
      if (refusesGrowAnyway(asked.struggle)) return 'no_route';
      const slug = asked.crop.slug;
      if (refusesPick(picks, slug, roomLeft)) return 'no_room';
      added(withPick(picks, slug));
      setPlantsOpen(false);
      return 'picked';
    },
    openPlants: setPlantsOpen,
    routeAsked: askedNow(),
    chooseRoute: choose,
    backFromRoute:
      asking === null
        ? null
        : () => {
            setAsking(asking > 0 ? asking - 1 : null);
          },
    finish: () => {
      // A crop the product could plan more than one way is the gardener's call,
      // so the shortlist's own control steps to the first of those questions
      // rather than writing the plants. A garden of radishes and lettuce has
      // none and finishes exactly as it did before.
      if (routesToAsk(routes).length > 0) setAsking(0);
      else void plant(routes);
    },
    failureGone: () => {
      // Only a failure, and read from whatever React is holding rather than from
      // the render this was drawn in: a message leaves after its own departure
      // animation, by which time the gardener may have pressed again and the
      // flow may be working, and clearing that would put the control back at
      // rest in the middle of its own act. It is the rule every store in this
      // app keeps about a setter.
      setPhase((held) => (held.kind === 'failed' ? { kind: 'asking' } : held));
    },
  };
}
