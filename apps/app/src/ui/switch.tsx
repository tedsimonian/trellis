import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, View } from 'react-native';

import { useThemed } from './theme';

const TRACK_HEIGHT = tokens.space.xl;

const TRACK_WIDTH = tokens.space['2xl'] + tokens.space.xs;

const THUMB_INSET = tokens.space['2xs'];

const THUMB_SIZE = TRACK_HEIGHT - THUMB_INSET * 2;

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    box: {
      justifyContent: 'center',
      minHeight: tokens.touch.control,
    },
    thumb: {
      backgroundColor: color('bg.raised', scheme),
      borderRadius: tokens.radius.pill,
      height: THUMB_SIZE,
      width: THUMB_SIZE,
    },
    thumbOff: {
      alignSelf: 'flex-start',
    },
    thumbOn: {
      alignSelf: 'flex-end',
    },
    track: {
      borderRadius: tokens.radius.pill,
      height: TRACK_HEIGHT,
      justifyContent: 'center',
      paddingHorizontal: THUMB_INSET,
      width: TRACK_WIDTH,
    },
    trackOff: {
      backgroundColor: color('action.outline', scheme),
    },
    trackOffDisabled: {
      backgroundColor: color('bg.sunken', scheme),
    },
    trackOn: {
      backgroundColor: color('action.primaryFill', scheme),
    },
    trackOnDisabled: {
      backgroundColor: color('text.disabled', scheme),
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

export function Switch({
  on,
  disabled = false,
}: {
  readonly on: boolean;
  readonly disabled?: boolean;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const trackStyle = {
    live: { on: styles.trackOn, off: styles.trackOff },
    disabled: { on: styles.trackOnDisabled, off: styles.trackOffDisabled },
  } as const;
  const track = trackStyle[disabled ? 'disabled' : 'live'][on ? 'on' : 'off'];
  return (
    <View importantForAccessibility="no-hide-descendants" style={styles.box}>
      <View style={[styles.track, track]}>
        <View style={[styles.thumb, on ? styles.thumbOn : styles.thumbOff]} />
      </View>
    </View>
  );
}
