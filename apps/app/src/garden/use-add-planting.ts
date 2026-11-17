import type { CropRecord } from '@trellis/crop-schema/pure';
import type {
  CalendarDay,
  ClimateCell,
  Container,
  GardenSpace,
  TimeInvestment,
  UnitPreferences,
} from '@trellis/domain';
import { useState } from 'react';

import { dayStartOf, deviceDateOf } from '../model/calendar';
import { refusesPick } from '../entitlement/caps';
import { CROP_CATALOGUE } from '../generated/crop-catalogue';
import { stepBack, useCounting, type CountAsk } from './use-counting';
import {
  togglePick,
  withPick,
  type HowFarAlong,
  type StartingAnswer,
} from '../model/onboarding-answers';
import { refusesGrowAnyway, type GrowOutcome, type GrowRequest } from './shortlist/grow-anyway';
import { COULD_NOT_FINISH } from './setup/onboarding-copy';
import {
  EACH_ONE_IS_FULL,
  FULL_ON_THE_ROW,
  MORE_THAN_ONE_CONTAINER_FITS,
  nowhereToPutAnyLine,
  plantsAddedLine,
  roomOnTheRowLine,
  whereShouldIPutLine,
} from './copy';
import {
  alongChosen,
  routeChosen,
  routeAsk,
  routesAfterPicks,
  type RouteJudgement,
  type RouteAsk,
  type StartingChoice,
} from './setup/starting-route';
import { whereChoicesFor, type WhereChoice } from './where';
import { forecastFor } from '../season/season-for';
import type { Shortlist } from './shortlist/shortlist';
import type { WritePhase } from './setup/use-onboarding';
import { useClock } from '../device/use-clock';
import { useSeasonStore } from '../store/season';
import {
  countsFor,
  fullRowsIn,
  namesOf,
  noPickHasRoom,
  plantingsFor,
  roomForPicks,
  shortlistForSpace,
  unplacedIn,
  type ChosenPlants,
  type CropRoom,
  type UnplacedPick,
} from './add-planting';
import { keptUnderCover, type AddAgain } from './already-growing';
import { containerStoodIn } from './naming';
import { readAccountNames, readAccountIds, rememberSpace } from './sync/account-id-store';
import { readOwnSpaces } from './read-own-spaces';
import { postPlanting } from './writes/post-planting';
import { publishPlantings } from './writes/publish-planting';

function roomNotes(
  rooms: ReadonlyMap<string, CropRoom>,
  fullRows: readonly string[],
): {
  readonly room: ReadonlyMap<string, string>;
  readonly noRoom: boolean;
} {
  const noRoom = rooms.size > 0 && [...rooms.values()].every((room) => room.count === 0);
  const lines = [...rooms].map(([slug, room]): [string, string] => [
    slug,
    roomOnTheRowLine(room.count, room.basis),
  ]);
  const fullLines = fullRows.map((slug): [string, string] => [slug, FULL_ON_THE_ROW]);
  return { room: new Map([...(noRoom ? [] : lines), ...fullLines]), noRoom };
}

function pickedCrops(shortlist: Shortlist, picks: readonly string[]): readonly CropRecord[] {
  const rows = [...shortlist.offered, ...shortlist.fits, ...shortlist.struggles];
  return picks.flatMap((slug) =>
    rows.filter((row) => row.crop.slug === slug).map((row) => row.crop),
  );
}

function addedLine(space: GardenSpace, chosen: ChosenPlants): string {
  const names = chosen.plantings.map(
    (planting) => chosen.crops.get(planting.crop_slug)?.common_name ?? '',
  );
  const containers = chosen.plantings.map(
    (planting) => containerStoodIn(space, planting.container_id) ?? '',
  );
  return plantsAddedLine(names, [...new Set(containers)]);
}

function answerAt(
  routes: readonly StartingAnswer[],
  asking: number | null,
): StartingAnswer | undefined {
  return asking === null ? undefined : routes[asking];
}

interface WhereAskInput {
  readonly picks: readonly string[];
  readonly full: boolean;
  readonly offered: readonly WhereChoice[];
  readonly chosen: WhereChoice | undefined;
  readonly choose: (containerId: string) => void;
  readonly back: () => void;
}

