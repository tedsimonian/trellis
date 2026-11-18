import { tokens } from '@trellis/design-tokens';
import { StyleSheet, View } from 'react-native';

const styles = StyleSheet.create({
  page: {
    gap: tokens.space.md,
  },
});

export function SensorPage({
  children,
}: {
  readonly children: React.ReactNode;
}): React.JSX.Element {
  return <View style={styles.page}>{children}</View>;
}
