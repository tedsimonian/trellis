import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { Children } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { textStyle, useThemed } from '../theme';
import { Pressable } from './pressable';

/**
 * Three of the design system's five controls, at the sizes it states.
 *
 * Primary is 64dp and full width, and there is one per screen. Choice is 56dp
 * with a 2dp outline, used where the answers are equal. Quiet is text on the
 * canvas, full width and centred, carrying an underline so it can never be
 * mistaken for the disclosure, which is inline, left aligned and carries a rule
 * instead. The disclosure and the icon-only control are not drawn in this slice:
 * the disclosure's job is to open the reason, and the reason lives in the task
 * detail view, which is not drawn yet.
 *
 * Every one is a `Pressable` driving its pressed style from the pressed state
 * rather than a `TouchableOpacity`, which fades the whole control and therefore
 * drops its contrast at exactly the moment the gardener is looking at it. A
 * press is a step along the ink ramp instead.
 *
 * The `Pressable` is this app's own rather than React Native's, which is what
 * puts the system's focus ring on all three. See `./pressable`.
 */

/** What every control here needs. */
export interface ControlProps {
  readonly label: string;
  readonly onPress: () => void;
  readonly disabled?: boolean;
}

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    choice: {
      alignItems: 'center',
      alignSelf: 'stretch',
      backgroundColor: color('bg.raised', scheme),
      borderColor: color('action.outline', scheme),
      borderRadius: tokens.radius.md,
      borderWidth: tokens.border.meaningful,
      justifyContent: 'center',
      minHeight: tokens.touch.control,
      paddingHorizontal: tokens.space.md,
    },
    choiceLabel: {
      ...textStyle('titleMedium'),
      color: color('action.secondaryLabel', scheme),
    },
    choicePressed: {
      backgroundColor: color('bg.sunken', scheme),
    },
    // Two answers of equal weight, side by side. The gap is the system's own
    // floor for two independent targets, so neither can be hit by mistake.
    choiceRow: {
      alignSelf: 'stretch',
      flexDirection: 'row',
      gap: tokens.touch.gap,
    },
    choiceRowItem: {
      flexBasis: 0,
      flexGrow: 1,
      flexShrink: 1,
    },
    // The primary. Ink fill and paper label, which is the highest contrast block
    // the product can produce, at the size a gloved hand can hit without looking.
    primary: {
      alignItems: 'center',
      alignSelf: 'stretch',
      backgroundColor: color('action.primaryFill', scheme),
      borderRadius: tokens.radius.md,
      justifyContent: 'center',
      minHeight: tokens.touch.primary,
      paddingHorizontal: tokens.space.md,
    },
    primaryDisabled: {
      backgroundColor: color('border.strong', scheme),
    },
    primaryLabel: {
      ...textStyle('titleMedium'),
      color: color('action.primaryLabel', scheme),
    },
    primaryPressed: {
      backgroundColor: color('action.primaryFillPressed', scheme),
    },
    // The counted line. Quiet text with a hairline under it, below the primary
    // action and outside the stage: findable at a glance, never competing with
    // the job in hand.
    counted: {
      alignSelf: 'center',
      borderBottomColor: color('border.hairline', scheme),
      borderBottomWidth: tokens.border.hairline,
    },
    countedLabel: {
      ...textStyle('counted'),
      color: color('text.muted', scheme),
    },
    // The quiet control. Full width and centred, with an underline, which is one
    // of the three things that tell it apart from the disclosure.
    quiet: {
      alignItems: 'center',
      alignSelf: 'stretch',
      justifyContent: 'center',
      minHeight: tokens.touch.min,
      paddingHorizontal: tokens.space.md,
    },
    quietLabel: {
      ...textStyle('bodyLarge'),
      color: color('action.quietLabel', scheme),
      textDecorationLine: 'underline',
    },
    quietPressed: {
      backgroundColor: color('bg.sunken', scheme),
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/**
 * The one thing being asked for on this screen.
 *
 * @param props.label - A verb the gardener would say. Never OK, Submit or Confirm.
 * @param props.onPress - What pressing it does.
 * @param props.disabled - Rare by design, and the screen should say why beneath it.
 */
export function PrimaryButton({
  label,
  onPress,
  disabled = false,
}: ControlProps): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.primary,
        pressed && styles.primaryPressed,
        disabled && styles.primaryDisabled,
      ]}
    >
      <Text style={styles.primaryLabel}>{label}</Text>
    </Pressable>
  );
}

/**
 * One of several answers that are equal to each other.
 *
 * @param props.label - The answer, in the gardener's own words.
 * @param props.onPress - What choosing it does.
 */
export function ChoiceButton({ label, onPress }: ControlProps): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.choice, pressed && styles.choicePressed]}
    >
      <Text style={styles.choiceLabel}>{label}</Text>
    </Pressable>
  );
}

/**
 * Choices of equal weight, on one line.
 *
 * The design system's late-completion scenario puts the secondary answers side
 * by side under the primary, each at the control height and 8dp apart, which is
 * what keeps every one of them above the 48dp floor with a gloved hand while
 * still reading as one question rather than as separate offers.
 *
 * How many there are is the caller's to state and not this row's to cap: the
 * ceiling is `renderRule.confirmationMaxDegrees`, and it counts the primary
 * above the row as well. The row shares its width out evenly, so a caller that
 * broke that ceiling would draw a visibly cramped row rather than silently
 * dropping an answer.
 *
 * @param props.children - The controls, in the order they are drawn.
 */
export function ChoiceRow({
  children,
}: {
  readonly children: readonly React.ReactNode[];
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View style={styles.choiceRow}>
      {/* `Children.map` rather than a plain map, because it carries each
          control's own key onto the box drawn around it. An index would key the
          boxes by position, which is the one thing a row of answers must not do
          if an answer is ever added or taken away. */}
      {Children.map(children, (child) => (
        <View style={styles.choiceRowItem}>{child}</View>
      ))}
    </View>
  );
}

/**
 * The line that says exactly how much is being held back.
 *
 * Not pressable. Its destination is the season sheet, which is the one surface
 * that shows a whole season at once and which is not drawn yet. A target that
 * answers nothing is worse than a line that states the number, and the number is
 * what stops the holding-back rule from being a lie.
 *
 * @param props.label - The count, in words.
 */
export function CountedLine({ label }: { readonly label: string }): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View style={styles.counted}>
      <Text style={styles.countedLabel}>{label}</Text>
    </View>
  );
}

/**
 * The way out. Never the thing being asked for, and never hidden either.
 *
 * @param props.label - A verb the gardener would say.
 * @param props.onPress - What pressing it does.
 */
export function QuietButton({ label, onPress }: ControlProps): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.quiet, pressed && styles.quietPressed]}
    >
      <Text style={styles.quietLabel}>{label}</Text>
    </Pressable>
  );
}
