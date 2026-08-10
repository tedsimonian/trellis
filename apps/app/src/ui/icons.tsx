import { tokens } from '@trellis/design-tokens';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';

/**
 * The icons this slice draws, with their geometry taken from the design system.
 *
 * Every one is a single stroked shape on a 24 unit box at the system's own
 * stroke weight, because a thin stroke is the first thing sunlight removes. They
 * render through `react-native-svg` rather than an icon font, which the system
 * rules out by name: a font glyph ignores `strokeWidth`, so the heavier stroke
 * that makes these survive glare would be lost, and a missing glyph fails
 * silently as a blank box.
 *
 * Each takes a colour rather than inheriting one. React Native SVG resolves
 * `currentColor` only when a colour is passed explicitly on the element, so the
 * system states the prop as required and this follows it.
 *
 * An icon may replace a word only for back, close and camera. None of these
 * does: each sits above its own label in the tab bar, or beside a sentence.
 */

/** How many units wide the box every path below is drawn on is. */
const VIEW_BOX_UNITS = 24;

/** The box every path below is drawn on. */
const VIEW_BOX = `0 0 ${String(VIEW_BOX_UNITS)} ${String(VIEW_BOX_UNITS)}`;

/** What every icon here needs: how big, and in what colour. */
export interface IconProps {
  readonly size: number;
  readonly color: string;
}

/** The Tasks tab: a check, which is what a day of work ends in. */
export function TasksIcon({ size, color }: IconProps): React.JSX.Element {
  return (
    <Svg height={size} viewBox={VIEW_BOX} width={size}>
      <Path
        d="M4.6 12.7l4.6 4.6L19.3 7.2"
        fill="none"
        stroke={color}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={tokens.icon.stroke}
      />
    </Svg>
  );
}

/** The Garden tab: two beds, one behind the other. */
export function GardenIcon({ size, color }: IconProps): React.JSX.Element {
  return (
    <Svg height={size} viewBox={VIEW_BOX} width={size}>
      <Rect
        fill="none"
        height={6}
        rx={2}
        stroke={color}
        strokeWidth={tokens.icon.stroke}
        transform={[{ translateX: 3 }, { translateY: 5.2 }]}
        width={18}
      />
      <Rect
        fill="none"
        height={6}
        rx={2}
        stroke={color}
        strokeWidth={tokens.icon.stroke}
        transform={[{ translateX: 3 }, { translateY: 12.8 }]}
        width={18}
      />
      <Path d="M9 5.2v6M15 12.8v6" stroke={color} strokeWidth={tokens.icon.stroke} />
    </Svg>
  );
}

/** The Diary tab: a book, which is what the season files itself into. */
export function DiaryIcon({ size, color }: IconProps): React.JSX.Element {
  return (
    <Svg height={size} viewBox={VIEW_BOX} width={size}>
      <Path
        d="M4.4 5.6A2.4 2.4 0 016.8 3.2H19.6v14.4H6.8a2.4 2.4 0 00-2.4 2.4z"
        fill="none"
        stroke={color}
        strokeLinejoin="round"
        strokeWidth={tokens.icon.stroke}
      />
      <Path
        d="M4.4 20a2.4 2.4 0 012.4-2.4H19.6v3.2H6.8"
        fill="none"
        stroke={color}
        strokeLinejoin="round"
        strokeWidth={tokens.icon.stroke}
      />
    </Svg>
  );
}

/** The You tab: a person, because the tab is about the account and nothing else. */
export function YouIcon({ size, color }: IconProps): React.JSX.Element {
  return (
    <Svg height={size} viewBox={VIEW_BOX} width={size}>
      <Circle
        cx={12}
        cy={8.2}
        fill="none"
        r={3.7}
        stroke={color}
        strokeWidth={tokens.icon.stroke}
      />
      <Path
        d="M4.9 20.2c.7-4 3.7-6.2 7.1-6.2s6.4 2.2 7.1 6.2"
        fill="none"
        stroke={color}
        strokeLinecap="round"
        strokeWidth={tokens.icon.stroke}
      />
    </Svg>
  );
}

/** The mark's outer edge, which is the size the system draws the ring at. */
const RINGED_CHECK_SIZE = tokens.icon.size['2xl'];

/** The centre of that box, which is where the ring is struck from. */
const RINGED_CHECK_CENTRE = RINGED_CHECK_SIZE / 2;

/**
 * The ring's radius. A stroke straddles its own path, so the circle is struck
 * half a stroke in from the edge and the drawn ring is exactly the mark's size.
 */