function whereAskFor(input: WhereAskInput): WhereAsk {
  const { picks, full, offered, chosen, choose, back } = input;
  return {
    question: whereShouldIPutLine(picks.length),
    body: full ? EACH_ONE_IS_FULL : MORE_THAN_ONE_CONTAINER_FITS,
    full,
    choices: offered,
    chosenId: chosen?.containerId ?? '',
    choose,
    back,
  };
}

interface PlacementInput {
  readonly space: GardenSpace;
  readonly container: Container | null;
  readonly picks: readonly string[];
  readonly shortlist: Shortlist;
  readonly units: UnitPreferences;
  readonly whereOpen: boolean;
  readonly whereId: string | null;
}

interface Placement {
  readonly wheres: readonly WhereChoice[];
  readonly full: boolean;
  readonly askingWhere: boolean;
  readonly offered: readonly WhereChoice[];
  readonly chosenWhere: WhereChoice | undefined;
  readonly placedIn: Container | null;
}

function placedInFor(input: PlacementInput, askingWhere: boolean, chosen: WhereChoice | undefined) {
  const { space, container } = input;
  if (container !== null) return container;
  if (!askingWhere) return null;
  return space.containers.find((one) => one.id === chosen?.containerId) ?? null;
}

function isFull(input: PlacementInput): boolean {
  const { space, container, picks, shortlist } = input;
  return container === null && noPickHasRoom(picks, unplacedIn(space, picks, shortlist));
}

function wheresFor(input: PlacementInput): readonly WhereChoice[] {
  const { space, container, picks, shortlist, units } = input;
  return container === null ? whereChoicesFor(space, pickedCrops(shortlist, picks), units) : [];
}

type AfterFinish = 'where' | 'count' | 'plant';

function nextAfterFinish(input: {
  readonly wheresToAsk: boolean;
  readonly whereOpen: boolean;
  readonly counting: boolean;
}): AfterFinish {
  if (input.wheresToAsk && !input.whereOpen) return 'where';
  return input.counting ? 'count' : 'plant';
}

function containersIn(space: GardenSpace, container: Container | null): readonly Container[] {
  return container === null ? space.containers : [container];
}

interface PlacedPicks {
  readonly space: GardenSpace;
  readonly picks: readonly string[];
  readonly shortlist: Shortlist;
  readonly placedIn: Container | null;
}

function roomNotesFor({
  space,
  picks,
  shortlist,
  placedIn,
}: PlacedPicks): ReturnType<typeof roomNotes> {
  return roomNotes(
    roomForPicks({ space, picks, shortlist, container: placedIn }),
    placedIn === null ? fullRowsIn(space, shortlist) : [],
  );
}

function cannotPlaceFor(input: PlacedPicks & { readonly full: boolean }): readonly UnplacedPick[] {
  const { space, picks, shortlist, placedIn, full } = input;
  return full ? [] : unplacedIn(space, picks, shortlist, placedIn);
}

function isAskingWhere(input: {
  readonly askingWhere: boolean;
  readonly stepping: boolean;
  readonly full: boolean;
  readonly chosen: WhereChoice | undefined;
}): boolean {
  return input.askingWhere && !input.stepping && (input.full || input.chosen !== undefined);
}

function chosenAmong(
  offered: readonly WhereChoice[],
  whereId: string | null,
): WhereChoice | undefined {
  return offered.find((choice) => choice.containerId === whereId) ?? offered[0];
}

function placementFor(input: PlacementInput): Placement {
  const wheres = wheresFor(input);
  const full = isFull(input);
  const askingWhere = input.whereOpen && (full || wheres.length > 0);
  const offered = full ? [] : wheres;
  const chosenWhere = chosenAmong(offered, input.whereId);
  const placedIn = placedInFor(input, askingWhere, chosenWhere);
  return { wheres, full, askingWhere, offered, chosenWhere, placedIn };
}

async function publishChosen(
  space: GardenSpace,
  cellKey: string,
  chosen: ChosenPlants,
): Promise<void> {
  await publishPlantings(
    {
      readAccountIds,
      readAccountNames,
      readSpaces: readOwnSpaces,
      addPlanting: postPlanting,
      remember: rememberSpace,
    },
    { space, cellKey, plantings: chosen.plantings, crops: chosen.crops },
  );
}

