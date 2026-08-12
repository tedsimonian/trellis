import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { Children } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { textStyle, useScheme, useThemed } from '../theme';
import { ArrowIcon, CheckIcon } from './icons';
import { Pressable } from './pressable';

/**
 * The design system's shared controls, at the sizes it states.
 *
 * Primary is 64dp and full width, and there is one per screen. Choice is 56dp
 * with a 2dp outline, used where the answers are equal. Quiet is text on the
 * canvas, full width and centred, carrying an underline so it can never be
 * mistaken for the disclosure, which is inline, left aligned and carries a rule
 * instead. The disclosure is the fifth, and `DisclosedRegion` is what it opens.
 * The outline control is the season screen's own secondary, which is a full
 * width boundary rather than a fill.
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

/**
 * How far the disclosure's rule sits under its label, in dp.
 *
 * `.btn-disclose > span` in `component-controls.html` draws `padding-bottom:
 * 1px`, which is finer than the smallest step of the spacing scale: the rule is
 * meant to hug the word it underlines rather than sit off it.
 */
const DISCLOSURE_RULE_GAP = 1;

/**
 * The weight the design system draws the disclosure's label at.
 *
 * `.btn-disclose` in `component-controls.html` is 15px at weight 600 on a 22px
 * line with no tracking. That is `bodyMedium`'s size, line height and tracking
 * with the weight raised, so the size and the leading are still read off the
 * step and only the weight is stated here.
 *
 * It is on no step of the scale, and deliberately not forced onto one:
 * `bodyMedium` is 15/22 at 400, and `titleSmall` is 15/21 at 600 on -0.1
 * tracking, so the disclosure sits between the two and matches neither on
 * leading or tracking. The captain has that filed as a design-system question.
 * Until it is answered the app draws what the card draws.
 */
const DISCLOSURE_LABEL_WEIGHT = '600';

/**
 * How big a glyph standing inside the primary control is, in dp.
 *
 * The design system draws it at 22 wherever a primary carries one, which is the
 * three buttons in `scenario-onboarding.html`. That is off the icon scale,
 * which steps 20 then 24, and it is taken as the card draws it rather than
 * rounded onto a step the system did not use. The caller draws the glyph, so
 * the size the control expects is stated here rather than assumed there.
 */
/**
 * How thick the outline of a chosen answer is.
 *
 * The heavy step, which is what the design system draws it at in both places it
 * appears: `component-inputs.html` on the single-choice control, and
 * `scenario-onboarding.html` on the chosen time band. This was 3 until
 * 2026-08-12, taken off the prototype, and the prototype is not the authority on
 * a component. Three is not a step of the border scale either, so the code was
 * carrying a number no token holds against a system that already had one.
 *
 * The control does not grow when it thickens. `touch.control` is a minimum
 * height and React Native counts a border inside the box, so the extra two eat
 * into the padding exactly as `.btn-choice` does under the same change.
 */
const SELECTED_OUTLINE_WIDTH = tokens.border.heavy;

/**
 * How big the tick beside a chosen answer is, in dp.
 *
 * The card draws it at 20, which is the first step of the icon scale.
 */
const CHOICE_TICK_SIZE = tokens.icon.size.sm;

/**
 * How big the glyph before a choice's label is.
 *
 * `scenario-onboarding.html` draws every one of them at 24, on the three places
 * a gardener can grow and on the four things a bed can be for. It is here rather
 * than in each screen because the design system gives one answer for all seven
 * and two copies of one figure is how they come to disagree. The prototype draws
 * 26, which is not a step of the icon scale and is not what the system says.
 */
export const CHOICE_GLYPH_SIZE = tokens.icon.size.md;

export const PRIMARY_ICON_SIZE = 22;

/**
 * How far that glyph stands from the label it introduces, in dp.
 *
 * `margin-right:10px` on the same three buttons. Ten is not a step of the
 * spacing scale, whose neighbours are 8 and 12, so it is taken as drawn for the
 * same reason the focus ring's 2dp offset is.
 */
const PRIMARY_ICON_GAP = 10;

/**
 * The arrow at the end of a counted line that leads somewhere, in dp.
 *
 * `.seasonlink svg` draws 12. The icon scale starts at 20, so there is no step
 * anywhere near it: this arrow is set beside 13.5dp text and a 20dp glyph would
 * outweigh the words it follows.
 */
