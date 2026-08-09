import { tokens, type ColorScheme, type TypeToken } from '@trellis/design-tokens';
import { useColorScheme, type TextStyle } from 'react-native';

/**
 * The two things every drawn surface in this app needs: which palette it is in,
 * and how to read a step of the type scale.
 *
 * Both were in the sign-in screen before there was a second screen. They are
 * here now because a second copy of either is a second place the design system
 * can be got wrong.
 */

/**
 * The metrics of one step of the type scale, without its family.
 *
 * The family is left out on purpose. The system's display family is Source
 * Serif 4, which has to be bundled with `expo-font` and must never fall back to
 * a system serif, because Android has no Georgia. Nothing is bundled yet, so
 * every surface here uses text-family steps only and never a display step, which
 * includes the narrative surfaces the system sets in serif: the date header and
 * the quiet day take the nearest text step until the file ships. Bundling the
 * serif belongs with the rest of the design system's arrival.
 *
 * The case transform is part of the step where the system declares one, so it is
 * read here rather than typed on the style that uses it: the label step is
 * uppercase by definition and a caller that forgot would draw the wrong step.
 *
 * @param step - The scale step to read.
 * @returns The size, leading, weight, tracking and case the system states for it.
 */
export function textStyle(step: TypeToken): TextStyle {
  const metrics = tokens.type.scale[step];
  const { size, lineHeight, weight, letterSpacing } = metrics;
  const base: TextStyle = { fontSize: size, lineHeight, fontWeight: weight, letterSpacing };
  return 'transform' in metrics ? { ...base, textTransform: metrics.transform } : base;
}

/**
 * Which palette the phone is asking for.
 *
 * React Native answers `unspecified` when the phone states no preference, and
 * the token document's own `referenceTheme` is light, so that is where an
 * unstated preference lands.
 *
 * @returns The scheme to draw in.
 */
export function useScheme(): ColorScheme {
  return useColorScheme() === 'dark' ? 'dark' : 'light';
}

/**
 * Picks the palette's styles for the phone's current theme.
 *
 * Every screen builds both palettes once at module load rather than per render,
 * because `StyleSheet.create` allocates and there are exactly two possible
 * answers. This is the reader for that pair.
 *
 * @param themes - The two style sheets, keyed by scheme.
 * @returns The one for the current theme.
 */
export function useThemed<T>(themes: Readonly<Record<ColorScheme, T>>): T {
  return themes[useScheme()];
}