export interface AddPlantingHandle {
  readonly shortlist: Shortlist;
  readonly picks: readonly string[];
  readonly cannotPlace: readonly UnplacedPick[];
  readonly room: ReadonlyMap<string, string>;
  readonly noRoom: boolean;
  readonly plantsOpen: boolean;
  readonly where: WhereAsk | null;
  readonly count: CountAsk | null;
  readonly phase: WritePhase;
  readonly today: CalendarDay;
  readonly toggle: (slug: string) => void;
  readonly grow: (asked: GrowRequest) => GrowOutcome;
  readonly openPlants: (open: boolean) => void;
  readonly routeAsked: RouteAsk | null;
  readonly chooseRoute: (route: StartingChoice) => void;
  readonly chooseAlong: (along: HowFarAlong) => void;
  readonly confirmRoute: () => void;
  readonly addsNames: readonly string[] | null;
  readonly backFromRoute: (() => void) | null;
  readonly finish: () => void;
  readonly failureGone: () => void;
}

export interface WhereAsk {
  readonly question: string;
  readonly body: string;
  readonly full: boolean;
  readonly choices: readonly WhereChoice[];
  readonly chosenId: string;
  readonly choose: (containerId: string) => void;
  readonly back: () => void;
}

export interface AddPlantingOptions {
  readonly space: GardenSpace;
  readonly container: Container | null;
  readonly climate: ClimateCell;
  readonly timeInvestment: TimeInvestment;
  readonly units: UnitPreferences;
  readonly roomLeft: number | null;
  readonly soilTemperatureC: number | null;
  readonly again?: AddAgain | undefined;
  readonly onFinished: (plantingId: string, added: string) => void;
}

function addsNamesAt(
  asking: number | null,
  asked: number,
  picks: readonly string[],
): readonly string[] | null {
  if (asking === null || asking + 1 < asked) return null;
  return picks.map((slug) => CROP_CATALOGUE[slug]?.common_name ?? slug);
}

const CATALOGUE: readonly CropRecord[] = Object.values(CROP_CATALOGUE);

const FALLBACK_ROUTE: StartingAnswer['route'] = 'bought_plants';

function answersForAddAgain(
  again: AddAgain | undefined,
  judgement: RouteJudgement,
): readonly StartingAnswer[] {
  if (again === undefined) return [];
  const [fresh] = routesAfterPicks({
    current: [],
    picks: [again.cropSlug],
    catalogue: CATALOGUE,
    judgement,
  });
  return [{ slug: again.cropSlug, route: fresh?.route ?? FALLBACK_ROUTE, along: again.along }];
}

function judgementOf(options: AddPlantingOptions, today: CalendarDay): RouteJudgement {
  return {
    climate: options.climate,
    place: options.space,
    containers: containersIn(options.space, options.container),
    at: dayStartOf(today),
    soilTemperatureC: options.soilTemperatureC,
  };
}

function picksForAddAgain(again: AddAgain | undefined): readonly string[] {
  return again === undefined ? [] : [again.cropSlug];
}

