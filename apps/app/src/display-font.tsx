import { color, type ColorScheme } from '@trellis/design-tokens';
import { useFonts } from 'expo-font';
import { StyleSheet, View } from 'react-native';

import SOURCE_SERIF_4_SEMIBOLD from '../assets/fonts/SourceSerif4-Semibold.ttf';
import { DISPLAY_FONT_FAMILY, useThemed } from './theme';

/**
 * The one thing that has to be true before a narrative surface may be drawn: the
 * system's serif is registered with the platform.
 *
 * The design system sets everything that narrates in Source Serif 4 and
 * everything that asks for an action in the platform sans. Only half of that is
 * free: the sans is already on the phone, and the serif is a file this app
 * carries. `assets/fonts` holds it, with the licence it ships under.
 *
 * **A missing face is invisible, which is why this gate exists.** React Native
 * does not fail on a family it cannot find, it substitutes: iOS answers with
 * Georgia and Android answers with its own sans. So a screen drawn before the
 * file is registered looks nearly right on one platform and plainly wrong on the
 * other, and nobody notices until somebody holds the two phones side by side.
 * Bundling the serif is exactly the change that used to be deferred for this
 * reason, and a gate is what stops the deferral coming back as a defect.
 */

/**
 * The face, under the name the type scale asks for.
 *
 * One file, and it is the semi-bold cut rather than the regular one, because
 * every display step in the scale asks for weight 600. Bundling the regular and
 * letting the renderer thicken it is how a serif ends up looking like a different
 * typeface on Android, where the synthesis is a smear rather than a face.
 *
 * Built once at module load. `useFonts` reads its map on the first render and
 * never again, so a fresh object per render would be a lie about what can
 * change.
 */
const FACES = { [DISPLAY_FONT_FAMILY]: SOURCE_SERIF_4_SEMIBOLD } as const;

/** How a test finds the frame drawn while the face is still being registered. */
export const DISPLAY_FONT_WAIT_ID = 'display-font-wait';

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    canvas: {
      backgroundColor: color('bg.canvas', scheme),
      flex: 1,
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/**
 * Holds the app until the serif can be drawn in.
 *
 * **What the first frame is: the canvas, in the palette the app resolved to, and
 * nothing on it.** Registering a face is a read of a file the binary already
 * carries, so this is a frame or two and never a wait. It is the same answer the
 * session's own loading state gives, and for the same reason the states card
 * gives there: the loading vocabulary in this system is a skeleton or nothing,
 * and nothing here is known yet, so a spinner would be an animation the gardener
 * never sees finish. Drawing the canvas means the first paint is already the
 * right colour and only the text arrives.
 *
 * The alternative, drawing the screen and letting the type change under it, is
 * the flash of substituted typeface this whole gate exists to prevent. It is
 * worse than a blank frame: a reader who has started a sentence has to start it
 * again.
 *
 * **A face that will not load throws.** There is no error boundary over this on
 * purpose. A bundled asset that cannot be registered is a build defect, not a
 * state a running app can recover into, and the only alternative is to draw
 * narrative text in a substituted serif, which is the failure that is invisible
 * on iOS. A crash in a development build says what happened; a substitution says
 * nothing.
 *
 * @param props.children - Everything that may be drawn once the face is there.
 * @returns The children, or the canvas while the face is being registered.
 * @throws {Error} When the bundled face cannot be registered.
 */
export function DisplayFontGate({
  children,
}: {
  readonly children: React.ReactNode;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const [loaded, error] = useFonts(FACES);

  if (error !== null) {
    throw new Error(
      `The bundled display face ${DISPLAY_FONT_FAMILY} could not be registered, so no narrative surface can be drawn: ${error.message}`,
    );
  }

  if (!loaded) return <View style={styles.canvas} testID={DISPLAY_FONT_WAIT_ID} />;
  return <>{children}</>;
}
