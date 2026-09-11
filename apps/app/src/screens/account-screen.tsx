import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { WEATHER_DATA, WEATHER_SOURCE, WEATHER_SOURCE_TERMS } from '../attribution-copy';
import { VERSION, versionLine } from '../build-copy';
import type { BuildIdentity } from '../build-identity';
import { logFailure } from '../log';
import { SIGN_OUT_NOT_ANSWERED } from '../removal/budget';
import { DELETE_ACCOUNT_ROW } from '../removal/copy';
import type { SignOutOutcome } from '../sign-out';
import { useThemed } from '../theme';
import { BackBar } from '../ui/app-bar';
import { ContentBlock } from '../ui/block';
import { OutlineButton } from '../ui/controls';
import { PickGroup, PickRow, type PickRowProps } from '../ui/pick-row';
import { useFootPadding } from '../ui/screen-edges';
import { SETTINGS_LIST_INSET } from '../ui/settings-list-inset';
import { FailureCard } from '../ui/statements';
import {
  ACCOUNT_TITLE,
  APP,
  BACK_TO_YOU,
  COULD_NOT_SIGN_YOU_OUT,
  EMAIL,
  GOOGLE,
  NO_ADDRESS,
  SIGNED_IN_WITH,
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
 * **It is a list of rows since 6 September 2026, and it was three stacked
 * blocks before that.** Each thing the screen stated was a legend over a figure
 * over a sentence, so an address cost three lines and nine words and the
 * version cost two lines to say one number. The captain played the product on
 * 5 September and asked for a settings page that states rather than explains,
 * so each is a name with its answer beside it, drawn in the same `PickRow` the
 * tab that opens this screen is built out of. Nothing left the screen: every
 * figure and every credit it stated it still states.
 *
 * **Which version is drawing the screen is a row of its own, under a heading of
 * its own.** The app drew nothing of the kind until 2026-08-18, so a report
 * from a handset said nothing about the code behind it: the captain's own phone
 * ran a build four days and six builds behind the trunk for a whole week, and
 * every judgement made on it in that window was made against stale code with
 * nothing on any screen to say so.
 *
 * **It states a version and no ordinal, and no commit under it**, which is the
 * captain's instruction of 3 September 2026. A version code answers a
 * maintainer reading a build list and a commit is a machine's name for a tree;
 * the version is the figure a gardener can read off this screen and say back
 * over the phone, which is the whole job the row was built for. It is read
 * off the installed copy rather than written down; see `build-identity.ts` and
 * `build-copy.ts`. The design system draws no such row, so this is an
 * extension of it: no new component and no new token. It is routed back to the
 * system rather than settled here, in
 * `docs/design-requests/2026-09-03-what-the-account-screen-states.md`.
 *
 * **The credit beside it is the whole of what the notices screen left behind.**
 * That screen went on 3 September 2026 on the captain's instruction, with its
 * row, its route and the module that generated its list. It was the only place
 * the app met one obligation it really carries, which is the attribution the
 * Open-Meteo measurements are owed under CC BY 4.0, so one credit stays and
 * nothing else does; `attribution-copy.ts` holds the reading behind that and
 * `docs/licensing.md` holds the whole of it. It carries no handler, because a
 * mark on it would promise a screen there is no longer anywhere to go to, and
 * the caption under it is owed rather than explanatory: the licence asks
 * for the source and the terms together, so that line is the credit rather than
 * an account of the row above it. It is not the only caption the screen draws,
 * and `appRows` names the other two.
 */

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // The foot, which does not scroll. The control and whatever has to be said
    // above it, at the same 12dp the sign-in screen gives its own foot.
    foot: {
      gap: tokens.space.sm,
      paddingHorizontal: tokens.layout.screenGutter,
    },
    // The card pads the scroll `0 12px 16px`, which is the same list geometry
    // the You tab draws, and the rows in it are now the same rows, so the inset
    // is the one `SETTINGS_LIST_INSET` holds for both. The gap is what separates
    // one group from the next, at the step the You tab already puts between two
    // groups of its own list.
    list: {
      gap: tokens.space.md,
      paddingBottom: tokens.space.md,
      paddingHorizontal: SETTINGS_LIST_INSET,
      paddingTop: tokens.space.xs,
    },
    // The one block the screen is drawn in: the bar, the rows and the control
    // pinned under them take the same left edge and the same width.
    block: {
      flex: 1,
    },
    page: {
      backgroundColor: color('bg.canvas', scheme),
      flex: 1,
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
 * The two rows that name the account.
 *
 * Under no heading, because the bar over them already says `Account` and a
 * heading repeating it would be the screen saying its own name twice. See
 * `PickGroup`, which is where a group with no heading is argued for.
 *
 * The address stands in the caption rather than at the far end of the row, for
 * the reason the city does on the You tab: it is the one answer on this screen
 * whose length nobody in this repository decides, and a caption wraps where a
 * value does not.
 *
 * Neither carries a handler. Signing out is the control at the foot and ending
 * the account is the row under both groups, so there is nothing about either of
 * these a press could change, and `PickRow` draws no mark on a row that leads
 * nowhere.
 *
 * @param email - The address signed in with, or null where the session names
 *        none.
 * @returns The rows, in the order they are drawn.
 */
function accountRows(email: string | null): readonly PickRowProps[] {
  return [
    { label: EMAIL, caption: email ?? NO_ADDRESS },
    { label: SIGNED_IN_WITH, value: GOOGLE },
  ];
}

/**
 * The two rows about the copy drawing the screen.
 *
 * Both are facts about the app rather than about the account, which is what
 * puts them under a heading of their own: the same question the You tab's four
 * groups are sorted by, asked here.
 *
 * The credit keeps a sentence under it and nothing else in this group does. CC
 * BY 4.0 asks for the source and the terms together, so those words are the
 * credit rather than an explanation of the row above them; `attribution-copy.ts`
 * holds the whole of that reading. Two rows elsewhere on the screen carry a
 * caption of their own, which are the address and the row that ends the
 * account, and each is a line written outside this repository or a sentence
 * about a destructive act rather than an answer.
 *
 * @param build - Which build is drawing the screen.
 * @returns The rows, in the order they are drawn.
 */
function appRows(build: BuildIdentity): readonly PickRowProps[] {
  return [
    { label: VERSION, value: versionLine(build.version) },
    { label: WEATHER_DATA, value: WEATHER_SOURCE, caption: WEATHER_SOURCE_TERMS },
  ];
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
        // This states what the attempt came to and is not a second way of
        // dismissing a message: nothing failed, a maintainer line may not reach
        // a gardener's surface, and a card left standing from an earlier
        // refusal is no longer true. What ends a failure the screen really
        // said is the message leaving, through `onGone` below, and nothing
        // else clears it.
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
          <PickGroup rows={accountRows(email)} />
          {/* Under the account, because the account is what the screen is about
              and the version is what drew it. Both figures come off the
              installed copy and the curated reading rather than off a literal
              here, which would go stale on the next release and say nothing
              about the copy in the hand. */}
          <PickGroup label={APP} rows={appRows(build)} />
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
            onOpen={onDeleteAccount}
          />
        </ScrollView>
        <View style={[styles.foot, { paddingBottom: footPadding }]}>
          {/* Above the control, because the control is the action the message
            offers. Nothing else on the screen changes while a sign-out runs:
            the rows above are still true, and dimming them would say something
            about the account that is not the case. */}
          {problem === null ? null : (
            <FailureCard
              heading={COULD_NOT_SIGN_YOU_OUT}
              // The message leaving is what drops the failure this screen is
              // holding. A session that refuses twice in the same words never
              // moves this state, so without it the second refusal would key
              // the shell that has already gone and be said to nobody. See
              // `FailureCard`.
              onGone={() => {
                setProblem(null);
              }}
              sentence={problem}
            />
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
