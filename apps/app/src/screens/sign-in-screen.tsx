import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import type { SignInOutcome } from '../google-auth';
import {
  CONTINUE_WITH_GOOGLE,
  COULD_NOT_SIGN_YOU_IN,
  FIRST_RUN_NOTE,
  FIRST_RUN_PROMISE,
  FIRST_RUN_TITLE,
  RETURNING_PROVIDER_LINE,
  RETURNING_TITLE,
  SIGNING_YOU_IN,
} from '../sign-in/copy';
import { textStyle, useThemed } from '../theme';
import { AppMark } from '../ui/app-mark';
import { ContentBlock } from '../ui/block';
import { useFootPadding } from '../ui/screen-edges';
import { GoogleButton } from '../ui/google-button';
import { FailureCard } from '../ui/statements';
import { Band } from '../ui/band';
import { PROSE_MEASURE } from '../ui/prose';
import { StandingScreen } from '../ui/way-out';

/**
 * The first surface anybody sees, drawn the way the design system draws it.
 *
 * `screens-sign-in.html` states this screen in full, and it is severe about it:
 * a mark, a title, one line, and Continue with Google. There is no second
 * provider, no path past it and nothing to skip, and the card's own table says
 * so. Adding anything here is adding a decision to the one screen the product
 * cannot afford one on.
 *
 * The layout is the card's: the mark, the title and the line sit in a stage that
 * takes whatever height is left and centres itself in it, and the control sits
 * in a foot pinned to the bottom. That is what keeps the button under a thumb on
 * a tall phone and off the bottom edge on a short one. The stage scrolls and the
 * foot does not, which is the card's own container: at the largest font setting
 * Android offers, a three-line promise under a 32dp title would otherwise push
 * the mark off the top of a short phone with nothing to scroll back to.
 *
 * **Two variants, and which one is drawn is a fact rather than a guess.** A
 * gardener whose phone has signed in before is met with Welcome back and a band
 * naming the provider they used; a first run is met with the product's name and
 * what it promises to do. `hasSignedInBefore` reads that from Play Services.
 *
 * The card pairs Welcome back with a second line about how long the gardener has
 * been away and that nothing has gone wrong. It is not drawn here: it is a claim
 * about a garden, and nothing signed out has read one. The card leaves it out
 * for the same reason and says so in a `rule warn`. See `sign-in/copy.ts`.
 *
 * **A sign-in that did not happen is said above the control, not under it.** The
 * card is explicit about why: the control is the retry, and a reason printed
 * after the only thing that can act on it is a reason read too late. The note
 * keeps its own place under the control, because the two no longer share a slot.
 *
 * **The one control is Google's own, and it is the only control in the product
 * that this design system does not draw.** Google's branding rules govern the
 * whole button rather than its mark alone, and following them is required for
 * app verification, so a white slab on a screen of dark ones is correct here and
 * is not a mistake to be corrected back. `ui/google-button.tsx` carries the
 * whole of the reasoning, and `screens-sign-in.html` has a section of its own
 * called "The one control this system does not own".
 *
 * **While the sign-in runs the control draws its working state.** It is not
 * greyed out: the label becomes a verb and three pips stand at the control's
 * trailing edge, which is `component-controls.html`'s own pips placed by
 * `WorkingMark` in `ui/controls.tsx`. What does not happen on this one control
 * is the other half of that rule, because the fill is Google's and a fourth
 * fill is refused by its rules by name. The control this replaced greyed itself
 * out, drawing `action.primaryLabel` on `border.strong`, which measures 1.59:1
 * and sat below every sunlight contrast floor except the decorative one, which
 * is 1.03, and it was the whole of what a gardener saw for as long as a sign-in
 * takes.
 *
 * **It names itself as one of the surfaces the app draws in place of the four
 * destinations**, which is `way-out.ts`'s list, and the way out it names there
 * is its own control: there is no session to end here, so signing out cannot be
 * the floor, and Continue with Google is both the way on and the way back in.
 * Naming it is what puts it inside the guarantee rather than outside it, and the
 * frame draws nothing at all on a surface whose row says this.
 *
 * The title takes `displayLarge`, which is the step the card sets it at and a
 * serif step. That is only safe because `BundledFontGate` holds the first frame
 * until Source Serif 4 is registered: an unregistered family substitutes rather
 * than failing, and this is the first screen anybody sees.
 */

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // The one block the screen is drawn in, and the gutter is on it rather than
    // on the canvas: the canvas is the ground and runs the whole screen, and the
    // block is what stops growing. The mark, the title, the line and the control
    // therefore all take the same left edge at every width. At 707 that leaves
    // 147.5dp of canvas each side, and no rail, because sign-in is the one
    // surface with no navigation at any width.
    block: {
      flex: 1,
      paddingHorizontal: tokens.layout.screenGutter,
    },
    // The one control, and whatever has to be said about it, pinned to the
    // bottom of the screen. One gap rather than a margin on each line, because
    // the card's measurement table gives the same 12dp to all three of the gaps
    // this foot can draw: band to control, failure to control, and control to
    // note. The padding under it is added to the phone's bottom inset at draw
    // time, so the card's 16dp is measured from the gesture bar rather than from
    // the edge of the glass.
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
    },
    promise: {
      ...textStyle('bodyLarge'),
      ...PROSE_MEASURE,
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
      ...textStyle('displayLarge'),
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
  /**
   * What the sign-out that landed here left to say, or null.
   *
   * The band above the control says it in place of the provider line, because
   * both are one statement about the account this phone last used and this one
   * is the more specific of the two. `sign-in/landing-note.ts` says why it
   * arrives as a prop rather than as state.
   */
  readonly landingNote?: string | null;
}

