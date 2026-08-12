import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { ScrollView, StyleSheet, View } from 'react-native';

import { useThemed } from '../theme';
import { BackBar } from './app-bar';

/**
 * The frame every screen pushed over a tab is drawn in.
 *
 * `component-surfaces.html` gives the product four destinations and nothing
 * competing with them, so a screen that answers one question about one thing is
 * pushed over the tab it came from rather than being a fifth place. Two of them
 * exist: what one bed is for, and what a plan holds. Both are the same frame,
 * and it was written twice before it was written once.
 *
 * The bar carries the way back and the name of what the screen is about, and
 * nothing else. The block under it is centred in whatever the bar left, and it
 * grows rather than fills, so a long answer scrolls instead of being clipped.
 */

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // `flex:1;justify-content:center;padding:24px 0` on the card the purpose
    // screen was measured from, with the screen's own gutter at the sides.
    body: {
      flexGrow: 1,
      justifyContent: 'center',
      paddingHorizontal: tokens.layout.screenGutter,
      paddingVertical: tokens.space.lg,
    },
    page: {
      backgroundColor: color('bg.canvas', scheme),
      flex: 1,
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/**
 * A screen over a tab: the way back, what it is about, and one block.
 *
 * @param props.title - What the screen is about, in the bar beside the way back.
 * @param props.backLabel - What a screen reader says in place of the chevron.
 * @param props.onBack - What the way back does.
 * @param props.children - The block, centred in what the bar left.
 */
export function PushedScreen({
  title,
  backLabel,
  onBack,
  children,
}: {
  readonly title: string;
  readonly backLabel: string;
  readonly onBack: () => void;
  readonly children: React.ReactNode;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View style={styles.page}>
      <BackBar backLabel={backLabel} onBack={onBack} title={title} />
      <ScrollView contentContainerStyle={styles.body}>{children}</ScrollView>
    </View>
  );
}