export function useAddPlanting(options: AddPlantingOptions): AddPlantingHandle {
  const { space, container, climate, timeInvestment, units, roomLeft, onFinished } = options;
  const clock = useClock();
  const today = deviceDateOf(clock);
  const judgement = judgementOf(options, today);
  const [picks, setPicks] = useState(() => picksForAddAgain(options.again));
  const [plantsOpen, setPlantsOpen] = useState(false);
  const [phase, setPhase] = useState<WritePhase>({ kind: 'asking' });
  const [routes, setRoutes] = useState<readonly StartingAnswer[]>(() =>
    answersForAddAgain(options.again, judgement),
  );
  const [asking, setAsking] = useState<number | null>(null);
  const [whereOpen, setWhereOpen] = useState(false);
  const [whereId, setWhereId] = useState<string | null>(null);
  const store = useSeasonStore();
  const shortlist = shortlistForSpace({
    space,
    container,
    catalogue: CATALOGUE,
    climate,
    timeInvestment,
    units,
    today: dayStartOf(today),
  });
  const { wheres, full, askingWhere, offered, chosenWhere, placedIn } = placementFor({
    space,
    container,
    picks,
    shortlist,
    units,
    whereOpen,
    whereId,
  });
  const counting = useCounting({
    space,
    toCount: countsFor({ space, picks, shortlist, container: placedIn }),
    lastIsPlanting: routes.length === 0,
    onDone: (counted) => {
      afterCounts(counted);
    },
  });

  const saveChosenPlantings = async (
    settled: readonly StartingAnswer[],
    counted: ReadonlyMap<string, number>,
  ): Promise<void> => {
    counting.leave();
    const planned = plantingsFor({
      space,
      container: placedIn,
      picks,
      shortlist,
      today,
      routes: settled,
      counts: counted,
    });
    const chosen = { ...planned, plantings: keptUnderCover(planned.plantings, options.again) };
    if (chosen.plantings.length === 0) {
      setPhase({ kind: 'failed', message: nowhereToPutAnyLine(namesOf(chosen.unplaced)) });
      return;
    }
    setPhase({ kind: 'working' });
    try {
      const forecast = await forecastFor(space.location, clock);
      store.addPlanting({ spaceId: space.id, ...chosen, forecast, today });
      const first = chosen.plantings[0];
      if (first !== undefined) onFinished(first.id, addedLine(space, chosen));
    } catch {
      setPhase({ kind: 'failed', message: COULD_NOT_FINISH });
      return;
    }
    await publishChosen(space, climate.cell_key, chosen);
  };

  const added = (next: readonly string[]): void => {
    setPicks(next);
    counting.forget();
    setPhase({ kind: 'asking' });
    setRoutes(routesAfterPicks({ current: routes, picks: next, catalogue: CATALOGUE, judgement }));
  };

  const afterCounts = (counted: ReadonlyMap<string, number>): void => {
    if (routes.length > 0) setAsking(0);
    else void saveChosenPlantings(routes, counted);
  };

  const askedNow = (): RouteAsk | null => {
    const answer = answerAt(routes, asking);
    return answer === undefined ? null : routeAsk(answer, CATALOGUE, judgement);
  };

  const advance = (settled: readonly StartingAnswer[]): void => {
    if (asking === null) return;
    if (asking + 1 < settled.length) setAsking(asking + 1);
    else {
      setAsking(null);
      void saveChosenPlantings(settled, counting.counts);
    }
  };

  const choose = (route: StartingChoice): void => {
    const answer = answerAt(routes, asking);
    if (answer === undefined) return;
    setRoutes(routeChosen(routes, answer.slug, route));
  };

  return {
    shortlist,
    picks,
    ...roomNotesFor({ space, picks, shortlist, placedIn }),
    cannotPlace: cannotPlaceFor({ space, picks, shortlist, placedIn, full }),
    plantsOpen,
    where: isAskingWhere({
      askingWhere,
      stepping: asking !== null || counting.open,
      full,
      chosen: chosenWhere,
    })
      ? whereAskFor({
          picks,
          full,
          offered,
          chosen: chosenWhere,
          choose: (containerId) => {
            setWhereId(containerId);
            counting.forget();
          },
          back: () => {
            setWhereOpen(false);
          },
        })
      : null,
    count: counting.ask,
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
      return 'picked';
    },
    openPlants: setPlantsOpen,
    routeAsked: askedNow(),
    chooseRoute: choose,
    chooseAlong: (along) => {
      const answer = answerAt(routes, asking);
      if (answer === undefined) return;
      setRoutes(alongChosen(routes, answer.slug, along));
    },
    addsNames: addsNamesAt(asking, routes.length, picks),
    confirmRoute: () => {
      advance(routes);
    },
    backFromRoute:
      asking === null
        ? null
        : () => {
            setAsking(stepBack(asking));
          },
    finish: () => {
      const next = nextAfterFinish({
        wheresToAsk: full || wheres.length > 0,
        whereOpen,
        counting: counting.toAsk,
      });
      if (next === 'where') setWhereOpen(true);
      else if (next === 'count') counting.start();
      else afterCounts(counting.counts);
    },
    failureGone: () => {
      setPhase((current) => (current.kind === 'failed' ? { kind: 'asking' } : current));
    },
  };
}
