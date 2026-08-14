import { color, type ColorScheme } from '@trellis/design-tokens';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AccountProvider } from './account';
import { BundledFontGate } from './bundled-fonts';
import { hasSignedInBefore, signInWithGoogle } from './google-auth';
import { TabShell } from './navigation';
import { usePushRegistration } from './notify/use-push';
import { RecordProvider } from './record/provider';
import { SafeArea } from './safe-area';
import { OnboardingScreen } from './screens/onboarding-screen';
import { SignInScreen } from './screens/sign-in-screen';
import { takeLandingNote } from './sign-in/landing-note';
import { useForecastRefresh } from './season/use-forecast-refresh';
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
 * The garden, or the seven steps that make one.
 *
 * The gate is whether the device holds a season. A gardener who has not been
 * through onboarding has told the product nothing, and every screen behind the
 * tab bar would have nothing true to draw: the seeded Minneapolis garden is a
 * fixture for the harness and a developer, and putting it in front of somebody
 * in Seville would be the product inventing a garden.
 *
 * The blank canvas while the device is read is the same one `Root` draws for
 * the same reason. See the note there.
 */
function Garden(): React.JSX.Element {
  const styles = useThemed(THEMES);
  const store = useSeasonStore();
  const { units } = useAccount();
  if (store.reading || !units.ready) return <View style={styles.page} />;
  if (store.season === null) return <OnboardingScreen units={units.preferences} />;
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
  if (state.status === 'signed-in') {
    return (
      <AccountProvider session={state.session}>
        <RecordProvider>
          <PushRegistration />
          <SeasonProvider>
            <ForecastRefresh />
            <Garden />
          </SeasonProvider>
        </RecordProvider>
      </AccountProvider>
    );
  }
  return <SignIn />;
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
 * The top strip is a plain view rather than a `SafeAreaView` because the rule
 * is no longer "whatever the phone reserved". With the bars hidden that can be
 * nothing at all, and the design system draws no screen that way, so the strip
 * has a floor and `SafeAreaView` cannot express one.
 *
 * The font gate is inside the palette rather than around it, because the frame it
 * holds is drawn in the app's own canvas colour. It is above the session because
 * the serif is the same file whether anybody has signed in or not.
 */
function Shell(): React.JSX.Element {
  const styles = useThemed(THEMES);
  const scheme = useScheme();
  const headPadding = useHeadPadding();
  return (
    <>
      <SystemBars scheme={scheme} />
      {/* The top edge only, and a floor rather than the phone's own figure:
          with the status bar hidden a handset whose camera is under the display
          reserves nothing at all, and the design system draws every screen
          under a status bar. The bottom is each surface's own, because the tab
          bar is not under all of them. Both are `ui/screen-edges.ts`. */}
      <View style={[styles.shell, { paddingTop: headPadding }]}>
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
 */
export default function App(): React.JSX.Element {
  return (
    <ThemeProvider>
      <SafeArea>
        <Shell />
      </SafeArea>
    </ThemeProvider>
  );
}
