import { color, type ColorScheme } from '@trellis/design-tokens';
import type { Session } from '@supabase/supabase-js';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AccountProvider } from './account';
import { useAnalyticsFlags, useAppOpened } from './analytics/use-analytics';
import { BundledFontGate } from './bundled-fonts';
import { CrashBoundary } from './crash/boundary';
import { useGardenCatchUp } from './garden/use-catch-up';
import { useGardenEdits } from './garden/use-edits';
import { useGardenRestore } from './garden/use-restore';
import { useRestWhileAway } from './garden/use-rest-while-away';
import { useHandsetSettled } from './garden/use-claim';
import { hasSignedInBefore, signInWithGoogle, signOutWithinTheBudget } from './google-auth';
import { TabShell } from './navigation';
import { usePushRegistration } from './notify/use-push';
import { RecordProvider } from './record/provider';
import { SafeArea } from './safe-area';
import { GardenOutOfReachScreen } from './screens/garden-out-of-reach-screen';
import { OnboardingScreen } from './screens/onboarding-screen';
import { SignInScreen } from './screens/sign-in-screen';
import { takeLandingNote } from './sign-in/landing-note';
import { useForecastRefresh } from './season/use-forecast-refresh';
import { useGrowingPlants } from './season/use-growth';
import { useObservedPlantings } from './season/use-observed';
import { usePickingAnswers } from './season/use-picking';
import { useSownPlantings } from './season/use-sown';
import { useSettledJobs } from './season/use-once';
import { useStockedSupplies } from './season/use-stocked';
import { useShadedBeds } from './season/use-shaded';
import { useWateredPlants } from './season/use-watered';
import { useWorkedPlantings } from './season/use-worked';
import { SystemBars } from './system-bars';
import { ThemeProvider, useScheme, useThemed } from './theme';
import { useHeadPadding } from './ui/screen-edges';
import { useSeasonStore, SeasonProvider } from './use-season';
import { useSession } from './use-session';
import { useAccount } from './account';

/**
 * The whole app: a session, or the screen that starts one.
 *
 * Everything past the session is the four-tab shell, and every screen inside it
 * reads the account from one place. This file holds nothing else: it decides
 * which of the three session states is on the screen and draws none of them
 * itself.
 *
 * The sign-in screen is drawn by the design system like every other surface in
 * this product. It was not, until 2026-08-11, and this comment said so; the
 * captain overruled that, and `screens-sign-in.html` now states the screen in
 * full, which `screens/sign-in-screen.tsx` is.
 */

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    page: {
      backgroundColor: color('bg.canvas', scheme),
      flex: 1,
    },
    shell: {
      backgroundColor: color('bg.canvas', scheme),
      flex: 1,
    },
  });
}

/** Both palettes, drawn once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/**
 * How the app's own frame is found in a test.
 *
 * It is here rather than in the test because the claim being made about it is
 * that it keeps nothing clear of the top of the glass, and a frame a test cannot
 * name is a frame nothing can hold to that.
 */
export const APP_FRAME_ID = 'app-frame';

/** How a surface that keeps the head strip is found in a test. */
export const HEAD_STRIP_ID = 'head-strip';

/** What a surface that keeps its own clear space at the head of the glass wraps. */
interface HeadStripProps {
  /** The surface. */
  readonly children: React.ReactNode;
}

/**
 * A surface that keeps the design system's own strip clear of the top of the glass.
 *
 * The shell kept this strip for the whole app until 17 August 2026, which was
 * right while every arrangement stacked under it. It stopped being right at
 * `layout.bandMediumFrom`: the bottom bar stands on its leading edge and becomes
 * a rail there, and a strip paid above the whole app is a strip that rail cannot
 * get out of, so it stood 34dp down the glass with canvas over it. The captain
 * saw that on a wide screen the same day and answered the question
 * `docs/design-requests/2026-08-14-running-full-screen.md` item 1 had left open:
 * the rail reclaims the strip and runs the full height of the window.
 *
 * So the strip moved down to the surfaces that owe it. Two of them are here,
 * because they are what the app draws when the four destinations are not on the
 * screen at all, and the third is the content region beside the rail, which the
 * navigator gives it to; see `TabShell` in `navigation.tsx`.
 *
 * There is still one strip and one floor under it: all three read
 * `useHeadPadding`, and no surface writes the figure down. It is a plain view
 * rather than a `SafeAreaView` because of that floor: with both bars hidden the
 * phone can reserve nothing at all, the design system draws no screen that way,
 * and a floor is not something `SafeAreaView` can express.
 *
 * @param props.children - The surface to keep clear of the glass.
 * @returns The surface, under the strip.
 */
