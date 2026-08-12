import { color, tokens } from '@trellis/design-tokens';
import { View } from 'react-native';
import Svg, { G, Path } from 'react-native-svg';

import { useScheme } from '../theme';

/**
 * A PLACEHOLDER mark, and nothing more.
 *
 * **Delete this whole file when the real one lands.** The design system has no
 * logo: the string does not appear once across its cards, and the app icon and
 * splash are queued as their own piece of work. The captain asked on 2026-08-11
 * for something temporary to stand on the sign-in screen until then, so this is
 * one file with one component in it, and replacing it is a single deletion
 * rather than a hunt.
 *
 * Because it is drawn rather than taken from the system, it invents nothing it
 * does not have to. Every colour is a token, the size and every coordinate below
 * are read off `#brand-provisional` in `screens-sign-in.html`, which is the card
 * that settles this screen, the unit box is the icon set's own, and the leaf is
 * the system's `leaf` glyph placed by a transform rather than a second drawing
 * of a leaf.
 *
 * What it draws: a trellis, which is a frame that something grows up. Three
 * uprights and two rails at the hairline weight, and the system's leaf standing
 * on the head of the left upright. Nothing ornate, because an ornate placeholder
 * is harder to throw away than a plain one.
 */

/** How a test finds the mark, which draws no words and so has nothing else to hold. */
export const PLACEHOLDER_LOGO_ID = 'placeholder-logo';

/**
 * How wide and tall the mark is, in dp.
 *
 * `screens-sign-in.html` draws it at 44 and names the token: `icon.size.2xl`,
 * the largest step the icon scale has. It was 52 until 2026-08-12, taken off the
 * sign-in panel of `scenario-onboarding.html`, which drew 52 before the rhythm
 * push moved that card onto the scale.
 *
 * **The size and the geometry below moved together, and they had to.** The frame
 * this file drew before ran from 4.5 to 19.5 of a 24 unit box, which is under
 * two thirds of the width it was given, and it needed a box off the scale to
 * read at all. A narrower frame in a bigger box reads smaller, not larger.
 */
export const PLACEHOLDER_LOGO_SIZE = tokens.icon.size['2xl'];

/** The unit box every shape below is drawn on, which is the icon set's own. */
const VIEW_BOX_UNITS = 24;

const VIEW_BOX = `0 0 ${String(VIEW_BOX_UNITS)} ${String(VIEW_BOX_UNITS)}`;

/**
 * The frame, in unit-box coordinates, read off `#brand-provisional` in
 * `screens-sign-in.html`: where the uprights stand, how far they run, and where
 * the rails cross them.
 *
 * It fills the lower half of the box and leaves the upper half to the leaf, so
 * the two read as one thing growing out of another rather than as a glyph laid
 * over a pattern. Three uprights rather than two, because two and a pair of
 * rails draw a hash rather than a trellis.
 *
 * The rails run the full width of the icon set's own 24 unit box and the leaf
 * reaches the top of it, so the mark fills the square it is given rather than
 * sitting in the middle of one. That is what earns it `icon.size.2xl` instead of
 * a box off the scale.
 */
const FRAME_UPRIGHTS = [7.8, 12.5, 17.2] as const;
const FRAME_TOP = 10;
const FRAME_BOTTOM = 22.6;
const FRAME_RAILS = [14.2, 18.4] as const;
const FRAME_LEFT = 3;
const FRAME_RIGHT = 22;

const FRAME = [
  ...FRAME_UPRIGHTS.map((x) => `M${String(x)} ${String(FRAME_TOP)}V${String(FRAME_BOTTOM)}`),
  ...FRAME_RAILS.map((y) => `M${String(FRAME_LEFT)} ${String(y)}H${String(FRAME_RIGHT)}`),
].join('');

/** The system's `leaf` glyph: the blade, then the midrib that keeps it a leaf. */
const LEAF_BLADE = 'M4.4 19.6C2.8 13.9 6 5.3 19.6 4.4 20 15 13.6 21.2 4.4 19.6z';
const LEAF_MIDRIB = 'M4.4 19.6C8 15.5 12 12.4 16.6 10.4';

/** Where that glyph's stem starts, in its own 24 unit box. */
const LEAF_STEM_FOOT = { x: 4.4, y: 19.6 } as const;

/**
 * How far the glyph shrinks to stand on the frame.
 *
 * At six tenths it fills the height the frame leaves and its tip stops just
 * inside the top of the box. The stroke shrinks with it, from the icon set's 2
 * down to 1.2 drawn units, which is what keeps a leaf this small a leaf rather
 * than a green blob; the ringed check takes the same reading of the same
 * problem.
 */
const LEAF_SCALE = 0.6;

/**
 * What puts the shrunk glyph's stem foot on the head of the left upright, so
 * the leaf grows out of the frame rather than floating over it.
 */
const LEAF_PLACEMENT = [
  `translate(${String(FRAME_UPRIGHTS[0] - LEAF_STEM_FOOT.x * LEAF_SCALE)}`,
  `${String(FRAME_TOP - LEAF_STEM_FOOT.y * LEAF_SCALE)})`,
  `scale(${String(LEAF_SCALE)})`,
].join(' ');

/**
 * The placeholder mark, in the palette the surface is drawn in.
 *
 * Hidden from a screen reader on purpose. The title beside it is the word
 * Trellis, so a label here would read the product's name out twice.
 *
 * @returns The mark, at the size `screens-sign-in.html` draws one.
 */
export function PlaceholderLogo(): React.JSX.Element {
  const scheme = useScheme();
  return (
    // The box rather than the drawing carries the identifier and the two
    // accessibility props, because `react-native-svg` passes neither down to
    // the platform view it draws into.
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID={PLACEHOLDER_LOGO_ID}
    >
      <Svg height={PLACEHOLDER_LOGO_SIZE} viewBox={VIEW_BOX} width={PLACEHOLDER_LOGO_SIZE}>
        <Path
          d={FRAME}
          fill="none"
          stroke={color('text.secondary', scheme)}
          strokeLinecap="round"
          strokeWidth={tokens.border.hairline}
        />
        {/* The one colour on the mark, and it is the colour `screens-sign-in.html`
            draws its glyph in. Growth is the scarcest hue in
            this palette, which is why the frame takes ink and only the living
            part of the mark spends it. */}
        <G transform={LEAF_PLACEMENT}>
          <Path
            d={LEAF_BLADE}
            fill="none"
            stroke={color('status.growth.base', scheme)}
            strokeLinejoin="round"
            strokeWidth={tokens.icon.stroke}
          />
          <Path
            d={LEAF_MIDRIB}
            fill="none"
            stroke={color('status.growth.base', scheme)}
            strokeLinecap="round"
            strokeWidth={tokens.icon.stroke}
          />
        </G>
      </Svg>
    </View>
  );
}
