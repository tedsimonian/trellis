import {
  createNativeStackNavigator,
  type NativeStackNavigationProp,
  type NativeStackScreenProps,
} from '@react-navigation/native-stack';

import { useAccount } from '../../account/account';
import { useResume } from '../../garden/use-resume';
import { GardenScreen, type GardenWaysOut } from '../garden-screen';
import {
  AddContainerRoute,
  ContainerAnswerRoute,
  ContainerListRoute,
  ContainerRestingRoute,
  ContainerRoute,
} from './garden-container-routes';
import {
  AddPlantingRoute,
  ChangeCountRoute,
  MovePlantToSpaceRoute,
  PlantRoute,
  StageRoute,
} from './garden-plant-routes';
import {
  AddSpaceRoute,
  GoalRoute,
  NamingRoute,
  RestingRoute,
  SpaceSettingsRoute,
  SunRoute,
} from './garden-space-routes';
import { ChangeCityRoute } from './change-city-route';
import { shownIn } from './back-to-space';
import type { GardenStackParamList } from './params';
import { ResumeView } from './resume-view';
import { SpaceSetupRoute } from './space-setup-route';
import { useHeldSpace } from './use-held-space';

const GardenStack = createNativeStackNavigator<GardenStackParamList>();

function SpaceRoute({
  navigation,
  route,
}: NativeStackScreenProps<GardenStackParamList, 'Space'>): React.JSX.Element | null {
  const { units } = useAccount();
  const { spaceId } = route.params;
  const space = useHeldSpace(spaceId);
  const resume = useGardenResume(navigation);
  const back = (): void => {
    navigation.goBack();
  };
  if (space === undefined) return null;
  return (
    <GardenScreen
      {...gardenWaysOut(navigation, resume)}
      onLeave={back}
      openSpaceId={spaceId}
      show={shownIn(route.params)}
      units={units.preferences}
    />
  );
}

function useGardenResume(
  navigation: NativeStackNavigationProp<GardenStackParamList>,
): (spaceId: string) => void {
  return useResume((spaceId) => {
    navigation.navigate('Resume', { spaceId });
  });
}

function gardenWaysOut(
  navigation: NativeStackNavigationProp<GardenStackParamList>,
  onResume: (spaceId: string) => void,
): GardenWaysOut {
  return {
    onResume,
    onAddContainer: (spaceId) => {
      navigation.navigate('AddContainer', { spaceId });
    },
    onAddPlanting: (spaceId, containerId) => {
      navigation.navigate(
        'AddPlanting',
        containerId === undefined ? { spaceId } : { spaceId, containerId },
      );
    },
    onAddSpace: () => {
      navigation.navigate('AddSpace');
    },
    onOpenContainer: (spaceId, containerId) => {
      navigation.navigate('Container', { spaceId, containerId });
    },
    onOpenName: (target) => {
      navigation.navigate(
        'Name',
        target.thing === 'container'
          ? { spaceId: target.spaceId, containerId: target.containerId }
          : { spaceId: target.spaceId },
      );
    },
    onOpenPlant: (spaceId, plantingId) => {
      navigation.navigate('Plant', { spaceId, plantingId });
    },
    onOpenSettings: (spaceId) => {
      navigation.navigate('Settings', { spaceId });
    },
    onOpenSetup: (spaceId) => {
      navigation.navigate('Setup', { spaceId });
    },
    onOpenSpace: (spaceId) => {
      navigation.navigate('Space', { spaceId });
    },
  };
}

function GardenScreenRoute({
  navigation,
  route,
}: NativeStackScreenProps<GardenStackParamList, 'Garden'>): React.JSX.Element {
  const { units } = useAccount();
  const resume = useGardenResume(navigation);
  return (
    <GardenScreen
      {...gardenWaysOut(navigation, resume)}
      onLeave={null}
      openSpaceId={null}
      show={shownIn(route.params)}
      units={units.preferences}
    />
  );
}

function GardenCityRoute({
  navigation,
}: NativeStackScreenProps<GardenStackParamList, 'City'>): React.JSX.Element {
  return (
    <ChangeCityRoute
      onLeave={() => {
        navigation.goBack();
      }}
    />
  );
}

function GardenResumeRoute({
  navigation,
  route,
}: NativeStackScreenProps<GardenStackParamList, 'Resume'>): React.JSX.Element {
  return (
    <ResumeView
      onBack={() => {
        navigation.goBack();
      }}
      spaceId={route.params.spaceId}
    />
  );
}

export function GardenTab(): React.JSX.Element {
  return (
    <GardenStack.Navigator screenOptions={{ headerShown: false }}>
      <GardenStack.Screen component={GardenScreenRoute} name="Garden" />
      <GardenStack.Screen component={SpaceRoute} name="Space" />
      <GardenStack.Screen component={PlantRoute} name="Plant" />
      <GardenStack.Screen component={ChangeCountRoute} name="ChangeCount" />
      <GardenStack.Screen component={StageRoute} name="Stage" />
      <GardenStack.Screen component={MovePlantToSpaceRoute} name="MovePlant" />
      <GardenStack.Screen component={SpaceSetupRoute} name="Setup" />
      <GardenStack.Screen component={NamingRoute} name="Name" />
      <GardenStack.Screen component={AddSpaceRoute} name="AddSpace" />
      <GardenStack.Screen component={AddPlantingRoute} name="AddPlanting" />
      <GardenStack.Screen component={SpaceSettingsRoute} name="Settings" />
      <GardenStack.Screen component={GardenCityRoute} name="City" />
      <GardenStack.Screen component={RestingRoute} name="Resting" />
      <GardenStack.Screen component={GardenResumeRoute} name="Resume" />
      <GardenStack.Screen component={ContainerRestingRoute} name="ContainerResting" />
      <GardenStack.Screen component={SunRoute} name="Sun" />
      <GardenStack.Screen component={GoalRoute} name="Goal" />
      <GardenStack.Screen component={ContainerListRoute} name="Containers" />
      <GardenStack.Screen component={ContainerRoute} name="Container" />
      <GardenStack.Screen component={ContainerAnswerRoute} name="ContainerAnswer" />
      <GardenStack.Screen component={AddContainerRoute} name="AddContainer" />
    </GardenStack.Navigator>
  );
}
