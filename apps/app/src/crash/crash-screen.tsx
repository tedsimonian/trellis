import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { ScrollView, StyleSheet, Text, View, useColorScheme } from 'react-native';

import { type BuildIdentity } from '../device/build-identity';
import { textStyle } from '../ui/type';
import { PROSE_MEASURE } from '../ui/prose';
import { STATUS_BAR_STRIP } from '../ui/status-strip';
import {
  COULD_NOT_START_HEADING,
  COULD_NOT_START_SENTENCE,
  NO_STACK_RECORDED,
  THIS_BUILD,
  WHAT_STOPPED_IT,
  WHERE_IT_STOPPED,
  buildLine,
  commitLine,
} from './copy';
import { type Crash } from './crash';

const CRASH_SCREEN_ID = 'crash-screen';

export interface CrashScreenProps {
  readonly crash: Crash;
  readonly build: BuildIdentity;
}

export function CrashScreen({ crash, build }: CrashScreenProps): React.JSX.Element {
  // React Native's `useColorScheme` also answers `unspecified` and `null`, and neither asks for dark.
  const styles = useColorScheme() === 'dark' ? THEMES.dark : THEMES.light;

  return (
    <View style={styles.screen} testID={CRASH_SCREEN_ID}>
      <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.card}>
          <Text accessibilityRole="header" style={styles.heading}>
            {COULD_NOT_START_HEADING}
          </Text>
          <Text style={styles.sentence}>{COULD_NOT_START_SENTENCE}</Text>
        </View>

        <View style={styles.block}>
          <Text style={styles.legend}>{THIS_BUILD}</Text>
          <Text selectable style={styles.detail}>
            {buildLine(build.versionCode)}
          </Text>
          <Text selectable style={styles.detail}>
            {commitLine(build.commit)}
          </Text>
        </View>

        <View style={styles.block}>
          <Text style={styles.legend}>{WHAT_STOPPED_IT}</Text>
          <Text selectable style={styles.message}>
            {crash.message}
          </Text>
        </View>

        <View style={styles.block}>
          <Text style={styles.legend}>{WHERE_IT_STOPPED}</Text>
          <Text selectable style={styles.detail}>
            {crash.stack ?? NO_STACK_RECORDED}
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

/**
 * Builds the crash screen's styles. They ask for no display type, because the crash can come
 * before the fonts are registered and an unregistered family substitutes silently. They pad by the
 * status bar strip, because the screen draws outside the `SafeAreaProvider` that
 * `useSafeAreaInsets` needs.
 */
function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    card: {
      backgroundColor: color('status.late.surface', scheme),
      borderColor: color('status.late.line', scheme),
      borderLeftColor: color('status.late.base', scheme),
      borderLeftWidth: tokens.border.heavy,
      borderRadius: tokens.radius.sm,
      borderWidth: tokens.border.hairline,
      gap: tokens.space.sm,
      paddingBottom: tokens.space.md,
      paddingHorizontal: tokens.space.md,
      paddingTop: tokens.space.sm,
    },
    block: {
      gap: tokens.space['2xs'],
    },
    body: {
      gap: tokens.space.lg,
      paddingBottom: tokens.space.xl,
      paddingHorizontal: tokens.layout.screenGutter,
      // `useSafeAreaInsets` throws without a `SafeAreaProvider`, which is inside `App` and above this
      // screen.
      paddingTop: STATUS_BAR_STRIP,
    },
    detail: {
      ...textStyle('bodyMedium'),
      color: color('text.secondary', scheme),
    },
    heading: {
      ...textStyle('titleMedium'),
      color: color('status.late.ink', scheme),
    },
    legend: {
      ...textStyle('labelSmall'),
      color: color('text.muted', scheme),
    },
    message: {
      ...textStyle('bodyMedium'),
      color: color('text.primary', scheme),
    },
    screen: {
      backgroundColor: color('bg.canvas', scheme),
      flex: 1,
    },
    sentence: {
      ...textStyle('bodyMedium'),
      ...PROSE_MEASURE,
      color: color('status.late.ink', scheme),
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') };