const COUNTED_ARROW_SIZE = 12;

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
    // The label and whatever stands before it. The two marks that can take that
    // place are given different gaps by the design system, and both are drawn
    // in `scenario-onboarding.html`: a kind glyph sits 12 before the label and
    // the tick that replaces it when the answer is chosen sits 8.
    choiceBody: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: tokens.space.sm,
    },
    choiceBodyTicked: {
      gap: tokens.space.xs,
    },
    choiceLabel: {
      ...textStyle('titleMedium'),
      color: color('action.secondaryLabel', scheme),
    },
    // The label starting at the leading edge rather than in the middle of the
    // control. Which screens do that is the design system's call and not a rule
    // derivable from what the choice carries: `scenario-onboarding.html` draws
    // steps 2, 5 and 6 leading, and step 6's choices have no glyph at all, while
    // `scenario-four-questions.html` leaves step 3 on the control's own centred
    // base. So the screen says, and each one names the card it read.
    choiceLeading: {
      // `alignItems` and not `justifyContent`. A Pressable is a column, so its
      // main axis is the vertical one and `justifyContent: 'flex-start'` moves
      // the label up rather than left. It was written that way until 2026-08-12
      // and every choice in the flow drew centred against a card that draws them
      // all leading.
      alignItems: 'flex-start',
    },
    choicePressed: {
      backgroundColor: color('bg.sunken', scheme),
    },
    // The answer already chosen. The outline takes the primary fill and thickens,
    // and a tick joins the label. Both, because colour alone is not a state:
    // the same card's own rule, and the reason every selected thing in this app
    // carries a mark as well as a hue.
    choiceSelected: {
      borderColor: color('action.primaryFill', scheme),
      borderWidth: SELECTED_OUTLINE_WIDTH,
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
    // The glyph and the label as one line, centred together. The row is drawn
    // whether or not there is a glyph, so a control that gains one later does
    // not move its label.
    primaryContent: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: PRIMARY_ICON_GAP,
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
    // The same line once it leads somewhere. It stops being a statement and
    // becomes a target, so it takes the quiet label colour, the system's target
    // floor and an arrow, and the rule moves off the box and under the words.
    // The card draws the target at 44 and the row at a 7dp gap; the system's own
    // floor is 48 and its smallest spacing step is 8, and both of those win.
    countedLink: {
      alignItems: 'center',
      alignSelf: 'stretch',
      flexDirection: 'row',
      gap: tokens.space.xs,
      justifyContent: 'center',
      minHeight: tokens.touch.min,
    },
    // The rule is under the linked words only, never under the arrow, which is
    // what keeps it reading as a link inside a sentence rather than as a box.
    //
    // At the meaningful weight, which is what `.seasonlink u` draws now. It was
    // a 1.5dp constant while the card drew 1.5 and the scale had nothing there;
    // version 3.0.0 moved the card onto 2, so the weight is on the scale and the
    // constant that named the gap is gone.
    countedLinkLabel: {
      ...textStyle('counted'),
      borderBottomColor: color('border.strong', scheme),
      borderBottomWidth: tokens.border.meaningful,
      color: color('action.quietLabel', scheme),
    },
    // Pressed, the words and the rule come up to the primary ink together. The
    // card draws the same swap on hover, which is a pointer's name for it.
    countedLinkLabelPressed: {
      borderBottomColor: color('text.primary', scheme),
      color: color('text.primary', scheme),
    },
    // The disclosure. Inline, left aligned and only as wide as its words, which
    // is the shape half of what tells it apart from the quiet control. It is
    // never full width, because it belongs to the sentence above it rather than
    // to the screen.
    disclosure: {
      alignSelf: 'flex-start',
      justifyContent: 'center',
      minHeight: tokens.touch.min,
    },
    // The rule belongs to the label rather than to the 48dp target: the system
    // draws it in the label's own colour at the meaningful weight, and that
    // weight is what says the thing under it is an explanation and not an exit.
    //
    // The label is `bodyMedium` with the weight the card draws, which is the one
    // thing on this control that no step of the scale states. See
    // `DISCLOSURE_LABEL_WEIGHT`. The size stays `bodyMedium`'s because that is
    // the sentence this footnotes, and it is the size the disclosure must not
    // outgrow: the card is explicit that the disclosure never becomes a heading.
    disclosureLabel: {
      ...textStyle('bodyMedium'),
      borderBottomColor: color('action.quietLabel', scheme),
      borderBottomWidth: tokens.border.meaningful,
      color: color('action.quietLabel', scheme),
      fontWeight: DISCLOSURE_LABEL_WEIGHT,
      paddingBottom: DISCLOSURE_RULE_GAP,
    },
    // What the disclosure opens. A rule down the left at the meaningful weight,
    // which is the same mark the label carries and therefore the same statement:
    // this is the explanation of the thing above it.
    disclosed: {
      borderLeftColor: color('border.hairline', scheme),
      borderLeftWidth: tokens.border.meaningful,
      marginTop: tokens.space['2xs'],
      paddingLeft: tokens.space.sm,
    },
    disclosedText: {
      ...textStyle('bodyMedium'),
      color: color('text.secondary', scheme),
    },
    // The outlined control. A boundary rather than a fill, which is what puts it
    // below the primary without making it quiet: the season screen uses it for
    // the one thing a gardener can do on a day that asks nothing of them.
    //
    // The card draws it 52 high and the touch scale's control step is 56, so the
    // step wins. Its label is `titleSmall`, the step the scale names for a
    // secondary control label, which is a step under the `titleMedium` the
    // primary and choice labels take.
    //
    // The boundary is the meaningful weight, which is what `.btn-outline` draws
    // now and the same weight the counted line's rule takes. It was a 1.5dp
    // constant while the card drew 1.5; version 3.0.0 moved the card onto 2.
    outline: {
      alignItems: 'center',
      alignSelf: 'stretch',
      borderColor: color('action.outline', scheme),
      borderRadius: tokens.radius.md,
      borderWidth: tokens.border.meaningful,
      justifyContent: 'center',
      minHeight: tokens.touch.control,
      paddingHorizontal: tokens.space.md,
    },
    outlineLabel: {
      ...textStyle('titleSmall'),
      color: color('action.secondaryLabel', scheme),
    },
    outlinePressed: {
      backgroundColor: color('bg.sunken', scheme),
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
 * @param props.icon - A glyph before the label, drawn at `PRIMARY_ICON_SIZE` in
 *        the `action.primaryLabel` role. The system puts one here only where the
 *        control hands off to something outside the product, so it is the
 *        caller's to supply and never a decoration this control adds.
 */
export function PrimaryButton({
  label,
  onPress,
  disabled = false,
  icon = null,
}: ControlProps & { readonly icon?: React.ReactNode }): React.JSX.Element {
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
      <View style={styles.primaryContent}>
        {icon}
        <Text style={styles.primaryLabel}>{label}</Text>
      </View>
    </Pressable>
  );
}

/**
 * One of several answers that are equal to each other.
 *
 * @param props.label - The answer, in the gardener's own words.
 * @param props.onPress - What choosing it does.
 * @param props.icon - A glyph before the label, or null. The system puts one on
 *        a choice that names a kind of thing, such as where a gardener will
 *        grow, and none on a choice that names a quantity. The caller draws it
 *        at `CHOICE_GLYPH_SIZE`, and picks the role it is coloured by.
 * @param props.selected - Whether this is the answer already chosen. A choice
 *        that is never chosen and only ever pressed leaves it alone. The tick
 *        takes the glyph's place rather than joining it, which is the only
 *        reading `component-inputs.html` allows: it draws the tick leading, in
 *        the slot a kind glyph occupies, and calls selection an outline and a
 *        tick, so neither dropping the tick nor moving it elsewhere is open.
 *        Settled by the captain on 2026-08-12.
 * @param props.leading - Whether the label starts at the leading edge. The
 *        design system decides this per screen rather than from what the choice
 *        carries, so the caller says and names the card it read.
 */
export function ChoiceButton({
  label,
  onPress,
  icon = null,
  selected = false,
  leading = false,
}: ControlProps & {
  readonly icon?: React.ReactNode;
  readonly selected?: boolean;
  readonly leading?: boolean;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const scheme = useScheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.choice,
        leading && styles.choiceLeading,
        selected && styles.choiceSelected,
        pressed && styles.choicePressed,
      ]}
    >
      <View style={[styles.choiceBody, selected && styles.choiceBodyTicked]}>
        {selected ? (
          <CheckIcon color={color('action.primaryFill', scheme)} size={CHOICE_TICK_SIZE} />
        ) : (
          icon
        )}
        <Text style={styles.choiceLabel}>{label}</Text>
      </View>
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
 * The colour the counted line's arrow takes at rest, and when pressed.
 *
 * An SVG cannot inherit a colour in React Native, so the pair the label reads
 * out of its own style sheet has to be resolved separately for the glyph beside
 * it. Both come from the same two roles the card gives `.seasonlink`.
 */
const COUNTED_ARROW_COLOURS = {
  light: { rest: color('action.quietLabel', 'light'), pressed: color('text.primary', 'light') },
  dark: { rest: color('action.quietLabel', 'dark'), pressed: color('text.primary', 'dark') },
} as const;

/**
 * The line that says exactly how much is being held back.
 *
 * Without `onPress` it is a statement and nothing else: the number is what stops
 * the holding-back rule from being a lie, and a target that answers nothing is
 * worse than a line that simply states it. That is what the Garden tab's
 * outstanding count is, because the list it would open is not drawn.
 *
 * With `onPress` it becomes the way into the season, and the card draws that as
 * a different thing rather than as the same thing with a handler on it: centred
 * across the width, at the system's target floor, in the quiet label colour,
 * with the rule moved under the linked words and an arrow after them. The arrow
 * is what says a press goes somewhere, which a bare underline does not.
 *
 * @param props.label - The count, in words.
 * @param props.onPress - Where the count leads, where it leads anywhere.
 */
export function CountedLine({
  label,
  onPress,
}: {
  readonly label: string;
  readonly onPress?: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const arrow = useThemed(COUNTED_ARROW_COLOURS);

  if (onPress === undefined) {
    return (
      <View style={styles.counted}>
        <Text style={styles.countedLabel}>{label}</Text>
      </View>
    );
  }

  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.countedLink}>
      {({ pressed }: { readonly pressed: boolean }) => (
        <>
          <Text style={[styles.countedLinkLabel, pressed && styles.countedLinkLabelPressed]}>
            {label}
          </Text>
          <ArrowIcon color={pressed ? arrow.pressed : arrow.rest} size={COUNTED_ARROW_SIZE} />
        </>
      )}
    </Pressable>
  );
}

