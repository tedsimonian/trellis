import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { Children, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { textStyle, useScheme, useThemed } from '../theme';
import { ArrowIcon, CheckIcon } from './icons';
import { Pressable } from './pressable';
import { WORKING_PIP_GAP, WORKING_PIP_OPACITIES, WORKING_PIP_SIZE } from './working-mark';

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

/**
 * How far a glyph standing inside the primary control stands from the label it
 * introduces, in dp.
 *
 * `scenario-onboarding.html` draws `margin-right:12px` and names the token:
 * `space.sm`. This was 10 until 2026-08-12, taken off the same card before the
 * rhythm push moved it onto the spacing scale.
 *
 * The size that glyph is drawn at was a constant beside this one until
 * 2026-08-13, when the sign-in screen's control became Google's own and left it
 * with no caller at all. The one primary in the system that still carries a
 * glyph is the photo route at onboarding step 3, which is undrawn, so the size
 * is named in the `icon` prop's own documentation rather than kept as a constant
 * nothing reads.
 */
const PRIMARY_ICON_GAP = tokens.space.sm;

/**
 * The arrow at the end of a counted line that leads somewhere, in dp.
 *
 * `icon.size.sm`, which is the icon scale's floor and what every drawing of
 * `.seasonlink svg` has ever set: 20 by 20 in all nine cards that state the
 * control and in the prototype's own stylesheet, with no smaller figure
 * anywhere. This constant said 12 and claimed the card drew 12, which was
 * false. `foundations-iconography.html` settles it in its own words: an inline
 * mark beside text is 20dp, that is a floor rather than a default, and "where
 * 20dp looks heavy against the words, the drawing around it changes and the
 * mark does not shrink". The 12 retired here is one of the five figures that
 * card names as the drift it was written to end. The app already holds the
 * other four glyphs beside smaller words to the same step: the status line's
 * flake stands at 20 beside 13dp, and the diary badge's leaf at 20 beside 13dp.
 */
const COUNTED_ARROW_SIZE = tokens.icon.size.sm;

/**
 * How far the working mark stands from a control's own trailing edge, in dp.
 *
 * The control's horizontal inset, so the pips line up with the far end of the
 * room the label has rather than with the glass. The primary, the choice and the
 * outlined control all pad by `space.md`, so there is one figure for the three.
 */
const WORKING_MARK_INSET = tokens.space.md;

/**
 * The same figure on a marked choice that keeps its glyph, in dp.
 *
 * That drawing already carries the tick at the far end, so the mark stands in
 * front of it: the inset, the tick's own size and the gap `choiceBody` puts
 * between its children. Nothing in the product draws a choice that is marked and
 * mid-act at once, so this is derived rather than left to collide the day one is.
 */
const WORKING_MARK_INSET_BESIDE_TICK = WORKING_MARK_INSET + CHOICE_TICK_SIZE + tokens.space.sm;

/**
 * The three pips as a mark of their own, pinned to the control's trailing edge.
 *
 * They stood four dp after the last word of the label until 5 September 2026,
 * inside the label's own row, which is how `component-controls.html` and
 * `component-sign-out.html` both draw them and how `screens-sign-in.html` draws
 * the working Google control. The captain played that drawing on 5 September
 * 2026 and read it as the label being cut short, which is a fair reading of it:
 * three dots hard against a verb are an ellipsis, and ten of the twelve working
 * labels this product draws already end in one, which are seven of its nine
 * distinct strings, so `Planting it...` followed by the pips is a sentence that
 * appears to have been shortened twice.
 *
 * Nothing was ever shortened. `working-label-fits.test.ts` measures every
 * working label it can answer for against the narrowest control it can be drawn
 * in, which is eleven of those twelve, and each one fits room this mark's own
 * width and the gap beside it have already been taken out of, so no label has
 * ever been wrapped or cut by the pips beside it. The Google control is the
 * twelfth, and it is held by its own box in `ui/google-button.test.tsx` against
 * Google's published specification.
 *
 * So the mark moves to the far end and the label keeps the whole width. It is
 * placed rather than laid out beside the words on purpose: a flex sibling takes
 * its width out of the label's, so the label would step sideways at the moment
 * the gardener pressed, and `screens-sign-in.html` states the opposite rule in
 * its own words, that "nothing on the control moves sideways at the moment it is
 * being watched". Placed at the trailing edge, the label stands exactly where it
 * stood at rest.
 *
 * The departure from those three cards is staged in
 * `docs/design-requests/2026-09-05-a-working-control-that-reads-as-cut-short.md`.
 *
 * Outside the per-palette stylesheets because it carries no colour, and no
 * longer exported: it was, so that `./google-button` could lay the pips out in
 * its own label row, and that control takes the whole mark now rather than the
 * style behind it. `WorkingMark` is what it imports, which is where the drawing
 * belongs, since Google publishes the resting state and nothing else.
 */
const WORKING_MARK = StyleSheet.create({
  mark: {
    alignItems: 'center',
    bottom: 0,
    flexDirection: 'row',
    gap: WORKING_PIP_GAP,
    position: 'absolute',
    top: 0,
  },
}).mark;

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
    // a tick standing in its place sits 8. A choice that keeps its glyph keeps
    // the 12 as well, because the glyph is still the thing before the label.
    choiceBody: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: tokens.space.sm,
    },
    choiceBodyTicked: {
      gap: tokens.space.xs,
    },
    // The body of a choice that keeps its glyph and takes its tick at the far
    // end. It stretches so that the tick has somewhere to be pushed to, which
    // is what `margin-left:auto` does on the card. The glyph and the label are
    // where they were, so the row does not move as it is marked.
    choiceBodyWide: {
      alignSelf: 'stretch',
    },
    choiceLabel: {
      ...textStyle('titleMedium'),
      color: color('action.secondaryLabel', scheme),
    },
    // The words of a marked row that keeps its glyph. They take whatever is left
    // over once the glyph and the words have had theirs, which puts the tick
    // after them at the far end: the same geometry the card writes as
    // `margin-left:auto` on the tick, expressed on the sibling that yields the
    // room rather than as a size this file would have to name.
    //
    // **It goes on the direct child of the row the body lays out.** The room is
    // left over in `choiceBody`, so only a child of that row can absorb it. It
    // sat one level down from 24 August 2026, when the words gained a wrapper to
    // hold the working pips, and a `flexGrow` inside that wrapper absorbs
    // nothing: the wrapper sized itself to its words and the tick stood against
    // them instead of at the far end, 137 pixels in from where the card draws
    // it. The wrapper went on 5 September 2026, when the pips became a mark at
    // the control's own trailing edge, so the words are the direct child again
    // and carry it themselves. `controls.test.tsx` is the guard, which held these
    // cases from 11 September 2026, when the purpose question left the product
    // and took `purpose-choices.test.tsx` with it.
    choiceWordsWide: {
      flexGrow: 1,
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
    // The answer already chosen. The outline takes the primary fill and thickens
    // to `border.heavy`, and a tick joins the label. Both, because colour alone
    // is not a state:
    // the same card's own rule, and the reason every selected thing in this app
    // carries a mark as well as a hue.
    choiceSelected: {
      borderColor: color('action.primaryFill', scheme),
      borderWidth: SELECTED_OUTLINE_WIDTH,
    },
    // Mid-act. A boundary control has no fill to step, so it steps along the
    // paper ramp instead, which is the same rule `outlineWorking` above keeps
    // and the one `component-controls.html` writes down for both of them.
    // `component-confirm-destructive.html` is the surface that needed it here:
    // the act on that screen is a choice control, because there is no screen in
    // this product with two filled buttons on it.
    choiceWorking: {
      backgroundColor: color('bg.sunken', scheme),
    },
    // Shut. The same sunken ground under the disabled ink the primary takes,
    // and the boundary drops to the hairline weight so the control reads as
    // closed rather than as an outline nobody is answering. It is drawn on one
    // control in the product: the way back, while the write it would have
    // cancelled is already in the air.
    choiceShut: {
      backgroundColor: color('bg.sunken', scheme),
      borderColor: color('border.hairline', scheme),
    },
    choiceShutLabel: {
      color: color('text.disabled', scheme),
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
    // Disabled, which `component-controls.html` draws as the paper ramp's sunken
    // step under the disabled ink. It was `border.strong` under
    // `action.primaryLabel` until 2026-08-12, which measured 1.59:1 and sat
    // below every floor in `sunlight.floors` except the decorative one.
    primaryDisabled: {
      backgroundColor: color('bg.sunken', scheme),
    },
    primaryDisabledLabel: {
      color: color('text.disabled', scheme),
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
    // `.seasonlink` drew the target at 44 until 16 August 2026, when the captain
    // raised it to the stated floor everywhere rather than let the system exempt
    // its most-used link from its own minimum. The card and this rule now agree
    // on both figures: `touch.min` down the box, and `space.xs` across the row.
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
    // A control that is doing the thing it was pressed for. The label is a verb
    // and the surface steps once, and which ramp it steps along is the only
    // difference between the two controls that have this state: an ink fill has
    // an ink ramp, and a boundary control has no fill to step so it steps along
    // the paper ramp instead. `component-sign-out.html` writes that down.
    primaryWorking: {
      backgroundColor: color('action.primaryFillPressed', scheme),
    },
    outlineWorking: {
      backgroundColor: color('bg.sunken', scheme),
    },
    workingPip: {
      borderRadius: tokens.radius.pill,
      height: WORKING_PIP_SIZE,
      width: WORKING_PIP_SIZE,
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
 * The three pips that say a control is doing the thing it was pressed for.
 *
 * They stand beside the verb rather than replacing it, which is the whole of the
 * rule `component-controls.html` and `component-sign-out.html` both state: the
 * control never becomes a spinner, because the gardener has to still be able to
 * read what they pressed. Where they stand beside it is `WORKING_MARK`.
 *
 * They take the label's own colour, which is what `background: currentColor`
 * says on each of the three. React Native has no `currentColor`, so the caller
 * resolves the role its own label is drawn in and hands it over.
 *
 * Exported for `./google-button`, which is Google's own control and therefore
 * has none of this system's fills to step along, but still has a working state,
 * because Google publishes the resting state and nothing else. That control pads
 * by a figure of Google's rather than by a token, so the inset is a parameter.
 *
 * @param props.ink - The colour the label beside them is drawn in.
 * @param props.inset - How far the mark stands from the control's trailing edge,
 *        in dp, which is that control's own horizontal padding.
 */
export function WorkingMark({
  ink,
  inset,
}: {
  readonly ink: string;
  readonly inset: number;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View style={[WORKING_MARK, { right: inset }]}>
      {WORKING_PIP_OPACITIES.map((opacity) => (
        <View key={opacity} style={[styles.workingPip, { backgroundColor: ink, opacity }]} />
      ))}
    </View>
  );
}

/**
 * The one thing being asked for on this screen.
 *
 * @param props.label - A verb the gardener would say. Never OK, Submit or Confirm.
 * @param props.onPress - What pressing it does.
 * @param props.disabled - Rare by design, and the screen should say why beneath it.
 *        It is not how a control says it is busy: see `working`.
 * @param props.working - Whether the act this control started is still running.
 *        The label steps to a verb, the fill steps along the ink ramp and three
 *        pips stand at the control's trailing edge, which is `WORKING_MARK`
 *        below, and the control stops answering a press so that a second one
 *        cannot start a second act behind the first. Greying it out instead is
 *        what this replaced on 2026-08-12: the disabled drawing says the control
 *        is shut, and a control mid-act is the opposite of shut. The caller
 *        supplies the verb, because only the caller knows what was pressed.
 * @param props.icon - A glyph before the label, drawn at `tokens.icon.size.md`
 *        in the `action.primaryLabel` role. The system puts one here only where
 *        the control hands off to something outside the product, so it is the
 *        caller's to supply and never a decoration this control adds. Nothing in
 *        the app passes one today: the screen that did now draws Google's own
 *        control instead, and the only other one the system draws is the
 *        undrawn photo route at onboarding step 3.
 */
export function PrimaryButton({
  label,
  onPress,
  disabled = false,
  working = false,
  icon = null,
}: ControlProps & {
  readonly working?: boolean;
  readonly icon?: React.ReactNode;
}): React.JSX.Element {
  const scheme = useScheme();
  const styles = useThemed(THEMES);
  // Working takes the fill, because a control cannot be both mid-act and shut
  // and the act is the more recent fact about it. Both stop it answering a
  // press, which is what the `disabled` prop and the flag beside it both say;
  // `busy` is the one that separates them, and `component-sign-out.html` asks
  // for both outright so that the working state is announced and not only drawn.
  const shut = disabled && !working;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ busy: working, disabled: disabled || working }}
      disabled={disabled || working}
      onPress={onPress}
      style={({ pressed }) => [
        styles.primary,
        pressed && styles.primaryPressed,
        shut && styles.primaryDisabled,
        working && styles.primaryWorking,
      ]}
    >
      <View style={styles.primaryContent}>
        {icon}
        <Text style={[styles.primaryLabel, shut && styles.primaryDisabledLabel]}>{label}</Text>
      </View>
      {working ? (
        <WorkingMark ink={color('action.primaryLabel', scheme)} inset={WORKING_MARK_INSET} />
      ) : null}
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
 *        that is never chosen and only ever pressed leaves it alone. Where the
 *        choice carries no glyph the tick sits leading, in the slot a glyph
 *        would occupy, which is what `component-inputs.html` draws. Where it
 *        does carry one the glyph is kept and the tick goes to the far end:
 *        `garden-plot.html` states that as "the one departure from step 6's
 *        marking", because "on a row that already opens with a glyph, a second
 *        glyph before the words would read as two icons arguing". Both drawings
 *        are an outline and a tick, which is the rule colour alone cannot meet.
 *        The tick replaced the glyph until 2026-08-12, decided that way while
 *        the system was silent on it; the card-corrections push answered the
 *        question and this follows the card.
 * @param props.leading - Whether the label starts at the leading edge. The
 *        design system decides this per screen rather than from what the choice
 *        carries, so the caller says and names the card it read.
 * @param props.working - Whether it is doing the thing it was pressed for. The
 *        label becomes the state, three static pips stand at the control's
 *        trailing edge, which is `WORKING_MARK` below, and the surface steps
 *        along the paper ramp, which is the same drawing the outlined control
 *        already carries and the one `component-confirm-destructive.html` asks
 *        for on the act.
 * @param props.disabled - Whether it is shut. Rare, and on this control it is
 *        drawn rather than merely refused: the way back on the confirmation is
 *        shut while the write is in the air, because it is the one control in
 *        the product where a press during the write would be answering a
 *        question that has already been sent.
 */
export function ChoiceButton({
  label,
  onPress,
  icon = null,
  selected = false,
  leading = false,
  working = false,
  disabled = false,
}: ControlProps & {
  readonly icon?: React.ReactNode;
  readonly selected?: boolean;
  readonly leading?: boolean;
  readonly working?: boolean;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const scheme = useScheme();
  const drawing = choiceDrawing({ selected, marked: icon !== null, working, disabled });
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ busy: working, disabled: disabled || working, selected }}
      disabled={disabled || working}
      onPress={onPress}
      style={({ pressed }) => [
        styles.choice,
        leading && styles.choiceLeading,
        selected && styles.choiceSelected,
        pressed && styles.choicePressed,
        drawing.shut && styles.choiceShut,
        working && styles.choiceWorking,
      ]}
    >
      <ChoiceFace drawing={drawing} icon={icon} label={label} />
      {working ? (
        <WorkingMark
          ink={color('action.secondaryLabel', scheme)}
          inset={drawing.wide ? WORKING_MARK_INSET_BESIDE_TICK : WORKING_MARK_INSET}
        />
      ) : null}
    </Pressable>
  );
}

/**
 * Which of the choice's drawings it is on, decided once.
 *
 * Three readings the surface, the body and the words each need, and each is a
 * judgement rather than a style: taking them together is what stops one of them
 * being answered differently in two places on the same control.
 *
 * Being mid-act is read here and not carried out of it. It was until 5 September
 * 2026, so the words and the surface could not disagree about it, and the words
 * stopped drawing anything about it the day the pips became a mark of the
 * control's own; the one reading left of it is the one this function makes.
 *
 * @param props.selected - Whether the gardener has marked it.
 * @param props.marked - Whether it already opens with a glyph of its own.
 * @param props.working - Whether it is doing the thing it was pressed for.
 * @param props.disabled - Whether it is shut.
 * @returns Where the tick goes, and whether the control reads as closed.
 */
function choiceDrawing({
  selected,
  marked,
  working,
  disabled,
}: {
  readonly selected: boolean;
  readonly marked: boolean;
  readonly working: boolean;
  readonly disabled: boolean;
}): {
  readonly shut: boolean;
  readonly wide: boolean;
  readonly ticked: boolean;
} {
  return {
    // The same reading `PrimaryButton` takes: a control cannot be both mid-act
    // and shut, and the act is the more recent fact about it.
    shut: disabled && !working,
    // Where the tick goes. A choice carrying a glyph keeps it and takes the tick
    // at the far end; a choice carrying none takes the tick in the glyph's own
    // place. See the note on `selected` above.
    wide: selected && marked,
    ticked: selected && !marked,
  };
}

/** What one of the three readings above says about the control. */
type ChoiceDrawing = ReturnType<typeof choiceDrawing>;

/**
 * The choice's face: whatever mark it opens with, its words, and its tick.
 *
 * @param props.drawing - Which of the drawings the control is on.
 * @param props.icon - The glyph the caller gave it, or null.
 * @param props.label - The words.
 */
function ChoiceFace({
  drawing,
  icon,
  label,
}: {
  readonly drawing: ChoiceDrawing;
  readonly icon: React.ReactNode;
  readonly label: string;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const scheme = useScheme();
  const tick = <CheckIcon color={color('action.primaryFill', scheme)} size={CHOICE_TICK_SIZE} />;
  return (
    <View
      style={[
        styles.choiceBody,
        drawing.ticked && styles.choiceBodyTicked,
        drawing.wide && styles.choiceBodyWide,
      ]}
    >
      {drawing.ticked ? tick : icon}
      <Text
        style={[
          styles.choiceLabel,
          drawing.shut && styles.choiceShutLabel,
          drawing.wide && styles.choiceWordsWide,
        ]}
      >
        {label}
      </Text>
      {drawing.wide ? tick : null}
    </View>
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
 * `name` is what a screen reader says in place of the label, and it is for the
 * one case the label cannot answer on its own: a list drawing this control once
 * per row states the same words on every one of them, so a gardener listening
 * to the list hears the same button repeated and nothing saying which row it
 * belongs to. A screen naming a control once needs none of it, and leaving it
 * out keeps the label the name.
 *
 * @param props.label - What the next press does, in the gardener's own words.
 * @param props.onPress - What pressing it does.
 * @param props.expanded - Whether the region it opens is showing, for a screen
 *        reader. Left out where the control opens nothing.
 * @param props.name - What a screen reader says in place of the label. Left out
 *        where the label already says which thing the control belongs to.
 */
export function DisclosureButton({
  label,
  onPress,
  expanded,
  name,
}: {
  readonly label: string;
  readonly onPress: () => void;
  readonly expanded?: boolean;
  readonly name?: string;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <Pressable
      accessibilityLabel={name}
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
 * One disclosure and whatever it opens, as a pair that holds its own state.
 *
 * Closed by default, always. A gardener who already knows how to thin must
 * never scroll past an explanation of it, and an expanded-by-default control is
 * that failure with extra steps.
 *
 * The pair is here rather than on either screen that draws it, because the two
 * halves only work together: the label says what the next press will do, so the
 * control and the region have to agree about whether the region is showing.
 * Two copies of that agreement is one copy too many.
 *
 * @param props.closed - What the control says while the region is shut.
 * @param props.open - What it says once the region is showing, which is what the
 *        next press will do.
 * @param props.text - The explanation.
 */
export function Disclosure({
  closed,
  open,
  text,
}: {
  readonly closed: string;
  readonly open: string;
  readonly text: string;
}): React.JSX.Element {
  const [showing, setShowing] = useState(false);
  return (
    <View>
      <DisclosureButton
        expanded={showing}
        label={showing ? open : closed}
        onPress={() => {
          setShowing((was) => !was);
        }}
      />
      {showing ? <DisclosedRegion text={text} /> : null}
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
 * @param props.working - Whether the act this control started is still running.
 *        A boundary control has no fill to step, so the same rule reads on the
 *        paper ramp instead: the surface goes from the canvas to `bg.sunken`,
 *        one step, and the outline and the label do not move.
 *        `component-sign-out.html` writes that down, and it is the reason this
 *        control has to have the state at all: without it the control greys,
 *        un-greys, and the gardener is still signed in with nothing said.
 */
export function OutlineButton({
  label,
  onPress,
  working = false,
}: ControlProps & { readonly working?: boolean }): React.JSX.Element {
  const scheme = useScheme();
  const styles = useThemed(THEMES);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ busy: working, disabled: working }}
      disabled={working}
      onPress={onPress}
      style={({ pressed }) => [
        styles.outline,
        pressed && styles.outlinePressed,
        working && styles.outlineWorking,
      ]}
    >
      <Text style={styles.outlineLabel}>{label}</Text>
      {working ? (
        <WorkingMark ink={color('action.secondaryLabel', scheme)} inset={WORKING_MARK_INSET} />
      ) : null}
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
