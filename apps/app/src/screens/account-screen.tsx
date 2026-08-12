import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { SignOutOutcome } from '../sign-out';
import { textStyle, useScheme, useThemed } from '../theme';
import { OutlineButton } from '../ui/controls';
import { BackIcon } from '../ui/icons';
import { Pressable } from '../ui/pressable';
import { FailureCard } from '../ui/statements';
import {
  ACCOUNT_TITLE,
  BACK_TO_YOU,
  COULD_NOT_SIGN_YOU_OUT,
  NO_ADDRESS,
  SIGNED_IN_AS,
  SIGNED_IN_WITH_GOOGLE,
  SIGNING_YOU_OUT,
  SIGN_OUT,
} from '../you/copy';

/**
 * The Account screen: who is signed in, how, and the one control that ends it.
 *
 * `component-sign-out.html` is the whole of this screen, and it is the card that
 * moved the control here. `component-surfaces.html` already ends the You tab
 * with an **Account** row carrying a chevron, and a chevron row means the screen
 * changes; this is the screen it changes to.
 *
 * **Signing out is not a row on a list.** It is the only thing in the product
 * that undoes everything at once, and a control with that reach behind the same
 * shape a gardener has been tapping to change their units is a trap. Putting it
 * one press away is not hiding it: the row that opens this screen names the
 * account and is the last row on the tab.
 *
 * **The control is the outlined one, and not the quiet one.** The card works
 * through all five and lands here: filled means the thing the screen exists for,
 * and this screen exists to state an account; choice comes in a row of answers
 * that are equal to each other, and this has no equals; quiet is a way out of a
 * screen, and signing out is a way out of the product, which must not wear the
 * smallest control in the set; icon only is back, close and camera and nothing
 * else. That leaves the outlined control, which is what it is for. It was the
 * quiet control until 2026-08-12.
 *
 * **Nothing is confirmed, because nothing is lost.** The garden is not on the
 * phone. Signing out ends a session and the next sign-in brings everything back,
 * so a confirmation would ask a gardener to think about a decision that costs
 * them nothing.
 *
 * **This card settles the control, its states and the sentence beside it, and
 * not the screen.** Whatever else the Account screen grows, such as the address
 * the digest goes to or a way to delete the account, is its own piece of work,
 * and the control stays at the foot of it.
 */

/**
 * How far the back control is pulled towards the screen's edge, in dp.
 *
 * `.btn-icon` is a 48 by 48 target carrying a 24 glyph, set at `margin: -12px`
 * so that the glyph rather than the target sits on the gutter. Half the
 * difference between the two, which is what centres the glyph in the target.
 * The task detail view states the same figure for the same control.
 */
