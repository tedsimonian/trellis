import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { LISTED_CONTENT_INSET } from './pushed-listed-body-inset';

const styles = StyleSheet.create({
  block: {
    paddingHorizontal: LISTED_CONTENT_INSET,
  },
});

export function ListedBlock({
  children,
  style,
}: {
  readonly children: React.ReactNode;
  readonly style?: StyleProp<ViewStyle>;
}): React.JSX.Element {
  return <View style={[styles.block, style]}>{children}</View>;
}
