import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { ScrollView, StyleSheet, View } from 'react-native';

import { useThemed } from './theme';
import { BackBar } from './app-bar';
import { ContentBlock } from './block';
import { KeyboardClear } from './keyboard-clear';
import { PUSHED_LISTED_BODY_INSET } from './pushed-listed-body-inset';
import { useFootPadding } from './screen-edges';

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    body: {
      flexGrow: 1,
      justifyContent: 'center',
      paddingHorizontal: tokens.layout.screenGutter,
      paddingTop: tokens.space.lg,
    },
    bodyListed: {
      flexGrow: 1,
      paddingHorizontal: PUSHED_LISTED_BODY_INSET,
      paddingTop: tokens.space.md,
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

export function PushedScreen({
  title,
  subtitle,
  backLabel,
  onBack,
  children,
  foot = null,
  listed = false,
  trailing,
}: {
  readonly title: string;
  readonly subtitle?: string | null | undefined;
  readonly backLabel: string;
  readonly onBack: () => void;
  readonly children: React.ReactNode;
  readonly foot?: React.ReactNode;
  readonly listed?: boolean;
  readonly trailing?: React.ReactNode;
}): React.JSX.Element {
  const styles = useThemed(THEMES);

  const footPadding = useFootPadding(foot === null ? tokens.space.lg : tokens.space.md);
  return (
    <KeyboardClear style={styles.page} testID={PUSHED_SCREEN_COLUMN_ID}>
      <ContentBlock style={styles.block}>
        <BackBar
          backLabel={backLabel}
          onBack={onBack}
          subtitle={subtitle}
          title={title}
          trailing={trailing}
        />
        <ScrollView
          contentContainerStyle={[
            listed ? styles.bodyListed : styles.body,
            foot === null && { paddingBottom: footPadding },
          ]}
          keyboardShouldPersistTaps="handled"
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
