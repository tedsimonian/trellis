import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { useId } from 'react';
import { StyleSheet, Text, View, type DimensionValue } from 'react-native';
import Svg, { Defs, Pattern, Rect } from 'react-native-svg';

import { STATUS_INK_ROLE } from '../day/card';
import type { WindowBar as WindowBarModel } from '../day/window';
import { textStyle, useScheme, useThemed } from '../theme';

/**
 * How tall the bar's track is, in dp.
 *
 * The capsule the design system draws for `.window .track`. Exported because the
 * onboarding shortlist draws the same bar on a crop row.
 */
export const WINDOW_BAR_TRACK_HEIGHT = 14;

/**
 * The window bar: a start, a finish, and how much slack is left.
 *
 * The track is the whole window. The hatched part behind the notch is time
 * already spent, the solid part ahead of it is literally how long is left, and
 * the notch is now. Nobody converts a date into a duration, which is the
 * arithmetic a beginner should never have to do.
 *
 * The two hatches are the one genuine awkwardness in React Native, which has no
 * repeating gradient. The design system's own answer is a `Pattern` in
 * `react-native-svg`, which is what these are.
 *
 * **Each bar's patterns carry its own identifier.** An SVG identifier is
 * document wide, and `url(#name)` resolves to the first element in the document
 * carrying it, so two bars drawn at once would have the second one pointing at
 * the first one's pattern in a different SVG fragment and painting nothing at
 * all. Two at once is the ordinary case now: the day stays mounted under the
 * task detail view pushed over it, and a space in the Garden tab lists several
 * cards.
 *
 * **The legend is a two-ended row and both ends are drawn.** How long is left at
 * the leading end, the word for the window at the trailing end, both at the
 * `legend` step and both in the bar's own status ink. The design system draws
 * the pair on the window bar card and again on both of the task detail card's
 * two drawings, and `tokens.type.scale.legend.usage` names the two halves.
 *
 * **One statement about how long is left.** The legend's leading end says it,
 * and on the day the status kicker over the headline says it too the moment the
 * window is down to its last day or two. Where the two would be the same
 * sentence the kicker keeps it, because it is the line the eye reaches first,
 * and the legend keeps its leading end empty. That is the shape the prototype
 * draws for the same case, as a leading span holding one space.
 *
 * **The legend carries no glyph, and a frost bar is where that shows.** The
 * frost glyph belongs to the status line over the headline, which is where the
 * design system draws it and where `statusKicker` already puts it. The card's
 * own frost specimen writes `Frost` at this end of the legend with nothing
 * beside it.
 */

/** The pattern cell for the spent hatch, in the drawing's own coordinates. */
const SPENT_CELL = 10;

/** How much of that cell the stroke fills. */
const SPENT_STROKE = 5;

/** The pattern cell for the hatch that marks the weather closing a window. */
const CLOSING_CELL = 8;

/** How much of that cell the stroke fills. */
const CLOSING_STROKE = 4;

/** The angle both hatches run at, which is the angle the design system draws them at. */
const HATCH_ROTATION = 'rotate(135)';

/**
 * What React's own identifier carries that an SVG identifier may not.
 *
 * `useId` returns something like `:r3:`, and a colon inside `url(#...)` is not a
 * reference a browser resolves. Taken out rather than replaced, because what the
 * identifier is made of does not matter and being unique does.
 */
const NOT_IN_AN_SVG_ID = /:/gu;

/** Turning a share of the track into the percentage React Native lays out with. */
const AS_PERCENT = 100;

/**
 * A share of the track, as a length React Native can lay out.
 *
 * Percentages are avoided in the token set because React Native resolves them
 * against the parent for only a subset of properties. Width and left are two it
 * does resolve, and they are the two this bar is built from.
 */
function percent(share: number): DimensionValue {
  return `${share * AS_PERCENT}%`;
}

/**
 * Which status hue fills the bar, as the colour roles name it.
 *
 * One role per `WindowFill`, which is the three hues a bar can take rather than
 * the five `StatusRole` names. The words over the track read their ink from
 * `STATUS_INK_ROLE` in `../day/card`, which is total over `StatusRole` and so
 * covers these three among the rest.
 */
