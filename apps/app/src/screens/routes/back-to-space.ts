import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import type { ShownKey } from '../../garden/scroll-to-shown';
import type { GardenStackParamList, ShownParams } from './params';

function isOpen(
  navigation: NativeStackNavigationProp<GardenStackParamList>,
  name: 'Space' | 'Container',
  params: { readonly spaceId: string; readonly containerId?: string },
): boolean {
  return navigation.getState().routes.some((route) => {
    const held = route.params as { spaceId?: string; containerId?: string } | undefined;
    return (
      route.name === name &&
      held?.spaceId === params.spaceId &&
      (params.containerId === undefined || held.containerId === params.containerId)
    );
  });
}

function spaceIsOpen(
  navigation: NativeStackNavigationProp<GardenStackParamList>,
  spaceId: string,
): boolean {
  return isOpen(navigation, 'Space', { spaceId });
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

export function backToContainer(
  navigation: NativeStackNavigationProp<GardenStackParamList>,
  ids: { readonly spaceId: string; readonly containerId: string },
  shown: ShownParams = {},
): void {
  if (isOpen(navigation, 'Container', ids)) navigation.popTo('Container', ids);
  else backToSpace(navigation, ids.spaceId, true, shown);
}

export function shownIn(params: ShownParams | undefined): ShownKey | null {
  if (params?.plantingId !== undefined) return { kind: 'planting', id: params.plantingId };
  if (params?.containerId !== undefined) return { kind: 'container', id: params.containerId };
  return null;
}
