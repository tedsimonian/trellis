import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import type { ShownKey } from '../../garden/scroll-to-shown';
import type { GardenStackParamList, ShownParams } from './params';

type OpenIds = Readonly<Record<string, string>>;

function holds(params: object | undefined, ids: OpenIds): boolean {
  const values = (params ?? {}) as Readonly<Record<string, unknown>>;
  return Object.entries(ids).every(([key, id]) => values[key] === id);
}

function isOpen(
  navigation: NativeStackNavigationProp<GardenStackParamList>,
  name: 'Space' | 'Container',
  ids: OpenIds,
): boolean {
  return navigation
    .getState()
    .routes.some((route) => route.name === name && holds(route.params, ids));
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
  spaceStillThere: boolean,
  shown: ShownParams = {},
): void {
  if (spaceStillThere && spaceIsOpen(navigation, spaceId))
    navigation.popTo('Space', { spaceId, ...shown });
  else navigation.popTo('Garden', shown);
}

function backToContainer(
  navigation: NativeStackNavigationProp<GardenStackParamList>,
  ids: { readonly spaceId: string; readonly containerId: string },
  shown: ShownParams,
): void {
  if (isOpen(navigation, 'Container', ids)) navigation.popTo('Container', ids);
  else backToSpace(navigation, ids.spaceId, true, shown);
}

export function backAfterAdding(
  navigation: NativeStackNavigationProp<GardenStackParamList>,
  ids: { readonly spaceId: string; readonly containerId: string | undefined },
  shown: ShownParams,
): void {
  const { spaceId, containerId } = ids;
  if (containerId === undefined) backToSpace(navigation, spaceId, true, shown);
  else backToContainer(navigation, { spaceId, containerId }, shown);
}

export function shownIn(params: ShownParams | undefined): ShownKey | null {
  if (params?.plantingId !== undefined) return { kind: 'planting', id: params.plantingId };
  if (params?.containerId !== undefined) return { kind: 'container', id: params.containerId };
  return null;
}
