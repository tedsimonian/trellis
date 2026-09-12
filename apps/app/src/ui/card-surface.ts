import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import type { ViewStyle } from 'react-native';

/**
 * The design system's own `.card`, as the one place this app spells it out.
 *
 * `ds-shared.css` writes it as `background: var(--bg-raised); border: 1px solid
 * var(--border-hairline); border-radius: var(--radius-md); padding: 12px 16px
 * 16px`, and that padding is three figures rather than one: `space.sm` over the
 * heading, `space.md` down both sides, and `space.md` under the last line.
 *
 * It is a function of the palette rather than a stylesheet, because every drawn
 * file in this app builds one stylesheet per palette at module load and hands
 * `useThemed` the pair; a shared `StyleSheet` would be a second place a card's
 * own styles are keyed, so what is shared is the object each file spreads into
 * its own.
 *
 * **Two surfaces draw it and that is why it is here.** The space card on the
 * garden overview and the plant card inside a space were written a few hours
 * apart on 11 September 2026 and stated the same eight declarations twice, which
 * is how two cards come to disagree about the shape they are both claiming to
 * be. A third card that really is this shape reads it from here; a card that is
 * a different shape, such as `container-spec-card.tsx`'s even padding, states
 * its own and says why.
 *
 * @param scheme - Which palette is being drawn.
 * @returns The card's own surface, to spread into a caller's stylesheet.
 */
export function cardSurface(scheme: ColorScheme): ViewStyle {
  return {
    backgroundColor: color('bg.raised', scheme),
    borderColor: color('border.hairline', scheme),
    borderRadius: tokens.radius.md,
    borderWidth: tokens.border.hairline,
    gap: tokens.space['2xs'],
    paddingBottom: tokens.space.md,
    paddingHorizontal: tokens.space.md,
    paddingTop: tokens.space.sm,
  };
}

/**
 * The same card while it is being pressed.
 *
 * One step along the surface ramp, which is `component-sign-out.html`'s own rule
 * for a boundary control and the step every other pressable surface in this app
 * takes: the card is raised off the canvas at rest and sunken under the finger,
 * so the press is drawn by the surface rather than by anything moving.
 *
 * It is a second object rather than a `pressed` argument, because a caller
 * spreads this one over the first in the style array React Native already hands
 * a `Pressable`, and only the declarations that really move belong in it.
 *
 * @param scheme - Which palette is being drawn.
 * @returns What changes about the card under a press.
 */
export function pressedCardSurface(scheme: ColorScheme): ViewStyle {
  return { backgroundColor: color('bg.sunken', scheme) };
}
