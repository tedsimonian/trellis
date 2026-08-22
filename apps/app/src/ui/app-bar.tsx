import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text, View } from 'react-native';

import { textStyle, useScheme, useThemed } from '../theme';
import { BackIcon, type IconProps } from './icons';
import { Pressable } from './pressable';

/**
 * The bar across the top of a garden surface, and the one control that sits in it.
 *
 * A bar rather than a first row of the list. The title and the line under it say
 * which place is being looked at, and a title that scrolls away leaves a
 * gardener three screens down a long index with nothing on screen saying where
 * they are. So the bar is fixed and the surface scrolls under it, which is what
 * `.appbar` and `.scroll` do on every garden card.
 *
 * The pill is the same control in both places it appears, because it is one
 * thing: the mark of the surface one step up. On a space it is a button back to
 * the index, and on the index it is the same shape saying this is the index and
 * there is nowhere further up. Two drawings of that would be two claims about
 * the ladder.
 *
 * **A screen pushed over a tab carries a different bar**, and `BackBar` is it: a
 * single glyph and the screen's own title, which is what `component-sign-out.html`
 * draws over the account. It is here rather than on either screen that draws it,
 * because the pulled target and the pressed step have to be the same on both or
 * a gardener leaving one screen and then the other feels the difference.
 */

/**
 * How far the back control is pulled towards the screen's edge, in dp.
 *
 * `.btn-icon` is a 48 by 48 target carrying a 24 glyph, set at `margin: -12px`
 * so that the glyph rather than the target sits on the gutter. Half the
 * difference between the two, which is what centres the glyph in the target.
 *
 * It is pulled on all four sides and not only the leading one, because the
 * design system's own rule is a single `margin`: a target pulled on one axis
 * alone leaves the bar 24dp taller than the card draws it and drops the glyph
 * 12dp below where it sits. Onboarding draws the same control and imports this
 * for that reason.
 */
export const BACK_TARGET_INSET = (tokens.touch.min - tokens.icon.size.md) / 2;

/**
 * How wide the gap inside the pill is, between its glyph and its word.
 *
 * `.appbar .up` is `gap: 6px`. Six falls between the spacing scale's 2xs and xs
 * steps, so it is stated here with the rule it came from rather than moved onto
 * a step the system did not draw. It belongs with the plant chip's own gap in
 * the small set of numbers the system draws inside a pill.
 */
const UP_ICON_GAP = 6;

/**
 * How big the glyph inside the pill is.
 *
 * `.appbar .up svg` is 13 by 13. The icon scale starts at 20, which is half the
 * height of the pill's own label and would make the glyph the loudest thing in
 * the bar, so this is the size the system draws rather than the nearest token.
 */
