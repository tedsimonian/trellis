import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { CommonActions, useNavigation } from '@react-navigation/native';
import type { GardenSpace } from '@trellis/domain';
import { View } from 'react-native';

import type { PlantEnding, Removal } from '../../model/what-goes';
import { useAccount } from '../../account/account';
import { TAB_LABELS } from '../../day/copy';
import { gardenCaps, heldFromAddingAPlant } from '../../entitlement/caps';
import { GROWING_MORE_IS_PAID } from '../../entitlement/copy';
import { CURRENT_ALLOWANCES } from '../../entitlement/plan';
import { gardenOf, spaceNamed } from '../../garden/garden';
import {
  movedToLine,
  ADD_A_PLANT,
  BACK_FROM_CHANGE_COUNT,
  BACK_FROM_MOVE,
  BACK_FROM_PLANT,
  BACK_FROM_STAGE,
  broughtBack,
  HOW_FAR_ALONG,
  HOW_MANY_PLANTS,
  stageReached,
} from '../../garden/copy';
import {
  moveSpaceScreenModel,
  moveToScreenModel,
  openSpacesFor,
  suitedBy,
} from '../../garden/move';
import { isEnding, type PlantAction } from '../../garden/plant-actions';
import type { PlantDetail } from '../../garden/plant';
import { useChangeCount } from '../../garden/use-change-count';
import { usePlant } from '../../garden/use-plant';
import { useStageCorrection } from '../../garden/stage/use-stage-correction';
import { useClock } from '../../device/use-clock';
import { deviceDateOf } from '../../model/calendar';
import { weatherOf } from '../../model/season';
import { useSeason, useSeasonStore } from '../../store/season';
import { BACK } from '../../ui/copy';
import { useSnackbar } from '../../ui/snackbar';
import { useThemed } from '../../ui/theme';
import { AddPlantingScreen } from '../add-planting-screen';
import { ChangeCountScreen } from '../change-count-screen';
import { MissingAnswerScreen } from '../missing-answer-screen';
import { MoveScreen, MoveSpaceScreen } from '../move-screen';
import { PlanHeldScreen } from '../plan-held-screen';
import { PlantScreen } from '../plant-screen';
import { StageScreen } from '../stage-screen';
import { backAfterAdding, backToSpace } from './back-to-space';
import type { GardenStackParamList, TabParamList } from './params';
import { THEMES } from './route-themes';
import { useEndPlant } from './use-end-plant';
import { useHeldSpace } from './use-held-space';
import { useOpenRemoval } from './use-open-removal';

function plantRemoval(spaceId: string, plantingId: string): Removal {
  return { kind: 'planting', spaceId, plantingId };
}

const SCREEN_OF_ACTION: Readonly<
  Partial<Record<PlantAction, 'ChangeCount' | 'Stage' | 'MovePlant'>>
> = { count: 'ChangeCount', stage: 'Stage', move: 'MovePlant' };

function usePlantActions(
  navigation: NativeStackScreenProps<GardenStackParamList, 'Plant'>['navigation'],
  { spaceId, plantingId }: GardenStackParamList['Plant'],
  plant: PlantDetail | null,
): { readonly back: () => void; readonly choose: (action: PlantAction) => void } {
  const openRemoval = useOpenRemoval();
  const store = useSeasonStore();
  const today = deviceDateOf(useClock());
  const say = useSnackbar();
  const endPlant = useEndPlant();
  const back = (): void => {
    navigation.goBack();
  };
  const bringBack = (): void => {
    store.bringBack({ spaceId, plantingId }, today);
    if (plant !== null) say(broughtBack(plant.cropName));
  };
  const addAgain = (): void => {
    if (!plant?.addAgain || !plant.container) return;
    navigation.navigate('AddPlanting', {
      spaceId,
      containerId: plant.container.containerId,
      again: plant.addAgain,
    });
  };
  const end = (ending: PlantEnding): void => {
    if (plant !== null) endPlant({ spaceId, plantingId, cropName: plant.cropName, today }, ending);
    back();
  };
  const remove = (): void => {
    openRemoval(plantRemoval(spaceId, plantingId));
  };
  const runs: Partial<Record<PlantAction, () => void>> = {
    'bring-back': bringBack,
    'add-again': addAgain,
  };
  const choose = (action: PlantAction): void => {
    const screen = SCREEN_OF_ACTION[action];
    if (screen !== undefined) navigation.navigate(screen, { spaceId, plantingId });
    else if (isEnding(action)) end(action);
    else (runs[action] ?? remove)();
  };
  return { back, choose };
}

