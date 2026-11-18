import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet } from 'react-native';

import { themed } from '../../ui/theme';

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    block: {
      flex: 1,
    },
    closedSowings: {
      alignSelf: 'stretch',
      gap: tokens.space.xs,
    },
    finished: {
      paddingTop: tokens.space.lg,
    },
    footer: {
      gap: tokens.touch.gap,
      paddingBottom: tokens.space.md,
      paddingHorizontal: tokens.layout.screenGutter,
    },
    header: {
      alignSelf: 'stretch',
      marginHorizontal: -tokens.layout.screenGutter,
    },
    list: {
      gap: tokens.space.sm,
      paddingBottom: tokens.space.lg,
      paddingHorizontal: tokens.layout.screenGutter,
    },
    open: {
      gap: tokens.space.md,
      paddingBottom: tokens.space.sm,
    },
    page: {
      backgroundColor: color('bg.canvas', scheme),
      flex: 1,
    },
    stage: {
      flexGrow: 1,
      paddingBottom: tokens.space.md,
      paddingHorizontal: tokens.layout.screenGutter,
    },
    stageBody: {
      alignItems: 'center',
      gap: tokens.space.md,
      paddingTop: tokens.space.lg,
    },
  });
}

export const TASKS_THEMES = themed(createStyles);
