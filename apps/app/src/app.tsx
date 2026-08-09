import { GoogleSigninButton } from '@react-native-google-signin/google-signin';
import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { AccountProvider } from './account';
import { signInWithGoogle } from './google-auth';
import { TabShell } from './navigation';
import { ReachabilityProvider } from './reachability';
import { RecordProvider } from './record/provider';
import { textStyle, useScheme, useThemed } from './theme';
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
  const scheme = useScheme();
  const styles = useThemed(THEMES);
  const state = useSession();

  if (state.status === 'loading') {
    return (
      <View style={styles.page}>
        <ActivityIndicator color={color('text.muted', scheme)} />
      </View>
    );
  }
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
 * The app, inside the two providers everything below it needs.
 *
 * The safe-area provider is here rather than around the tab bar alone, because
 * the sign-in screen sits under the same notch.
 */
export default function App(): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <SafeAreaProvider>
      <StatusBar style="auto" />
      <SafeAreaView edges={['top']} style={styles.shell}>
        <Root />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
