import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import type { GardenStackParamList } from './params';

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
  plantingId?: string,
): void {
  const shown = { plantingId };
  if (held && spaceIsOpen(navigation, spaceId)) navigation.popTo('Space', { spaceId, ...shown });
  else navigation.popTo('Garden', shown);
}
