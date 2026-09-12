// `color` is imported under another name here, and only here. Every icon in
// this file takes a prop called `color`, so the resolver would be shadowed
// inside eleven functions and a reader would have to work out which one they
// were looking at.
import { color as colorRole, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet } from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';

import { useThemed } from '../theme';
import { Pressable } from './pressable';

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

/* The geometry of the four glyphs onboarding adds, in the 24 by 24 box.
   Every number is the prototype's own, and the shapes are its symbol
   definitions redrawn: `#i-sun`, `#i-clock`, `#i-bed` and `#i-window`. A path
   string carries its coordinates inline, as every other glyph here does; only
   the shapes React Native draws as elements need their numbers named. */

/** The middle of the box, which both round glyphs sit on. */
const SUN_CENTRE = 12;

/** How wide the sun's disc is, before its rays. */
const SUN_RADIUS = 4.6;

/** How wide the clock's face is, which nearly fills the box. */
const CLOCK_RADIUS = 8.6;

/**
 * The bed, seen from above: a frame with three boards across it.
 *
 * Placed by a transform rather than by `x` and `y`, which react-native-svg
 * deprecates on a shape in favour of one.
 */
const BED_X = 2.4;
const BED_Y = 6.6;
const BED_WIDTH = 19.2;
const BED_HEIGHT = 11.4;
const BED_CORNER = 2.2;

/** The glazed frame, which is square in the box and sits on a sill. */
const WINDOW_INSET = 3.4;
const WINDOW_WIDTH = 17.2;
const WINDOW_HEIGHT = 14.2;
const WINDOW_CORNER = 1.6;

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
        // The canonical tick, shared with `CheckIcon` and `RingedCheck`. This tab
        // drew a second one of its own until 17 August 2026, stroked at 2.3, which
        // was neither published weight. Captain's answer of 2026-08-17, recorded in
        // `data/decisions/icons2/tab-tick-second-path.md` and settled in the system
        // on `component-navigation-rail.html`: two ticks that are almost but not
        // quite the same is a defect a gardener can see and cannot name.
        d="M4 12.5l5.2 5.2L20 6.4"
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
 * The cross a condition this garden does not meet is marked with.
 *
 * The captain asked for it by name on 11 September 2026: "show a checkmark, and
 * a x mark based on which conditions your garden and environment meet with the
 * plant". So it is a real glyph rather than an absent tick, because a row drawn
 * with nothing in it says the product forgot rather than that the garden fails.
 *
 * It is `CheckIcon`'s pair and is drawn as one: the same heavy stroke, the same
 * round cap and join, and no box around it, so the two read as one answer given
 * two ways at the size they are both drawn at. The two strokes span thirteen of
 * the twenty-four units, which is the tick's own optical size in a shape that
 * is as tall as it is wide.
 */