function HeadStrip({ children }: HeadStripProps): React.JSX.Element {
  const styles = useThemed(THEMES);
  const headPadding = useHeadPadding();
  return (
    <View style={[styles.shell, { paddingTop: headPadding }]} testID={HEAD_STRIP_ID}>
      {children}
    </View>
  );
}

/**
 * The sign-in screen, wired to the two things only this app can answer: whether
 * the phone has signed in before, and what pressing the button does.
 *
 * The provider question is asked once, at mount, rather than on every render.
 * It cannot change while the screen is up, and a variant that swapped under the
 * gardener's fingers would be worse than either variant.
 *
 * The landing note is taken the same way and for a harder reason: taking it is
 * what clears it, so a second read would find nothing and the band would change
 * under the gardener mid-screen.
 */
function SignIn(): React.JSX.Element {
  const [returning] = useState(hasSignedInBefore);
  const [landingNote] = useState(takeLandingNote);
  return (
    <SignInScreen landingNote={landingNote} onSignIn={signInWithGoogle} returning={returning} />
  );
}

/**
 * The garden, or the six steps that make one, or the reason for neither.
 *
 * The gate is whether the gardener has a garden, and the device is only the
 * first place that is asked. A gardener who has not been through onboarding has
 * told the product nothing, and every screen behind the tab bar would have
 * nothing true to draw: the seeded Minneapolis garden is a fixture for the
 * harness and a developer, and putting it in front of somebody in Seville would
 * be the product inventing a garden.
 *
 * **A device holding nothing is not the same as a gardener with no garden.** A
 * phone that has been replaced holds nothing and its owner may have a season of
 * work in the database, so the database is asked before setting up is offered;
 * see `garden/use-restore.ts`. Setting up is drawn only once the database has
 * answered that there is no garden, and where nothing could be read at all the
 * third surface says so rather than either of the other two pretending.
 *
 * The blank canvas while both are read is the same one `Root` draws for the
 * same reason. See the note there.
 *
 * **Exported because the gate inside it is the claim.** `App` is the only thing
 * that draws it, and `a-standing-surface-is-never-a-dead-end.test.tsx` drives it
 * directly: the line below is what decides whether the surface or the shared
 * canvas is on the screen, and a test that restated it would go on passing the
 * day it changed. `APP_FRAME_ID` and `HEAD_STRIP_ID` above are named here for
 * the same reason.
 */
export function Garden(): React.JSX.Element {
  const styles = useThemed(THEMES);
  const store = useSeasonStore();
  const { units } = useAccount();
  const garden = useGardenRestore();
  if (garden.status === 'reading' || !units.ready) return <View style={styles.page} />;
  if (garden.status === 'out-of-reach') {
    return (
      <HeadStrip>
        {/* The way out of a screen a gardener cannot get past, handed over here
            because this is the one place that holds a session and knows the app
            is drawing a surface of its own. `way-out.ts` is the rule and
            `ui/way-out.tsx` is what refuses to draw the screen without it.

            **The bounded call rather than the raw one, and here that is the
            difference between a floor and a floor with a hole in it.** Two
            native calls on the way out take no signal, so one that wedges never
            answers; the Account screen survives that because its back bar is
            not gated on the press, and this screen has no bar and, on one case,
            nothing else on it at all. `signOutWithinTheBudget` is the same
            export `navigation.tsx` hands the Account screen, so the control
            comes back after `WRITE_TIMEOUT_MS` and the next press is the honest
            retry. The bound is a bound and never a cancellation. See
            `removal/budget.ts`, and the wedge is drawn in
            `screens/garden-out-of-reach-screen.test.tsx`. */}
        <GardenOutOfReachScreen
          failure={garden.failure}
          onRetry={garden.retry}
          rereading={garden.rereading}
          onSignOut={signOutWithinTheBudget}
        />
      </HeadStrip>
    );
  }
  if (store.season === null) {
    return (
      <HeadStrip>
        <OnboardingScreen units={units.preferences} />
      </HeadStrip>
    );
  }
  return <TabShell />;
}

