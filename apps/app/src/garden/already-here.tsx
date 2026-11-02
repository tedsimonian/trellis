import { color } from '@trellis/design-tokens';
import { StyleSheet, Text } from 'react-native';

import { alreadyHereLine } from './copy';
import type { PlantGroup } from './group';
import { textStyle, useThemed } from '../ui/theme';

const STILL_HERE: ReadonlySet<PlantGroup['state']> = new Set(['planned', 'sown', 'growing']);

function namesAlreadyHere(groups: readonly PlantGroup[]): readonly string[] {
  const names = groups
    .filter((group) => STILL_HERE.has(group.state))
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
  groups,
}: {
  readonly groups: readonly PlantGroup[];
}): React.JSX.Element | null {
  const styles = useThemed(THEMES);
  const names = namesAlreadyHere(groups);
  if (names.length === 0) return null;
  return (
    <Text numberOfLines={1} style={styles.line}>
      {alreadyHereLine(names)}
    </Text>
  );
}