const RINGED_CHECK_RADIUS = (RINGED_CHECK_SIZE - tokens.border.meaningful) / 2;

/** The check inside the ring, which the system draws at half the mark: 44 and 22. */
const RINGED_CHECK_GLYPH = RINGED_CHECK_SIZE / 2;

/** What centres that glyph in the ring. */
const RINGED_CHECK_GLYPH_INSET = (RINGED_CHECK_SIZE - RINGED_CHECK_GLYPH) / 2;

/**
 * Where the glyph goes, and how far its unit box shrinks to get there.
 *
 * The scale carries the stroke down with it, from `strokeHeavy` to 2.2, which is
 * what the system's own markup does when it draws the same 24 unit check at 22.
 */
const RINGED_CHECK_GLYPH_TRANSFORM = [
  `translate(${String(RINGED_CHECK_GLYPH_INSET)} ${String(RINGED_CHECK_GLYPH_INSET)})`,
  `scale(${String(RINGED_CHECK_GLYPH / VIEW_BOX_UNITS)})`,
].join(' ');

/** The mark's own box, which is larger than the 24 unit box the glyphs use. */
const RINGED_CHECK_VIEW_BOX = `0 0 ${String(RINGED_CHECK_SIZE)} ${String(RINGED_CHECK_SIZE)}`;

/**
 * The tick the have-or-need mark answers with.
 *
 * It is the shape half of that mark's two signals, and it is why the answered
 * state cannot be confused with either of the two outlined ones: there is no box
 * around it. The heavier stroke is the system's own, which is what keeps a tick
 * this small readable in glare.
 */
export function CheckIcon({ size, color }: IconProps): React.JSX.Element {
  return (
    <Svg height={size} viewBox={VIEW_BOX} width={size}>
      <Path
        d="M4 12.5l5.2 5.2L20 6.4"
        fill="none"
        stroke={color}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={tokens.icon.strokeHeavy}
      />
    </Svg>
  );
}

/**
 * The ringed check the finished state and the quiet day both open with.
 *
 * One component with two sentences, which is what the states card says it is.
 *
 * The ring is the mark's outer edge rather than a circle floating inside an icon
 * box, because that is how the system draws it: a ring at the meaningful line
 * weight with the system's own check centred in it at half the size. The check
 * is the card's own path data, placed and scaled by a transform rather than
 * retyped against a different box.
 */
export function RingedCheck({ color }: { readonly color: string }): React.JSX.Element {
  return (
    <Svg height={RINGED_CHECK_SIZE} viewBox={RINGED_CHECK_VIEW_BOX} width={RINGED_CHECK_SIZE}>
      <Circle
        cx={RINGED_CHECK_CENTRE}
        cy={RINGED_CHECK_CENTRE}
        fill="none"
        r={RINGED_CHECK_RADIUS}
        stroke={color}
        strokeWidth={tokens.border.meaningful}
      />
      <G transform={RINGED_CHECK_GLYPH_TRANSFORM}>
        <Path
          d="M4 12.5l5.2 5.2L20 6.4"
          fill="none"
          stroke={color}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={tokens.icon.strokeHeavy}
        />
      </G>
    </Svg>
  );
}

/**
 * A leaf, which a chip carries for a crop standing in a bed.
 *
 * The design system's named set draws two paths: the blade, and the midrib that
 * runs from its stem to its tip. That midrib is what keeps the shape a leaf
 * rather than a teardrop once it is drawn at chip size.
 */
export function LeafIcon({ size, color }: IconProps): React.JSX.Element {
  return (
    <Svg height={size} viewBox={VIEW_BOX} width={size}>
      <Path
        d="M4.4 19.6C2.8 13.9 6 5.3 19.6 4.4 20 15 13.6 21.2 4.4 19.6z"
        fill="none"
        stroke={color}
        strokeLinejoin="round"
        strokeWidth={tokens.icon.stroke}
      />
      <Path
        d="M4.4 19.6C8 15.5 12 12.4 16.6 10.4"
        fill="none"
        stroke={color}
        strokeLinecap="round"
        strokeWidth={tokens.icon.stroke}
      />
    </Svg>
  );
}

/**
 * A seed with its first two leaves, which a chip carries for a crop still under
 * the ground.
 *
 * The stem takes the heavier stroke and the two seed leaves the standard one,
 * which is the system's own weighting: the vertical is the part that has to
 * survive glare, because without it the two leaves read as a butterfly.
 */