/**
 * Being reachable, asked for at the moment it is earned.
 *
 * A component that draws nothing, because the question is about the app rather
 * than about a screen: the platform raises its own dialog and the reason in
 * front of it is the first job the gardener finished, not a sentence this
 * product writes. It sits inside `RecordProvider` because that is where the
 * answer log it watches lives, and above the season because a phone that has
 * been signed in and used has earned the question whichever screen is up.
 *
 * See `notify/asking.ts`, which is the whole of the rule, and `notify/use-push.ts`.
 */
function PushRegistration(): null {
  usePushRegistration();
  return null;
}

/**
 * The forecast being kept current, asked for wherever the gardener is.
 *
 * A component that draws nothing, for the same reason `PushRegistration` is
 * one: the question is about the app rather than about a screen. It sits beside
 * the garden rather than inside the tab shell because the day, the garden and
 * the diary are three readings of one season and all three are drawn on the
 * same forecast, and because a gardener who leaves the app on the Diary tab
 * comes back to it there.
 *
 * See `season/use-forecast-refresh.ts`, which is the wiring, and
 * `season/refresh.ts`, which is the rule.
 */
function ForecastRefresh(): null {
  useForecastRefresh();
  return null;
}

/**
 * A seed the gardener has just sown reaching the garden, wherever they are.
 *
 * A component that draws nothing, for the reason `ForecastRefresh` is one: the
 * question is about the app rather than about a screen. A sowing job is answered
 * on the day and again from the task detail view behind it, and the planting it
 * puts in the ground is what the Garden tab draws and what almost every rule in
 * the engine generates from, so the answer has to reach the season wherever it
 * was given.
 *
 * It sits inside the season and below the answer log because it reads both. See
 * `season/use-sown.ts`, which is the wiring, and `season/sown.ts`, which is the
 * rule.
 */
function SownPlantings(): null {
  useSownPlantings();
  return null;
}

/**
 * What the gardener has just got hold of reaching the garden, wherever they said so.
 *
 * A component that draws nothing, for the reason `ForecastRefresh` is one: the
 * question is about the app rather than about a screen. An acquisition job is
 * answered on the day and again from the task detail view behind it, and the
 * card promises in as many words that marking it off closes the job, so the
 * answer has to reach the season wherever it was given or the job comes back the
 * next morning.
 *
 * It sits beside `SownPlantings` and reads the same two stores. See
 * `season/use-stocked.ts`, which is the wiring, and `season/stocked.ts`, which is
 * the rule.
 */
function StockedSupplies(): null {
  useStockedSupplies();
  return null;
}

/**
 * The plants the gardener has just looked at, wherever they answered.
 *
 * A component that draws nothing, for the reason `ForecastRefresh` is one: the
 * question is about the app rather than about a screen. A question about a plant
 * is answered on the day and again from the task detail view behind it, and the
 * answer is the only thing in the product that can move a plant past its first
 * stage, so it has to reach the season wherever it was given.
 *
 * It sits beside `SownPlantings` and reads the same two stores. See
 * `season/use-observed.ts`, which is the wiring, and `season/observed.ts`, which
 * is the rule.
 */
function ObservedPlantings(): null {
  useObservedPlantings();
  return null;
}

