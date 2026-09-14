import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { useId } from 'react';
import { StyleSheet, Text, View, type DimensionValue } from 'react-native';
import Svg, { Defs, Pattern, Rect } from 'react-native-svg';

import { STATUS_INK_ROLE } from '../day/card';
import type { WindowBar as WindowBarModel } from '../day/window';
import { textStyle, useScheme, useThemed } from '../theme';

export const WINDOW_BAR_TRACK_HEIGHT = 14;

const SPENT_CELL = 10;

const SPENT_STROKE = 5;

const CLOSING_CELL = 8;

const CLOSING_STROKE = 4;

const HATCH_ROTATION = 'rotate(135)';

// React states no shape for a `useId` value beyond its uniqueness, so it is filtered before it
// becomes part of an SVG identifier. https://react.dev/reference/react/useId
const NOT_IN_AN_SVG_ID = /:/gu;

const AS_PERCENT = 100;

// React Native resolves a percentage against the parent for only a subset of properties; width and
// left are two of them.
function percent(share: number): DimensionValue {
  return `${share * AS_PERCENT}%`;
}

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
    endLabel: {
      ...textStyle('labelSmall'),
      color: color('text.muted', scheme),
    },
    // An absolutely positioned box given only one horizontal inset takes the width of its content.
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
    notch: {
      backgroundColor: color('text.primary', scheme),
      bottom: 0,
      position: 'absolute',
      top: 0,
      width: tokens.border.meaningful,
    },
    legendEnd: {
      ...textStyle('legend'),
      flexShrink: 1,
    },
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

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

// An `svg` element with no width attribute has an intrinsic width of 300 CSS pixels, and an
// absolutely positioned replaced element takes its intrinsic width whatever its insets say, so the
// size is stated on the props as well as in the style.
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

export function WindowBar({
  bar,
  statedAbove = false,
}: {
  readonly bar: WindowBarModel;
  readonly statedAbove?: boolean;
}): React.JSX.Element {
  const scheme = useScheme();
  const styles = useThemed(THEMES);
  // An SVG identifier is document wide and `url(#name)` resolves to the first element carrying it,
  // so each bar's patterns carry their own.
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
