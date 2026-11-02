import { StackActions } from '@react-navigation/native';
import {
  createNativeStackNavigator,
  type NativeStackNavigationProp,
  type NativeStackScreenProps,
} from '@react-navigation/native-stack';

import { landingFor, screensToPop, type Landing } from '../../removal/landing';
import { useRemoval } from '../../removal/use-removal';
import { useSeason } from '../../store/season';
import { RemovalScreen } from '../removal-screen';
import type { RootStackParamList } from './params';

export const RootStack = createNativeStackNavigator<RootStackParamList>();

function popGardenToSurvivor(
  navigation: NativeStackNavigationProp<RootStackParamList>,
  landing: Landing,
): void {
  const tabs = navigation.getState().routes.find((route) => route.name === 'Tabs')?.state;
  const garden = tabs?.routes.find((route) => route.name === 'Garden')?.state;
  if (garden?.key === undefined) return;
  const count = screensToPop(garden.routes, landing);
  const top = garden.routes.at(-1)?.key;
  if (count === 0 || top === undefined) return;
  // React Navigation pops a targeted POP from its `source` route, which defaults to the dispatching Remove route.
  navigation.dispatch({ ...StackActions.pop(count), source: top, target: garden.key });
}

export function RemovalRoute({
  navigation,
  route,
}: NativeStackScreenProps<RootStackParamList, 'Remove'>): React.JSX.Element {
  const { removal: asked } = route.params;
  const { spaces } = useSeason();
  const removal = useRemoval(asked, (end) => {
    if (end === 'removed') popGardenToSurvivor(navigation, landingFor(spaces, asked));
    navigation.goBack();
  });
  return <RemovalScreen removal={removal} />;
}
