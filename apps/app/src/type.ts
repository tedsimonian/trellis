import { tokens, type TypeToken } from '@trellis/design-tokens';
import { type TextStyle } from 'react-native';

/**
 * How a step of the type scale is read, with nothing else in the module.
 *
 * It sat in `theme.tsx` beside the palette until 1 September 2026, and moved
 * here for one reason: the crash screen has to read the type scale and must not
 * reach the theme. `theme.tsx` imports `use-theme`, which reaches the ambient
 * light sensor, the phone's brightness and device storage, and one of the
 * things the crash screen exists to survive is a module of exactly that kind
 * throwing while it loads. This module imports the generated token document and
 * a type, so it can be read by anything.
 *
 * `theme.tsx` re-exports both names, so every surface that already reads them
 * from there is unchanged and there is still one definition of each.
 */

/**
 * The name the bundled serif is registered under, which is the name the display
 * steps ask for.
 *
 * Read from the token document rather than typed, because it has to be the same
 * string in two places: here, where a style asks for it, and `bundled-fonts.tsx`,
 * where the file is registered. Two spellings of it would draw the platform's own
 * serif and say nothing about it.
 */
export const DISPLAY_FONT_FAMILY = tokens.type.fontFamily.display.token;

/**
 * The metrics of one step of the type scale, and the family it is set in.
 *
 * **The family comes off the step, not off the caller.** Every step in the token
 * document declares which of the system's two families it belongs to, which is
 * the type rule the system states in one line: the serif narrates and the sans
 * instructs. A display step therefore carries the bundled serif, and a text step
 * carries no family at all. That absence is deliberate and the system asks for
 * it: the text family is San Francisco on iOS and Roboto on Android, and naming
 * `System` would pin a choice that belongs to the platform.
 *
 * **A display step is only safe because nothing is drawn until the face is
 * registered.** An unregistered family does not fail, it substitutes: iOS finds
 * Georgia and Android finds its sans, so the surface looks close enough on the
 * phone it was checked on and wrong on the other. `BundledFontGate` in
 * `bundled-fonts.tsx` is what closes that path, by holding the first frame until
 * `expo-font` has the file.
 *
 * **That is also why the crash screen may take a text step and never a display
 * one.** One of the things it is drawn for is that gate throwing, so a surface
 * that asked for the serif would be asking for a face that is not there.
 *
 * The case transform is part of the step where the system declares one, so it is
 * read here rather than typed on the style that uses it: the label step is
 * uppercase by definition and a caller that forgot would draw the wrong step.
 *
 * @param step - The scale step to read.
 * @returns The family, size, leading, weight, tracking and case the system
 *          states for it.
 */
export function textStyle(step: TypeToken): TextStyle {
  const metrics = tokens.type.scale[step];
  const { size, lineHeight, weight, letterSpacing } = metrics;
  const base: TextStyle = {
    fontSize: size,
    lineHeight,
    fontWeight: weight,
    letterSpacing,
    ...(metrics.family === 'display' ? { fontFamily: DISPLAY_FONT_FAMILY } : {}),
  };
  return 'transform' in metrics ? { ...base, textTransform: metrics.transform } : base;
}
