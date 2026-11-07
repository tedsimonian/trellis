import { Text, View } from 'react-native';

import { useThemed } from '../../ui/theme';
import { TASKS_THEMES } from './styles';

export function ClosedSowings({
  lines,
}: {
  readonly lines: readonly string[];
}): React.JSX.Element | null {
  const styles = useThemed(TASKS_THEMES);
  if (lines.length === 0) return null;
  return (
    <View style={styles.closedSowings}>
      {lines.map((line) => (
        <Text key={line} style={styles.closedSowing}>
          {line}
        </Text>
      ))}
    </View>
  );
}
