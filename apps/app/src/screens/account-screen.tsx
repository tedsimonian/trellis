import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { WEATHER_DATA, WEATHER_SOURCE, WEATHER_SOURCE_TERMS } from '../attribution-copy';
import { THIS_VERSION, versionLine } from '../build-copy';
import type { BuildIdentity } from '../build-identity';
import { logFailure } from '../log';
import { SIGN_OUT_NOT_ANSWERED } from '../removal/budget';
import { DELETE_ACCOUNT_ROW } from '../removal/copy';
import type { SignOutOutcome } from '../sign-out';
import { textStyle, useThemed } from '../theme';
import { BackBar } from '../ui/app-bar';
import { ContentBlock } from '../ui/block';
import { OutlineButton } from '../ui/controls';
import { PickRow } from '../ui/pick-row';
import { PICK_ROW_HEADING_INSET } from '../ui/pick-row-inset';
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
 * **Which version is drawing the screen is the second thing it states**, under
 * the address, in the same block the address stands in. The app drew nothing of
 * the kind until 2026-08-18, so a report from a handset said nothing about the
 * code behind it: the captain's own phone ran a build four days and six builds
 * behind the trunk for a whole week, and every judgement made on it in that
 * window was made against stale code with nothing on any screen to say so.
 *
 * **It states a version and no ordinal, and no commit under it**, which is the
 * captain's instruction of 3 September 2026. A version code answers a
 * maintainer reading a build list and a commit is a machine's name for a tree;
 * the version is the figure a gardener can read off this screen and say back
 * over the phone, which is the whole job the block was built for. It is read
 * off the installed copy rather than written down; see `build-identity.ts` and
 * `build-copy.ts`. The design system draws no such block, so this is an
 * extension of it: no new component, no new token, and a second drawing of the
 * block the card already states around the address. It is routed back to the
 * system rather than settled here, in
 * `docs/design-requests/2026-09-03-what-the-account-screen-states.md`.
 *
 * **The third thing it states is a credit, and it is the whole of what the
 * notices screen left behind.** That screen went on 3 September 2026 on the
 * captain's instruction, with its row, its route and the module that generated
 * its list. It was the only place the app met one obligation it really carries,
 * which is the attribution the Open-Meteo measurements are owed under CC BY
 * 4.0, so one line of it stays and nothing else does; `attribution-copy.ts`
 * holds the reading behind that and `docs/licensing.md` holds the whole of it.
 * It is a stated block rather than a row, because a row is a way through and
 * there is no longer anywhere for it to go.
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
    // The card pads the scroll `0 12px 16px`, which is the same list geometry
    // the You tab draws. The block inside it added another 8 until 5 September
    // 2026 and takes `PICK_ROW_HEADING_INSET` now; see `fact` below for why it
    // moved. The gap is what separates one fact from the next, at the step the
    // You tab already puts between two groups of its own list.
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
    // One stated fact: a legend, the figure it labels, and a sentence under
    // that. The card draws it once, around the address, and this screen draws
    // it for each of the three things it states, so it is a shape rather than a
    // place.
    // Inset as the heading over a list of rows is, because it is the same shape
    // said about one figure rather than about a group: both are the quiet word
    // over the thing it names. It reads `PICK_ROW_HEADING_INSET` rather than
    // restating a figure, so it moved with the row on 5 September 2026 rather
    // than leaving the address standing ten dp left of the row under it where it
    // had stood four.
    fact: {
      gap: tokens.space['2xs'],
      paddingHorizontal: PICK_ROW_HEADING_INSET,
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
    // The sentence under the figure, where the caller states one. Under the
    // address that is the provider, in the words the sign-in screen already
    // uses rather than the raw string the provider is called by; the screen
    // printed "via google" until 2026-08-12. Under the credit it is where the
    // measurements are published and the terms they carry. The version states
    // none, because the commit that stood there answered a maintainer's
    // question rather than a gardener's.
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
 * One stated fact, in the block `component-sign-out.html` draws the address in:
 * a legend, the figure it labels, and a sentence under that.
 *
 * A local component rather than a shared one, because it is the block this one
 * card states and nothing else in the product draws it. Two copies of the same
 * JSX instead is how the address and the build would come to sit at different
 * steps.
 *
 * The sentence under the figure is the caller's to leave out, and one caller
 * does: the version states a figure and nothing about it. A sentence drawn
 * empty would leave the gap without the words, which reads as a screen that
 * failed to load rather than as a block with two lines in it.
 *
 * @param props.legend - What the figure under it is.
 * @param props.figure - The fact itself.
 * @param props.note - The sentence under it, or null where there is none.
 * @returns The block.
 */
function Fact({
  legend,
  figure,
  note = null,
}: {
  readonly legend: string;
  readonly figure: string;
  readonly note?: string | null;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View style={styles.fact}>
      <Text style={styles.legend}>{legend}</Text>
      <View>
        <Text style={styles.figure}>{figure}</Text>
        {note === null ? null : <Text style={styles.note}>{note}</Text>}
      </View>
    </View>
  );
}

/**
 * Whether a `failed` sign-out is a wait that ran out rather than a refusal.
 *
 * The two arrive in the same shape and mean opposite things. A session that
 * really refused is a failure: the gardener is still signed in, they can put it
 * right, and the ruled card says so over the control that is the retry. A wait
 * that ran out is not one: the call this screen was handed is bounded, because
 * the two native calls behind it take no signal and a control that says it is
 * working with no way off it is what the bound exists to prevent, so the
 * sign-out underneath is still running and may yet end the session.
 *
 * The sentence behind it is a maintainer line rather than gardener prose, so
 * drawing it would put a maintainer's words on a gardener's surface and would
 * say something failed when nothing has. It goes to the log and the control
 * releases, which is exactly what `use-removal.ts` already does with the same
 * reason on the deletion path.
 *
 * It is told apart by `budget.ts`'s own exported constant rather than by a
 * second copy of the words, because that module is where both the figure and
 * the sentence are written down.
 *
 * @param outcome - What the sign-out answered.
 * @returns True where the wait ran out rather than the session refusing.
 */
function theWaitRanOut(outcome: SignOutOutcome): boolean {
  return outcome.kind === 'failed' && outcome.message === SIGN_OUT_NOT_ANSWERED;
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
 * A sign-out that never answers says nothing here either, and the control coming
 * back is the whole of what it leaves: the next press is the honest retry, and
 * `theWaitRanOut` below is where that is told apart from a session that refused.
 *
 * @param props.build - Which build is drawing the screen.
 * @param props.email - The address signed in with, or null.
 * @param props.onSignOut - Ends the session and answers with what happened.
 * @param props.onDeleteAccount - Where the last row leads.
 * @param props.onBack - The way back to the You tab.
 * @returns The screen.
 */
export function AccountScreen({
  build,
  email,
  onSignOut,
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
      if (theWaitRanOut(outcome)) {
        logFailure('sign-out', SIGN_OUT_NOT_ANSWERED);
        setProblem(null);
      } else {
        setProblem(outcome.kind === 'failed' ? outcome.message : null);
      }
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
          {/* Under the address, because the account is what the screen is
              about and the version is what drew it. The figure comes off the
              installed copy itself: nothing here is a literal, and a literal
              here would go stale on the next release and say nothing about the
              copy in the hand. No sentence under it, because the commit that
              stood there is a maintainer's figure and the captain asked for the
              version alone. */}
          <Fact figure={versionLine(build.version)} legend={THIS_VERSION} />
          {/* Under the version, because it is a property of the same copy: this
              build's weather comes from one place and says so. A fact rather
              than a row, because there is nothing behind it to open and a
              chevron would promise a screen that does not exist. */}
          <Fact figure={WEATHER_SOURCE} legend={WEATHER_DATA} note={WEATHER_SOURCE_TERMS} />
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