/**
 * The sign-in screen, in whichever of its two variants applies.
 *
 * A cancelled sign-in clears the message rather than setting one, because
 * closing the account chooser is not an error.
 *
 * @param props.returning - True where the phone has signed in with Google before.
 * @param props.onSignIn - Starts the sign-in and answers with what happened.
 * @param props.landingNote - What the sign-out that landed here left to say.
 * @returns The screen.
 */
export function SignInScreen({
  returning,
  onSignIn,
  landingNote = null,
}: SignInScreenProps): React.JSX.Element {
  const styles = useThemed(THEMES);
  const [signingIn, setSigningIn] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  // The card's 16dp under the control, above whatever the phone reserves for
  // its own navigation. The tab bar reads the same inset for the same reason:
  // Android gesture navigation and three-button navigation give different
  // answers on one device, so a fixed number is wrong on half of them. See
  // `useFootPadding`.
  const footPadding = useFootPadding(tokens.space.md);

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
    <StandingScreen surface="signing-in">
      <View style={styles.page}>
        <ContentBlock style={styles.block}>
          <ScrollView contentContainerStyle={styles.stage} style={styles.scroll}>
            <AppMark />
            <Text style={styles.title}>{returning ? RETURNING_TITLE : FIRST_RUN_TITLE}</Text>
            {returning ? null : <Text style={styles.promise}>{FIRST_RUN_PROMISE}</Text>}
          </ScrollView>
          <View style={[styles.foot, { paddingBottom: footPadding }]}>
            {/* Resting and the question mark, which is the band `component-states.html`
              draws for a fact with no urgency in it.

              The card gives the band to the returning variant alone, and a note
              is the one thing that can put it on the other. Deleting an account
              ends the session and clears the Google account on this phone in the
              same act, so `hasPreviousSignIn` is false by the time this screen
              mounts and the returning variant is not drawn; a band gated on that
              alone would swallow the one sentence the app owes a gardener whose
              account has gone and whose sign-in has not. So a note is drawn
              wherever there is one. See `sign-in/landing-note.ts`. */}
            {returning || landingNote !== null ? (
              <Band hue="rest" mark="question" sentence={landingNote ?? RETURNING_PROVIDER_LINE} />
            ) : null}
            {/* Above the control, because the control underneath is the retry the
            message offers and the card carries no second one of its own. */}
            {problem === null ? null : (
              <FailureCard
                heading={COULD_NOT_SIGN_YOU_IN}
                // The message leaving is what drops the failure this screen is
                // holding, and it is the only thing that does. Clearing it before
                // the next attempt instead would be the same rule kept in every
                // handler, and a failure that repeats itself word for word never
                // moves the state at all: `setProblem` bails out on the same
                // string, the shell keyed on those words is the spent one, and the
                // second refusal is never said. See `FailureCard`.
                onGone={() => {
                  setProblem(null);
                }}
                sentence={problem}
              />
            )}
            <GoogleButton
              label={CONTINUE_WITH_GOOGLE}
              onPress={() => {
                void handleSignIn();
              }}
              working={signingIn}
              workingLabel={SIGNING_YOU_IN}
            />
            {/* The promise, which stays where it is whatever else is on the screen.
            It shared a slot with the failure until 2026-08-12, when the failure
            moved above the control and left this one its own. The card gives
            the returning variant no note at all. */}
            {returning ? null : <Text style={styles.note}>{FIRST_RUN_NOTE}</Text>}
          </View>
        </ContentBlock>
      </View>
    </StandingScreen>
  );
}
