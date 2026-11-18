import type {
  CalendarDay,
  ContainerForm,
  PositiveInt,
  ShadeLevel,
  SpacePurpose,
} from '@trellis/domain';

import {
  withContainerAdded,
  withContainerFilled,
  withContainerLabel,
  withContainerQuantity,
  withContainerRested,
  withContainerSize,
  withContainerType,
  withFitting,
  withPlantingMoved,
  withRestOffered,
  withSpaceName,
  withSpacePurpose,
  withSpaceResting,
  withSpaceSun,
  withSpacesRestedWhileAway,
  withStillTending,
  type ContainerRef,
  type ContainerSize,
  type GardenFitting,
  type PlantingRef,
} from '../model/season-changes';
import type { WireSeededSeason } from '../model/wire-season';
import type { AddedContainer, ReplanningUpdate, SeasonUpdate } from './season-folds';

export interface SpaceChanges {
  readonly setSpaceName: (spaceId: string, name: string) => void;
  readonly rest: (spaceId: string, since: CalendarDay | null, today: CalendarDay) => void;
  readonly restWhileAway: (spaceIds: readonly string[], today: CalendarDay) => void;
  readonly sayRestOffered: (spaceId: string, today: CalendarDay) => void;
  readonly sayStillTending: (spaceId: string, today: CalendarDay) => void;
  readonly setSun: (spaceId: string, hours: number | undefined, shade: ShadeLevel) => void;
  readonly setPurpose: (spaceId: string, purpose: SpacePurpose) => void;
  readonly setFitting: (spaceId: string, fitted: GardenFitting, today: CalendarDay) => void;
}

export interface ContainerChanges {
  readonly setContainerLabel: (container: ContainerRef, label: string) => void;
  readonly restContainer: (
    container: ContainerRef,
    since: CalendarDay | null,
    today: CalendarDay,
  ) => void;
  readonly setContainerSize: (
    container: ContainerRef,
    size: ContainerSize,
    today: CalendarDay,
  ) => void;
  readonly setContainerCount: (
    container: ContainerRef,
    quantity: PositiveInt,
    today: CalendarDay,
  ) => void;
  readonly setContainerFilled: (
    container: ContainerRef,
    filled: boolean,
    today: CalendarDay,
  ) => void;
  readonly setContainerType: (
    container: ContainerRef,
    type: ContainerForm,
    today: CalendarDay,
  ) => void;
  readonly addContainer: (added: AddedContainer) => void;
  readonly movePlanting: (
    planting: PlantingRef,
    destination: ContainerRef,
    today: CalendarDay,
  ) => void;
}

type ContainerChange<Value> = (
  wire: WireSeededSeason,
  container: ContainerRef,
  value: Value,
) => WireSeededSeason;

export function spaceChanges(
  update: SeasonUpdate,
  updateAndReplan: ReplanningUpdate,
): SpaceChanges {
  return {
    setSpaceName: (spaceId, name) => {
      update((current) => withSpaceName(current, spaceId, name));
    },
    rest: (spaceId, since, today) => {
      updateAndReplan(today, (current) => withSpaceResting(current, spaceId, since));
    },
    restWhileAway: (spaceIds, today) => {
      updateAndReplan(today, (current) => withSpacesRestedWhileAway(current, spaceIds, today));
    },
    sayRestOffered: (spaceId, today) => {
      update((current) => withRestOffered(current, spaceId, today));
    },
    sayStillTending: (spaceId, today) => {
      update((current) => withStillTending(current, spaceId, today));
    },
    setSun: (spaceId, hours, shade) => {
      update((current) => withSpaceSun(current, spaceId, hours, shade));
    },
    setPurpose: (spaceId, purpose) => {
      update((current) => withSpacePurpose(current, spaceId, purpose));
    },
    setFitting: (spaceId, fitted, today) => {
      updateAndReplan(today, (current) => withFitting(current, spaceId, fitted));
    },
  };
}

export function containerChanges(
  update: SeasonUpdate,
  updateAndReplan: ReplanningUpdate,
): ContainerChanges {
  const replanningContainer =
    <Value>(change: ContainerChange<Value>) =>
    (container: ContainerRef, value: Value, today: CalendarDay): void => {
      updateAndReplan(today, (current) => change(current, container, value));
    };
  return {
    setContainerLabel: (container, label) => {
      update((current) => withContainerLabel(current, container, label));
    },
    restContainer: replanningContainer(withContainerRested),
    setContainerSize: replanningContainer(withContainerSize),
    setContainerCount: replanningContainer(withContainerQuantity),
    setContainerFilled: replanningContainer(withContainerFilled),
    setContainerType: replanningContainer(withContainerType),
    addContainer: (added) => {
      updateAndReplan(added.today, (current) =>
        withContainerAdded(current, added.spaceId, added.container, added.growing, added.crops),
      );
    },
    movePlanting: (planting, destination, today) => {
      updateAndReplan(today, (current) => withPlantingMoved(current, planting, destination));
    },
  };
}
