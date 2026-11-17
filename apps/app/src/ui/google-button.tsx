import type { ColorScheme } from '@trellis/design-tokens';
import { Image, StyleSheet, Text } from 'react-native';

import GOOGLE_G from '../../assets/google/google-g.png';
import { GOOGLE_SANS_FAMILY } from './bundled-fonts';
import { useThemed } from './theme';
import { WorkingMark } from './controls';
import { Pressable } from './pressable';

const GOOGLE_DRAWN_HEIGHT = 40;

const CONTROL_HEIGHT = 48;

/**
 * Scales a figure from Google's dimensioned drawing, which states each one at a 40dp button, to this control's height. Every figure scales together so the mark keeps its aspect ratio; the stroke does not, since Google states it as 1px inside.
 */
function scaled(googleFigure: number): number {
  return (googleFigure * CONTROL_HEIGHT) / GOOGLE_DRAWN_HEIGHT;
}

const GOOGLE_RADIUS = 4;

const GOOGLE_PADDING = 12;

const GOOGLE_MARK_SIZE = 20;

const GOOGLE_MARK_GAP = 10;

const GOOGLE_LABEL_SIZE = 14;

const GOOGLE_LABEL_LINE_HEIGHT = 20;

const CONTROL_RADIUS = scaled(GOOGLE_RADIUS);

const CONTROL_PADDING = scaled(GOOGLE_PADDING);

const MARK_SIZE = scaled(GOOGLE_MARK_SIZE);

const MARK_GAP = scaled(GOOGLE_MARK_GAP);

const LABEL_SIZE = scaled(GOOGLE_LABEL_SIZE);

const LABEL_LINE_HEIGHT = scaled(GOOGLE_LABEL_LINE_HEIGHT);

const LABEL_WEIGHT = '500';

const LABEL_TRACKING = 0;

const GOOGLE_STROKE_WIDTH = 1;

const GOOGLE_LIGHT_FILL = '#FFFFFF';

const GOOGLE_LIGHT_STROKE = '#747775';

const GOOGLE_NEUTRAL_FILL = '#F2F2F2';

const GOOGLE_NEUTRAL_STROKE = 'transparent';

const GOOGLE_INK = '#1F1F1F';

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
      borderWidth: GOOGLE_STROKE_WIDTH,
      flexDirection: 'row',
      minHeight: CONTROL_HEIGHT,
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

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

const GOOGLE_MARK_ID = 'google-mark';

export interface GoogleButtonProps {
  readonly label: string;
  readonly onPress: () => void;
  readonly working?: boolean;
  readonly workingLabel?: string;
}

/**
 * Draws Google's sign-in button to Google's branding guidelines, which app verification requires: https://developers.google.com/identity/branding-guidelines. Google fixes the fill, stroke, radius, label face, padding and mark, and publishes only the resting state, so the working state is this app's own. The label must be one of Google's three permitted strings, localised: Sign in with Google, Sign up with Google, or Continue with Google. The mark keeps the shape of Google's 200 by 204 file, since Google forbids stretching it, and ignores Smart Invert, since Google fixes its colours.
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
      accessibilityState={{ busy: working, disabled: working }}
      disabled={working}
      onPress={onPress}
      style={styles.control}
    >
      <Image
        accessibilityIgnoresInvertColors
        resizeMode="contain"
        source={GOOGLE_G}
        style={styles.mark}
        testID={GOOGLE_MARK_ID}
      />
      <Text style={styles.label}>{working ? workingLabel : label}</Text>
      {working ? <WorkingMark ink={GOOGLE_INK} inset={CONTROL_PADDING} /> : null}
    </Pressable>
  );
}