/**
 * The footnote that opens an explanation.
 *
 * The fifth control, and the one most easily mistaken for the quiet control, so
 * three things separate them and all three are load bearing: this is inline and
 * left aligned where quiet is full width and centred, it carries a 2dp rule
 * where quiet carries a text underline, and it belongs to the sentence above it
 * where quiet belongs to the screen.
 *
 * There is no rotating glyph, because the label is already the state: it says
 * what the next press will do. That is why the caller supplies it rather than
 * this control holding an open flag and two strings of its own.
 *
 * `expanded` is optional, and leaving it out is not the same as passing false.
 * The design system draws this control twice on the task detail view: twice as
 * a disclosure with a region under it, and once as the escape at the foot of
 * the screen, which is a plain action wearing the same clothes. A control that
 * opens nothing must not tell a screen reader it is collapsed, because the
 * gardener would then be listening for something that is never going to appear.
 *
 * @param props.label - What the next press does, in the gardener's own words.
 * @param props.onPress - What pressing it does.
 * @param props.expanded - Whether the region it opens is showing, for a screen
 *        reader. Left out where the control opens nothing.
 */
export function DisclosureButton({
  label,
  onPress,
  expanded,
}: {
  readonly label: string;
  readonly onPress: () => void;
  readonly expanded?: boolean;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={expanded === undefined ? undefined : { expanded }}
      onPress={onPress}
      style={styles.disclosure}
    >
      <Text style={styles.disclosureLabel}>{label}</Text>
    </Pressable>
  );
}

