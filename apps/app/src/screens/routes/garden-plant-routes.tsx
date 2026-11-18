import type {
  NativeStackNavigationProp,
  NativeStackScreenProps,
} from '@react-navigation/native-stack';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { CommonActions, useNavigation } from '@react-navigation/native';
import type { CropRecord } from '@trellis/crop-schema/pure';
import type { Container, GardenSpace, Planting } from '@trellis/domain';
import { View } from 'react-native';

import type { PlantEnding } from '../../model/what-goes';
import { useAccount } from '../../account/account';
import { TAB_LABELS } from '../../day/copy';
import { gardenCaps, capStopsAddingAPlant } from '../../entitlement/caps';
import { GROWING_MORE_IS_PAID } from '../../entitlement/copy';
import { CURRENT_ALLOWANCES } from '../../entitlement/plan';
import { gardenOf, spaceNamed, type Garden } from '../../garden/garden';
import {
  movedToLine,
  ADD_A_PLANT,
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
import { CapReachedScreen } from '../cap-reached-screen';
import { PlantScreen } from '../plant-screen';
import { StageScreen } from '../stage-screen';
import { backAfterAdding, backToSpace } from './back-to-space';
import type { GardenStackParamList, TabParamList } from './params';
import { THEMES } from './route-themes';
import { useEndPlant } from './use-end-plant';
import { useSpace } from './use-space';
import { useOpenRemoval } from './use-open-removal';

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
    openRemoval({ kind: 'planting', spaceId, plantingId });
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
  const space = useSpace(spaceId);
  const opened = usePlant(spaceId, plantingId, units.preferences);
  const tabs = useNavigation<BottomTabNavigationProp<TabParamList>>();
  const plant = opened.plant;
  const { back, choose } = usePlantActions(navigation, { spaceId, plantingId }, plant);

  if (opened.reading) return <View style={styles.page} />;
  if (space === undefined) {
    return (
      <MissingAnswerScreen
        backLabel={BACK}
        missing="space"
        onBack={back}
        title={TAB_LABELS.garden}
      />
    );
  }
  if (plant === null) {
    return (
      <MissingAnswerScreen
        backLabel={BACK}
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
  const space = useSpace(spaceId);
  const asked = useChangeCount(spaceId, plantingId);
  const back = (): void => {
    navigation.goBack();
  };

  if (asked.form === null) {
    return (
      <MissingAnswerScreen
        backLabel={BACK}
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
  const space = useSpace(spaceId);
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
        backLabel={BACK}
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

type GardenNavigation = NativeStackNavigationProp<GardenStackParamList>;

interface PlantToMove {
  readonly from: GardenSpace;
  readonly planting: Planting;
  readonly crop: CropRecord;
}

type MoveAndReopenPlant = (to: GardenSpace, containerId: string, openedScreens: number) => void;

function containerLabelIn(space: GardenSpace, containerId: string): string {
  return space.containers.find((container) => container.id === containerId)?.label ?? space.name;
}

/**
 * Points the plant screen opened in `movedTo` back at the space the plant came from, so after an
 * Undo it shows the plant where it is again.
 */
function returnPlantScreen(
  navigation: GardenNavigation,
  { from, planting }: PlantToMove,
  movedTo: string,
): void {
  const opened = navigation.getState().routes.find((one) => {
    const params = one.params as { spaceId?: string; plantingId?: string } | undefined;
    return one.name === 'Plant' && params?.spaceId === movedTo && params.plantingId === planting.id;
  });
  if (opened === undefined) return;
  navigation.dispatch({ ...CommonActions.setParams({ spaceId: from.id }), source: opened.key });
}

function useMovePlant(navigation: GardenNavigation, moving: PlantToMove): MoveAndReopenPlant {
  const { from, planting } = moving;
  const store = useSeasonStore();
  const today = deviceDateOf(useClock());
  const say = useSnackbar();
  const moveWithUndo = (to: GardenSpace, containerId: string): void => {
    const stays = to.id === from.id;
    if (stays && containerId === planting.container_id) return;
    const place = stays ? containerLabelIn(to, containerId) : to.name;
    const plantingId = planting.id;
    store.movePlanting({ spaceId: from.id, plantingId }, { spaceId: to.id, containerId }, today);
    say(movedToLine(place), {
      write: () => undefined,
      undo: () => {
        const home = { spaceId: from.id, containerId: planting.container_id };
        store.movePlanting({ spaceId: to.id, plantingId }, home, today);
        if (!stays) returnPlantScreen(navigation, moving, to.id);
      },
    });
  };
  return (to, containerId, openedScreens) => {
    const stays = to.id === from.id;
    moveWithUndo(to, containerId);
    navigation.pop(stays ? openedScreens - PLANT_SCREEN_KEPT_WHEN_STAYING : openedScreens);
    if (!stays) navigation.push('Plant', { spaceId: to.id, plantingId: planting.id });
  };
}

function destinationOf(
  garden: Garden,
  from: GardenSpace,
  toSpaceId: string | undefined,
): GardenSpace | null {
  if (toSpaceId !== undefined) return spaceNamed(garden, toSpaceId);
  const open = openSpacesFor(garden.spaces, from);
  return open.length === 1 ? (open[0] ?? null) : null;
}

function soleSuitedContainer(
  space: GardenSpace,
  { planting, crop }: PlantToMove,
): Container | undefined {
  const only = space.containers.length === 1 ? space.containers[0] : undefined;
  const suited = suitedBy(space, planting, crop);
  return only !== undefined && suited.some((one) => one.id === only.id) ? only : undefined;
}

interface MoveStepProps {
  readonly navigation: GardenNavigation;
  readonly moving: PlantToMove;
}

interface MoveToContainerStepProps extends MoveStepProps {
  readonly destination: GardenSpace;
  readonly screensOpened: number;
}

function MoveToContainerStep({
  navigation,
  moving,
  destination,
  screensOpened,
}: MoveToContainerStepProps): React.JSX.Element {
  const { units } = useAccount();
  const moveAndReopenPlant = useMovePlant(navigation, moving);
  const { from, planting, crop } = moving;
  return (
    <MoveScreen
      onAnswer={(containerId) => {
        moveAndReopenPlant(destination, containerId, screensOpened);
      }}
      onAdd={() => {
        navigation.navigate('AddContainer', { spaceId: destination.id });
      }}
      onBack={() => {
        navigation.goBack();
      }}
      state={moveToScreenModel(destination, from, planting, crop, units.preferences)}
      title={crop.common_name}
    />
  );
}

function MoveToSpaceStep({ navigation, moving }: MoveStepProps): React.JSX.Element {
  const garden = gardenOf(useSeason());
  const moveAndReopenPlant = useMovePlant(navigation, moving);
  const { from, planting, crop } = moving;
  const choose = (chosenId: string): void => {
    const chosen = spaceNamed(garden, chosenId);
    if (chosen === null) return;
    const only = soleSuitedContainer(chosen, moving);
    if (only !== undefined) {
      moveAndReopenPlant(chosen, only.id, SCREENS_OPENED_TO_CHOOSE_CONTAINER);
      return;
    }
    navigation.push('MovePlant', {
      spaceId: from.id,
      plantingId: planting.id,
      toSpaceId: chosen.id,
    });
  };
  return (
    <MoveSpaceScreen
      onAnswer={choose}
      onAdd={() => {
        navigation.navigate('AddSpace');
      }}
      onBack={() => {
        navigation.goBack();
      }}
      state={moveSpaceScreenModel(garden.spaces, from, crop.common_name.toLowerCase())}
      title={crop.common_name}
    />
  );
}

function screensOpenedToReach(toSpaceId: string | undefined): number {
  return toSpaceId === undefined
    ? SCREENS_OPENED_TO_CHOOSE_CONTAINER
    : SCREENS_OPENED_TO_CHOOSE_SPACE_AND_CONTAINER;
}

function plantToMove(
  from: GardenSpace,
  plantingId: string,
  crops: ReadonlyMap<string, CropRecord>,
): PlantToMove | null {
  const planting = from.plantings.find((one) => one.id === plantingId);
  const crop = planting === undefined ? undefined : crops.get(planting.crop_slug);
  return planting === undefined || crop === undefined ? null : { from, planting, crop };
}

export function MovePlantToSpaceRoute({
  navigation,
  route,
}: NativeStackScreenProps<GardenStackParamList, 'MovePlant'>): React.JSX.Element {
  const { spaceId, plantingId, toSpaceId } = route.params;
  const garden = gardenOf(useSeason());
  const from = useSpace(spaceId);
  const missing = (part: 'space' | 'named'): React.JSX.Element => (
    <MissingAnswerScreen
      backLabel={BACK}
      missing={part}
      onBack={() => {
        navigation.goBack();
      }}
      title={TAB_LABELS.garden}
    />
  );
  if (from === undefined) return missing('space');
  const moving = plantToMove(from, plantingId, garden.crops);
  if (moving === null) return missing('named');
  const destination = destinationOf(garden, from, toSpaceId);
  if (destination === null) return <MoveToSpaceStep moving={moving} navigation={navigation} />;
  return (
    <MoveToContainerStep
      destination={destination}
      moving={moving}
      navigation={navigation}
      screensOpened={screensOpenedToReach(toSpaceId)}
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
  const capReached = capStopsAddingAPlant(caps);
  const { spaceId, containerId, again } = route.params;
  const space = useSpace(spaceId);
  const container =
    containerId === undefined ? null : space?.containers.find((one) => one.id === containerId);
  const back = (): void => {
    backToSpace(navigation, spaceId, space !== undefined);
  };

  if (capReached !== null) {
    return (
      <CapReachedScreen
        body={GROWING_MORE_IS_PAID}
        onBack={back}
        reached={capReached}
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