export function SeedIcon({ size, color }: IconProps): React.JSX.Element {
  return (
    <Svg height={size} viewBox={VIEW_BOX} width={size}>
      <Path
        d="M12 21.4V10.2"
        fill="none"
        stroke={color}
        strokeLinecap="round"
        strokeWidth={tokens.icon.strokeHeavy}
      />
      <Path
        d="M12 12.4c-4.2 0-6.2-2.6-6.2-6.2 4.2 0 6.2 2.2 6.2 6.2z"
        fill="none"
        stroke={color}
        strokeLinejoin="round"
        strokeWidth={tokens.icon.stroke}
      />
      <Path
        d="M12 13.4c4.2 0 6.2-2.6 6.2-6.8-4.2 0-6.2 2.6-6.2 6.8z"
        fill="none"
        stroke={color}
        strokeLinejoin="round"
        strokeWidth={tokens.icon.stroke}
      />
    </Svg>
  );
}

/**
 * A pot, which a chip carries for a crop standing in one.
 *
 * The rim is a separate rectangle rather than part of the body, which is the
 * same reading the plot scene takes of a pot: a pot is seen from the side, and
 * its rim is the only part of it that shows what is inside.
 */
export function PotIcon({ size, color }: IconProps): React.JSX.Element {
  return (
    <Svg height={size} viewBox={VIEW_BOX} width={size}>
      <Path
        d="M4.6 8h14.8l-1.5 11.6a2.2 2.2 0 01-2.2 1.9H8.3a2.2 2.2 0 01-2.2-1.9z"
        fill="none"
        stroke={color}
        strokeLinejoin="round"
        strokeWidth={tokens.icon.stroke}
      />
      <Rect
        fill="none"
        height={3.4}
        rx={1.4}
        stroke={color}
        strokeWidth={tokens.icon.stroke}
        transform={[{ translateX: 3 }, { translateY: 4.8 }]}
        width={18}
      />
    </Svg>
  );
}

/**
 * The frost glyph: a six-armed flake, which the icon set names `frost`.
 *
 * The one weather glyph this slice draws, and it never stands alone. The set's
 * own rule is that an icon may replace a word only for back, close and camera,
 * and it names frost among the four that always carry their word as well, so
 * every surface that draws this also states the word beside it.
 *
 * Two paths at two weights, which is the card's own drawing. The three long
 * strokes take the heavier weight the set gives its weather icons, because they
 * are the shape the eye finds in glare; the six barbs take the standard weight,
 * because they are what stops the shape reading as an asterisk.
 */
export function FrostIcon({ size, color }: IconProps): React.JSX.Element {
  return (
    <Svg height={size} viewBox={VIEW_BOX} width={size}>
      <Path
        d="M12 2.6v18.8M4 7.3l16 9.4M20 7.3L4 16.7"
        fill="none"
        stroke={color}
        strokeLinecap="round"
        strokeWidth={tokens.icon.strokeHeavy}
      />
      <Path
        d="M9.4 4.3L12 6.7l2.6-2.4M9.4 19.7L12 17.3l2.6 2.4M4.4 11.1L5 8l3.1.5M19.6 12.9L19 16l-3.1-.5M4.4 12.9L5 16l3.1-.5M19.6 11.1L19 8l-3.1.5"
        fill="none"
        stroke={color}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={tokens.icon.stroke}
      />
    </Svg>
  );
}

/**
 * A plus, which is what stands inside the card that adds a space.
 *
 * The heavier stroke, because it is drawn on a dashed box rather than beside a
 * word, and a thin cross inside a dashed outline is two weak lines arguing.
 */
export function PlusIcon({ size, color }: IconProps): React.JSX.Element {
  return (
    <Svg height={size} viewBox={VIEW_BOX} width={size}>
      <Path
        d="M12 4.6v14.8M4.6 12h14.8"
        fill="none"
        stroke={color}
        strokeLinecap="round"
        strokeWidth={tokens.icon.strokeHeavy}
      />
    </Svg>
  );
}

/**
 * Back, which is one of the three things an icon is allowed to say without a
 * word beside it.
 *
 * The Garden tab uses it to step up from a space to the index, which is the only
 * step-up in this product: every other destination is a tab, and a tab is
 * arrived at rather than returned from.
 */
export function BackIcon({ size, color }: IconProps): React.JSX.Element {
  return (
    <Svg height={size} viewBox={VIEW_BOX} width={size}>
      <Path
        d="M14.6 5.4L8 12l6.6 6.6"
        fill="none"
        stroke={color}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={tokens.icon.strokeHeavy}
      />
    </Svg>
  );
}
