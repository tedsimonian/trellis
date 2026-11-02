import { tokens } from '@trellis/design-tokens';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

const BLOCK_MIN = tokens.layout.containerMin + tokens.layout.screenGutter * 2;

const styles = StyleSheet.create({
  block: {
    alignSelf: 'center',
    maxWidth: tokens.layout.contentMax,
    minWidth: BLOCK_MIN,
    width: '100%',
  },
});

export function ContentBlock({
  children,
  style,
  gutter = tokens.layout.screenGutter,
}: {
  readonly children: React.ReactNode;
  readonly style?: StyleProp<ViewStyle>;
  readonly gutter?: number;
}): React.JSX.Element {
  const floored =
    gutter === tokens.layout.screenGutter
      ? styles.block
      : [styles.block, { minWidth: tokens.layout.containerMin + gutter * 2 }];
  return <View style={[floored, style]}>{children}</View>;
}