const UP_ICON_SIZE = 13;

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    back: {
      alignItems: 'center',
      height: tokens.touch.min,
      justifyContent: 'center',
      margin: -BACK_TARGET_INSET,
      width: tokens.touch.min,
    },
    // Pressed is a step along the paper ramp rather than a change of opacity,
    // which is the rule every control in this system presses by.
    backPressed: {
      backgroundColor: color('bg.sunken', scheme),
      borderRadius: tokens.radius.sm,
    },
    // The same `.appbar` geometry the garden's bar takes, without the canvas
    // behind it: a screen pushed over a tab scrolls under nothing, so the bar is
    // the page's own colour rather than a surface laid over it.
    backBar: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: tokens.space.sm,
      paddingBottom: tokens.space.xs,
      paddingHorizontal: tokens.layout.screenGutter,
      paddingTop: tokens.space['2xs'],
    },
    // The bar: whatever steps up, the title block, and whatever marks the
    // surface. `.appbar` is `padding: 4px var(--gutter) 8px` with a 12px gap,
    // which is the 2xs step over the gutter over the xs step.
    bar: {
      alignItems: 'center',
      backgroundColor: color('bg.canvas', scheme),
      flexDirection: 'row',
      gap: tokens.space.sm,
      paddingBottom: tokens.space.xs,
      paddingHorizontal: tokens.layout.screenGutter,
      paddingTop: tokens.space['2xs'],
    },
    meta: {
      ...textStyle('bodyMedium'),
      color: color('text.muted', scheme),
    },
    // The title block takes the rest of the row and gives way to the pill, which
    // is what `flex:1 1 auto;min-width:0` says on every garden card.
    titles: {
      flexGrow: 1,
      flexShrink: 1,
    },
    // `displayMedium`: the step the token document states for a screen title on
    // a narrative surface, and the step every garden card sets `.appbar .title`
    // in. The garden says what the gardener has and asks for nothing, which is
    // the half of the type rule the serif belongs to.
    title: {
      ...textStyle('displayMedium'),
      color: color('text.primary', scheme),
    },
    // The pill. Outlined at the meaningful weight, because the token document
    // states two as the width that survives a screen in sunlight and the token
    // wins wherever a drawing disagrees with it. Fully rounded, so it reads as a
    // control rather than as a second card in the bar.
    up: {
      alignItems: 'center',
      borderColor: color('border.strong', scheme),
      borderRadius: tokens.radius.pill,
      borderWidth: tokens.border.meaningful,
      flexDirection: 'row',
      flexShrink: 0,
      gap: UP_ICON_GAP,
      justifyContent: 'center',
      // The full touch minimum rather than the 36 the card draws. This is a
      // target on the space surface, and the token document's floor is what a
      // target is measured against.
      minHeight: tokens.touch.min,
      paddingHorizontal: tokens.space.sm,
    },
    upLabel: {
      ...textStyle('labelSmall'),
      color: color('text.muted', scheme),
    },
    upPressed: {
      backgroundColor: color('bg.sunken', scheme),
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/** What the pill carries, whichever of its two jobs it is doing. */
export interface UpPillProps {
  /** The word beside the glyph. Never a glyph on its own; the icon rule forbids it. */
  readonly label: string;
  /** The glyph: a back chevron where it steps up, and the grid where it marks the index. */
  readonly glyph: (props: IconProps) => React.JSX.Element;
  /** Where it goes, or null where it names the surface already open. */
  readonly onPress: (() => void) | null;
}

/** The pill's contents, which are the same whether or not it is a target. */
function UpBody({ label, glyph: Glyph }: Omit<UpPillProps, 'onPress'>): React.JSX.Element {
  const scheme = useScheme();
  const styles = useThemed(THEMES);
  return (
    <>
      <Glyph color={color('text.muted', scheme)} size={UP_ICON_SIZE} />
      <Text style={styles.upLabel}>{label}</Text>
    </>
  );
}

/**
 * The way one step up the garden ladder, or the mark that there is none.
 *
 * @param props.label - The word inside it.
 * @param props.glyph - The glyph before that word.
 * @param props.onPress - Where it goes, or null to draw it as a statement.
 */
export function UpPill({ label, glyph, onPress }: UpPillProps): React.JSX.Element {
  const styles = useThemed(THEMES);
  if (onPress === null) {
    return (
      <View style={styles.up}>
        <UpBody glyph={glyph} label={label} />
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.up, pressed && styles.upPressed]}
    >
      <UpBody glyph={glyph} label={label} />
    </Pressable>
  );
}

/**
 * The fixed bar over a garden surface.
 *
 * @param props.title - The place being looked at.
 * @param props.meta - The one line under it that says what is in it.
 * @param props.leading - What sits before the title, or null.
 * @param props.trailing - What sits after it, or null.
 */
export function AppBar({
  title,
  meta,
  leading,
  trailing,
}: {
  readonly title: string;
  readonly meta: string;
  readonly leading: React.ReactNode;
  readonly trailing: React.ReactNode;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View style={styles.bar}>
      {leading}
      <View style={styles.titles}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.meta}>{meta}</Text>
      </View>
      {trailing}
    </View>
  );
}

/**
 * The way back off a screen pushed over a tab.
 *
 * One of the three glyphs the iconography card lets stand without a word beside
 * it, which is why it carries an accessible label instead.
 *
 * @param props.label - What a screen reader says in place of the glyph.
 * @param props.onPress - The way back.
 */
export function BackControl({
  label,
  onPress,
}: {
  readonly label: string;
  readonly onPress: () => void;
}): React.JSX.Element {
  const scheme = useScheme();
  const styles = useThemed(THEMES);
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.back, pressed && styles.backPressed]}
    >
      <BackIcon color={color('text.primary', scheme)} size={tokens.icon.size.md} />
    </Pressable>
  );
}

/**
 * The bar over a screen pushed over a tab: the way back, and the screen's name.
 *
 * @param props.title - The screen's own name, at the step a narrative surface
 *        sets a title.
 * @param props.backLabel - What a screen reader says in place of the glyph.
 * @param props.onBack - The way back.
 */
export function BackBar({
  title,
  backLabel,
  onBack,
}: {
  readonly title: string;
  readonly backLabel: string;
  readonly onBack: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View style={styles.backBar}>
      <BackControl label={backLabel} onPress={onBack} />
      <Text style={styles.title}>{title}</Text>
    </View>
  );
}