/**
 * The plants the gardener has just worked on, wherever they answered.
 *
 * A component that draws nothing, for the reason `ForecastRefresh` is one: the
 * question is about the app rather than about a screen. Planting out is answered
 * on the day and again from the task detail view behind it, and it is the only
 * thing in the product that can move one of the nine crops whose record gates
 * `vegetative` on it, so the answer has to reach the season wherever it was
 * given. A day of a hardening-off run is the same, and is what lets the run
 * finish rather than standing on day one all summer.
 *
 * It sits beside `ObservedPlantings` and reads the same two stores. See
 * `season/use-worked.ts`, which is the wiring, and `season/worked.ts`, which is
 * the rule.
 */
function WorkedPlantings(): null {
  useWorkedPlantings();
  return null;
}

/**
 * The jobs the gardener has just finished for the last time, wherever they
 * answered.
 *
 * A component that draws nothing, for the reason `ForecastRefresh` is one: the
 * question is about the app rather than about a screen. Staking and thinning are
 * single physical acts that move nothing on the plant, so their rules fire on
 * the same stage on the same cadence until the season ends, and the answer is
 * the only thing that can retire the card. It has to reach the season wherever
 * it was given.
 *
 * It sits after `WorkedPlantings` because the two read one answer for two
 * different facts and the plant's own position is the first of them: the work
 * moves the plant, and then the job is filed as finished.
 *
 * See `season/use-once.ts`, which is the wiring, and `season/once.ts`, which is
 * the rule.
 */
function SettledJobs(): null {
  useSettledJobs();
  return null;
}

/**
 * What the gardener has just said about picking a crop, wherever they answered.
 *
 * A component that draws nothing, for the reason `ForecastRefresh` is one: the
 * question is about the app rather than about a screen. A crop picked again and
 * again through one season has no ending the product can work out for itself, so
 * it asks, and the answer is the only thing that can end the plant; the run of
 * trips out that produced the question is read off the same log. Until this
 * existed nothing anywhere could end such a plant, and two radish sowings from
 * April 2027 were still being watered, asked about and shaded in April 2028.
 *
 * It sits after `SettledJobs` and reads the same two stores. See
 * `season/use-picking.ts`, which is the wiring, and `season/picking.ts`, which
 * is the rule.
 */
function PickingAnswered(): null {
  usePickingAnswers();
  return null;
}

/**
 * The plants the gardener has just watered, wherever they answered.
 *
 * A component that draws nothing, for the reason `ForecastRefresh` is one: the
 * question is about the app rather than about a screen. Watering is the largest
 * family in the product and both its rules hold the next card back on the day
 * the plant was last watered, so the answer has to reach the season wherever it
 * was given or the same card is handed over the next morning. It was: a bush
 * bean whose record asks for water every three days was asked on four
 * consecutive mornings and answered all four.
 *
 * It sits after `SettledJobs` and reads the same two stores. See
 * `season/use-watered.ts`, which is the wiring, and `season/watered.ts`, which
 * is the rule.
 */
function WateredPlants(): null {
  useWateredPlants();
  return null;
}

/**
 * The beds the gardener has just shaded, wherever they answered.
 *
 * A component that draws nothing, for the reason `ForecastRefresh` is one: the
 * question is about the app rather than about a screen. The heat interrupt asks
 * for one sheet of shade cloth over a crop for a run of hot days and holds the
 * next card back for as long as that cloth is up, so the answer has to reach the
 * season wherever it was given or the same card is handed over the next morning.
 * It was: one radish batch was handed twenty-three cards in its life and
 * eighteen of them were that one sentence.
 *
 * It sits after `WateredPlants` and reads the same two stores. See
 * `season/use-shaded.ts`, which is the wiring, and `season/shaded.ts`, which is
 * the rule.
 */
function ShadedBeds(): null {
  useShadedBeds();
  return null;
}

/**
 * The plants growing on, wherever the gardener is.
 *
 * A component that draws nothing, for the reason `ForecastRefresh` is one: the
 * question is about the app rather than about a screen. A plant reaches its next
 * stage on a day rather than on a screen, and the Garden tab is where it shows,
 * so a phone left on the Diary tab overnight still finds its garden grown.
 *
 * It sits inside the season because that is all it reads. See
 * `season/use-growth.ts`, which is the wiring, and `season/grown.ts`, which is
 * the rule.
 */
