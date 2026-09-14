import type { ColorScheme } from '@trellis/design-tokens';
import { Image, StyleSheet, Text } from 'react-native';

import GOOGLE_G from '../../assets/google/google-g.png';
import { GOOGLE_SANS_FAMILY } from '../bundled-fonts';
import { useThemed } from '../theme';
import { WorkingMark } from './controls';
import { Pressable } from './pressable';

/**
 * **The one control this product does not own.**
 *
 * Everything else under `ui/` is drawn by the Trellis design system. This is
 * drawn by Google, and the design system is explicitly not the source of truth
 * for any part of it: the fill, the stroke, the corner radius, the label face,
 * the padding and the mark are all fixed by
 * https://developers.google.com/identity/branding-guidelines. That page opens by
 * saying that following it is **required for app verification**, so this is a
 * submission gate and not a taste question. `screens-sign-in.html` states the
 * whole of it in a section called "The one control this system does not own",
 * and the captain settled it on 13 August 2026.
 *
 * **A future reader meeting a white slab on a screen of dark ones will assume a
 * mistake. It is not one.** Do not repaint it in `action.primaryFill`, do not
 * round its figures onto our scale, and do not swap the mark for one of ours.
 * Google's own Don't column refuses each of those by name, the first of them
 * verbatim: "Don't put the standard color Google 'G' icon on a colored
 * background other than light, dark, or neutral." `action.primaryFill` is
 * `#191715` in the light palette and `#f1eadf` in the dark one, and neither is
 * any of Google's three. So the whole control is Google's or none of it is,
 * which is why this is a control of its own rather than a glyph handed to
 * `PrimaryButton`.
 *
 * **Nothing here is a token and nothing here may be made one.** A token is a
 * value this system owns and it owns none of these. Three of them land on one of
 * ours at the scale the captain chose, which is why that scale was chosen: the
 * height on `touch.min`, the mark on `icon.size.md`, the gap on `space.sm`.
 * Those are arithmetic rather than ownership, so each is written below as
 * Google's own figure and the scale it was taken at, and reading any of them off
 * a token instead would let a move in our system silently move a figure Google
 * fixes.
 *
 * **What is still ours** is where the control sits, what is said around it, how
 * wide it is, which of Google's three permitted labels it carries, and every
 * state past the resting one, because Google publishes the resting state and
 * nothing else. So the focus ring is this app's own, through `./pressable` like
 * every other control, and the working state is the design system's own: the
 * label becomes a verb and three pips stand at the control's trailing edge,
 * which is `WorkingMark` in `./controls`.
 *
 * **The pressed state is deliberately undrawn.** Our pressed state is a step up
 * the ink ramp and there is no ramp on a vendor's white fill; Google publishes
 * none either, so there is nothing to look up and nothing has been invented in
 * its place. This control passes no pressed style, which leaves React Native's
 * own default, and the card carries that as the one thing still open here.
 *
 * `eslint.config.mjs` exempts this one file from the hardcoded-colour gate, and
 * says why there. Every other gate stays on it.
 */

/* Google's geometry, in dp, at the scale of 1.2 the captain chose on 13 August
   2026. Google's dimensioned drawing states each figure at a 40dp button, and
   Google's own sentence is that "you can scale the button as needed for
   different devices and screen sizes, but you must preserve the aspect ratio so
   that the Google logo is not stretched", so every figure below moves together
   or not at all. Each is written as the number it computes to rather than as
   `40 * 1.2`, because the products of 1.2 are not exact in binary and a
   corner radius of 4.800000000000001 is a figure nobody stated. */

/**
 * How tall the control is. Google's 40. It lands on `touch.min`, which is why 1.2.
 *
 * A floor rather than a height, and it is the only figure on this control that
 * is allowed to move. The label is the one piece of text in this app inside a
 * box that does not grow with it, and the box has a corner radius, which is
 * what makes Android clip its children to it. There is 22dp of headroom over
 * the 24dp line, so the label fits at every font size the phone's own slider
 * offers and runs out at a scale of about 1.9, which the accessibility settings
 * on several handsets do reach. Google's own requirement is that the mark is
 * not stretched, and the mark is a fixed 24dp child of this box, so a control
 * that grows to hold its words honours it.
 */
