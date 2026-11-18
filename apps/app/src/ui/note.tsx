import { tokens } from '@trellis/design-tokens';
import { StyleSheet } from 'react-native';

import { BodyText } from './body-text';

const styles = StyleSheet.create({
  note: {
    marginTop: tokens.space.md,
  },
});

export function Note({ children }: { readonly children: string }): React.JSX.Element {
  return (
    <BodyText style={styles.note} tone="muted">
      {children}
    </BodyText>
  );
}
