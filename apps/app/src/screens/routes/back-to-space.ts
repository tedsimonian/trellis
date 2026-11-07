import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import type { ShownKey } from '../../garden/scroll-to-shown';
import type { GardenStackParamList, ShownParams } from './params';

function spaceIsOpen(
  navigation: NativeStackNavigationProp<GardenStackParamList>,
  spaceId: string,
): boolean {
  return navigation
    .getState()
    .routes.some(
      (route) =>
        route.name === 'Space' &&
        (route.params as { spaceId?: string } | undefined)?.spaceId === spaceId,
    );
}

export function backToSpace(
  navigation: NativeStackNavigationProp<GardenStackParamList>,
  spaceId: string,
  held: boolean,
  shown: ShownParams = {},
): void {
  if (held && spaceIsOpen(navigation, spaceId)) navigation.popTo('Space', { spaceId, ...shown });
  else navigation.popTo('Garden', shown);
}

export function shownIn(params: ShownParams | undefined): ShownKey | null {
  if (params?.plantingId !== undefined) return { kind: 'planting', id: params.plantingId };
  if (params?.containerId !== undefined) return { kind: 'container', id: params.containerId };
  return null;
}
