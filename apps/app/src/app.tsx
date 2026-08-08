import { GoogleSigninButton } from '@react-native-google-signin/google-signin';
import type { Session } from '@supabase/supabase-js';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { signInWithGoogle, signOut } from './google-auth';
import { useSession } from './use-session';

/**
 * The one spacing step this screen uses, in density-independent pixels.
 *
 * A single value rather than a scale, because this screen exists to prove the
 * sign-in path and the design system is slice 9b's work, not this file's.
 */
const SPACING = 16;

/** Page margin, one and a half steps, so the content is not flush to the edge. */
const PAGE_PADDING = SPACING * 1.5;

/**
 * Proof that a sign-in happened, and nothing else.
 *
 * Deliberately not a product screen. It shows which account holds the session,
 * so the account can be checked against Supabase, and it lets that session be
 * ended so the next sign-in starts clean.
 *
 * @param props.session - The live session.
 */
function AccountView({ session }: { readonly session: Session }): React.JSX.Element {
  const [signingOut, setSigningOut] = useState(false);

  const handleSignOut = async (): Promise<void> => {
    setSigningOut(true);
    try {
      await signOut();
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <View style={styles.page}>
      <Text style={styles.heading}>Signed in</Text>
      <Text style={styles.value}>{session.user.email ?? 'no email on this account'}</Text>
      <Text style={styles.caption}>via {session.user.app_metadata.provider ?? 'unknown'}</Text>
      <Text style={styles.caption}>{session.user.id}</Text>
      <Pressable
        accessibilityRole="button"
        disabled={signingOut}
        onPress={() => {
          void handleSignOut();
        }}
        style={styles.button}
      >
        <Text style={styles.buttonLabel}>{signingOut ? 'Signing out...' : 'Sign out'}</Text>
      </Pressable>
    </View>
  );
}

/**
 * One button, and whatever went wrong last time.
 *
 * A cancelled sign-in clears the message rather than setting one, because
 * closing the account chooser is not an error.
 */
function SignInView(): React.JSX.Element {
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

/**
 * The whole app: a session, or the button that starts one.
 */
export default function App(): React.JSX.Element {
  const state = useSession();

  return (
    <>
      <StatusBar style="auto" />
      {state.status === 'loading' ? (
        <View style={styles.page}>
          <ActivityIndicator />
        </View>
      ) : state.status === 'signed-in' ? (
        <AccountView session={state.session} />
      ) : (
        <SignInView />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  button: {
    borderColor: '#2f6f3e',
    borderRadius: SPACING / 2,
    borderWidth: 1,
    marginTop: SPACING,
    paddingHorizontal: SPACING,
    paddingVertical: SPACING / 2,
  },
  buttonLabel: {
    color: '#2f6f3e',
    fontSize: 16,
  },
  caption: {
    color: '#6b6b6b',
    fontSize: 13,
  },
  heading: {
    fontSize: 24,
    fontWeight: '600',
  },
  page: {
    alignItems: 'center',
    flex: 1,
    gap: SPACING / 2,
    justifyContent: 'center',
    padding: PAGE_PADDING,
  },
  problem: {
    color: '#a3352b',
    marginTop: SPACING,
    textAlign: 'center',
  },
  value: {
    fontSize: 18,
  },
});