const CONTROL_HEIGHT = 48;

/**
 * How round its corners are. Google's 4.
 *
 * A pill is the other shape Google permits and the captain took the square. This
 * lands on no radius of ours and is not rounded onto one.
 */
const CONTROL_RADIUS = 4.8;

/**
 * How much room stands before the mark and after the label. Google's 12.
 *
 * This lands on no spacing step of ours.
 */
const CONTROL_PADDING = 14.4;

/**
 * How wide and tall the box holding Google's mark is. Google's 20.
 *
 * Google states that "you can't change the size or color of the Google 'G'
 * logo". It lands on `icon.size.md`.
 */
const MARK_SIZE = 24;

/**
 * How far the mark stands from the label. Google's 10.
 *
 * The one of the three paddings that differs, and it lands on `space.sm`.
 */
const MARK_GAP = 12;

/** The size of the label. Google states Google Sans Medium 14 / 20. */
const LABEL_SIZE = 16.8;

/** The leading of that label. Google's 20. */
const LABEL_LINE_HEIGHT = 24;

/**
 * The weight of that label.
 *
 * Google names the Medium cut, which is 500, and the bundled face is that cut
 * rather than a regular the renderer is asked to thicken.
 */
const LABEL_WEIGHT = '500';

/**
 * The tracking of that label.
 *
 * Google states none, and every step of our own scale states one, so a step
 * borrowed from us would letter-space a label Google fixes.
 */
const LABEL_TRACKING = 0;

/**
 * How thick the stroke around the control is, and the one figure here that does
 * not scale.
 *
 * Google states it as "1px inside" in the colour table, beside the fills and the
 * inks, rather than in the dimensioned drawing where every scalable figure
 * lives. So it is a property of the colour, and a colour has no scale.
 */
const STROKE_WIDTH = 1;

/**
 * Google's Light theme fill, which the light palette takes.
 *
 * It sits at 1.13:1 against `bg.canvas` and is held by its own outline at
 * 4.00:1. Measured 13 August 2026.
 */
const GOOGLE_LIGHT_FILL = '#FFFFFF';

/** The stroke Google pairs with that fill. */
const GOOGLE_LIGHT_STROKE = '#747775';

/**
 * Google's Neutral theme fill, which the dark palette takes.
 *
 * Google's own Dark theme is drawn nowhere in this product: its fill separates
 * from our dark canvas by 1.02:1, under the 1.03 the design system's sunlight
 * floors allow a thing which only decorates, so the whole edge of the control
 * would be one hairline. Neutral measures 16.25:1 there and carries the same
 * polarity the dark palette's own `action.primaryFill` already has.
 */
const GOOGLE_NEUTRAL_FILL = '#F2F2F2';

/**
 * The stroke Google pairs with Neutral, which is none at all.
 *
 * The border stays in the box at the same width and goes clear, so the control
 * measures exactly the same in both palettes.
 */
const GOOGLE_NEUTRAL_STROKE = 'transparent';

/** The ink Google states for both of the themes this product draws. */
const GOOGLE_INK = '#1F1F1F';

/** Which of Google's three themes each of our two palettes takes. */
const GOOGLE_THEMES = {
  light: { fill: GOOGLE_LIGHT_FILL, stroke: GOOGLE_LIGHT_STROKE },
  dark: { fill: GOOGLE_NEUTRAL_FILL, stroke: GOOGLE_NEUTRAL_STROKE },
} as const;

