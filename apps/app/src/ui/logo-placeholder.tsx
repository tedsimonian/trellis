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
 * does not have to. Every colour is a token, the size is the one the sign-in
 * panel of `scenario-onboarding.html` draws its mark at, the unit box is the
 * icon set's own, and the leaf is the system's `leaf` glyph placed by a
 * transform rather than a second drawing of a leaf.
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
 * The sign-in panel of `scenario-onboarding.html` draws its mark at 52. That is
 * off the icon scale, whose largest step is 44, and it is taken as the card
 * draws it rather than rounded onto a step the system did not use. The same
 * reading `ui/frost.tsx` takes of its 15dp statusline glyph.
 */
export const PLACEHOLDER_LOGO_SIZE = 52;

/** The unit box every shape below is drawn on, which is the icon set's own. */
const VIEW_BOX_UNITS = 24;

const VIEW_BOX = `0 0 ${String(VIEW_BOX_UNITS)} ${String(VIEW_BOX_UNITS)}`;

/**
 * The frame, in unit-box coordinates: where the uprights stand, how far they
 * run, and where the rails cross them.
 *
 * It fills the lower half of the box and leaves the upper half to the leaf, so
 * the two read as one thing growing out of another rather than as a glyph laid
 * over a pattern. Three uprights rather than two, because two and a pair of
 * rails draw a hash rather than a trellis.
 */
const FRAME_UPRIGHTS = [8, 12, 16] as const;
const FRAME_TOP = 10;
const FRAME_BOTTOM = 22;
const FRAME_RAILS = [14, 18.5] as const;
const FRAME_LEFT = 4.5;
const FRAME_RIGHT = 19.5;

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
 * @returns The mark, at the size the design system's own sign-in panel draws one.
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
        {/* The one colour on the mark, and it is the colour the design system's
            own sign-in panel draws its glyph in. Growth is the scarcest hue in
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