export function PlantRoute({
  navigation,
  route,
}: NativeStackScreenProps<GardenStackParamList, 'Plant'>): React.JSX.Element {
  const { units } = useAccount();
  const styles = useThemed(THEMES);
  const { spaceId, plantingId } = route.params;
  const space = useHeldSpace(spaceId);
  const opened = usePlant(spaceId, plantingId, units.preferences);
  const tabs = useNavigation<BottomTabNavigationProp<TabParamList>>();
  const plant = opened.plant;
  const { back, choose } = usePlantActions(navigation, { spaceId, plantingId }, plant);

  if (opened.reading) return <View style={styles.page} />;
  if (space === undefined) {
    return (
      <MissingAnswerScreen
        backLabel={BACK_FROM_PLANT}
        missing="space"
        onBack={back}
        title={TAB_LABELS.garden}
      />
    );
  }
  if (plant === null) {
    return (
      <MissingAnswerScreen
        backLabel={BACK_FROM_PLANT}
        missing="named"
        onBack={back}
        title={TAB_LABELS.garden}
      />
    );
  }
  return (
    <PlantScreen
      at={opened.at}
      onBack={back}
      onChangeCount={() => {
        navigation.navigate('ChangeCount', { spaceId, plantingId });
      }}
      onChoose={choose}
      onOpenContainer={(containerId) => {
        navigation.navigate('Container', { spaceId, containerId });
      }}
      onOpenTask={(taskId) => {
        tabs.navigate('Tasks', { screen: 'Task', params: { taskId }, initial: false });
      }}
      plant={plant}
      units={units.preferences}
    />
  );
}

export function ChangeCountRoute({
  navigation,
  route,
}: NativeStackScreenProps<GardenStackParamList, 'ChangeCount'>): React.JSX.Element {
  const { spaceId, plantingId } = route.params;
  const space = useHeldSpace(spaceId);
  const asked = useChangeCount(spaceId, plantingId);
  const back = (): void => {
    navigation.goBack();
  };

  if (asked.form === null) {
    return (
      <MissingAnswerScreen
        backLabel={BACK_FROM_CHANGE_COUNT}
        missing={space === undefined ? 'space' : 'named'}
        onBack={back}
        title={HOW_MANY_PLANTS}
      />
    );
  }
  return (
    <ChangeCountScreen
      form={asked.form}
      onBack={back}
      onSave={() => {
        asked.save();
        back();
      }}
      onStep={asked.step}
      onType={asked.type}
    />
  );
}

export function StageRoute({
  navigation,
  route,
}: NativeStackScreenProps<GardenStackParamList, 'Stage'>): React.JSX.Element {
  const { units } = useAccount();
  const { spaceId, plantingId } = route.params;
  const space = useHeldSpace(spaceId);
  const opened = usePlant(spaceId, plantingId, units.preferences);
  const correct = useStageCorrection(spaceId, plantingId);
  const say = useSnackbar();
  const styles = useThemed(THEMES);
  const back = (): void => {
    navigation.goBack();
  };

  if (opened.reading) return <View style={styles.page} />;
  if (opened.plant === null) {
    return (
      <MissingAnswerScreen
        backLabel={BACK_FROM_STAGE}
        missing={space === undefined ? 'space' : 'named'}
        onBack={back}
        title={HOW_FAR_ALONG}
      />
    );
  }
  const { plant } = opened;
  return (
    <StageScreen
      onBack={back}
      onPick={(stageKey) => {
        correct(stageKey);
        back();
        const reached = stageReached(plant.cropName, stageKey);
        if (reached !== null) say(reached);
      }}
      plant={plant}
    />
  );
}

const PLANT_SCREEN_KEPT_WHEN_STAYING = 1;

const SCREENS_OPENED_TO_CHOOSE_CONTAINER = 2;
const SCREENS_OPENED_TO_CHOOSE_SPACE_AND_CONTAINER = 3;