const FILL_ROLE = {
  growth: 'status.growth.base',
  due: 'status.due.base',
  cold: 'status.cold.base',
} as const;

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    ends: {
      flexDirection: 'row',
      justifyContent: 'space-between',
    },
    // The two ends of the track. The system draws them at 12/700/0.9, which is
    // `labelSmall` exactly, and the scale reserves that step for axis ticks and
    // legends. These are the axis ticks.
    endLabel: {
      ...textStyle('labelSmall'),
      color: color('text.muted', scheme),
    },
    // The whole track, painted in the status hue, with the spent hatch laid over
    // its leading end. Both horizontal insets, because an absolutely positioned
    // box with only one of them takes the width of its content, and this one has
    // no content: `right` alone drew a fill nought pixels wide, so the solid part
    // the component exists to show never appeared on any bar in the app. Found on
    // 2026-08-19, comparing a sowing task detail against the same screen in the
    // design system, where the bar is solid from the notch to the end.
    fill: {
      bottom: 0,
      left: 0,
      position: 'absolute',
      right: 0,
      top: 0,
    },
    hatch: {
      bottom: 0,
      position: 'absolute',
      top: 0,
    },
    // The notch is now. The meaningful line weight in the reading ink, so it
    // stays visible over the fill on either side of it. It marks where today
    // falls in the window rather than reporting a status, which is the weight
    // the system gives a line that carries meaning.
    //
    // Flush with the track, top and bottom. The card's own rule reads
    // `top:-4px;bottom:-4px;border-radius:var(--radius-pill)`, which looks like
    // an overhang and is not one: `.now` is a child of `.track`, `.track` is
    // `position:relative` and `overflow:hidden`, so the card clips its own
    // overhang and the rounded corners with it. Measured in the browser on
    // 2026-08-10: nothing above the track is painted or hit-testable. Do not add
    // the overhang here without changing the card.
    notch: {
      backgroundColor: color('text.primary', scheme),
      bottom: 0,
      position: 'absolute',
      top: 0,
      width: tokens.border.meaningful,
    },
    // Both ends of the legend take one step and one ink, so neither end can
    // read as the more important half. `legend` is the step the system named for
    // this row: 13 on 700 with no tracking, which is `label` in sentence case.
    // The ink is the bar's own status hue rather than a reading grey, because
    // the fill, the card's rule and this row are three drawings of one status.
    legendEnd: {
      ...textStyle('legend'),
      flexShrink: 1,
    },
    // Pushed to the two ends, which is what `.window .legend` does. The gap is
    // the floor between them, so a long pair shrinks rather than colliding.
    slack: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: tokens.space.xs,
      justifyContent: 'space-between',
      marginTop: tokens.space['2xs'],
    },
    track: {
      backgroundColor: color('bg.sunken', scheme),
      borderColor: color('border.hairline', scheme),
      borderRadius: tokens.radius.pill,
      borderWidth: tokens.border.hairline,
      height: WINDOW_BAR_TRACK_HEIGHT,
      marginTop: tokens.space['2xs'],
      overflow: 'hidden',
      position: 'relative',
    },
    wrapper: {
      alignSelf: 'stretch',
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/**
 * A hatch of one colour pair, drawn as a repeating pattern behind a rectangle.
 *
 * **It states its size twice, and both statements are load bearing.** The style
 * is what fills the parent on a phone. The two props are what fill it in a
 * browser: an `svg` element with no width attribute has an intrinsic width of
 * 300 CSS pixels, and an absolutely positioned replaced element takes its
 * intrinsic width whatever its insets say. So the spent hatch painted a flat
 * 300 pixels wide however much of the window was actually spent. Measured on
 * 2026-08-19 on the task detail view: the notch stood at 22 per cent of the
 * track and the hatch behind it ran to 81 per cent.
 */
function Hatch({
  id,
  cell,
  stroke,
  strokeColor,
  groundColor,
}: {
  readonly id: string;
  readonly cell: number;
  readonly stroke: number;
  readonly strokeColor: string;
  readonly groundColor: string;
}): React.JSX.Element {
  return (
    <Svg height="100%" style={StyleSheet.absoluteFill} width="100%">
      <Defs>
        <Pattern
          height={cell}
          id={id}
          patternTransform={HATCH_ROTATION}
          patternUnits="userSpaceOnUse"
          width={cell}
        >
          <Rect fill={groundColor} height={cell} width={cell} />
          <Rect fill={strokeColor} height={cell} width={stroke} />
        </Pattern>
      </Defs>
      <Rect fill={`url(#${id})`} height="100%" width="100%" />
    </Svg>
  );
}

/**
 * Draws one window bar.
 *
 * @param props.bar - The bar, already worked out as fractions and two words.
 * @param props.statedAbove - True where a line above this bar already says how
 *        long is left, so the bar does not say it a second time.
 */
export function WindowBar({
  bar,
  statedAbove = false,
}: {
  readonly bar: WindowBarModel;
  readonly statedAbove?: boolean;
}): React.JSX.Element {
  const scheme = useScheme();
  const styles = useThemed(THEMES);
  const instance = useId().replace(NOT_IN_AN_SVG_ID, '');
  const spentWidth = percent(bar.spent);
  const ink = color(STATUS_INK_ROLE[bar.fill], scheme);

  return (
    <View style={styles.wrapper}>
      <View style={styles.ends}>
        <Text style={styles.endLabel}>{bar.startLabel}</Text>
        <Text style={styles.endLabel}>{bar.endLabel}</Text>
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { backgroundColor: color(FILL_ROLE[bar.fill], scheme) }]} />
        <View style={[styles.hatch, { left: 0, width: spentWidth }]}>
          <Hatch
            cell={SPENT_CELL}
            groundColor={color('bg.sunken', scheme)}
            id={`window-spent-${instance}`}
            stroke={SPENT_STROKE}
            strokeColor={color('border.strong', scheme)}
          />
        </View>
        {bar.closingHatch === null ? null : (
          <View style={[styles.hatch, { right: 0, width: percent(bar.closingHatch) }]}>
            <Hatch
              cell={CLOSING_CELL}
              groundColor={color('status.cold.line', scheme)}
              id={`window-closing-${instance}`}
              stroke={CLOSING_STROKE}
              strokeColor={color('status.cold.base', scheme)}
            />
          </View>
        )}
        <View style={[styles.notch, { left: spentWidth }]} />
      </View>
      <View style={styles.slack}>
        <Text style={[styles.legendEnd, { color: ink }]}>{statedAbove ? '' : bar.sentence}</Text>
        <Text style={[styles.legendEnd, { color: ink }]}>{bar.name}</Text>
      </View>
    </View>
  );
}
