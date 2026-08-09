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
import { settingValueLabel } from './unit-preferences';
import { useSession } from './use-session';
import {
  nextLengthSystem,
  nextTemperatureUnit,
  useUnitPreferences,
  type UnitPreferencesHandle,
} from './use-unit-preferences';

/**
 * The metrics of one step of the type scale, without its family.
 *
 * The family is left out on purpose. The system's display family is Source
 * Serif 4, which has to be bundled with `expo-font` and must never fall back to
 * a system serif, because Android has no Georgia. Nothing is bundled yet, so
 * this screen uses text-family steps only and never a display step. Bundling
 * the serif belongs with the design system's arrival in build stretch 9b.
 *
 * The case transform is part of the step where the system declares one, so it is
 * read here rather than typed on the style that uses it: the label step is
 * uppercase by definition and a caller that forgot would draw the wrong step.
 *
 * @param step - The scale step to read.
 * @returns The size, leading, weight, tracking and case the system states for it.
 */
function textStyle(step: TypeToken): TextStyle {
  const metrics = tokens.type.scale[step];
  const { size, lineHeight, weight, letterSpacing } = metrics;
  const base: TextStyle = { fontSize: size, lineHeight, fontWeight: weight, letterSpacing };
  return 'transform' in metrics ? { ...base, textTransform: metrics.transform } : base;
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
    // One row of the You screen, as `component-surfaces.html` draws it: a name
    // on the left and its current answer in words on the right. The card's own
    // rule is "values, not switches", so the row states `Metric` rather than
    // carrying a toggle labelled with a unit.
    row: {
      alignItems: 'center',
      borderRadius: tokens.radius.sm,
      flexDirection: 'row',
      gap: tokens.space.sm,
      // The name at one end and its answer at the other, rather than the answer
      // pushed over with `marginLeft: 'auto'`: the design rules ban a literal in
      // any margin, and they are right to, because `auto` and a typed-in number
      // are indistinguishable to a gate that has to catch the number.
      justifyContent: 'space-between',
      minHeight: tokens.touch.control,
      paddingHorizontal: tokens.space.sm,
      paddingVertical: tokens.space.xs,
    },
    // The hairline between two rows of the same group, and only between them,
    // which is why it sits on the second row rather than on every row.
    rowDivided: {
      borderTopColor: color('border.hairline', scheme),
      borderTopWidth: tokens.border.hairline,
    },
    rowLabel: {
      ...textStyle('titleMedium'),
      color: color('text.primary', scheme),
    },
    rowPressed: {
      backgroundColor: color('bg.sunken', scheme),
    },
    rowValue: {
      ...textStyle('bodyMedium'),
      color: color('text.secondary', scheme),
    },
    // A group heading on the You screen. The system's label step, which is
    // uppercase by definition, in the quiet ink.
    sectionHeading: {
      ...textStyle('label'),
      alignSelf: 'flex-start',
      color: color('text.muted', scheme),
      marginTop: tokens.space.lg,
      paddingHorizontal: tokens.space.sm,
    },
    settings: {
      alignSelf: 'stretch',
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
 * One row of the You screen: a name, and its current answer in words.
 *
 * Pressing it moves to the next value. With two values that is the whole choice,
 * and the row still reads as a value rather than as a switch, which is what
 * `component-surfaces.html` requires. The day the design system draws a chooser
 * for a row with more than two answers, this opens it instead.
 *
 * @param props.label - The name of the setting.
 * @param props.value - Its current answer, as the row states it.
 * @param props.nextValue - The answer pressing the row selects, for the hint.
 * @param props.divided - Whether a hairline separates it from the row above.
 * @param props.onPress - What pressing it does.
 */
function SettingRow({
  label,
  value,
  nextValue,
  divided,
  onPress,
}: {
  readonly label: string;
  readonly value: string;
  readonly nextValue: string;
  readonly divided: boolean;
  readonly onPress: () => void;
}): React.JSX.Element {
  const styles = useThemedStyles();
  return (
    <Pressable
      accessibilityHint={`Changes it to ${nextValue}`}
      accessibilityLabel={`${label}, ${value}`}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        divided && styles.rowDivided,
        pressed && styles.rowPressed,
      ]}
    >
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </Pressable>
  );
}

/**
 * The two unit settings, under the group heading the You screen puts them in.
 *
 * Two rows and not one, per design system amendment A6: length and temperature
 * are chosen independently, because a bed in feet and a night in Celsius is one
 * gardener's normal reading and a single Measurements row cannot say it. The
 * system's shipped copy draws the one row; this is the amendment applied to it,
 * and the card edit is routed back rather than made here.
 *
 * @param props.units - The settings and their setters.
 */
function UnitSettings({ units }: { readonly units: UnitPreferencesHandle }): React.JSX.Element {
  const styles = useThemedStyles();
  const { preferences } = units;
  return (
    <View style={styles.settings}>
      <Text style={styles.sectionHeading}>The app</Text>
      <SettingRow
        divided={false}
        label="Measurements"
        nextValue={settingValueLabel(nextLengthSystem(preferences.length))}
        onPress={() => {
          units.setLength(nextLengthSystem(preferences.length));
        }}
        value={settingValueLabel(preferences.length)}
      />
      <SettingRow
        divided
        label="Temperature"
        nextValue={settingValueLabel(nextTemperatureUnit(preferences.temperature))}
        onPress={() => {
          units.setTemperature(nextTemperatureUnit(preferences.temperature));
        }}
        value={settingValueLabel(preferences.temperature)}
      />
    </View>
  );
}

/**
 * The button that ends the session, and whether it is mid-flight.
 *
 * Its own component because the pending flag is nobody else's business. The
 * account screen around it does not change while a sign-out runs, so holding the
 * flag here keeps that screen a layout rather than a state machine.
 */
function SignOutButton(): React.JSX.Element {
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
  );
}

/**
 * Proof that a sign-in happened, and nothing else.
 *
 * Deliberately not a product screen. It shows which account holds the session,
 * so the account can be checked against Supabase, and it lets that session be
 * ended so the next sign-in starts clean.
 *
 * It is also where the account's two unit settings sit, which is where the You
 * screen puts them. That screen is not built yet, and these settings belong to
 * the account rather than to a space, so they go on the one account surface that
 * exists rather than waiting for the shell around it.
 *
 * @param props.session - The live session.
 */
function AccountView({ session }: { readonly session: Session }): React.JSX.Element {
  const styles = useThemedStyles();
  const units = useUnitPreferences();

  return (
    <View style={styles.page}>
      <Text style={styles.heading}>Signed in</Text>
      <Text style={styles.value}>{session.user.email ?? 'no email on this account'}</Text>
      <Text style={styles.caption}>via {session.user.app_metadata.provider ?? 'unknown'}</Text>
      <Text style={styles.caption}>{session.user.id}</Text>
      {units.ready ? <UnitSettings units={units} /> : null}
      <SignOutButton />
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