const BACK_TARGET_INSET = (tokens.touch.min - tokens.icon.size.md) / 2;

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    back: {
      alignItems: 'center',
      height: tokens.touch.min,
      justifyContent: 'center',
      marginLeft: -BACK_TARGET_INSET,
      width: tokens.touch.min,
    },
    backPressed: {
      backgroundColor: color('bg.sunken', scheme),
      borderRadius: tokens.radius.sm,
    },
    // The bar. `.appbar` is `padding: 4px var(--gutter) 8px` with a 12px gap,
    // which is the 2xs step over the gutter over the xs step.
    bar: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: tokens.space.sm,
      paddingBottom: tokens.space.xs,
      paddingHorizontal: tokens.layout.screenGutter,
      paddingTop: tokens.space['2xs'],
    },
    // The foot, which does not scroll. The control and whatever has to be said
    // above it, at the same 12dp the sign-in screen gives its own foot.
    foot: {
      gap: tokens.space.sm,
      paddingHorizontal: tokens.layout.screenGutter,
    },
    // What the address is. The label step, muted, which is what the card sets
    // `Signed in as` at. It was `titleLarge` reading "Signed in" until
    // 2026-08-12, which made the legend louder than the address under it.
    legend: {
      ...textStyle('label'),
      color: color('text.muted', scheme),
    },
    // The card pads the scroll `0 12px 16px` and the block inside it another 8,
    // which is the same list geometry the You tab draws.
    list: {
      paddingBottom: tokens.space.md,
      paddingHorizontal: tokens.space.sm,
    },
    page: {
      backgroundColor: color('bg.canvas', scheme),
      flex: 1,
    },
    // The provider, in the sentence the sign-in screen already uses rather than
    // the raw string the provider is called by. The screen printed "via google"
    // until 2026-08-12.
    provider: {
      ...textStyle('bodyMedium'),
      color: color('text.secondary', scheme),
      marginTop: tokens.space['2xs'],
    },
    signedInAs: {
      gap: tokens.space['2xs'],
      paddingHorizontal: tokens.space.xs,
      paddingTop: tokens.space.xs,
    },
    title: {
      ...textStyle('displayMedium'),
      color: color('text.primary', scheme),
    },
    // The address itself, at `titleMedium`, which is the step the card sets it
    // at. It is the one fact on the screen, so it is the loudest thing on it
    // after the bar's own title.
    who: {
      ...textStyle('titleMedium'),
      color: color('text.primary', scheme),
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/** What the screen needs to draw itself and to end the session. */
export interface AccountScreenProps {
  /** The address signed in with, or null where the session names none. */
  readonly email: string | null;
  /** Ends the session, and answers with what happened. */
  readonly onSignOut: () => Promise<SignOutOutcome>;
  /** The way back to the You tab. */
  readonly onBack: () => void;
}

/**
 * The Account screen.
 *
 * The pending flag and the failure are held here rather than in the control,
 * because both are facts about the act and not about the button: the failure is
 * said above the control and the control has to be able to draw a state it does
 * not own.
 *
 * A sign-out that worked says nothing here. The session goes, this screen is
 * replaced by the sign-in screen, and anything left to say goes with it. See
 * `sign-in/landing-note.ts`.
 *
 * @param props.email - The address signed in with, or null.
 * @param props.onSignOut - Ends the session and answers with what happened.
 * @param props.onBack - The way back to the You tab.
 * @returns The screen.
 */
export function AccountScreen({ email, onSignOut, onBack }: AccountScreenProps): React.JSX.Element {
  const scheme = useScheme();
  const styles = useThemed(THEMES);
  const insets = useSafeAreaInsets();
  const [signingOut, setSigningOut] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  // The same reading the sign-in screen takes of the same 16dp: it is measured
  // from whatever the phone reserves for its own navigation rather than from
  // the edge of the glass. The tab bar is not drawn over this screen, so
  // nothing else is paying that inset for it.
  const footPadding = insets.bottom + tokens.space.md;

  const handleSignOut = async (): Promise<void> => {
    setSigningOut(true);
    try {
      const outcome = await onSignOut();
      setProblem(outcome.kind === 'failed' ? outcome.message : null);
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <View style={styles.page}>
      <View style={styles.bar}>
        <Pressable
          accessibilityLabel={BACK_TO_YOU}
          accessibilityRole="button"
          onPress={onBack}
          style={({ pressed }) => [styles.back, pressed && styles.backPressed]}
        >
          <BackIcon color={color('text.primary', scheme)} size={tokens.icon.size.md} />
        </Pressable>
        <Text style={styles.title}>{ACCOUNT_TITLE}</Text>
      </View>
      <ScrollView contentContainerStyle={styles.list}>
        <View style={styles.signedInAs}>
          <Text style={styles.legend}>{SIGNED_IN_AS}</Text>
          <View>
            <Text style={styles.who}>{email ?? NO_ADDRESS}</Text>
            <Text style={styles.provider}>{SIGNED_IN_WITH_GOOGLE}</Text>
          </View>
        </View>
      </ScrollView>
      <View style={[styles.foot, { paddingBottom: footPadding }]}>
        {/* Above the control, because the control is the action the message
            offers. Nothing else on the screen changes while a sign-out runs:
            the rows above are still true, and dimming them would say something
            about the account that is not the case. */}
        {problem === null ? null : (
          <FailureCard heading={COULD_NOT_SIGN_YOU_OUT} sentence={problem} />
        )}
        <OutlineButton
          label={signingOut ? SIGNING_YOU_OUT : SIGN_OUT}
          onPress={() => {
            void handleSignOut();
          }}
          working={signingOut}
        />
      </View>
    </View>
  );
}
