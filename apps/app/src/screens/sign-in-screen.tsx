import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { SignInOutcome } from '../google-auth';
import {
  CONTINUE_WITH_GOOGLE,
  FIRST_RUN_NOTE,
  FIRST_RUN_PROMISE,
  FIRST_RUN_TITLE,
  RETURNING_PROVIDER_LINE,
  RETURNING_TITLE,
} from '../sign-in/copy';
import { textStyle, useScheme, useThemed } from '../theme';
import { PRIMARY_ICON_SIZE, PrimaryButton } from '../ui/controls';
import { CheckIcon } from '../ui/icons';
import { PlaceholderLogo } from '../ui/logo-placeholder';
import { RestBand } from '../ui/weather-band';

/**
 * The first surface anybody sees, drawn the way the design system draws it.
 *
 * `scenario-onboarding.html` states this screen in full, and it is severe about
 * it: a mark, a title, one line, and Continue with Google. There is no second
 * provider, no path past it and nothing to skip, and the card's own table says
 * so. Adding anything here is adding a decision to the one screen the product
 * cannot afford one on.
 *
 * The layout is the card's: the mark, the title and the line sit in a stage that
 * takes whatever height is left and centres itself in it, and the control sits
 * in a foot pinned to the bottom. That is what keeps the button under a thumb on
 * a tall phone and off the bottom edge on a short one. The stage scrolls and the
 * foot does not, which is the card's own container: at the largest font setting
 * Android offers, a three-line promise under a 28dp title would otherwise push
 * the mark off the top of a short phone with nothing to scroll back to.
 *
 * **Two variants, and which one is drawn is a fact rather than a guess.** A
 * gardener whose phone has signed in before is met with Welcome back and a band
 * naming the provider they used; a first run is met with the product's name and
 * what it promises to do. `hasSignedInBefore` reads that from Play Services.
 *
 * The card pairs Welcome back with a second line about how long the gardener has
 * been away and that nothing has gone wrong. It is not drawn here: it is a claim
 * about a garden, and nothing signed out has read one. See `sign-in/copy.ts`.
 *
 * The title takes `actionTitle` rather than the card's `displayLarge`. Source
 * Serif 4 is not bundled yet and must never fall back to a system serif, so
 * every surface takes the nearest text step until `expo-font` carries the file,
 * the same substitution the date header makes. It is also the step the type
 * scale names for exactly this surface: the action moment, the one thing being
 * asked for.
 */

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // The one control, and whatever has to be said about it, pinned to the
    // bottom of the screen. One gap rather than a margin on each line, because
    // the card sets the same 12dp above the note as below the band and only one
    // of the two is ever drawn. The padding under it is added to the phone's
    // bottom inset at draw time, so the card's 16dp is measured from the
    // gesture bar rather than from the edge of the glass.
    foot: {
      gap: tokens.space.sm,
    },
    note: {
      ...textStyle('bodyMedium'),
      color: color('text.muted', scheme),
      textAlign: 'center',
    },
    page: {
      backgroundColor: color('bg.canvas', scheme),
      flex: 1,
      paddingHorizontal: tokens.layout.screenGutter,
    },
    // What went wrong last time, in the same shape every other surface in this
    // app states a failure: the late ink, one step below the label, under the
    // control that failed rather than over the whole screen.
    problem: {
      ...textStyle('bodyMedium'),
      color: color('status.late.ink', scheme),
      textAlign: 'center',
    },
    promise: {
      ...textStyle('bodyLarge'),
      color: color('text.secondary', scheme),
      marginTop: tokens.space.sm,
    },
    // The stage takes whatever height the foot leaves it.
    scroll: {
      flex: 1,
    },
    // Everything above the control, centred in that height while it fits and
    // scrolling once it does not.
    stage: {
      flexGrow: 1,
      justifyContent: 'center',
      paddingVertical: tokens.space.lg,
    },
    title: {
      ...textStyle('actionTitle'),
      color: color('text.primary', scheme),
      marginTop: tokens.space.md,
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/** What the screen needs to draw itself and to start a sign-in. */
export interface SignInScreenProps {
  /**
   * Whether this phone has signed in with Google before, which is what picks
   * between the two variants the design system states.
   */
  readonly returning: boolean;
  /** Starts the sign-in and answers with what happened. */
  readonly onSignIn: () => Promise<SignInOutcome>;
}

/**
 * The sign-in screen, in whichever of its two variants applies.
 *
 * A cancelled sign-in clears the message rather than setting one, because
 * closing the account chooser is not an error.
 *
 * @param props.returning - True where the phone has signed in with Google before.
 * @param props.onSignIn - Starts the sign-in and answers with what happened.
 * @returns The screen.
 */
export function SignInScreen({ returning, onSignIn }: SignInScreenProps): React.JSX.Element {
  const scheme = useScheme();
  const styles = useThemed(THEMES);
  const insets = useSafeAreaInsets();
  const [signingIn, setSigningIn] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  // The card's 16dp under the control, above whatever the phone reserves for
  // its own navigation. The tab bar reads the same inset for the same reason:
  // Android gesture navigation and three-button navigation give different
  // answers on one device, so a fixed number is wrong on half of them.
  const footPadding = insets.bottom + tokens.space.md;

  const handleSignIn = async (): Promise<void> => {
    setSigningIn(true);
    try {
      const outcome = await onSignIn();
      setProblem(outcome.kind === 'failed' ? outcome.message : null);
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <View style={styles.page}>
      <ScrollView contentContainerStyle={styles.stage} style={styles.scroll}>
        <PlaceholderLogo />
        <Text style={styles.title}>{returning ? RETURNING_TITLE : FIRST_RUN_TITLE}</Text>
        {returning ? null : <Text style={styles.promise}>{FIRST_RUN_PROMISE}</Text>}
      </ScrollView>
      <View style={[styles.foot, { paddingBottom: footPadding }]}>
        {returning ? <RestBand sentence={RETURNING_PROVIDER_LINE} /> : null}
        <PrimaryButton
          disabled={signingIn}
          icon={<CheckIcon color={color('action.primaryLabel', scheme)} size={PRIMARY_ICON_SIZE} />}
          label={CONTINUE_WITH_GOOGLE}
          onPress={() => {
            void handleSignIn();
          }}
        />
        {/* One line under the control, never two. A failure is the thing the
            gardener has to read, so while there is one it takes the slot the
            note would have had; the note is still true and comes back the
            moment the failure clears. The card gives the returning variant no
            note at all, so there it is the only line that can appear. */}
        {problem === null ? null : <Text style={styles.problem}>{problem}</Text>}
        {problem === null && !returning ? <Text style={styles.note}>{FIRST_RUN_NOTE}</Text> : null}
      </View>
    </View>
  );
}
