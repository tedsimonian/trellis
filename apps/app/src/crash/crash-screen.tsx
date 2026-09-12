import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { ScrollView, StyleSheet, Text, View, useColorScheme } from 'react-native';

import { type BuildIdentity } from '../build-identity';
import { textStyle } from '../type';
import { PROSE_MEASURE } from '../ui/prose';
import { STATUS_BAR_STRIP } from '../ui/status-strip';
import { THIS_BUILD, buildLine, commitLine } from '../you/copy';
import {
  COULD_NOT_START_HEADING,
  COULD_NOT_START_SENTENCE,
  NO_STACK_RECORDED,
  WHAT_STOPPED_IT,
  WHERE_IT_STOPPED,
} from './copy';
import { type Crash } from './crash';

/**
 * The one screen this app draws when it could not start.
 *
 * **It is built out of the design system and departs from it in three places**,
 * and every one of them is the same departure: this surface has to be drawable
 * when the thing it would ordinarily read is the thing that broke. All three are
 * staged in `docs/design-requests/2026-09-01-the-app-could-not-start.md`.
 *
 * *The palette comes from the platform rather than from `ThemeProvider`.* Every
 * other surface reads `useScheme()`, which resolves the gardener's setting
 * against the light around the phone. That provider sits inside `App`, and this
 * screen is drawn above `App` and sometimes instead of it, so there is no
 * provider to read; `use-theme` also reaches the ambient light sensor, the
 * phone's brightness and device storage, which are three module bodies this
 * screen cannot afford to depend on. React Native's own `useColorScheme` is the
 * phone's answer to the same question, and the token roles it feeds are the
 * system's own. What is lost is the ambient override and the cross fade, and
 * neither is worth a screen that cannot draw.
 *
 * *The type is text steps only.* A display step asks for the bundled serif, and
 * one of the things this screen is drawn for is `BundledFontGate` throwing, so
 * the face may not be registered at all. An unregistered family substitutes
 * silently, which would put this screen in Georgia on one phone and a sans on
 * another. `type.ts` says the rest.
 *
 * *It keeps a flat strip at the top and a spacing step at the foot.* Every other
 * surface pays the phone whatever it reserved, through `useSafeAreaInsets`, and
 * that hook throws without `SafeAreaProvider`, which is inside `App` too. So the
 * head takes `STATUS_BAR_STRIP` flat rather than as a floor under the phone's
 * own figure, and the foot takes a spacing step. The body scrolls, so nothing is
 * lost where the phone's navigation is deeper than the step.
 *
 * **Nothing leaves the handset.** There is no control on this screen, no retry
 * and no way to send anything anywhere; `crash.ts` says why in full. The message
 * and the stack are selectable, and a person copying them is the whole of how a
 * report travels.
 */

/** How a test finds the screen, which carries no heading a route could be read from. */
export const CRASH_SCREEN_ID = 'crash-screen';

/** What the screen is drawn from. */
export interface CrashScreenProps {
  /** What was thrown. */
  readonly crash: Crash;
  /** Which build was drawing when it happened, either half of which may be null. */
  readonly build: BuildIdentity;
}

/**
 * Says what stopped the app, and what it means for the garden.
 *
 * @param props - The crash and the build that met it.
 * @returns The whole screen, drawn edge to edge.
 */
export function CrashScreen({ crash, build }: CrashScreenProps): React.JSX.Element {
  // Anything that is not explicitly dark is light, which is the reading
  // `use-theme.ts` already takes: the platform publishes `unspecified` and
  // `null` beside the two real answers, and neither of those is a request for
  // the dark palette.
  const styles = useColorScheme() === 'dark' ? THEMES.dark : THEMES.light;

  return (
    <View style={styles.screen} testID={CRASH_SCREEN_ID}>
      <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.card}>
          <Text style={styles.heading}>{COULD_NOT_START_HEADING}</Text>
          <Text style={styles.sentence}>{COULD_NOT_START_SENTENCE}</Text>
        </View>

        {/*
          Which copy is drawing this, in the two lines the Account screen already
          states it in. The marketing version is deliberately not a third: it is
          `0.1.0` and has not moved since the app shell landed, so it would read
          the same on every report ever filed, while the version code is what
          expo.dev lists a build under and the commit is what a maintainer can
          check out. A build identity said two ways would also be two things to
          keep in step.
        */}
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
 * Both palettes, built once at module load.
 *
 * The same shape every drawn file in this app keeps: `StyleSheet.create` runs
 * twice for the life of the process rather than once per render, and the React
 * Compiler has no way to reach it.
 *
 * @param scheme - The palette to build.
 * @returns The styles for it.
 */
function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // The design system's own block for something the app has to say went
    // wrong: `.card.ruled.late` in `ds-shared.css`, which `RuledCard` in
    // `ui/statements.tsx` draws for every other failure in the product. It is
    // restated here rather than reused because that component reads the theme
    // through `useThemed`, and this screen has no theme above it.
    //
    // It is restated as that card stands today, which is on the late hue's own
    // paper rather than on `bg.raised` at `radius.md`: a restatement that kept
    // the box the card used to draw would be this one screen going on saying a
    // failure looks like a job. See `RuledCard` for the whole of the reasoning.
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
      paddingTop: STATUS_BAR_STRIP,
    },
    // The raw words of whatever threw, and the stack under them. A maintainer
    // reads these, so they are the smallest sentence-case body step rather than
    // anything smaller: `legend` at 13 is the window bar's own step and the
    // outdoor floor is what stops this reaching for one below it.
    detail: {
      ...textStyle('bodyMedium'),
      color: color('text.secondary', scheme),
    },
    // The heading and the sentence inside the card are the hue's own ink, which
    // is the other half of the card standing on the hue's own paper. Every other
    // line on this screen is outside the card and is unmoved.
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