/**
 * What the disclosure opens.
 *
 * A rule down the left rather than a box around it, because a box would make the
 * explanation a surface of its own and it is not one: it is a continuation of
 * the sentence above, indented off the same margin the rule marks. Secondary
 * text, so it never outranks the instruction it explains.
 *
 * @param props.text - The explanation.
 */
export function DisclosedRegion({ text }: { readonly text: string }): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View style={styles.disclosed}>
      <Text style={styles.disclosedText}>{text}</Text>
    </View>
  );
}

/**
 * A secondary action that is neither an answer nor a way out.
 *
 * A boundary rather than a fill, which is what puts it below the primary; full
 * width, which is what keeps it a screen-level offer rather than a footnote. The
 * season screen draws it on a day that asks nothing of the gardener, where there
 * is no primary for it to sit under and something is still worth doing.
 *
 * It is not the choice control, and the line no longer tells them apart: both
 * draw `border.meaningful` in `action.outline`. Two things do. Choice carries a
 * `bg.raised` fill and this carries none, so a choice sits on a surface of its
 * own and this sits on the canvas. A choice label is `titleMedium` at 17 and
 * this one is `titleSmall` at 15, both at weight 600.
 *
 * @param props.label - A verb the gardener would say.
 * @param props.onPress - What pressing it does.
 */
export function OutlineButton({ label, onPress }: ControlProps): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.outline, pressed && styles.outlinePressed]}
    >
      <Text style={styles.outlineLabel}>{label}</Text>
    </Pressable>
  );
}

/**
 * The way out. Never the thing being asked for, and never hidden either.
 *
 * It carries no disabled style, and that is the system's drawing rather than an
 * omission: the card gives the primary a greyed fill and gives the quiet control
 * nothing, because the quiet control is a way out and greying one out says the
 * way is shut. What it is for is the moment the way out is already being taken,
 * and there the label is already the state, in the same way the disclosure's
 * label is: it says "Signing out..." and a second press would start a second
 * sign-out behind the first.
 *
 * @param props.label - A verb the gardener would say.
 * @param props.onPress - What pressing it does.
 * @param props.disabled - Whether it can be pressed. The label has to say why.
 */
export function QuietButton({ label, onPress, disabled = false }: ControlProps): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.quiet, pressed && styles.quietPressed]}
    >
      <Text style={styles.quietLabel}>{label}</Text>
    </Pressable>
  );
}