export function CrossIcon({ size, color }: IconProps): React.JSX.Element {
  return (
    <Svg height={size} viewBox={VIEW_BOX} width={size}>
      <Path
        d="M5.5 5.5l13 13M18.5 5.5l-13 13"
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
 * A pot, which a chip carries for a crop standing in one.
 *
 * The rim is a separate rectangle rather than part of the body, because a pot is
 * seen from the side and its rim is the only part of it that shows what is
 * inside.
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
 * A rising flame, which is what a card carries when a run of hot days closes it.
 *
 * The set names it `heat`, and `component-status-line.html` drew it for exactly
 * this line: frost and heat are one hue, because both are weather nobody argues
 * with, so the glyph is the only thing that tells the two apart and it is drawn
 * as the flake's pair. One closed shape at the weather weight, filling the box,
 * for the same reason the flake does: at the 20dp a status line draws a mark
 * at, an open outline closes up and a narrow shape disappears. The set says in
 * as many words why it is neither a sun nor a thermometer.
 */
export function HeatIcon({ size, color }: IconProps): React.JSX.Element {
  return (
    <Svg height={size} viewBox={VIEW_BOX} width={size}>
      <Path
        d="M9 21.8C4.8 19.9 3 16 4.9 11.6 6.9 7 7.6 4 6.6 1.4c4.9 2.3 8.1 5.9 8.7 9.9 1.2-1.2 1.9-3 2-5.3 3.1 3.2 4.3 7 3 10.8-1.3 3.5-4.1 5.3-7.9 5.6z"
        fill="none"
        stroke={color}
        strokeLinejoin="round"
        strokeWidth={tokens.icon.strokeHeavy}
      />
    </Svg>
  );
}

/**
 * A warning triangle, which is what a card carries when it is already late.
 *
 * The set names it `alert`, and it is the one glyph in this file that reports a
 * state rather than naming a thing. Two paths at two weights, as the set draws
 * it: the triangle at the standard stroke, and the bar and point inside it at
 * the heavier one, because a thin vertical inside a filled-looking outline is
 * the first thing glare takes out.
 *
 * It never stands alone. The kicker beside it says how many days past, because
 * an icon may replace a word only for back, close and camera.
 */
export function AlertIcon({ size, color }: IconProps): React.JSX.Element {
  return (
    <Svg height={size} viewBox={VIEW_BOX} width={size}>
      <Path
        d="M12 4.2l8.8 15.6H3.2z"
        fill="none"
        stroke={color}
        strokeLinejoin="round"
        strokeWidth={tokens.icon.stroke}
      />
      <Path
        d="M12 9.8v4.4M12 17v.2"
        fill="none"
        stroke={color}
        strokeLinecap="round"
        strokeWidth={tokens.icon.strokeHeavy}
      />
    </Svg>
  );
}

/**
 * A plus, which is what the counting panel steps up with and what stands in the
 * control that adds a space.
 *
 * The heavier stroke, because a thin cross at this size is two weak lines
 * wherever it is drawn. It was argued off the dashed box the add card used to
 * be, and that box went with the drawings on 3 September 2026; the stroke does
 * not move with it, because the panel's own step target never had one.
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
 * The set's own `minus`, which is the plus with its upright taken off.
 *
 * `foundations-iconography.html` publishes it beside `plus`, and the counting
 * panel on `component-inputs.html` draws it on the decrement target. It was
 * raised as the one gap in the set the app could not work around in
 * `docs/design-requests/2026-08-13-counted-groups.md`, and the captain answered
 * it on 21 August 2026.
 *
 * **It is the plus's own horizontal bar and nothing else.** Same view box, same
 * ends, same weight: a minus drawn to any other length or cap would be a second
 * glyph pretending to be one half of a pair, and the pair is the whole point of
 * the control.
 *
 * The decrement drew the set's `close` until that answer, because a cross was
 * the nearest thing the set published. This file holds the glyphs the app
 * draws rather than a mirror of the published set, so that component went with
 * the answer: the set still publishes `close`, and the first surface that shuts
 * itself with a control brings it back from the card in one line.
 */
export function MinusIcon({ size, color }: IconProps): React.JSX.Element {
  return (
    <Svg height={size} viewBox={VIEW_BOX} width={size}>
      <Path
        d="M4.6 12h14.8"
        fill="none"
        stroke={color}
        strokeLinecap="round"
        strokeWidth={tokens.icon.strokeHeavy}
      />
    </Svg>
  );
}

/**
 * The sun, which stands over the question about where a gardener lives.
 *
 * Where they live is a question about light before it is a question about
 * frost, and the glyph is what says so before the sentence does. The prototype
 * draws it on step one in the cold ink, which is the same hue the frost dates
 * under it are stated in.
 */
export function SunIcon({ size, color }: IconProps): React.JSX.Element {
  return (
    <Svg height={size} viewBox={VIEW_BOX} width={size}>
      <Circle
        cx={SUN_CENTRE}
        cy={SUN_CENTRE}
        fill="none"
        r={SUN_RADIUS}
        stroke={color}
        strokeWidth={tokens.icon.stroke}
      />
      <Path
        d="M12 2.4v2.6M12 19v2.6M3.4 12H6M18 12h2.6M5.9 5.9l1.8 1.8M16.3 16.3l1.8 1.8M18.1 5.9l-1.8 1.8M7.7 16.3l-1.8 1.8"
        stroke={color}
        strokeLinecap="round"
        strokeWidth={tokens.icon.strokeHeavy}
      />
    </Svg>
  );
}

/**
 * A cloud, which stands beside the band that says nothing could be reached.
 *
 * `#i-cloud` in the design system's own set, and the one glyph in this file that
 * names weather rather than a plant or a place. It is the mark on the offline
 * band, where the resting hue is shared with the plan-moved line and the glyph is
 * the only thing telling the two apart at arm's length in the sun.
 *
 * One closed path at the standard stroke, joined round, as the set draws it: the
 * three lobes and the flat underside are one outline rather than three circles,
 * because three overlapping strokes at 20dp read as a smudge.
 */
export function CloudIcon({ size, color }: IconProps): React.JSX.Element {
  return (
    <Svg height={size} viewBox={VIEW_BOX} width={size}>
      <Path
        d="M7 18a4.6 4.6 0 010-9.2 6 6 0 0111.5 1.6A3.9 3.9 0 0117.6 18z"
        fill="none"
        stroke={color}
        strokeLinejoin="round"
        strokeWidth={tokens.icon.stroke}
      />
    </Svg>
  );
}

/**
 * A clock, which stands over the question about how much time a gardener has.
 *
 * It is the one question in the flow that is about the gardener rather than
 * about the garden, and the prototype draws it in the rest ink for that reason.
 */
export function ClockIcon({ size, color }: IconProps): React.JSX.Element {
  return (
    <Svg height={size} viewBox={VIEW_BOX} width={size}>
      <Circle
        cx={SUN_CENTRE}
        cy={SUN_CENTRE}
        fill="none"
        r={CLOCK_RADIUS}
        stroke={color}
        strokeWidth={tokens.icon.stroke}
      />
      <Path
        d="M12 7.2V12l3.2 2.1"
        fill="none"
        stroke={color}
        strokeLinecap="round"
        strokeWidth={tokens.icon.stroke}
      />
    </Svg>
  );
}

/** A bed seen from above, which is what growing outdoors is offered as. */
export function BedIcon({ size, color }: IconProps): React.JSX.Element {
  return (
    <Svg height={size} viewBox={VIEW_BOX} width={size}>
      <Rect
        fill="none"
        height={BED_HEIGHT}
        rx={BED_CORNER}
        stroke={color}
        strokeWidth={tokens.icon.stroke}
        transform={[{ translateX: BED_X }, { translateY: BED_Y }]}
        width={BED_WIDTH}
      />
      <Path
        d="M2.4 10.4h19.2M8.6 6.6V18M15.4 6.6V18"
        stroke={color}
        strokeWidth={tokens.icon.stroke}
      />
    </Svg>
  );
}

/** A glazed frame, which is what growing in a greenhouse is offered as. */
export function WindowIcon({ size, color }: IconProps): React.JSX.Element {
  return (
    <Svg height={size} viewBox={VIEW_BOX} width={size}>
      <Rect
        fill="none"
        height={WINDOW_HEIGHT}
        rx={WINDOW_CORNER}
        stroke={color}
        strokeWidth={tokens.icon.stroke}
        transform={[{ translateX: WINDOW_INSET }, { translateY: WINDOW_INSET }]}
        width={WINDOW_WIDTH}
      />
      <Path
        d="M12 3.4v14.2M3.4 10.5h17.2M2 20.6h20"
        stroke={color}
        strokeLinecap="round"
        strokeWidth={tokens.icon.stroke}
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

/**
 * The four cells of the grid glyph, on the icon set's own 24 unit box.
 *
 * Taken from the symbol the design system draws, `#i-grid`: four 7.4 unit
 * squares at a 1.8 unit corner, set 3.2 units in from each edge with a 2.8 unit
 * channel between them. Coordinates rather than tokens, in the same way every
 * other path in this file is.
 */
const GRID_CELL_SIZE = 7.4;
const GRID_CELL_RADIUS = 1.8;
const GRID_NEAR_EDGE = 3.2;
const GRID_FAR_EDGE = 13.4;
const GRID_CELLS: readonly { readonly x: number; readonly y: number }[] = [
  { x: GRID_NEAR_EDGE, y: GRID_NEAR_EDGE },
  { x: GRID_FAR_EDGE, y: GRID_NEAR_EDGE },
  { x: GRID_NEAR_EDGE, y: GRID_FAR_EDGE },
  { x: GRID_FAR_EDGE, y: GRID_FAR_EDGE },
];

/**
 * A grid of four, which is what the garden index is: every space at once, one to
 * a row.
 *
 * It never stands alone. It sits inside the pill in the garden index's app bar,
 * beside the word Index, because the icon rule allows a glyph without a word only
 * for back, close and camera.
 */
export function GridIcon({ size, color }: IconProps): React.JSX.Element {
  return (
    <Svg height={size} viewBox={VIEW_BOX} width={size}>
      {GRID_CELLS.map((cell) => (
        <Rect
          fill="none"
          height={GRID_CELL_SIZE}
          key={`${String(cell.x)}:${String(cell.y)}`}
          rx={GRID_CELL_RADIUS}
          stroke={color}
          strokeWidth={tokens.icon.stroke}
          transform={`translate(${String(cell.x)} ${String(cell.y)})`}
          width={GRID_CELL_SIZE}
        />
      ))}
    </Svg>
  );
}

/**
 * The gear and the pencil, in the 24 by 24 box.
 *
 * **Neither is published by the design system**, swept over every vendored card
 * on 11 September 2026 and found nowhere, so both are extensions and both are
 * staged in `docs/design-requests/2026-09-11-a-space-that-opens-its-own-settings.md`
 * along with the rule they bend. The captain asked for each of them by name in
 * the playtest of that day: "show a gear icon in the top right corner that opens
 * the settings for that garden space", and "have the title editable by having an
 * edit icon next to the header as well".
 *
 * **Both stand without a word beside them**, which the rule at the top of this
 * file allows only for back, close and camera. That is the departure, and it is
 * the one the captain asked for: a bar that spelled either of them out would put
 * two words over the name the bar is there to state. Each carries its own
 * accessibility label instead, so a screen reader hears the word the sighted
 * gardener is spared.
 */

/** The middle of the box, which the gear's teeth are struck from. */
const GEAR_CENTRE = 12;

/** How wide the hub is, which is the hole a gear reads by. */
const GEAR_HUB_RADIUS = 3.2;

/**
 * A gear, which opens the settings of whatever the bar above it names.
 *
 * Eight teeth on a 45 degree period, struck between a tip radius of 10 and a
 * root radius of 7.4: each tooth is 18 degrees wide at the tip and each valley 9
 * degrees wide at the root, which is what keeps a tooth a tooth at
 * `icon.size.md`. The outline is one closed path, generated from those four
 * figures rather than drawn by hand, and the hub is the circle through it.
 */
export function GearIcon({ size, color }: IconProps): React.JSX.Element {
  return (
    <Svg height={size} viewBox={VIEW_BOX} width={size}>
      <Path
        d="M9.71 4.96L10.44 2.12 13.56 2.12 14.29 4.96 15.36 5.41 17.88 3.91 20.09 6.12 18.59 8.64 19.04 9.71 21.88 10.44 21.88 13.56 19.04 14.29 18.59 15.36 20.09 17.88 17.88 20.09 15.36 18.59 14.29 19.04 13.56 21.88 10.44 21.88 9.71 19.04 8.64 18.59 6.12 20.09 3.91 17.88 5.41 15.36 4.96 14.29 2.12 13.56 2.12 10.44 4.96 9.71 5.41 8.64 3.91 6.12 6.12 3.91 8.64 5.41z"
        fill="none"
        stroke={color}
        strokeLinejoin="round"
        strokeWidth={tokens.icon.stroke}
      />
      <Circle
        cx={GEAR_CENTRE}
        cy={GEAR_CENTRE}
        fill="none"
        r={GEAR_HUB_RADIUS}
        stroke={color}
        strokeWidth={tokens.icon.stroke}
      />
    </Svg>
  );
}

/**
 * A pencil, which opens the question of what the gardener calls this bed.
 *
 * The barrel is a true rectangle rather than a shape that reads as one: its long
 * sides run along (9.9, -9.9) and its short sides along (2.8, 2.8), which meet at
 * nothing, so the two ends are square and the diagonal is exactly 45 degrees.
 * The tip is the triangle off the near end, standing on the barrel's own axis,
 * and the line across the far end is the ferrule, which is what stops the shape
 * reading as an arrow.
 */
export function EditIcon({ size, color }: IconProps): React.JSX.Element {
  return (
    <Svg height={size} viewBox={VIEW_BOX} width={size}>
      <Path
        d="M4.6 19.4L5.7 15.5 15.6 5.6l2.8 2.8L8.5 18.3z"
        fill="none"
        stroke={color}
        strokeLinejoin="round"
        strokeWidth={tokens.icon.stroke}
      />
      <Path d="M12.8 8.4l2.8 2.8" fill="none" stroke={color} strokeWidth={tokens.icon.stroke} />
    </Svg>
  );
}

/**
 * A question mark in a ring, which is what a band carries when it is telling
 * the gardener something rather than warning them.
 *
 * Three paths at two weights, as the set draws it: the ring and the hook at the
 * standard stroke, and the point below at the heavier one. The point is two
 * tenths of a unit long, so it exists as a round cap rather than as a line, and
 * at the standard weight it would read as dirt on the screen.
 */
export function QuestionIcon({ size, color }: IconProps): React.JSX.Element {
  return (
    <Svg height={size} viewBox={VIEW_BOX} width={size}>
      <Circle cx={12} cy={12} fill="none" r={9} stroke={color} strokeWidth={tokens.icon.stroke} />
      <Path
        d="M9.4 9.4a2.7 2.7 0 015.2.9c0 1.8-2.6 2.2-2.6 4"
        fill="none"
        stroke={color}
        strokeLinecap="round"
        strokeWidth={tokens.icon.stroke}
      />
      <Path
        d="M12 17.2v.2"
        stroke={color}
        strokeLinecap="round"
        strokeWidth={tokens.icon.strokeHeavy}
      />
    </Svg>
  );
}

/**
 * The season control's outer edge, in dp.
 *
 * `.day .bar .season` in `screens-season-today.html` draws 36. That is not a
 * step of the icon scale, which goes 28 then 40, and it is not a touch step
 * either, so it is taken as the card draws it rather than rounded onto a size
 * the system never used. The day bar is built around this ring.
 */
export const SEASON_RING_SIZE = 36;

/**
 * What brings the ring up to the system's own target floor, in dp.
 *
 * The ring is drawn at 36 and `touch.min` is 48, so the target is extended by
 * six on every side. `hitSlop` grows what a finger reaches without drawing
 * anything, so the bar still measures 36 and the gardener still gets 48.
 */
const SEASON_HIT_SLOP = (tokens.touch.min - SEASON_RING_SIZE) / 2;

/**
 * The glyph inside that ring.
 *
 * The card draws 19 and the icon scale's smallest step is 20, so the step wins:
 * one dp is inside the drift a hand-lifted stylesheet carries, and the scale is
 * the thing the system actually declares.
 */
const SEASON_GLYPH_SIZE = tokens.icon.size.sm;

/**
 * The season glyph: two rings, one inside the other.
 *
 * A season is a cycle, which is what the concentric pair says without a word.
 * The set names it `rings`, and it is the only glyph in this file that stands
 * for a destination rather than for a thing in the garden.
 *
 * Not exported, because the ring around it is what makes it a control and the
 * two are never drawn apart. Export it when something genuinely wants the glyph
 * on its own.
 */
function SeasonIcon({ size, color: stroke }: IconProps): React.JSX.Element {
  return (
    <Svg height={size} viewBox={VIEW_BOX} width={size}>
      <Circle cx={12} cy={12} fill="none" r={9} stroke={stroke} strokeWidth={tokens.icon.stroke} />
      <Circle
        cx={12}
        cy={12}
        fill="none"
        r={4.4}
        stroke={stroke}
        strokeWidth={tokens.icon.stroke}
      />
    </Svg>
  );
}

/**
 * A chevron pointing right, which is what a row that leads somewhere ends in.
 *
 * `i-right` in `ds-shared.css`, and the mark `.pickrow` carries on the You
 * screen. It is not the arrow above: an arrow follows words inside a sentence
 * and says where they go, and this sits at the far edge of a row and says only
 * that the row is a way through. Both are drawn because the set names both.
 *
 * It never stands without the row it belongs to, so it says nothing on its own
 * and the set's rule about an icon replacing a word does not reach it.
 */
export function ChevronIcon({ size, color: stroke }: IconProps): React.JSX.Element {
  return (
    <Svg height={size} viewBox={VIEW_BOX} width={size}>
      <Path
        d="M9 5l7 7-7 7"
        fill="none"
        stroke={stroke}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={tokens.icon.stroke}
      />
    </Svg>
  );
}

/**
 * An arrow, which is what a line carrying the gardener somewhere ends in.
 *
 * `i-arrow` in `screens-season-today.html`, drawn beside the counted line rather
 * than in place of a word: the set permits an icon alone only for back, close
 * and camera, and this is none of the three.
 *
 * The card strokes it at 2.6 and the set's heavier weight is 2.4, so the token
 * stands. The arrow is drawn small enough that the difference is under a tenth
 * of a dp on the page.
 */
export function ArrowIcon({ size, color: stroke }: IconProps): React.JSX.Element {
  return (
    <Svg height={size} viewBox={VIEW_BOX} width={size}>
      <Path
        d="M4 12h15M13.4 6l6 6-6 6"
        fill="none"
        stroke={stroke}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={tokens.icon.strokeHeavy}
      />
    </Svg>
  );
}

function createSeasonStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // The ring is a border on the target rather than a stroked circle inside an
    // icon box, because the ring and the glyph are different colours: the ring
    // is a boundary and takes the border role, the glyph is a mark and takes a
    // text role. One SVG could not say both.
    //
    // It is the meaningful weight. `.day .bar .season` in
    // `screens-season-today.html` draws 2, and the weight scale settled in token
    // version 3.0.0 has nothing between the hairline at 1 and the meaningful
    // rule at 2. The ring around this control is the one thing that says it is
    // a control, which is what the meaningful weight is for.
    ring: {
      alignItems: 'center',
      borderColor: colorRole('border.strong', scheme),
      borderRadius: tokens.radius.pill,
      borderWidth: tokens.border.meaningful,
      height: SEASON_RING_SIZE,
      justifyContent: 'center',
      width: SEASON_RING_SIZE,
    },
    // Pressed, both the boundary and the mark come up to the primary ink
    // together. The card draws the same swap on hover, which is the pointer's
    // name for the state a finger reaches by holding.
    ringPressed: {
      borderColor: colorRole('text.primary', scheme),
    },
  });
}

/** Both palettes, built once at module load. */
const SEASON_THEMES = {
  light: createSeasonStyles('light'),
  dark: createSeasonStyles('dark'),
} as const;

/** The colour the glyph takes at rest, and the one it comes up to when pressed. */
const SEASON_GLYPH_COLOURS = {
  light: { rest: colorRole('text.muted', 'light'), pressed: colorRole('text.primary', 'light') },
  dark: { rest: colorRole('text.muted', 'dark'), pressed: colorRole('text.primary', 'dark') },
} as const;

/**
 * The way from one day to the whole season.
 *
 * The one ringed control in the product, and the only place an icon stands alone
 * outside back, close and camera. It earns that by being a destination rather
 * than an instruction: nothing about it asks the gardener to do a job, so the
 * label it carries is for a screen reader rather than for the eye. That label is
 * the caller's, because the sentence belongs to the surface drawing it and not
 * to the glyph.
 *
 * It sits here beside the glyph rather than in `controls.tsx` because the ring
 * is the glyph: splitting them would put a shape in one file and the two
 * colours that make it readable in another.
 *
 * @param props.label - What a screen reader says in place of the rings.
 * @param props.onPress - Where it goes.
 */
export function SeasonButton({
  label,
  onPress,
}: {
  readonly label: string;
  readonly onPress: () => void;
}): React.JSX.Element {
  const styles = useThemed(SEASON_THEMES);
  const glyph = useThemed(SEASON_GLYPH_COLOURS);

  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      hitSlop={SEASON_HIT_SLOP}
      onPress={onPress}
      style={({ pressed }) => [styles.ring, pressed && styles.ringPressed]}
    >
      {({ pressed }: { readonly pressed: boolean }) => (
        <SeasonIcon color={pressed ? glyph.pressed : glyph.rest} size={SEASON_GLYPH_SIZE} />
      )}
    </Pressable>
  );
}