function createStyles(scheme: ColorScheme) {
  const theme = GOOGLE_THEMES[scheme];
  return StyleSheet.create({
    control: {
      alignItems: 'center',
      alignSelf: 'stretch',
      backgroundColor: theme.fill,
      borderColor: theme.stroke,
      borderRadius: CONTROL_RADIUS,
      borderWidth: STROKE_WIDTH,
      flexDirection: 'row',
      minHeight: CONTROL_HEIGHT,
      // Centred rather than packed against the leading edge, which is what
      // Google's own drawing shows: the padding is the least that may stand at
      // either end of a control wider than the words on it.
      justifyContent: 'center',
      paddingHorizontal: CONTROL_PADDING,
    },
    label: {
      color: GOOGLE_INK,
      fontFamily: GOOGLE_SANS_FAMILY,
      fontSize: LABEL_SIZE,
      fontWeight: LABEL_WEIGHT,
      letterSpacing: LABEL_TRACKING,
      lineHeight: LABEL_LINE_HEIGHT,
    },
    mark: {
      height: MARK_SIZE,
      marginRight: MARK_GAP,
      width: MARK_SIZE,
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/**
 * How a test finds Google's mark.
 *
 * The mark carries no label, because the words beside it already say Google and
 * a screen reader that read the name twice would be worse than one that read it
 * once, so there is nothing else about it for a test to hold on to.
 */
export const GOOGLE_MARK_ID = 'google-mark';

/** What Google's button needs to draw itself. */
export interface GoogleButtonProps {
  /**
   * The words on the control, which may only be one of the three Google
   * permits: Sign in with Google, Sign up with Google or Continue with Google,
   * localised. This is the one control in the product exempt from
   * `voice-rules.html`, because a voice pass that warms the label up loses the
   * release.
   */
  readonly label: string;
  /** What pressing it starts. */
  readonly onPress: () => void;
  /**
   * Whether the act this control started is still running.
   *
   * Ours, not Google's, because Google publishes no state but the resting one.
   * The label steps to a verb the caller supplies and three pips stand at the
   * control's trailing edge, which is `component-controls.html`'s own pips
   * placed by `WorkingMark` in `./controls`. What does not happen is the other
   * half of that rule: the fill does not step along a ramp, because the fill is
   * Google's and a fourth fill is refused by name.
   */
  readonly working?: boolean;
  /** The verb the label takes while it runs. */
  readonly workingLabel?: string;
}

/**
 * Google's own sign-in button, at Google's own figures.
 *
 * @param props.label - One of Google's three permitted strings.
 * @param props.onPress - What pressing it starts.
 * @param props.working - Whether the act it started is still running.
 * @param props.workingLabel - The verb the label takes while it runs.
 * @returns The control.
 */
export function GoogleButton({
  label,
  onPress,
  working = false,
  workingLabel = label,
}: GoogleButtonProps): React.JSX.Element {
  const styles = useThemed(THEMES);

  return (
    <Pressable
      accessibilityRole="button"
      // Busy as well as shut, so the state is announced and not only drawn, and
      // so a second press cannot start a second sign-in behind the first.
      accessibilityState={{ busy: working, disabled: working }}
      disabled={working}
      onPress={onPress}
      // No pressed style, on purpose. See the note at the top of this file: the
      // pressed state is the one thing the card leaves open, and React Native's
      // own default is what stands in until it is settled.
      style={styles.control}
    >
      {/* Google's own file, unaltered, drawn `contain` inside a square box
          because the mark is 200 by 204 rather than square and Google's rules
          forbid stretching it. `accessibilityIgnoresInvertColors` is the one
          thing said to the platform about it: Smart Invert would otherwise
          recolour a mark whose colours Google fixes. */}
      <Image
        accessibilityIgnoresInvertColors
        resizeMode="contain"
        source={GOOGLE_G}
        style={styles.mark}
        testID={GOOGLE_MARK_ID}
      />
      <Text style={styles.label}>{working ? workingLabel : label}</Text>
      {/* Google's own padding rather than a token, for the reason every other
          figure on this control is Google's: the mark stands at the far end of
          the room the label has, and that room is bounded by Google's inset. */}
      {working ? <WorkingMark ink={GOOGLE_INK} inset={CONTROL_PADDING} /> : null}
    </Pressable>
  );
}
