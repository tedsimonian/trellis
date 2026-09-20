import { color, tokens, type ColorRole, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text, View } from 'react-native';

import type { BandHue, BandMark } from './band-appearance';
import { textStyle, useScheme, useThemed } from './theme';
import { AlertIcon, ClockIcon, CloudIcon, LeafIcon, QuestionIcon, type IconProps } from './icons';
import { PROSE_MEASURE } from './prose';

const BAND_MARK_SIZE = tokens.icon.size.sm;

const BAND_MARK_GAP = tokens.touch.gap;

const BAND_GLYPH = {
  alert: AlertIcon,
  clock: ClockIcon,
  cloud: CloudIcon,
  leaf: LeafIcon,
  question: QuestionIcon,
} as const satisfies Readonly<Record<BandMark, (props: IconProps) => React.JSX.Element>>;

const BAND_INK = {
  due: 'status.due.ink',
  rest: 'status.rest.ink',
} as const satisfies Readonly<Record<BandHue, ColorRole>>;

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    band: {
      alignItems: 'center',
      alignSelf: 'stretch',
      borderRadius: tokens.radius.sm,
      borderWidth: tokens.border.hairline,
      flexDirection: 'row',
      gap: BAND_MARK_GAP,
      paddingHorizontal: tokens.space.sm,
      paddingVertical: tokens.space.xs,
    },
    dueBand: {
      backgroundColor: color('status.due.surface', scheme),
      borderColor: color('status.due.line', scheme),
    },
    dueSentence: {
      color: color('status.due.ink', scheme),
    },
    // `react-native-svg` draws a bare `<svg>` on the web, where a flex item shrinks by default; Yoga on a device does not.
    mark: {
      flexShrink: 0,
      height: BAND_MARK_SIZE,
      width: BAND_MARK_SIZE,
    },
    restBand: {
      backgroundColor: color('status.rest.surface', scheme),
      borderColor: color('status.rest.line', scheme),
    },
    restSentence: {
      color: color('status.rest.ink', scheme),
    },
    sentence: {
      ...textStyle('bodyMedium'),
      ...PROSE_MEASURE,
      flexShrink: 1,
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

const HUE_STYLE = {
  due: { band: 'dueBand', sentence: 'dueSentence' },
  rest: { band: 'restBand', sentence: 'restSentence' },
} as const satisfies Readonly<Record<BandHue, { band: string; sentence: string }>>;

export function Band({
  sentence,
  hue,
  mark,
}: {
  readonly sentence: string;
  readonly hue: BandHue;
  readonly mark: BandMark;
}): React.JSX.Element {
  const scheme = useScheme();
  const styles = useThemed(THEMES);
  const Glyph = BAND_GLYPH[mark];
  const glyph: IconProps = { color: color(BAND_INK[hue], scheme), size: BAND_MARK_SIZE };
  return (
    <View style={[styles.band, styles[HUE_STYLE[hue].band]]}>
      <View style={styles.mark}>
        <Glyph {...glyph} />
      </View>
      <Text style={[styles.sentence, styles[HUE_STYLE[hue].sentence]]}>{sentence}</Text>
    </View>
  );
}