function GrowingPlants(): null {
  useGrowingPlants();
  return null;
}

/**
 * The product putting a garden down that nobody has answered for a whole
 * growing season.
 *
 * A component that draws nothing, for the reason `ForecastRefresh` is one: the
 * question is about the app rather than about a screen, and a garden nobody
 * plans for any more must not depend on which tab was opened first.
 *
 * It sits after `ForecastRefresh` because both follow the app's one clock and
 * the fresher forecast is what any bed still being tended is replanned against.
 *
 * See `garden/use-rest-while-away.ts`, which is the wiring, and
 * `garden/rest-while-away.ts`, which is the rule and where the threshold comes
 * from.
 */
function RestWhileAway(): null {
  useRestWhileAway();
  return null;
}

/**
 * A garden that never reached the account being handed over, wherever the
 * gardener is.
 *
 * A component that draws nothing, for the reason `ForecastRefresh` is one: the
 * question is about the app rather than about a screen. It sits beside the
 * forecast because both follow the app's one clock, and coming back to the
 * gardener's hand is when a phone that had no signal has one again.
 *
 * See `garden/use-catch-up.ts`, which is the wiring, and `garden/catch-up.ts`,
 * which is the rule and the proof that nothing here can mint a second garden.
 */
function GardenCatchUp(): null {
  useGardenCatchUp();
  return null;
}

/**
 * The two answers a gardener changes about a garden reaching the account,
 * wherever they are.
 *
 * A component that draws nothing, for the reason `GardenCatchUp` is one. It sits
 * beside the catch-up because both are about a garden the account already holds
 * or is about to, and above the tab shell because the answer is given on the
 * Garden tab and a gardener who presses and switches tabs has still given it.
 *
 * See `garden/use-edits.ts`, which is the wiring, `garden/edits.ts`, which
 * decides what is owed, and `garden/publish-edit.ts`, which is the write.
 */
function GardenEdits(): null {
  useGardenEdits();
  return null;
}

/** Whichever of the three the session is in. */
function Root(): React.JSX.Element {
  const styles = useThemed(THEMES);
  const state = useSession();

  // No spinner, and nothing in its place. The states card devotes a section to
  // why: the loading vocabulary in this system is a skeleton or nothing, and a
  // skeleton is the season sheet's alone because the sheet's own chrome is known
  // before its rows are. Nothing here is known yet, and reading a stored session
  // takes a frame, so a spinner would be an animation the gardener never sees
  // finish. The canvas is drawn so the first paint is already the right colour.
  if (state.status === 'loading') return <View style={styles.page} />;
  if (state.status === 'signed-in') return <SignedIn session={state.session} />;
  return (
    <HeadStrip>
      <SignIn />
    </HeadStrip>
  );
}

/**
 * Everything behind a session, once it is settled whose garden this phone holds.
 *
 * The question is asked here, above every provider that reads the device,
 * because clearing storage underneath one that has already read it would leave
 * the last gardener's answers in memory for the rest of the session. A phone
 * holds a whole garden and nothing in it says who it belongs to, so a sign-out
 * that could not finish, a storage restored onto a second handset, or an account
 * simply switched would otherwise show one gardener another's garden. See
 * `garden/claim.ts`.
 *
 * It is one read of one device key, so the canvas below is a frame or two rather
 * than a wait.
 *
 * @param props.session - The live session.
 * @returns The app behind it.
 */
function SignedIn({ session }: { readonly session: Session }): React.JSX.Element {
  const styles = useThemed(THEMES);
  const settled = useHandsetSettled(session.user.id);
  if (!settled) return <View style={styles.page} />;
  return (
    <AccountProvider session={session}>
      <RecordProvider>
        <PushRegistration />
        <SeasonProvider>
          <SownPlantings />
          <StockedSupplies />
          <ObservedPlantings />
          <WorkedPlantings />
          <SettledJobs />
          <PickingAnswered />
          <WateredPlants />
          <ShadedBeds />
          <GrowingPlants />
          <ForecastRefresh />
          <RestWhileAway />
          <GardenCatchUp />
          <GardenEdits />
          <Garden />
        </SeasonProvider>
      </RecordProvider>
    </AccountProvider>
  );
}

