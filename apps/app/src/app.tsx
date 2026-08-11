import { GoogleSigninButton } from '@react-native-google-signin/google-signin';
import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { AccountProvider } from './account';
import { DisplayFontGate } from './display-font';
import { signInWithGoogle } from './google-auth';
import { TabShell } from './navigation';
import { ReachabilityProvider } from './reachability';
import { RecordProvider } from './record/provider';
import { textStyle, ThemeProvider, useScheme, useThemed } from './theme';
import { useSession } from './use-session';

/**
 * The whole app: a session, or the button that starts one.
 *
 * Everything past the session is the four-tab shell, and every screen inside it
 * reads the account from one place. This file holds nothing else, because the
 * sign-in surface and the product are two different things and only one of them
 * is drawn by the design system.
 */

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    heading: {
      ...textStyle('titleLarge'),
      color: color('text.primary', scheme),
    },
    page: {
      alignItems: 'center',
      backgroundColor: color('bg.canvas', scheme),
      flex: 1,
      gap: tokens.space.xs,
      justifyContent: 'center',
      padding: tokens.layout.screenGutter,
    },
    problem: {
      ...textStyle('bodyMedium'),
      color: color('status.late.ink', scheme),
      marginTop: tokens.space.md,
      textAlign: 'center',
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
 * One button, and whatever went wrong last time.
 *
 * A cancelled sign-in clears the message rather than setting one, because
 * closing the account chooser is not an error.
 */
function SignInView(): React.JSX.Element {
  const styles = useThemed(THEMES);
  const [signingIn, setSigningIn] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const handleSignIn = async (): Promise<void> => {
    setSigningIn(true);
    try {
      const outcome = await signInWithGoogle();
      setProblem(outcome.kind === 'failed' ? outcome.message : null);
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <View style={styles.page}>
      <Text style={styles.heading}>Trellis</Text>
      <GoogleSigninButton
        color={GoogleSigninButton.Color.Dark}
        disabled={signingIn}
        onPress={() => {
          void handleSignIn();
        }}
        size={GoogleSigninButton.Size.Wide}
      />
      {problem === null ? null : <Text style={styles.problem}>{problem}</Text>}
    </View>
  );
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
        <ReachabilityProvider>
          <RecordProvider>
            <TabShell />
          </RecordProvider>
        </ReachabilityProvider>
      </AccountProvider>
    );
  }
  return <SignInView />;
}

/**
 * Everything that has to be inside the theme, which is everything drawn.
 *
 * The status bar is here rather than at the root because its icons are drawn
 * against the app's own canvas: `light` means light content, which is what a
 * dark canvas needs. Asking it to follow the phone instead would leave it
 * unreadable in the one case this whole slice exists for, which is the app
 * being light while the phone is dark because the gardener is standing in
 * the sun.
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
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <SafeAreaView edges={['top']} style={styles.shell}>
        <DisplayFontGate>
          <Root />
        </DisplayFontGate>
      </SafeAreaView>
    </>
  );
}

/**
 * The app, inside the providers everything below it needs.
 *
 * The safe-area provider is here rather than around the tab bar alone, because
 * the sign-in screen sits under the same notch. The theme provider is outside
 * both, because a palette is settled before there is a session to draw in it.
 *
 * The other three are inside the session instead, in `Root`: an account, the
 * answers the gardener has given, and whether the phone can reach anything.
 * None of the three means anything before somebody has signed in.
 */
export default function App(): React.JSX.Element {
  return (
    <ThemeProvider>
      <SafeAreaProvider>
        <Shell />
      </SafeAreaProvider>
    </ThemeProvider>
  );
}
