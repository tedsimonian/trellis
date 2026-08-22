import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { Rect } from 'react-native-svg';

/**
 * The mark for a crop the gardener has chosen and not yet put in the ground.
 *
 * **`garden-planned-planting.html` is the card, and it owns this mark.** The
 * glyph library is four growth stages plus a spent state, and every one of them
 * is a plant. A planting the gardener has chosen is not a plant, so drawing any
 * of the five for it would claim something is in that soil, and drawing nothing
 * at all is what told a gardener their bed was empty on the day they filled it.
 *
 * So the mark is built out of the one piece of language the system publishes for
 * a thing that is here and not yet: the dashed outline. `garden-plot.html` folds
 * quiet containers behind one, the season screen's horizon carries one and the
 * card that adds a space is drawn as one, and the container spec card's
 * have-or-need mark spends its dashed box on the state nobody has answered. A
 * site is that outline standing in the soil where the plant will stand: it is
 * not a plant at any distance, and it is not nothing.
 *
 * Colour agrees and never carries the state, which is the same rule the
 * have-or-need mark holds itself to. In sunlight the outline is what survives.
 *
 * This mark was drawn here before the card existed, and the card states the same
 * three shares, the same two tokens and the same dash. Where the two ever part,
 * the card wins.
 */

/**
 * How much of its own cell the site takes.
 *
 * A plant glyph is drawn in a 40 unit box standing on a ground line near its
 * foot, and a site is the ground that box will stand on rather than the plant
 * that will fill it. So it is deliberately low and wide: tall enough to be a
 * shape and never tall enough to read as foliage.
 */
const SITE_HEIGHT_SHARE = 0.42;

/** How much of the cell's width it takes, which leaves the gutter a glyph leaves. */
const SITE_WIDTH_SHARE = 0.86;

/**
 * Where its foot sits, as a share of the box.
 *
 * The same ground line every plant glyph stands on, so a site and the plant that
 * replaces it occupy the same band of soil and the picture does not jump when
 * the gardener sows.
 */
const GLYPH_FOOT_SHARE = 0.9;

/**
 * The dash, in the scene's own units.
 *
 * Stated here rather than taken from a token because no token names a dash
 * pattern: the system draws its dashed outlines in CSS and React Native's
 * `borderStyle` picks its own. Four on three is what reads as broken rather than
 * as a thin solid line at the smallest size a site is drawn at, which is a
 * container of twelve plants.
 */
const SITE_DASH = '4 3';

/**
 * One planting site, at the place and size the scene worked out for a plant.
 *
 * @param props.x - The left edge of the glyph's box, in scene units.
 * @param props.y - The top edge of it.
 * @param props.size - How wide and tall the box is.
 * @param props.scheme - The palette the scene is drawn in.
 */
export function PlantingSite({
  x,
  y,
  size,
  scheme,
}: {
  readonly x: number;
  readonly y: number;
  readonly size: number;
  readonly scheme: ColorScheme;
}): React.JSX.Element {
  const width = size * SITE_WIDTH_SHARE;
  const height = size * SITE_HEIGHT_SHARE;
  return (
    <Rect
      fill="none"
      height={height}
      rx={tokens.radius.xs}
      stroke={color('border.strong', scheme)}
      strokeDasharray={SITE_DASH}
      // The meaningful weight, which is the one this system gives a line that is
      // part of a drawing. The heavy weight belongs to the asking ring, which
      // carries state, and a hairline would read as a rim on the container.
      strokeWidth={tokens.border.meaningful}
      transform={`translate(${x + (size - width) / 2} ${y + size * GLYPH_FOOT_SHARE - height})`}
      width={width}
    />
  );
}
