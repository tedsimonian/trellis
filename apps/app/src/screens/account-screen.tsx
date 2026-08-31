import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import type { BuildIdentity } from '../build-identity';
import { NOTICES_CAPTION, NOTICES_TITLE } from '../notices/copy';
import { DELETE_ACCOUNT_ROW } from '../removal/copy';
import type { SignOutOutcome } from '../sign-out';
import { textStyle, useThemed } from '../theme';
import { BackBar } from '../ui/app-bar';
import { ContentBlock } from '../ui/block';
import { OutlineButton } from '../ui/controls';
import { PickRow } from '../ui/pick-row';
import { useFootPadding } from '../ui/screen-edges';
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
  THIS_BUILD,
  buildLine,
  commitLine,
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
 *
 * **The notices are the first thing it grew.** They were a row on the You tab
 * until 22 August 2026, under a group called `The app` that grouped by nothing;
 * `component-surfaces.html` now sorts that list by what an answer changes, and a
 * licence document changes nothing because it answers nothing. It reads here
 * instead, under the build it is a property of: the same copy carries the same
 * fonts, code and data on every phone, which is what the block above it has just
 * finished naming.
 *
 * **Which build is drawing the screen is the second thing it states**, under the
 * address, in the same legend-figure-sentence block the address stands in. The
 * app drew no version anywhere until 2026-08-18, so a report from a handset said
 * nothing about the code behind it: the captain's own phone ran a build four
 * days and six builds behind `develop` for a whole week, and every judgement
 * made on it in that window was made against stale code with nothing on any
 * screen to say so. Both figures are read off the build rather than written
 * down; see `build-identity.ts`. The design system draws no such block, so this
 * is an extension of it: no new component, no new token, and a second drawing of
 * the block the card already states. It is routed back to the system rather than
 * settled here.
 */

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // The foot, which does not scroll. The control and whatever has to be said
    // above it, at the same 12dp the sign-in screen gives its own foot.
    foot: {
      gap: tokens.space.sm,
      paddingHorizontal: tokens.layout.screenGutter,
    },
    // What the figure under it is. The label step, muted, which is what the card
    // sets `Signed in as` at. It was `titleLarge` reading "Signed in" until
    // 2026-08-12, which made the legend louder than the address under it.
    legend: {
      ...textStyle('label'),
      color: color('text.muted', scheme),
    },
    // The card pads the scroll `0 12px 16px` and the block inside it another 8,
    // which is the same list geometry the You tab draws. The gap is what
    // separates one fact from the next, at the step the You tab already puts
    // between two groups of its own list.
    list: {
      gap: tokens.space.md,
      paddingBottom: tokens.space.md,
      paddingHorizontal: tokens.space.sm,
      paddingTop: tokens.space.xs,
    },
    // The one block the screen is drawn in: the bar, the rows and the control
    // pinned under them take the same left edge and the same width.
    block: {
      flex: 1,
    },
    // One fact about the account: a legend, the figure it labels, and a sentence
    // under that. The card draws it once, around the address, and this screen
    // now draws it twice, so it is a shape rather than a place.
    fact: {
      gap: tokens.space['2xs'],
      paddingHorizontal: tokens.space.xs,
    },
    // The figure itself, at `titleMedium`, which is the step the card sets the
    // address at. It is what the block exists to state, so it is the loudest
    // thing in the block.
    figure: {
      ...textStyle('titleMedium'),
      color: color('text.primary', scheme),
    },
    page: {
      backgroundColor: color('bg.canvas', scheme),
      flex: 1,
    },
    // The sentence under the figure. Under the address that is the provider, in
    // the words the sign-in screen already uses rather than the raw string the
    // provider is called by; the screen printed "via google" until 2026-08-12.
    // Under the build it is the commit.
    note: {
      ...textStyle('bodyMedium'),
      color: color('text.secondary', scheme),
      marginTop: tokens.space['2xs'],
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/** What the screen needs to draw itself and to end the session. */
export interface AccountScreenProps {
  /** Which build is drawing the screen, read off the build rather than written down. */
  readonly build: BuildIdentity;
  /** The address signed in with, or null where the session names none. */
  readonly email: string | null;
  /** Ends the session, and answers with what happened. */
  readonly onSignOut: () => Promise<SignOutOutcome>;
  /** Where the notices row leads. */
  readonly onOpenNotices: () => void;
  /**
   * Opens the confirmation that ends the account.
   *
   * A row of this screen rather than of the You tab, and the last one, for the
   * reason the control under it is here: it is the only thing in the product
   * that undoes everything at once, and a control with that reach behind the
   * same shape a gardener has been tapping to change their units is a trap.
   */
  readonly onDeleteAccount: () => void;
  /** The way back to the You tab. */
  readonly onBack: () => void;
}

/**
 * One fact about the account, in the block `component-sign-out.html` draws the
 * address in: a legend, the figure it labels, and a sentence under that.
 *
 * A local component rather than a shared one, because it is the block this one
 * card states and nothing else in the product draws it. Two copies of the same
 * JSX instead is how the address and the build would come to sit at different
 * steps.
 *
 * @param props.legend - What the figure under it is.
 * @param props.figure - The fact itself.
 * @param props.note - The sentence under it.
 * @returns The block.
 */
function Fact({
  legend,
  figure,
  note,
}: {
  readonly legend: string;
  readonly figure: string;
  readonly note: string;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View style={styles.fact}>
      <Text style={styles.legend}>{legend}</Text>
      <View>
        <Text style={styles.figure}>{figure}</Text>
        <Text style={styles.note}>{note}</Text>
      </View>
    </View>
  );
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
 * @param props.build - Which build is drawing the screen.
 * @param props.email - The address signed in with, or null.
 * @param props.onSignOut - Ends the session and answers with what happened.
 * @param props.onOpenNotices - Where the notices row leads.
 * @param props.onDeleteAccount - Where the last row leads.
 * @param props.onBack - The way back to the You tab.
 * @returns The screen.
 */
export function AccountScreen({
  build,
  email,
  onSignOut,
  onOpenNotices,
  onDeleteAccount,
  onBack,
}: AccountScreenProps): React.JSX.Element {
  const styles = useThemed(THEMES);
  const [signingOut, setSigningOut] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  // The same reading the sign-in screen takes of the same 16dp: it is measured
  // from whatever the phone reserves for its own navigation rather than from
  // the edge of the glass. The tab bar is not drawn over this screen, so
  // nothing else is paying that inset for it. See `useFootPadding`.
  const footPadding = useFootPadding(tokens.space.md);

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
      <ContentBlock style={styles.block}>
        <BackBar backLabel={BACK_TO_YOU} onBack={onBack} title={ACCOUNT_TITLE} />
        <ScrollView contentContainerStyle={styles.list}>
          <Fact figure={email ?? NO_ADDRESS} legend={SIGNED_IN_AS} note={SIGNED_IN_WITH_GOOGLE} />
          {/* Under the address, because the account is what the screen is about
              and the build is what drew it. Both figures come off the build
              itself: nothing here is a literal, and a literal here would go
              stale on the next build and say nothing about the copy in the
              hand. */}
          <Fact
            figure={buildLine(build.versionCode)}
            legend={THIS_BUILD}
            note={commitLine(build.commit)}
          />
          {/* Under the build, because it is the list of what that build is made
              of. A row rather than a third fact: it is the one thing on this
              screen with a screen behind it, and the chevron `PickRow` draws
              from its handler is what says so. */}
          <PickRow caption={NOTICES_CAPTION} label={NOTICES_TITLE} onPress={onOpenNotices} />
          {/* Last, and under everything the screen has just finished stating,
              which is what `component-confirm-destructive.html` asks for: no
              destructive act is ever the first thing on a screen. The second
              line is what makes the row safe to sit in a list of settings, and
              it states the consequence rather than counting it, because a row
              that counted would be a row whose words changed every time a plant
              was sown. */}
          <PickRow
            caption={DELETE_ACCOUNT_ROW.under}
            label={DELETE_ACCOUNT_ROW.label}
            onPress={onDeleteAccount}
          />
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
      </ContentBlock>
    </View>
  );
}
