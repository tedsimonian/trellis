import { color, type ColorScheme } from '@trellis/design-tokens';
import { useFonts } from 'expo-font';
import { StyleSheet, View } from 'react-native';

import GOOGLE_SANS_MEDIUM from '../assets/fonts/GoogleSans-Medium.ttf';
import SOURCE_SERIF_4_SEMIBOLD from '../assets/fonts/SourceSerif4-Semibold.ttf';
import { DISPLAY_FONT_FAMILY, useThemed } from './theme';

/**
 * The two faces that have to be registered with the platform before the app may
 * be drawn: the design system's serif, and Google's own face on Google's own
 * button.
 *
 * The design system sets everything that narrates in Source Serif 4 and
 * everything that asks for an action in the platform sans. Only half of that is
 * free: the sans is already on the phone, and the serif is a file this app
 * carries. `assets/fonts` holds it, with the licence it ships under.
 *
 * The second face is not the design system's at all. Google names Google Sans
 * Medium for the sign-in button, and following Google's branding rules is
 * required for app verification, so the face it names is bundled and drawn for
 * real rather than approximated with Roboto. It went to the Open Font Licence
 * this year, which it was not under when that screen was first drawn. It is used
 * on that one control and nowhere else: see `ui/google-button.tsx`.
 *
 * **A missing face is invisible, which is why this gate exists.** React Native
 * does not fail on a family it cannot find, it substitutes: iOS answers with
 * Georgia and Android answers with its own sans. So a screen drawn before the
 * file is registered looks nearly right on one platform and plainly wrong on the
 * other, and nobody notices until somebody holds the two phones side by side.
 * Bundling the serif is exactly the change that used to be deferred for this
 * reason, and a gate is what stops the deferral coming back as a defect. The
 * same argument covers Google's face, and it covers it harder: a substituted
 * label there is a rule broken rather than a surface looking off.
 */

/**
 * The name Google's face is registered under, and the name its one control asks
 * for.
 *
 * Not read from the token document, because it is not a token: the design system
 * owns nothing about that control. See `ui/google-button.tsx`.
 */
export const GOOGLE_SANS_FAMILY = 'GoogleSans-Medium';

/**
 * The faces, under the names the things that draw them ask for.
 *
 * One file each, and each is the cut that is wanted rather than a lighter one
 * the renderer is asked to thicken. Every display step in the scale asks for
 * weight 600, and Google names the Medium cut, which is 500. Bundling a regular
 * and letting the renderer synthesise the weight is how a face ends up looking
 * like a different typeface on Android, where the synthesis is a smear rather
 * than a face.
 *
 * Built once at module load. `useFonts` reads its map on the first render and
 * never again, so a fresh object per render would be a lie about what can
 * change.
 */
const FACES = {
  [DISPLAY_FONT_FAMILY]: SOURCE_SERIF_4_SEMIBOLD,
  [GOOGLE_SANS_FAMILY]: GOOGLE_SANS_MEDIUM,
} as const;

/** How a test finds the frame drawn while the faces are still being registered. */
export const BUNDLED_FONT_WAIT_ID = 'bundled-font-wait';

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
 * Holds the app until both bundled faces can be drawn in.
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
 * **A face that will not load throws, and the throw is right.** A bundled asset
 * that cannot be registered is a build defect, not a state a running app can
 * recover into, and the only alternative is to draw narrative text in a
 * substituted serif, which is the failure that is invisible on iOS. A
 * substitution says nothing.
 *
 * **What has changed since 1 September 2026 is what catches it.** This comment
 * used to say there was no error boundary over this on purpose, and that a
 * crash in a development build says what happened. The first half was true of
 * the whole app and the second was true of the wrong build: the copy on the
 * captain's handset is not a development build, so a throw there drew nothing,
 * said nothing and left the log behind a cable. It stopped at launch that way
 * on 29 August 2026 and nobody could tell from the phone what had happened. So
 * the captain changed the posture, and `CrashBoundary` in `crash/boundary.tsx`
 * now stands outside this gate and draws what was thrown. The throw is still the
 * right answer here; it is simply no longer a silent one.
 *
 * @param props.children - Everything that may be drawn once the faces are there.
 * @returns The children, or the canvas while the faces are being registered.
 * @throws {Error} When a bundled face cannot be registered.
 */
export function BundledFontGate({
  children,
}: {
  readonly children: React.ReactNode;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const [loaded, error] = useFonts(FACES);

  if (error !== null) {
    throw new Error(
      `A bundled face of ${Object.keys(FACES).join(' and ')} could not be registered, so no surface can be drawn: ${error.message}`,
    );
  }

  if (!loaded) return <View style={styles.canvas} testID={BUNDLED_FONT_WAIT_ID} />;
  return <>{children}</>;
}
