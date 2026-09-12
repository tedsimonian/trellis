import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { ScrollView, StyleSheet, View } from 'react-native';

import { useThemed } from '../theme';
import { BackBar } from './app-bar';
import { ContentBlock } from './block';
import { KeyboardClear } from './keyboard-clear';
import { PUSHED_LISTED_BODY_INSET } from './pushed-listed-body-inset';
import { useFootPadding } from './screen-edges';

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
 *
 * **The page is the column a keyboard is answered on**, which is
 * `ui/keyboard-clear.tsx` and not a plain `View`. Every field this frame draws
 * has a control pinned under it, and a pinned control is exactly what an
 * edge-to-edge window leaves behind the keyboard; the naming screen is the one
 * a gardener meets. It is the page rather than the body, because what has to
 * stay on the glass is the foot outside the scroll. Nothing about a screen with
 * no field changes, because the page carries no bottom padding of its own and
 * the lift is nought while the keyboard is down.
 *
 * A screen that is a list rather than an answer starts at the top instead, and
 * may pin one control under it, which is the same pair `OnboardingFrame` draws
 * and for the same two reasons: a list centred in a tall phone reads as having
 * ended, and the control that closes an act has to stay reachable while the list
 * scrolls. `scenario-add-planting.html` is what needs both: it is setting up's
 * own shortlist with the step counter taken off, "and the screen keeps the app
 * bar it is pushed under instead".
 */

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // `flex:1;justify-content:center;padding:24px 0` on the card the purpose
    // screen was measured from, with the screen's own gutter at the sides. The
    // bottom half of that 24 is not here, because the tab bar is not drawn over
    // a pushed screen and so this is what owes the phone its own strip. See
    // `useFootPadding`.
    body: {
      flexGrow: 1,
      justifyContent: 'center',
      paddingHorizontal: tokens.layout.screenGutter,
      paddingTop: tokens.space.lg,
    },
    // The same stage for a screen that is a list. It starts at the top and takes
    // the list's own gap above it, which is what `OnboardingFrame` draws. The
    // gutter is read from `./pushed-listed-body-inset`, because it is the inset
    // of every listed body this frame draws and a settings list drawn in here is
    // measured against the track it decides.
    bodyListed: {
      flexGrow: 1,
      paddingHorizontal: PUSHED_LISTED_BODY_INSET,
      paddingTop: tokens.space.md,
    },
    // What is pinned under the list, drawn exactly as the flow frame draws it.
    foot: {
      gap: tokens.space.xs,
      paddingHorizontal: tokens.layout.screenGutter,
    },
    // The one block the screen is drawn in: the bar and the block under it take
    // the same left edge and the same width. It fills the page, because the
    // body is what grows.
    block: {
      flex: 1,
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
 * How a test finds the block under the bar.
 *
 * It carries the gap under the answer, which is the figure that has to grow by
 * whatever the phone reserved, and it has no label and no role of its own.
 */
export const PUSHED_SCREEN_BODY_ID = 'pushed-screen-body';

/**
 * How a test finds the column the keyboard is answered on.
 *
 * It is the page itself, which is what `ui/keyboard-clear.tsx` lifts: the room
 * it gives up is read off this view and nowhere else, because a lift read off
 * the field would say nothing about the control pinned under it.
 */
export const PUSHED_SCREEN_COLUMN_ID = 'pushed-screen-column';

/**
 * A screen over a tab: the way back, what it is about, and one block.
 *
 * @param props.title - What the screen is about, in the bar beside the way back.
 * @param props.backLabel - What a screen reader says in place of the chevron.
 * @param props.onBack - What the way back does.
 * @param props.children - The block, centred in what the bar left.
 * @param props.foot - One control pinned under it, or null.
 * @param props.listed - True where the block is a list and starts at the top.
 */
export function PushedScreen({
  title,
  backLabel,
  onBack,
  children,
  foot = null,
  listed = false,
}: {
  readonly title: string;
  readonly backLabel: string;
  readonly onBack: () => void;
  readonly children: React.ReactNode;
  readonly foot?: React.ReactNode;
  readonly listed?: boolean;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  // The card's own gap under whatever is at the bottom, above whatever the phone
  // reserved for its own navigation. The flow frame's 16 where a control is
  // pinned, and the block's own 24 where the block itself is the last thing.
  const footPadding = useFootPadding(foot === null ? tokens.space.lg : tokens.space.md);
  return (
    <KeyboardClear style={styles.page} testID={PUSHED_SCREEN_COLUMN_ID}>
      <ContentBlock style={styles.block}>
        <BackBar backLabel={backLabel} onBack={onBack} title={title} />
        <ScrollView
          contentContainerStyle={[
            listed ? styles.bodyListed : styles.body,
            foot === null && { paddingBottom: footPadding },
          ]}
          testID={PUSHED_SCREEN_BODY_ID}
        >
          {children}
        </ScrollView>
        {foot === null ? null : (
          <View style={[styles.foot, { paddingBottom: footPadding }]}>{foot}</View>
        )}
      </ContentBlock>
    </KeyboardClear>
  );
}
