import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, View } from 'react-native';

import { useThemed } from '../theme';

/**
 * The handle at the top of a bottom sheet.
 *
 * One component rather than one per sheet, because two handles drawn at two
 * sizes would be two different things saying the same thing. The product has
 * two sheets, the completion picker and the season, and this is the handle on
 * both.
 *
 * It is decoration and not a control: neither sheet is dragged, and a sheet is
 * dismissed by its scrim. So it carries no target, no label and no role, and a
 * screen reader is not told about it at all.
 *
 * `screens-season-today.html` draws it 44 by 5. Neither figure is on a scale the
 * system declares, its width sitting under the 48dp touch floor and its height
 * between the two smallest spacing steps, so it takes the nearest thing the
 * system does declare in each direction.
 */
function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    grab: {
      alignSelf: 'center',
      backgroundColor: color('border.strong', scheme),
      borderRadius: tokens.radius.pill,
      height: tokens.space['2xs'],
      marginBottom: tokens.space.sm,
      width: tokens.touch.min,
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/** The handle that says a surface is a sheet. */
export function SheetGrab(): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={styles.grab}
    />
  );
}
