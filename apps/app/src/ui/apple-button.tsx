import * as AppleAuthentication from 'expo-apple-authentication';
import { StyleSheet } from 'react-native';

import { useScheme } from './theme';

const CONTROL_HEIGHT = 48;

const CONTROL_RADIUS = 4.8;

const WORKING_OPACITY = 0.5;

const STYLES = StyleSheet.create({
  control: {
    alignSelf: 'stretch',
    height: CONTROL_HEIGHT,
  },
  working: {
    opacity: WORKING_OPACITY,
  },
});

const STYLE_BY_SCHEME = {
  light: AppleAuthentication.AppleAuthenticationButtonStyle.BLACK,
  dark: AppleAuthentication.AppleAuthenticationButtonStyle.WHITE,
} as const;

export function AppleButton({
  onPress,
  working,
}: {
  readonly onPress: () => void;
  readonly working: boolean;
}): React.JSX.Element {
  const scheme = useScheme();
  return (
    <AppleAuthentication.AppleAuthenticationButton
      buttonStyle={STYLE_BY_SCHEME[scheme]}
      buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
      cornerRadius={CONTROL_RADIUS}
      onPress={working ? () => undefined : onPress}
      style={working ? [STYLES.control, STYLES.working] : STYLES.control}
    />
  );
}
