import { color } from '@trellis/design-tokens';
import { takesRoom, type GardenSpace } from '@trellis/domain';
import { StyleSheet, Text } from 'react-native';

import { alreadyHereLine } from './copy';
import type { PlantGroup } from './group';
import { textStyle, useThemed } from '../ui/theme';

function namesAlreadyHere(space: GardenSpace, groups: readonly PlantGroup[]): readonly string[] {
  const roomTaken = new Set(space.plantings.filter(takesRoom).map((planting) => planting.id));
  const names = groups
    .filter((group) => roomTaken.has(group.plantingId))
    .map((group) => group.cropName.toLowerCase());
  return [...new Set(names)];
}

const THEMES = {
  light: StyleSheet.create({
    line: { ...textStyle('bodyMedium'), color: color('text.secondary', 'light') },
  }),
  dark: StyleSheet.create({
    line: { ...textStyle('bodyMedium'), color: color('text.secondary', 'dark') },
  }),
} as const;

export function AlreadyHere({
  space,
  groups,
}: {
  readonly space: GardenSpace;
  readonly groups: readonly PlantGroup[];
}): React.JSX.Element | null {
  const styles = useThemed(THEMES);
  const names = namesAlreadyHere(space, groups);
  if (names.length === 0) return null;
  return (
    <Text numberOfLines={1} style={styles.line}>
      {alreadyHereLine(names)}
    </Text>
  );
}
