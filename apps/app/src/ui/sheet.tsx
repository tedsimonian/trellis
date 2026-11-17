import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { Modal, StyleSheet, Text, View } from 'react-native';

import { textStyle, useThemed } from './theme';
import { ContentBlock } from './block';
import { elevation } from './elevation';
import { useFootPadding } from './screen-edges';
import { useReducedMotion } from './use-reduced-motion';
import { Pressable } from './pressable';

const SHEET_MAX_HEIGHT = '85%';

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    boundary: {
      ...textStyle('bodyMedium'),
      color: color('text.secondary', scheme),
      paddingBottom: tokens.space.xs,
    },
    grab: {
      alignSelf: 'center',
      backgroundColor: color('border.strong', scheme),
      borderRadius: tokens.radius.pill,
      height: tokens.space['2xs'],
      marginBottom: tokens.space.sm,
      width: tokens.touch.min,
    },
    body: {
      flexShrink: 1,
    },
    heading: {
      ...textStyle('displayHeader'),
      color: color('text.primary', scheme),
    },
    headingAlone: {
      paddingBottom: tokens.space.xs,
    },
    scrim: {
      ...StyleSheet.absoluteFill,
    },
    // `opacity` fades everything a view draws, the focus ring included, so the dimming sits on its
    // own view inside the target rather than on the target.
    scrimFill: {
      backgroundColor: tokens.scrim.color,
      flexGrow: 1,
      opacity: tokens.scrim.opacity,
    },
    sheet: {
      backgroundColor: color('bg.raised', scheme),
      borderTopColor: color('border.hairline', scheme),
      borderTopLeftRadius: tokens.radius.xl,
      borderTopRightRadius: tokens.radius.xl,
      borderTopWidth: tokens.border.hairline,
      flexShrink: 1,
      alignSelf: 'center',
      maxHeight: SHEET_MAX_HEIGHT,
      maxWidth: tokens.layout.sheetMax,
      paddingHorizontal: tokens.layout.screenGutter,
      paddingTop: tokens.space.xs,
      ...elevation('sheet'),
      width: '100%',
    },
    surface: {
      flex: 1,
      justifyContent: 'flex-end',
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

const SHEET_SURFACE_ID = 'sheet-surface';

export function SheetGrab(): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={styles.grab}
    />
  );
}

export function SheetHead({
  heading,
  boundary,
}: {
  readonly heading: string;
  readonly boundary?: string | undefined;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <>
      <Text
        accessibilityRole="header"
        style={boundary === undefined ? [styles.heading, styles.headingAlone] : styles.heading}
      >
        {heading}
      </Text>
      {boundary === undefined ? null : <Text style={styles.boundary}>{boundary}</Text>}
    </>
  );
}

/**
 * Draws a sheet over a scrim that dismisses it when tapped. The dimming sits on its own view inside the scrim's target, because `opacity` would also fade the target's focus ring.
 */
export function SheetSurface({
  onDismiss,
  dismissLabel,
  children,
}: {
  readonly onDismiss: () => void;
  readonly dismissLabel: string;
  readonly children: React.ReactNode;
}): React.JSX.Element {
  const styles = useThemed(THEMES);

  const footPadding = useFootPadding(tokens.space.md);

  const reduced = useReducedMotion();
  return (
    <Modal
      animationType={reduced ? 'none' : 'slide'}
      onRequestClose={onDismiss}
      transparent
      visible
    >
      <View style={styles.surface}>
        <Pressable
          accessibilityLabel={dismissLabel}
          accessibilityRole="button"
          onPress={onDismiss}
          style={styles.scrim}
        >
          <View style={styles.scrimFill} />
        </Pressable>
        <View style={[styles.sheet, { paddingBottom: footPadding }]} testID={SHEET_SURFACE_ID}>
          <SheetGrab />
          <ContentBlock gutter={0} style={styles.body}>
            {children}
          </ContentBlock>
        </View>
      </View>
    </Modal>
  );
}
