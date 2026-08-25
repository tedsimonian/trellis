import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text, View } from 'react-native';

import { textStyle, useScheme, useThemed } from '../theme';
import { MinusIcon, PlusIcon } from './icons';
import { Pressable } from './pressable';

/**
 * The counted field: a stepper, not a number pad.
 *
 * `component-inputs.html` draws it once and states the whole of it. "A stepper,
 * not a number pad. Two 56dp targets with the value between them, which works
 * with gloves on." Each target is the choice control's own shape at the touch
 * scale's control size, square rather than full width, and the value stands
 * between them with the thing being counted named underneath.
 *
 * It is the product's answer to every count a gardener owns, which is why it is
 * a control and never a drawn number: a number a gardener cannot change is the
 * product telling them what they have.
 *
 * **The two targets are a pair, `minus` and `plus`.** The set published no
 * minus until 21 August 2026 and the panel was drawn with `close` on its left
 * target, which the app followed rather than inventing a glyph; a cross beside a
 * plus reads as "delete this" beside "add one", so the gap was raised in
 * `docs/design-requests/2026-08-13-counted-groups.md` and the captain answered
 * it by giving the set the glyph.
 */

/**
 * The size of the two targets, in dp.
 *
 * `tokens.touch.control`, which the card draws as `width:56px;min-height:56px`.
 * Square, so the width is the same token rather than a second figure: the panel
 * sets both to the same number and the touch scale has one name for it.
 */
const TARGET_SIZE = tokens.touch.control;

/** How big the glyph inside each target is drawn. The card's own 24. */
const TARGET_GLYPH_SIZE = tokens.icon.size.md;

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // The row: two targets with the value between them, 12 apart, which is the
    // card's own `gap:12px` and the small step of the spacing scale.
    field: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: tokens.space.sm,
    },
    // The thing being counted, named under the number. The card writes
    // `font-size:14px` with the weight left inherited, and 14 is not a step of
    // this scale: `bodyMedium` at 15 over 22 at weight 400 is the step the
    // figure was reaching for, and where a card's literal and the scale
    // disagree the scale wins.
    noun: {
      ...textStyle('bodyMedium'),
      color: color('text.secondary', scheme),
      textAlign: 'center',
    },
    // The choice control's own shape, at the control size in both directions.
    // The same 2dp outline, radius and raised ground, because the card draws
    // both targets as `btn-choice`.
    target: {
      alignItems: 'center',
      backgroundColor: color('bg.raised', scheme),
      borderColor: color('action.outline', scheme),
      borderRadius: tokens.radius.md,
      borderWidth: tokens.border.meaningful,
      height: TARGET_SIZE,
      justifyContent: 'center',
      width: TARGET_SIZE,
    },
    // Shut, which `component-controls.html` draws as the paper ramp's sunken
    // step under the disabled ink. A shut target still occupies its place, so
    // the value never moves as a count reaches its floor.
    targetDisabled: {
      backgroundColor: color('bg.sunken', scheme),
    },
    targetPressed: {
      backgroundColor: color('bg.sunken', scheme),
    },
    // The value takes whatever is left between the two targets and centres in
    // it, which is the card's own `flex:1 1 auto;text-align:center`.
    value: {
      flexBasis: 0,
      flexGrow: 1,
      flexShrink: 1,
    },
    // The number itself, at the step the card names: `t-actionTitle`, the one
    // thing being asked for.
    valueNumber: {
      ...textStyle('actionTitle'),
      color: color('text.primary', scheme),
      textAlign: 'center',
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/** One of the two targets, with its glyph and whether it is shut. */
function StepTarget({
  glyph: Glyph,
  label,
  disabled,
  onPress,
}: {
  readonly glyph: typeof PlusIcon;
  readonly label: string;
  readonly disabled: boolean;
  readonly onPress: () => void;
}): React.JSX.Element {
  const scheme = useScheme();
  const styles = useThemed(THEMES);
  const ink = color(disabled ? 'text.disabled' : 'action.secondaryLabel', scheme);
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.target,
        pressed && styles.targetPressed,
        disabled && styles.targetDisabled,
      ]}
    >
      <Glyph color={ink} size={TARGET_GLYPH_SIZE} />
    </Pressable>
  );
}

/**
 * The counted field.
 *
 * **Two targets and a spoken value, rather than one adjustable element.** The
 * field carried `accessibilityRole="adjustable"` until it was measured: on
 * Android a role is only announced on a node that is itself an accessibility
 * element, and marking this row as one would swallow both targets into it, so
 * the role advertised a swipe that nothing could answer and cost the gardener
 * the two buttons in exchange. Android's own shape is what is drawn instead:
 * each target is its own control, the number and its noun are one node rather
 * than two, and that node is a polite live region, so pressing either target
 * makes the reader say the count it became.
 *
 * @param props.value - What the count stands at.
 * @param props.noun - What is being counted, in the gardener's own words.
 * @param props.fewerLabel - What pressing the decrement does, for a screen reader.
 * @param props.moreLabel - What pressing the increment does.
 * @param props.fewerDisabled - True where the count is already at its floor.
 * @param props.moreDisabled - True where the count is already at a ceiling.
 *        False unless a caller says otherwise, because a count a gardener owns
 *        has no ceiling of its own: the group on the garden deliberately has
 *        none, and the only thing that has ever bounded one here is a plan.
 * @param props.onFewer - One fewer.
 * @param props.onMore - One more.
 */
export function CountedField({
  value,
  noun,
  fewerLabel,
  moreLabel,
  fewerDisabled,
  moreDisabled = false,
  onFewer,
  onMore,
}: {
  readonly value: number;
  readonly noun: string;
  readonly fewerLabel: string;
  readonly moreLabel: string;
  readonly fewerDisabled: boolean;
  readonly moreDisabled?: boolean;
  readonly onFewer: () => void;
  readonly onMore: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View style={styles.field}>
      <StepTarget disabled={fewerDisabled} glyph={MinusIcon} label={fewerLabel} onPress={onFewer} />
      <View
        accessibilityLabel={`${String(value)} ${noun}`}
        accessibilityLiveRegion="polite"
        accessible
        style={styles.value}
      >
        <Text style={styles.valueNumber}>{String(value)}</Text>
        <Text style={styles.noun}>{noun}</Text>
      </View>
      <StepTarget disabled={moreDisabled} glyph={PlusIcon} label={moreLabel} onPress={onMore} />
    </View>
  );
}
