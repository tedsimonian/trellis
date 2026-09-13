import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { logFailure } from '../log';
import { SIGN_OUT_NOT_ANSWERED } from '../removal/budget';
import type { SignOutOutcome } from '../sign-out';
import { useThemed } from '../theme';
import type { SurfaceHeldByTheApp, SurfaceWithItsOwnWayOn } from '../way-out';
import { COULD_NOT_SIGN_YOU_OUT, SIGNING_YOU_OUT, SIGN_OUT } from '../you/copy';
import { ContentBlock } from './block';
import { OutlineButton } from './controls';
import { useFootPadding } from './screen-edges';
import { FailureCard } from './statements';

/**
 * The frame a surface the app draws in place of the four destinations stands in,
 * and the one control that is always under it.
 *
 * **A screen that states a problem and offers nothing is not a screen this
 * product draws**, which is the captain's rule of 13 September 2026 and is why
 * this exists. `way-out.ts` holds the rule and the list; this draws the answer.
 *
 * **It is the third of this app's three frames and the last one to guarantee a
 * way off.** `navigation.tsx` draws four destinations under every screen in the
 * tab shell, and `ui/pushed-screen.tsx` takes `onBack` as a required prop, so a
 * screen pushed over a tab cannot be written without the way back. That is what
 * makes the absences in `missing-answer.ts` and the ceiling in
 * `screens/plan-held-screen.tsx` safe to draw with nothing else on them at all.
 * The surfaces `app.tsx` draws itself had no such frame, and the garden that
 * could not be read is where that showed.
 *
 * **The control is not a prop the surface may leave out.** Whether the app draws
 * it is read off the one table in `way-out.ts`, and the props below are derived
 * from that table rather than restated: a surface whose row says the floor is
 * signing out cannot be written without the call that ends the session, and a
 * surface whose row says it carries its own way on cannot be handed one. So the
 * frame is not something to remember, which is the whole of what went wrong.
 *
 * Nothing here is a new component and nothing here is a new colour: the foot is
 * the Account screen's own foot, and the control in it is the same
 * `OutlineButton` under the same words, drawn on a screen that had none. See
 * `docs/design-requests/2026-09-13-a-failure-screen-is-never-a-dead-end.md`.
 */

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // The card's own gap between what is said and the control, at the step the
    // Account screen already puts between its failure and its own control. The
    // gutter is spent inside the block this is drawn in rather than beside it,
    // so the control takes the container floor and the centring the surface
    // above it already takes and the two share a left edge at every width. See
    // `ui/block.tsx`.
    foot: {
      gap: tokens.space.sm,
      paddingHorizontal: tokens.layout.screenGutter,
    },
    // The ground, which the surface inside paints again for itself. It is stated
    // here so the strip under the foot is the canvas rather than whatever is
    // behind the app.
    page: {
      backgroundColor: color('bg.canvas', scheme),
      flex: 1,
    },
    // The surface itself, which takes everything the foot leaves.
    surface: {
      flex: 1,
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/**
 * How a test finds the foot the way out is drawn in.
 *
 * Read by `a-standing-surface-is-never-a-dead-end.test.tsx`, which expects it on
 * exactly the surfaces `heldByTheApp` answers true for.
 */
export const WAY_OUT_FOOT_ID = 'way-out-foot';

/**
 * Ends the session and answers with what happened.
 *
 * Narrowed to the one call rather than taking Play Services and Supabase, which
 * is the same shape `sign-out.ts` narrows them to and is what lets every surface
 * that draws this be mounted without a phone behind it.
 */
export type EndTheSession = () => Promise<SignOutOutcome>;

/**
 * Whether the wait ran out rather than the session refusing.
 *
 * `signOutWithinTheBudget` bounds how long a press stands still for two native
 * calls that take no signal, and a wait that ran out is not a refusal: nothing
 * failed, the session may still land, and the control coming back is the whole
 * of what it leaves. It is told apart by `budget.ts`'s own exported constant
 * rather than by a second copy of the words, because that module is where both
 * the figure and the sentence are written down.
 *
 * @param outcome - What the sign-out answered.
 * @returns True where the wait ran out rather than the session refusing.
 */
function theWaitRanOut(outcome: SignOutOutcome): boolean {
  return outcome.kind === 'failed' && outcome.message === SIGN_OUT_NOT_ANSWERED;
}

/**
 * The control that ends the session, and whatever has to be said about it.
 *
 * The pending flag and the failure are held here rather than in the control,
 * because both are facts about the act and not about the button: the failure is
 * said above the control and the control has to be able to draw a state it does
 * not own.
 *
 * A sign-out that worked says nothing. The session goes, whatever surface this
 * was drawn under is replaced by the sign-in screen, and anything left to say
 * goes with it; see `sign-in/landing-note.ts`. A sign-out that never answers
 * says nothing either, and the control coming back is the whole of what it
 * leaves.
 *
 * It was the Account screen's, and only the Account screen's, until 13 September
 * 2026. It is one component now because two surfaces draw it and a rule kept in
 * two places is two places for it to disagree with itself.
 *
 * @param props.onSignOut - Ends the session and answers with what happened.
 * @returns The failure where there is one, and the control.
 */
export function WayOut({ onSignOut }: { readonly onSignOut: EndTheSession }): React.JSX.Element {
  const [signingOut, setSigningOut] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const handleSignOut = async (): Promise<void> => {
    setSigningOut(true);
    try {
      const outcome = await onSignOut();
      if (theWaitRanOut(outcome)) {
        logFailure('sign-out', SIGN_OUT_NOT_ANSWERED);
        // This states what the attempt came to and is not a second way of
        // dismissing a message: nothing failed, a maintainer line may not reach
        // a gardener's surface, and a card left standing from an earlier refusal
        // is no longer true. What ends a failure the screen really said is the
        // message leaving, through `onGone` below, and nothing else clears it.
        setProblem(null);
      } else {
        setProblem(outcome.kind === 'failed' ? outcome.message : null);
      }
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <>
      {/* Above the control, because the control is the action the message
          offers. */}
      {problem === null ? null : (
        <FailureCard
          heading={COULD_NOT_SIGN_YOU_OUT}
          // The message leaving is what drops the failure this control is
          // holding. A session that refuses twice in the same words never moves
          // this state, so without it the second refusal would key the shell
          // that has already gone and be said to nobody. See `FailureCard`.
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
    </>
  );
}

/**
 * What the frame is drawn from, which is the table in `way-out.ts` said as a
 * type.
 *
 * Two members rather than one shape with a nullable call, so the mistake this
 * whole module exists to prevent cannot be written: a surface the app holds a
 * gardener on has to be handed the session, and a surface that carries its own
 * way on cannot be handed one by accident.
 */
export type StandingScreenProps =
  | {
      readonly surface: SurfaceWithItsOwnWayOn;
      readonly children: React.ReactNode;
    }
  | {
      readonly surface: SurfaceHeldByTheApp;
      readonly onSignOut: EndTheSession;
      readonly children: React.ReactNode;
    };

/**
 * A surface the app draws in place of the four destinations, with the way off it.
 *
 * **The foot stands in a `ContentBlock`, so it takes the floor and the centring
 * the surface over it takes.** Every surface drawn in here draws its own block,
 * and a container never draws narrower than `layout.containerMin`: below the
 * region that floor plus two gutters comes to, a block stands past the gutters
 * and centres, so a foot outside one would keep a gutter the surface above it
 * has already spent and the two would stop sharing a left edge and a width.
 * `garden-out-of-reach-screen.test.tsx` is where that is held, and the Account
 * screen has drawn its own foot inside its own block all along.
 *
 * @param props.surface - Which of them this is, which is what decides whether
 *        the way out is drawn here or by the surface itself.
 * @param props.onSignOut - Ends the session, where the floor is what this
 *        surface offers.
 * @param props.children - The surface itself, which takes whatever the foot
 *        leaves.
 * @returns The surface, and the way out under it where the app draws one.
 */
export function StandingScreen(props: StandingScreenProps): React.JSX.Element {
  const styles = useThemed(THEMES);
  // The card's own 16dp under the control, above whatever the phone reserves for
  // its own navigation. The tab bar is not drawn over any of these surfaces, so
  // nothing else is paying that inset for them. See `useFootPadding`.
  const footPadding = useFootPadding(tokens.space.md);
  // Read off the props rather than off the table, and the two cannot disagree:
  // `SurfaceHeldByTheApp` is derived from that same table, so the call is handed
  // over on exactly the surfaces `heldByTheApp` answers true for and on no
  // others. What holds them together on the glass rather than in the types is
  // `a-standing-surface-is-never-a-dead-end.test.tsx`, which looks for this foot
  // on every surface and expects it on exactly those the table names.
  const endTheSession = 'onSignOut' in props ? props.onSignOut : null;
  return (
    <View style={styles.page}>
      <View style={styles.surface}>{props.children}</View>
      {endTheSession === null ? null : (
        // The view is what a test finds the foot by and draws nothing; the
        // block inside it is what makes this the Account screen's foot below
        // the container floor as well as above it. A container never draws
        // narrower than `layout.containerMin` and centres where the glass is
        // narrower still, so a foot outside one would keep gutters the surface
        // above it has already given up and stand inside its left edge.
        <View testID={WAY_OUT_FOOT_ID}>
          <ContentBlock style={[styles.foot, { paddingBottom: footPadding }]}>
            <WayOut onSignOut={endTheSession} />
          </ContentBlock>
        </View>
      )}
    </View>
  );
}
