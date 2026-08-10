import type { Session } from '@supabase/supabase-js';
import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { signOut } from '../google-auth';
import { settingValueLabel } from '../settings';
import { textStyle, useThemed, useThemeHandle } from '../theme';
import { Pressable } from '../ui/pressable';
import { nextThemeChoice } from '../theme-choice';
import {
  nextLengthSystem,
  nextTemperatureUnit,
  type UnitPreferencesHandle,
} from '../use-unit-preferences';

/**
 * The You tab: a plain list of things a gardener changes about themselves.
 *
 * It is the only screen in the product with no drawing on it, and it exists so
 * that nothing else has to carry a settings entry point. Every row states its
 * current answer in words rather than carrying a switch, so the screen can be
 * read and understood without opening anything.
 *
 * The two unit settings were here before the shell was, on the one account
 * surface that existed. They have not changed: this is the same rows in the same
 * order, now on the destination the design system always put them on.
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
    // What went wrong on the way out, in the same shape the sign-in screen
    // states its own failure in: the late ink, one step below the label, said
    // under the control that failed rather than over the whole screen.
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
  const styles = useThemed(THEMES);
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
 * The settings that are about the app rather than about the garden, under the
 * group heading the You screen puts them in.
 *
 * Theme first, then the units, which is the order `component-surfaces.html`
 * draws them in. The theme row is a row and not a prominence on purpose: the
 * product already switches palette by the light around the phone, so the row
 * exists for the gardener who wants to say something about that, rather than as
 * a feature to be found.
 *
 * Two unit rows and not one, per design system amendment A6: length and
 * temperature are chosen independently, because a bed in feet and a night in
 * Celsius is one gardener's normal reading and a single Measurements row cannot
 * say it. The system's shipped copy draws the one row; this is the amendment
 * applied to it, and the card edit is routed back rather than made here.
 *
 * @param props.units - The unit settings and their setters.
 */
function AppSettings({ units }: { readonly units: UnitPreferencesHandle }): React.JSX.Element {
  const styles = useThemed(THEMES);
  const theme = useThemeHandle();
  const { preferences } = units;
  return (
    <View style={styles.settings}>
      <Text style={styles.sectionHeading}>The app</Text>
      <SettingRow
        divided={false}
        label="Theme"
        nextValue={settingValueLabel(nextThemeChoice(theme.choice))}
        onPress={() => {
          theme.setChoice(nextThemeChoice(theme.choice));
        }}
        value={settingValueLabel(theme.choice)}
      />
      <SettingRow
        divided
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
 * The button that ends the session, whether it is mid-flight, and whatever went
 * wrong last time.
 *
 * Its own component because the pending flag is nobody else's business. The
 * account screen around it does not change while a sign-out runs, so holding the
 * flag here keeps that screen a layout rather than a state machine.
 *
 * A failure is said out loud rather than swallowed. Without it the button greys
 * out, un-greys, and the gardener is still signed in with nothing said, which is
 * indistinguishable from a button that does nothing.
 */
function SignOutButton(): React.JSX.Element {
  const styles = useThemed(THEMES);
  const [signingOut, setSigningOut] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const handleSignOut = async (): Promise<void> => {
    setSigningOut(true);
    try {
      const outcome = await signOut();
      setProblem(outcome.kind === 'failed' ? outcome.message : null);
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <>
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
      {problem === null ? null : <Text style={styles.problem}>{problem}</Text>}
    </>
  );
}

/**
 * Who is signed in, as the account row states it until the design system draws
 * one.
 *
 * Its own component so that the fallbacks for an account that names neither an
 * address nor a provider stay out of the screen's own shape. The screen is a
 * layout; this is the one part of it with a question in it.
 *
 * @param props.session - The live session.
 */
function AccountIdentity({ session }: { readonly session: Session }): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <>
      <Text style={styles.heading}>Signed in</Text>
      <Text style={styles.value}>{session.user.email ?? 'no email on this account'}</Text>
      <Text style={styles.caption}>via {session.user.app_metadata.provider ?? 'unknown'}</Text>
    </>
  );
}

/**
 * The You tab.
 *
 * @param props.session - The live session.
 * @param props.units - The account's two unit settings, and their setters.
 */
export function YouScreen({
  session,
  units,
}: {
  readonly session: Session;
  readonly units: UnitPreferencesHandle;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const theme = useThemeHandle();
  // The group is drawn whole or not at all: a row that appeared a moment after
  // the ones beside it would state a stored answer the gardener had already
  // read as something else.
  const settingsAreKnown = units.ready && theme.ready;

  return (
    <View style={styles.page}>
      <AccountIdentity session={session} />
      {settingsAreKnown ? <AppSettings units={units} /> : null}
      <SignOutButton />
    </View>
  );
}
