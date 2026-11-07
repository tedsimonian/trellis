import { Text } from 'react-native';

import { tasksPausedLine } from '../../day/copy';
import type { PausedSpaces } from '../../day/day';
import { useThemed } from '../../ui/theme';
import { TASKS_THEMES } from './styles';

export function PausedNote({
  paused,
}: {
  readonly paused: PausedSpaces;
}): React.JSX.Element | null {
  const styles = useThemed(TASKS_THEMES);
  if (paused.spaces.length === 0) return null;
  return (
    <Text style={styles.closedSowing}>
      {tasksPausedLine(paused.spaces.map(({ name }) => name))}
    </Text>
  );
}
