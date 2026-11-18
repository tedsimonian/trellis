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
import { useCounting, type CountAsk } from './use-counting';
import {
  togglePick,
  withPick,
  type HowFarAlong,
  type StartingAnswer,
} from '../model/onboarding-answers';
import { pickOutcome, type GrowOutcome, type GrowRequest } from './shortlist/grow-anyway';
import {
  EACH_ONE_IS_FULL,
  FULL_ON_THE_ROW,
  MORE_THAN_ONE_CONTAINER_FITS,
  roomOnTheRowLine,
  whereShouldIPutLine,
} from './copy';
import type { RouteJudgement, RouteAsk, StartingChoice } from './setup/starting-route';
import { whereChoicesFor, type WhereChoice } from './where';
import type { Shortlist } from './shortlist/shortlist';
import { CATALOGUE_CROPS } from './shortlist/catalogue';
import type { WritePhase } from './write-phase';
import { useClock } from '../device/use-clock';
import {
  countsFor,
  fullRowsIn,
  noPickHasRoom,
  plantingsFor,
  roomForPicks,
  shortlistForSpace,
  unplacedIn,
  type CropRoom,
  type UnplacedPick,
} from './add-planting';
import { keptUnderCover, type AddAgain } from './already-growing';
import { useRouteAsking } from './use-route-asking';
import { useSaveChosen } from './use-save-chosen';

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

interface WhereAnswered {
  readonly space: GardenSpace;
  readonly container: Container | null;
  readonly askingWhere: boolean;
  readonly chosen: WhereChoice | undefined;
}

function placedInFor({ space, container, askingWhere, chosen }: WhereAnswered): Container | null {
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
  const placedIn = placedInFor({
    space: input.space,
    container: input.container,
    askingWhere,
    chosen: chosenWhere,
  });
  return { wheres, full, askingWhere, offered, chosenWhere, placedIn };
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
  const { space, container, climate, timeInvestment, units, roomLeft } = options;
  const today = deviceDateOf(useClock());
  const judgement = judgementOf(options, today);
  const [picks, setPicks] = useState(() => picksForAddAgain(options.again));
  const [plantsOpen, setPlantsOpen] = useState(false);
  const [whereOpen, setWhereOpen] = useState(false);
  const [whereId, setWhereId] = useState<string | null>(null);
  const saving = useSaveChosen({
    space,
    cellKey: climate.cell_key,
    onFinished: options.onFinished,
  });
  const shortlist = shortlistForSpace({
    space,
    container,
    catalogue: CATALOGUE_CROPS,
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

  const saveChosen = (
    settled: readonly StartingAnswer[],
    counted: ReadonlyMap<string, number>,
  ): void => {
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
    void saving.save({ ...planned, plantings: keptUnderCover(planned.plantings, options.again) });
  };

  const { routes, asking, startAsking, followPicks, ...routeAnswers } = useRouteAsking({
    again: options.again,
    judgement,
    picks,
    onSettled: (settled) => {
      saveChosen(settled, counting.counts);
    },
  });

  const afterCounts = (counted: ReadonlyMap<string, number>): void => {
    if (routes.length > 0) startAsking();
    else saveChosen(routes, counted);
  };

  const counting = useCounting({
    space,
    toCount: countsFor({ space, picks, shortlist, container: placedIn }),
    lastIsPlanting: routes.length === 0,
    onDone: afterCounts,
  });

  const added = (next: readonly string[]): void => {
    setPicks(next);
    counting.forget();
    saving.backToAsking();
    followPicks(next);
  };

  return {
    shortlist,
    picks,
    ...roomNotesFor({ space, picks, shortlist, placedIn }),
    cannotPlace: cannotPlaceFor({ space, picks, shortlist, placedIn, full }),
    plantsOpen,
    where: isAskingWhere({
      askingWhere,
      stepping: asking || counting.open,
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
    phase: saving.phase,
    today,
    toggle: (slug) => {
      if (refusesPick(picks, slug, roomLeft)) return;
      added(togglePick(picks, slug));
    },
    grow: (asked) => {
      const outcome = pickOutcome(asked, picks, roomLeft);
      if (outcome === 'picked') added(withPick(picks, asked.crop.slug));
      return outcome;
    },
    openPlants: setPlantsOpen,
    ...routeAnswers,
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
    failureGone: saving.failureGone,
  };
}
