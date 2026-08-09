import { GoogleSigninButton } from '@react-native-google-signin/google-signin';
import type { Session } from '@supabase/supabase-js';
import { color, tokens, type ColorScheme, type TypeToken } from '@trellis/design-tokens';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  useColorScheme,
  View,
  type TextStyle,
} from 'react-native';

import { signInWithGoogle, signOut } from './google-auth';
import { useSession } from './use-session';

/**
 * The metrics of one step of the type scale, without its family.
 *
 * The family is left out on purpose. The system's display family is Source
 * Serif 4, which has to be bundled with `expo-font` and must never fall back to
 * a system serif, because Android has no Georgia. Nothing is bundled yet, so
 * this screen uses text-family steps only and never a display step. Bundling
 * the serif belongs with the design system's arrival in build stretch 9b.
 *
 * @param step - The scale step to read.
 * @returns The size, leading, weight and tracking the system states for it.
 */
function textStyle(step: TypeToken): TextStyle {
  const { size, lineHeight, weight, letterSpacing } = tokens.type.scale[step];
  return { fontSize: size, lineHeight, fontWeight: weight, letterSpacing };
}

/**
 * Every style this screen uses, in one palette.
 *
 * Built once per theme rather than per render: `StyleSheet.create` allocates,
 * and there are exactly two possible answers.
 *
 * @param scheme - Which palette to draw in.
 */
function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // The outlined control from the system's five: a 2dp outline in the
    // action-outline role, at the 56dp control height. Never below `touch.min`,
    // which is 48 and which the system holds against 44 by name, because 44
    // assumes a dry bare hand and this one may be wearing a gardening glove.
    button: {
      alignItems: 'center',
      backgroundColor: color('bg.raised', scheme),
      borderColor: color('action.outline', scheme),
      borderRadius: tokens.radius.md,
      borderWidth: tokens.border.meaningful,
      justifyContent: 'center',
      marginTop: tokens.space.md,
      minHeight: tokens.touch.control,
      paddingHorizontal: tokens.space.md,
      paddingVertical: tokens.space.sm,
    },
    buttonLabel: {
      ...textStyle('titleMedium'),
      color: color('action.secondaryLabel', scheme),
    },
    // Pressed is a step along the ink ramp rather than a change of opacity,
    // which would drop the label's contrast at the moment it is being read.
    buttonPressed: {
      backgroundColor: color('bg.sunken', scheme),
    },
    caption: {
      ...textStyle('bodyMedium'),
      color: color('text.muted', scheme),
    },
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
    value: {
      ...textStyle('bodyLarge'),
      color: color('text.primary', scheme),
    },
  });
}

/** Both palettes, drawn once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/**
 * Which palette the phone is asking for.
 *
 * React Native answers `unspecified` when the phone states no preference, and
 * the token document's own `referenceTheme` is light, so that is where an
 * unstated preference lands.
 */
function useScheme(): ColorScheme {
  return useColorScheme() === 'dark' ? 'dark' : 'light';
}

/** The styles for the phone's current theme, which the system ships from the first release. */
function useThemedStyles(): (typeof THEMES)[ColorScheme] {
  return THEMES[useScheme()];
}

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
  const styles = useThemedStyles();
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
        style={({ pressed }) => [styles.button, pressed && styles.buttonPressed]}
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
  const styles = useThemedStyles();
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
  const scheme = useScheme();
  const styles = useThemedStyles();
  const state = useSession();

  return (
    <>
      <StatusBar style="auto" />
      {state.status === 'loading' ? (
        <View style={styles.page}>
          <ActivityIndicator color={color('text.muted', scheme)} />
        </View>
      ) : state.status === 'signed-in' ? (
        <AccountView session={state.session} />
      ) : (
        <SignInView />
      )}
    </>
  );
}