export function MovePlantToSpaceRoute({
  navigation,
  route,
}: NativeStackScreenProps<GardenStackParamList, 'MovePlant'>): React.JSX.Element {
  const { spaceId, plantingId, toSpaceId } = route.params;
  const store = useSeasonStore();
  const garden = gardenOf(useSeason());
  const today = deviceDateOf(useClock());
  const say = useSnackbar();
  const { units } = useAccount();
  const from = spaceNamed(garden, spaceId);
  const planting = from?.plantings.find((held) => held.id === plantingId);
  const crop = planting === undefined ? undefined : garden.crops.get(planting.crop_slug);
  const open = from === null ? [] : openSpacesFor(garden.spaces, from);
  const onlyOpen = open.length === 1 ? open[0] : undefined;
  const destination = toSpaceId === undefined ? (onlyOpen ?? null) : spaceNamed(garden, toSpaceId);
  const screensOpened =
    toSpaceId === undefined
      ? SCREENS_OPENED_TO_CHOOSE_CONTAINER
      : SCREENS_OPENED_TO_CHOOSE_SPACE_AND_CONTAINER;
  const back = (): void => {
    navigation.goBack();
  };
  if (from === null || planting === undefined || crop === undefined) {
    return (
      <MissingAnswerScreen
        backLabel={BACK_FROM_MOVE}
        missing={from === null ? 'space' : 'named'}
        onBack={back}
        title={TAB_LABELS.garden}
      />
    );
  }
  const labelOf = (to: GardenSpace, containerId: string): string =>
    to.containers.find((held) => held.id === containerId)?.label ?? to.name;
  const returnPlantScreen = (movedTo: string): void => {
    const opened = navigation.getState().routes.find((held) => {
      const params = held.params as { spaceId?: string; plantingId?: string } | undefined;
      return (
        held.name === 'Plant' && params?.spaceId === movedTo && params.plantingId === plantingId
      );
    });
    if (opened === undefined) return;
    navigation.dispatch({ ...CommonActions.setParams({ spaceId: from.id }), source: opened.key });
  };
  const moveWithUndo = (to: GardenSpace, containerId: string, stays: boolean): void => {
    if (stays && containerId === planting.container_id) return;
    const place = stays ? labelOf(to, containerId) : to.name;
    store.movePlanting(from.id, planting.id, { spaceId: to.id, containerId }, today);
    say(movedToLine(place), {
      write: () => undefined,
      undo: () => {
        store.movePlanting(
          to.id,
          planting.id,
          { spaceId: from.id, containerId: planting.container_id },
          today,
        );
        if (!stays) returnPlantScreen(to.id);
      },
    });
  };
  const moveAndReopenPlant = (
    to: GardenSpace,
    containerId: string,
    openedScreens: number,
  ): void => {
    const stays = to.id === from.id;
    moveWithUndo(to, containerId, stays);
    navigation.pop(stays ? openedScreens - PLANT_SCREEN_KEPT_WHEN_STAYING : openedScreens);
    if (!stays) navigation.push('Plant', { spaceId: to.id, plantingId });
  };
  if (destination !== null) {
    return (
      <MoveScreen
        onAnswer={(containerId) => {
          moveAndReopenPlant(destination, containerId, screensOpened);
        }}
        onAdd={() => {
          navigation.navigate('AddContainer', { spaceId: destination.id });
        }}
        onBack={back}
        state={moveToScreenModel(destination, from, planting, crop, units.preferences)}
        title={crop.common_name}
      />
    );
  }
  return (
    <MoveSpaceScreen
      onAnswer={(chosenId) => {
        const chosen = spaceNamed(garden, chosenId);
        if (chosen === null) return;
        const only = chosen.containers.length === 1 ? chosen.containers[0] : undefined;
        const suited = suitedBy(chosen, planting, crop);
        if (only === undefined || !suited.some((one) => one.id === only.id)) {
          navigation.push('MovePlant', { spaceId, plantingId, toSpaceId: chosen.id });
        } else {
          moveAndReopenPlant(chosen, only.id, SCREENS_OPENED_TO_CHOOSE_CONTAINER);
        }
      }}
      onAdd={() => {
        navigation.navigate('AddSpace');
      }}
      onBack={back}
      state={moveSpaceScreenModel(garden.spaces, from, crop.common_name.toLowerCase())}
      title={crop.common_name}
    />
  );
}

export function AddPlantingRoute({
  navigation,
  route,
}: NativeStackScreenProps<GardenStackParamList, 'AddPlanting'>): React.JSX.Element {
  const { units } = useAccount();
  const season = useSeason();
  const today = deviceDateOf(useClock());
  const caps = gardenCaps(season.spaces, CURRENT_ALLOWANCES);
  const held = heldFromAddingAPlant(caps);
  const { spaceId, containerId, again } = route.params;
  const space = season.spaces.find((held_) => held_.id === spaceId);
  const container =
    containerId === undefined
      ? null
      : (space?.containers.find((held_) => held_.id === containerId) ?? undefined);
  const back = (): void => {
    backToSpace(navigation, spaceId, space !== undefined);
  };

  if (held !== null) {
    return (
      <PlanHeldScreen
        body={GROWING_MORE_IS_PAID}
        cap={held.cap}
        ceiling={held.ceiling}
        onBack={back}
        title={ADD_A_PLANT}
      />
    );
  }
  if (space === undefined) {
    return (
      <MissingAnswerScreen backLabel={BACK} missing="space" onBack={back} title={ADD_A_PLANT} />
    );
  }
  if (container === undefined) {
    return (
      <MissingAnswerScreen backLabel={BACK} missing="named" onBack={back} title={ADD_A_PLANT} />
    );
  }
  if (season.timeInvestment === null) {
    return (
      <MissingAnswerScreen backLabel={BACK} missing="week" onBack={back} title={ADD_A_PLANT} />
    );
  }
  return (
    <AddPlantingScreen
      again={again}
      climate={season.climate}
      container={container}
      onFinished={(plantingId) => {
        backAfterAdding(navigation, { spaceId, containerId }, { plantingId });
      }}
      onAddContainer={() => {
        navigation.navigate('AddContainer', { spaceId });
      }}
      onLeave={back}
      roomLeft={caps.plantings.left}
      soilTemperatureC={weatherOf(season, today)?.soil_temperature_c ?? null}
      space={space}
      timeInvestment={season.timeInvestment}
      units={units.preferences}
    />
  );
}
