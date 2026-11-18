import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, View } from 'react-native';

import { useThemed } from './theme';
import { ContentBlock } from './block';
import { KeyboardClear } from './keyboard-clear';
import { SETTINGS_LIST_INSET } from './settings-list-inset';
import { useFootPadding } from './screen-edges';
import { TitledScroll } from './titled-scroll';

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    gutter: {
      flexGrow: 1,
      paddingHorizontal: tokens.layout.screenGutter,
      paddingTop: tokens.space.md,
    },
    listed: {
      flexGrow: 1,
      paddingHorizontal: SETTINGS_LIST_INSET,
      paddingTop: tokens.space.md,
    },
    settings: {
      gap: tokens.space.md,
      paddingHorizontal: SETTINGS_LIST_INSET,
      paddingTop: tokens.space.xs,
    },
    foot: {
      gap: tokens.space.xs,
      paddingHorizontal: tokens.layout.screenGutter,
    },
    block: {
      flex: 1,
    },
    page: {
      backgroundColor: color('bg.canvas', scheme),
      flex: 1,
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

const PUSHED_SCREEN_BODY_ID = 'pushed-screen-body';

const PUSHED_SCREEN_COLUMN_ID = 'pushed-screen-column';

/**
 * Draws a screen pushed over a tab, with a back control, a title and a scrolling body.
 *
 * @param body - `gutter` insets the body by the screen gutter; `listed` insets it less, for rows that pad themselves; `settings` stacks groups of rows a gap apart.
 */
export function PushedScreen({
  title,
  subtitle,
  backLabel,
  onBack,
  children,
  foot = null,
  body = 'gutter',
  trailing,
}: {
  readonly title: string;
  readonly subtitle?: string | null | undefined;
  readonly backLabel: string;
  readonly onBack: () => void;
  readonly children: React.ReactNode;
  readonly foot?: React.ReactNode;
  readonly body?: 'gutter' | 'listed' | 'settings';
  readonly trailing?: React.ReactNode;
}): React.JSX.Element {
  const styles = useThemed(THEMES);

  const footPadding = useFootPadding(foot === null ? tokens.space.lg : tokens.space.md);
  return (
    <KeyboardClear style={styles.page} testID={PUSHED_SCREEN_COLUMN_ID}>
      <ContentBlock style={styles.block}>
        <TitledScroll
          backLabel={backLabel}
          foot={
            foot === null ? null : (
              <View style={[styles.foot, { paddingBottom: footPadding }]}>{foot}</View>
            )
          }
          contentStyle={[styles[body], foot === null && { paddingBottom: footPadding }]}
          keyboardShouldPersistTaps="handled"
          onBack={onBack}
          subtitle={subtitle}
          testID={PUSHED_SCREEN_BODY_ID}
          title={title}
          trailing={trailing}
        >
          {children}
        </TitledScroll>
      </ContentBlock>
    </KeyboardClear>
  );
}