/**
 * The product measuring itself, which draws nothing and says nothing.
 *
 * A component that draws nothing, for the reason `PushRegistration` is one: the
 * question is about the app rather than about a screen. It is above the session
 * rather than inside it because an open is an open whether or not anybody signs
 * in afterwards, and because a flag has to be readable by a screen drawn before
 * there is an account.
 *
 * On every build there has ever been this is inert: no key has been recorded, so
 * nothing is queued, nothing is asked and every flag is off. See
 * `analytics/analytics.ts`, which is the rule, and `analytics/use-analytics.ts`,
 * which is the wiring.
 */
function Measurement(): null {
  useAnalyticsFlags();
  useAppOpened();
  return null;
}

/**
 * Everything that has to be inside the theme, which is everything drawn.
 *
 * The system bars are here rather than at the root because the status bar's
 * icons are drawn against the app's own canvas: `light` means light content,
 * which is what a dark canvas needs. Asking it to follow the phone instead
 * would leave it unreadable in the one case this whole slice exists for, which
 * is the app being light while the phone is dark because the gardener is
 * standing in the sun. Both bars are hidden; see `system-bars.tsx`.
 *
 * The frame keeps neither edge clear, which is what lets the navigation rail
 * run the full height of the window; `HeadStrip` above says who keeps the top
 * strip now and why. It is also why nothing here is a `SafeAreaView`: the rule
 * is not "whatever the phone reserved", because with the bars hidden that can
 * be nothing at all, and a floor is not something `SafeAreaView` can express.
 *
 * The font gate is inside the palette rather than around it, because the frame it
 * holds is drawn in the app's own canvas colour. It is above the session because
 * the serif is the same file whether anybody has signed in or not.
 */
function Shell(): React.JSX.Element {
  const styles = useThemed(THEMES);
  const scheme = useScheme();
  return (
    <>
      <Measurement />
      <SystemBars scheme={scheme} />
      {/* The glass, edge to edge. Neither edge is kept clear here: each surface
          keeps its own, which is what lets the navigation rail run the whole
          height of the window. `HeadStrip` above and `ui/screen-edges.ts`. */}
      <View style={styles.shell} testID={APP_FRAME_ID}>
        <BundledFontGate>
          <Root />
        </BundledFontGate>
      </View>
    </>
  );
}

/**
 * The app, inside the providers everything below it needs.
 *
 * The safe-area context is here rather than around the tab bar alone, because
 * the sign-in screen sits under the same notch. It is `SafeArea` rather than
 * the library's own provider so that the visual harness can state what the
 * design system reserves, which a browser cannot measure; see `safe-area.tsx`.
 * The theme provider is outside both, because a palette is settled before there
 * is a session to draw in it.
 *
 * The other three are inside the session instead, in `Root`: an account, the
 * answers the gardener has given, and whether the phone can reach anything.
 * None of the three means anything before somebody has signed in.
 *
 * **The crash boundary is outside all of them**, which is the point of it: the
 * font gate below throws on purpose, `Measurement` reads the window, and the
 * theme reaches the light sensor, so a boundary inside any of the three would
 * be standing under something it is there to catch. It also takes over the
 * runtime's global handler while it is mounted, which is how anything
 * asynchronous reaches the same screen. See `crash/boundary.tsx`, and `index.ts`
 * for the layer above this one, which is the only one that can see a module
 * throwing while it loads.
 */
export default function App(): React.JSX.Element {
  return (
    <CrashBoundary>
      <ThemeProvider>
        <SafeArea>
          <Shell />
        </SafeArea>
      </ThemeProvider>
    </CrashBoundary>
  );
}
