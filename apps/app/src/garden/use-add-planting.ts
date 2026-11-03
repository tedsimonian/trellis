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
import { togglePick, withPick, type HowFarAlong, type StartingAnswer } from '../model/answers';
import { refusesGrowAnyway, type GrowOutcome, type GrowRequest } from './grow-anyway';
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
  ALREADY_GROWING,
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
import type { Shortlist } from './shortlist';
import type { Phase } from './setup/use-onboarding';
import { useClock } from '../device/use-clock';
import { useSeasonStore } from '../store/season';
import {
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
import { containerStoodIn } from './naming';
import { readAccountNames, readIdentities, rememberSpace } from './identity-store';
import { postPlanting, readOwnSpaces } from './writes/post-planting';
import { publishPlantings } from './writes/publish-planting';

function roomNotes(
  rooms: ReadonlyMap<string, CropRoom>,
  fullRows: readonly string[],
): {
  readonly room: ReadonlyMap<string, string>;
  readonly noRoom: boolean;
} {
  const noRoom = rooms.size > 0 && [...rooms.values()].every((held) => held.count === 0);
  const lines = [...rooms].map(([slug, held]): [string, string] => [
    slug,
    roomOnTheRowLine(held.count, held.basis),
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

export interface AddPlantingHandle {
  readonly shortlist: Shortlist;
  readonly picks: readonly string[];
  readonly cannotPlace: readonly UnplacedPick[];
  readonly room: ReadonlyMap<string, string>;
  readonly noRoom: boolean;
  readonly plantsOpen: boolean;
  readonly where: WhereAsk | null;
  readonly phase: Phase;
  readonly today: CalendarDay;
  readonly toggle: (slug: string) => void;
  readonly grow: (asked: GrowRequest) => GrowOutcome;
  readonly openPlants: (open: boolean) => void;
  readonly routeAsked: RouteAsk | null;
  readonly chooseRoute: (route: StartingChoice) => void;
  readonly chooseAlong: (along: HowFarAlong) => void;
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
  // Open-Meteo may serve soil temperature as null on any hour.
  readonly soilTemperatureC: number | null;
  readonly onFinished: (plantingId: string, added: string) => void;
}

const CATALOGUE: readonly CropRecord[] = Object.values(CROP_CATALOGUE);

export function useAddPlanting(options: AddPlantingOptions): AddPlantingHandle {
  const { space, container, climate, timeInvestment, units, roomLeft, onFinished } = options;
  const [picks, setPicks] = useState<readonly string[]>([]);
  const [plantsOpen, setPlantsOpen] = useState(false);
  const [phase, setPhase] = useState<Phase>({ kind: 'asking' });
  const [routes, setRoutes] = useState<readonly StartingAnswer[]>([]);
  const [asking, setAsking] = useState<number | null>(null);
  const [whereOpen, setWhereOpen] = useState(false);
  const [whereId, setWhereId] = useState<string | null>(null);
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
  const wheres =
    container === null ? whereChoicesFor(space, pickedCrops(shortlist, picks), units) : [];
  const full = container === null && noPickHasRoom(picks, unplacedIn(space, picks, shortlist));
  const askingWhere = whereOpen && (full || wheres.length > 0);
  const offered = full ? [] : wheres;
  const chosenWhere = offered.find((choice) => choice.containerId === whereId) ?? offered[0];
  const placedIn =
    container ??
    (askingWhere
      ? space.containers.find((held) => held.id === chosenWhere?.containerId)
      : undefined) ??
    null;
  const judgement: RouteJudgement = {
    climate,
    place: space,
    containers: container === null ? space.containers : [container],
    at: dayStartOf(today),
    soilTemperatureC: options.soilTemperatureC,
  };

  const plant = async (settled: readonly StartingAnswer[]): Promise<void> => {
    const chosen = plantingsFor({
      space,
      container: placedIn,
      picks,
      shortlist,
      today,
      routes: settled,
    });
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

  const added = (next: readonly string[]): void => {
    setPicks(next);
    setPhase({ kind: 'asking' });
    setRoutes(routesAfterPicks({ held: routes, picks: next, catalogue: CATALOGUE, judgement }));
  };

  const askedNow = (): RouteAsk | null => {
    if (asking === null) return null;
    const answer = routes[asking];
    return answer === undefined ? null : routeAsk(answer, CATALOGUE, judgement);
  };

  const advance = (settled: readonly StartingAnswer[]): void => {
    if (asking === null) return;
    if (asking + 1 < settled.length) setAsking(asking + 1);
    else {
      setAsking(null);
      void plant(settled);
    }
  };

  const choose = (route: StartingChoice): void => {
    const answer = asking === null ? undefined : routes[asking];
    if (answer === undefined) return;
    const next = routeChosen(routes, answer.slug, route);
    setRoutes(next);
    if (route !== ALREADY_GROWING) advance(next);
  };

  return {
    shortlist,
    picks,
    ...roomNotes(
      roomForPicks({ space, picks, shortlist, container: placedIn }),
      placedIn === null ? fullRowsIn(space, shortlist) : [],
    ),
    cannotPlace: full ? [] : unplacedIn(space, picks, shortlist, placedIn),
    plantsOpen,
    where:
      askingWhere && asking === null && (full || chosenWhere !== undefined)
        ? {
            question: whereShouldIPutLine(picks.length),
            body: full ? EACH_ONE_IS_FULL : MORE_THAN_ONE_CONTAINER_FITS,
            full,
            choices: offered,
            chosenId: chosenWhere?.containerId ?? '',
            choose: setWhereId,
            back: () => {
              setWhereOpen(false);
            },
          }
        : null,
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
      const answer = asking === null ? undefined : routes[asking];
      if (answer === undefined) return;
      const next = alongChosen(routes, answer.slug, along);
      setRoutes(next);
      advance(next);
    },
    backFromRoute:
      asking === null
        ? null
        : () => {
            setAsking(asking > 0 ? asking - 1 : null);
          },
    finish: () => {
      if ((full || wheres.length > 0) && !whereOpen) {
        setWhereOpen(true);
        return;
      }
      if (routes.length > 0) setAsking(0);
      else void plant(routes);
    },
    failureGone: () => {
      setPhase((held) => (held.kind === 'failed' ? { kind: 'asking' } : held));
    },
  };
}
