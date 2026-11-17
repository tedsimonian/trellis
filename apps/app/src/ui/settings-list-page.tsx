import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, View } from 'react-native';

import { ContentBlock } from './block';
import { useFootPadding } from './screen-edges';
import { SETTINGS_LIST_INSET } from './settings-list-inset';
import { useThemed } from './theme';
import { TitledScroll } from './titled-scroll';

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    block: {
      flex: 1,
    },
    list: {
      gap: tokens.space.md,
      paddingHorizontal: SETTINGS_LIST_INSET,
      paddingTop: tokens.space.xs,
    },
    page: {
      backgroundColor: color('bg.canvas', scheme),
      flex: 1,
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

export interface SettingsListPageProps {
  readonly title: string;
  readonly subtitle: string | null;
  readonly backLabel: string;
  readonly onBack: () => void;
  readonly trailing?: React.ReactNode;
  readonly children: React.ReactNode;
}

export function SettingsListPage({
  title,
  subtitle,
  backLabel,
  onBack,
  trailing,
  children,
}: SettingsListPageProps): React.JSX.Element {
  const styles = useThemed(THEMES);
  const footPadding = useFootPadding(tokens.space.lg);
  return (
    <View style={styles.page}>
      <ContentBlock style={styles.block}>
        <TitledScroll
          backLabel={backLabel}
          contentStyle={[styles.list, { paddingBottom: footPadding }]}
          onBack={onBack}
          subtitle={subtitle}
          title={title}
          trailing={trailing}
        >
          {children}
        </TitledScroll>
      </ContentBlock>
    </View>
  );
}
