import type { LeafTone, PlantArchetype } from '@trellis/domain';
import { Circle, Ellipse, G, Path } from 'react-native-svg';

import {
  glyphPalette,
  SPENT_PALETTE,
  type CropColours,
  type GlyphPalette,
} from '../../garden/glyph-palette';
import type { GrowthStage } from '../../garden/stage';

/**
 * The plant glyphs: eleven shapes at four stages, plus a spent state.
 *
 * A crop maps onto one of these and its own record supplies the colours, so the
 * fortieth crop costs no drawing at all and still does not look like the
 * thirty-ninth. Two of the four stages are shared across every archetype on
 * purpose: a lettuce seedling and a chard seedling look the same, so they are
 * drawn the same, and a distinguishing detail there would be the interface
 * inventing a fact.
 *
 * Growth is drawn as height and mass rather than as detail. A glyph that gets
 * taller and wider between stages survives glare; a glyph that changes only its
 * internal detail does not, which is why every archetype grows upward through
 * its stages rather than simply gaining leaves.
 *
 * `garden/glyph-palette.ts` decides which tones a crop is drawn in and this file
 * decides which shape they fill, which is the same split as everywhere else in
 * the app: nothing here holds a rule.
 *
 * Every sprite below is built once per set of colours rather than as JSX rebuilt
 * on each render, because symbol reuse across a large scene is where
 * `react-native-svg` is slowest and a garden in July is a large scene. A garden
 * holds a handful of crops, so the cache holds a handful of sheets.
 */

/** The box every glyph is authored in, standing on a ground line near its foot. */
const GLYPH_BOX = 40;

/**
 * How much of the root is showing while it is still swelling.
 *
 * The one opacity in the glyph set, and the design system allows it here because
 * it is applied to a drawing rather than to text. A radish halfway through its
 * life has a root that is mostly still under the soil, and drawing it at full
 * strength would say it was ready to lift.
 */
const SWELLING_ROOT_OPACITY = 0.55;

/** Seed in the ground and a dashed row mark, because nothing is up yet. */
function sown(p: GlyphPalette): React.JSX.Element {
  return (
    <G>
      <Circle cx={14} cy={33} fill={p.seed} r={1.8} />
      <Circle cx={21} cy={34.4} fill={p.seed} r={1.8} />
      <Circle cx={27} cy={32.6} fill={p.seed} r={1.8} />
      <Path
        d="M8 36h24"
        stroke={p.seed}
        strokeDasharray="3 3"
        strokeLinecap="round"
        strokeWidth={1.4}
      />
    </G>
  );
}

/** Two seed leaves on a short stem, at roughly a fifth of final height. */
function seedling(p: GlyphPalette): React.JSX.Element {
  return (
    <G>
      <Path d="M20 36V27" stroke={p.leaf3} strokeLinecap="round" strokeWidth={2} />
      <Ellipse
        cx={14.4}
        cy={25.4}
        fill={p.leaf2}
        rx={5.4}
        ry={3.2}
        transform="rotate(-24 14.4 25.4)"
      />
      <Ellipse
        cx={25.6}
        cy={25.4}
        fill={p.leaf1}
        rx={5.4}
        ry={3.2}
        transform="rotate(24 25.6 25.4)"
      />
    </G>
  );
}

/** A low whorl of leaves opening from a central point. */
function rosetteGrowing(p: GlyphPalette): React.JSX.Element {
  return (
    <G>
      <Ellipse cx={20} cy={30} fill={p.leaf3} rx={12} ry={7} />
      <Ellipse cx={20} cy={27.6} fill={p.leaf2} rx={8} ry={5} />
      <Ellipse cx={20} cy={25.8} fill={p.leaf1} rx={4.2} ry={3} />
    </G>
  );
}

function rosetteReady(p: GlyphPalette): React.JSX.Element {
  return (
    <G>
      <Ellipse cx={20} cy={28} fill={p.leaf4} rx={17} ry={9.4} />
      <Ellipse cx={20} cy={25.4} fill={p.leaf3} rx={12.6} ry={7.4} />
      <Ellipse cx={20} cy={23} fill={p.leaf2} rx={8} ry={5} />
      <Ellipse cx={20} cy={21} fill={p.leaf1} rx={3.8} ry={2.8} />
    </G>
  );
}

/** Top growth over a root that is only starting to swell. */
function rootGrowing(p: GlyphPalette): React.JSX.Element {
  return (
    <G>
      <Path
        d="M20 30c-4.4-2-6.6-5.6-6.6-9.6 3.4 1 5.6 3.2 6.6 6.4 1-3.2 3.2-5.4 6.6-6.4 0 4-2.2 7.6-6.6 9.6z"
        fill={p.leaf2}
      />
      <Ellipse cx={20} cy={32.4} fill={p.root} opacity={SWELLING_ROOT_OPACITY} rx={4} ry={3.2} />
    </G>
  );
}

function rootReady(p: GlyphPalette): React.JSX.Element {
  return (
    <G>
      <Path
        d="M20 26c-5.4-2.4-8-6.6-8-11.6 4.2 1.2 6.8 3.8 8 7.8 1.2-4 3.8-6.6 8-7.8 0 5-2.6 9.2-8 11.6z"
        fill={p.leaf3}
      />
      <Ellipse cx={20} cy={30.4} fill={p.root} rx={7} ry={5.6} />
      <Path d="M20 36v2.6" stroke={p.root} strokeLinecap="round" strokeWidth={1.6} />
    </G>
  );
}

/**
 * A low haulm over a cluster that is only starting to swell.
 *
 * Two swellings rather than three, at the same opacity the root uses while it is
 * still under the soil, because a potato lifted early has fewer and smaller ones
 * and drawing the full count here would say it was worth lifting.
 */
function tuberGrowing(p: GlyphPalette): React.JSX.Element {
  return (
    <G>
      <Path d="M20 36V26" stroke={p.leaf3} strokeLinecap="round" strokeWidth={2} />
      <Ellipse cx={20} cy={23.6} fill={p.leaf3} rx={10.4} ry={5} />
      <Ellipse
        cx={14.2}
        cy={20.4}
        fill={p.leaf2}
        rx={6.2}
        ry={3.8}
        transform="rotate(-12 14.2 20.4)"
      />
      <Ellipse cx={25.6} cy={21} fill={p.leaf1} rx={5.8} ry={3.6} transform="rotate(14 25.6 21)" />
      <Ellipse cx={19.6} cy={17.6} fill={p.leaf2} rx={4.4} ry={3} />
      <Ellipse
        cx={13.4}
        cy={33.4}
        fill={p.root}
        opacity={SWELLING_ROOT_OPACITY}
        rx={3.2}
        ry={2.6}
      />
      <Ellipse
        cx={26.6}
        cy={33.4}
        fill={p.root}
        opacity={SWELLING_ROOT_OPACITY}
        rx={3.2}
        ry={2.6}
      />
    </G>
  );
}

/**
 * The same haulm grown out, over three swellings strung on a stolon.
 *
 * The one fact this silhouette exists to carry is that a tuber is a cluster.
 * `root` is one swelling on a taproot, which is a radish exactly, and one potato
 * plant lifts a handful, so drawing the crop as a single lump would state the
 * wrong quantity at the moment the gardener is deciding whether to lift it.
 *
 * Three, and countable. The swellings are spread far enough apart to leave clear
 * ground between them, because at the smallest size the garden draws a glyph two
 * touching ellipses merge into one and it reads as a root again. The stolon
 * curves under them rather than through them, so the cluster hangs off one plant
 * instead of looking like three plants in a row.
 *
 * The haulm sits low over its own cluster rather than standing above it, which
 * is both what a potato looks like and what keeps this shape apart from the
 * tree, whose whole point is the empty ground under it.
 *
 * The geometry is transcribed from `g-tuber-mature` on the plant glyph card
 * rather than drawn again by eye.
 */
function tuberReady(p: GlyphPalette): React.JSX.Element {
  return (
    <G>
      <Path d="M20 36V24" stroke={p.leaf4} strokeLinecap="round" strokeWidth={2.2} />
      <Ellipse cx={20} cy={21.4} fill={p.leaf4} rx={13.2} ry={6} />
      <Ellipse
        cx={12.4}
        cy={17.4}
        fill={p.leaf3}
        rx={7.6}
        ry={4.4}
        transform="rotate(-14 12.4 17.4)"
      />
      <Ellipse cx={27.4} cy={18} fill={p.leaf2} rx={7.2} ry={4.2} transform="rotate(14 27.4 18)" />
      <Ellipse cx={19.4} cy={13.8} fill={p.leaf1} rx={5.6} ry={3.8} />
      <Path
        d="M10.8 31.4C14 34.4 26 34.4 29.2 31.4"
        fill="none"
        stroke={p.leaf4}
        strokeLinecap="round"
        strokeWidth={1.6}
      />
      <Ellipse cx={10.8} cy={31.8} fill={p.root} rx={3.6} ry={3} />
      <Ellipse cx={20} cy={33} fill={p.root} rx={3.9} ry={3} />
      <Ellipse cx={29.2} cy={31.8} fill={p.root} rx={3.6} ry={3} />
    </G>
  );
}

/** One upright stem carrying leaves in tiers. */
function fruitingGrowing(p: GlyphPalette): React.JSX.Element {
  return (
    <G>
      <Path d="M20 36V18" stroke={p.leaf3} strokeLinecap="round" strokeWidth={2.2} />
      <Path
        d="M20 24c-4.6 0-7-2.2-7-6.2 4 0 6.4 2 7 6.2zM20 26.6c4.6 0 7-2.2 7-6.4-4 0-6.4 2.2-7 6.4z"
        fill={p.leaf2}
      />
      <Path d="M20 19.4c-3.6 0-5.6-1.8-5.6-5 3.2 0 5.2 1.6 5.6 5z" fill={p.leaf1} />
    </G>
  );
}

function fruitingReady(p: GlyphPalette): React.JSX.Element {
  return (
    <G>
      <Path d="M20 36V7" stroke={p.leaf4} strokeLinecap="round" strokeWidth={2.4} />
      <Path
        d="M20 17c-5.6 0-8.6-2.6-8.6-7.4 4.8 0 7.8 2.4 8.6 7.4zM20 24c5.6 0 8.6-2.6 8.6-7.6-4.8 0-7.8 2.6-8.6 7.6zM20 30c-5.6 0-8.6-2.6-8.6-7.4 4.8 0 7.8 2.4 8.6 7.4z"
        fill={p.leaf3}
      />
      <Circle cx={26.4} cy={26.6} fill={p.fruit} r={4.2} />
      <Circle cx={14.6} cy={20.4} fill={p.fruit} r={3.4} />
    </G>
  );
}

/**
 * A runner spreading away from one crown, which is why it overflows its pot.
 *
 * No fruit here, for the reason the fruiting stem carries none while it is
 * growing: there is nothing worth picking yet.
 */
function vineGrowing(p: GlyphPalette): React.JSX.Element {
  return (
    <G>
      <Path
        d="M20 36c0-6 4-8 8-9"
        fill="none"
        stroke={p.leaf3}
        strokeLinecap="round"
        strokeWidth={2}
      />
      <Ellipse cx={14} cy={29} fill={p.leaf2} rx={6} ry={4.4} />
      <Ellipse cx={27} cy={25} fill={p.leaf1} rx={5.2} ry={4} />
    </G>
  );
}

/**
 * The same runner grown out, carrying one fruit on the ground.
 *
 * The harvest is drawn clear of the foliage rather than over it. A crop's
 * harvest colour is its own but its leaf tone comes off the same green ramp, so
 * a courgette's dark skin and its darkest leaf are one tone at a glance and a
 * fruit laid over that leaf reads as more leaf. That is why the canopy is lifted
 * two units and the low leaf moved aside: the fruit gets a band of its own at
 * the foot of the plant, the way the root hangs below the leaves and the bloom
 * stands above them.
 *
 * One ellipse serves the whole vine family. A courgette, a cucumber and a winter
 * squash are the same shape at 44dp, so drawing three would claim a difference
 * the glyph cannot show; colour is what separates them, which is the design
 * system's own condition for reusing a silhouette.
 *
 * The geometry is the design system's, not this file's: it is transcribed from
 * `g-vine-mature` on the plant glyph card rather than drawn again by eye. Under
 * the 8 degree tilt the fruit's lowest point lands on the ground line at y 36,
 * and at 16.8 units long it is the widest single shape in the set, which is what
 * makes it read as a fruit lying down rather than as one more leaf.
 */
function vineReady(p: GlyphPalette): React.JSX.Element {
  return (
    <G>
      <Path
        d="M20 36c-1-9 3-13 9-15M20 36c1-7-4-10-9-11"
        fill="none"
        stroke={p.leaf4}
        strokeLinecap="round"
        strokeWidth={2}
      />
      <Ellipse cx={11} cy={24} fill={p.leaf3} rx={7.4} ry={5.4} />
      <Ellipse cx={28.4} cy={19} fill={p.leaf2} rx={7} ry={5.2} />
      <Ellipse cx={19.4} cy={13.4} fill={p.leaf1} rx={6} ry={4.6} />
      <Ellipse cx={27} cy={25.5} fill={p.leaf4} rx={6.4} ry={4.4} />
      <Ellipse
        cx={17}
        cy={32.25}
        fill={p.fruit}
        rx={8.4}
        ry={3.6}
        transform="rotate(-8 17 32.25)"
      />
    </G>
  );
}

/** Paired leaves on branching stems. */
function herbGrowing(p: GlyphPalette): React.JSX.Element {
  return (
    <G>
      <Path d="M20 36V24" stroke={p.leaf3} strokeLinecap="round" strokeWidth={2} />
      <Ellipse
        cx={14.6}
        cy={25.6}
        fill={p.leaf2}
        rx={5}
        ry={3.4}
        transform="rotate(-22 14.6 25.6)"
      />
      <Ellipse
        cx={25.4}
        cy={25.6}
        fill={p.leaf1}
        rx={5}
        ry={3.4}
        transform="rotate(22 25.4 25.6)"
      />
      <Ellipse cx={20} cy={21.4} fill={p.leaf2} rx={4.2} ry={3} />
    </G>
  );
}

function herbReady(p: GlyphPalette): React.JSX.Element {
  return (
    <G>
      <Path d="M20 36V14" stroke={p.leaf4} strokeLinecap="round" strokeWidth={2.2} />
      <Ellipse cx={11.6} cy={27} fill={p.leaf3} rx={6.4} ry={4.2} transform="rotate(-22 11.6 27)" />
      <Ellipse cx={28.4} cy={27} fill={p.leaf2} rx={6.4} ry={4.2} transform="rotate(22 28.4 27)" />
      <Ellipse
        cx={12.6}
        cy={19.6}
        fill={p.leaf2}
        rx={5.8}
        ry={3.8}
        transform="rotate(-24 12.6 19.6)"
      />
      <Ellipse
        cx={27.4}
        cy={19.6}
        fill={p.leaf1}
        rx={5.8}
        ry={3.8}
        transform="rotate(24 27.4 19.6)"
      />
      <Ellipse cx={20} cy={13.6} fill={p.leaf1} rx={5} ry={3.4} />
    </G>
  );
}

/** Upright strap leaves rising from a bulb at ground level. */
function alliumGrowing(p: GlyphPalette): React.JSX.Element {
  return (
    <G>
      <Path
        d="M17.4 36V23M20 36V20.4M22.6 36V24"
        stroke={p.leaf2}
        strokeLinecap="round"
        strokeWidth={2.4}
      />
    </G>
  );
}

function alliumReady(p: GlyphPalette): React.JSX.Element {
  return (
    <G>
      <Path
        d="M15.4 36C15 22 13.6 16 12 11"
        fill="none"
        stroke={p.leaf3}
        strokeLinecap="round"
        strokeWidth={2.6}
      />
      <Path d="M20 36V8" stroke={p.leaf2} strokeLinecap="round" strokeWidth={2.8} />
      <Path
        d="M24.6 36C25 22 26.4 16 28 12"
        fill="none"
        stroke={p.leaf1}
        strokeLinecap="round"
        strokeWidth={2.6}
      />
      <Ellipse cx={20} cy={34} fill={p.bulb} rx={4.4} ry={3} />
    </G>
  );
}

/** Broad leaves on a thick stem, with a head forming once it matures. */
function brassicaGrowing(p: GlyphPalette): React.JSX.Element {
  return (
    <G>
      <Path d="M20 36V25" stroke={p.leaf4} strokeLinecap="round" strokeWidth={2.2} />
      <Ellipse
        cx={12.4}
        cy={27.4}
        fill={p.leaf3}
        rx={7}
        ry={4.4}
        transform="rotate(-16 12.4 27.4)"
      />
      <Ellipse
        cx={27.6}
        cy={27.4}
        fill={p.leaf2}
        rx={7}
        ry={4.4}
        transform="rotate(16 27.6 27.4)"
      />
    </G>
  );
}

function brassicaReady(p: GlyphPalette): React.JSX.Element {
  return (
    <G>
      <Path d="M20 36V16" stroke={p.leaf4} strokeLinecap="round" strokeWidth={2.4} />
      <Ellipse cx={9.6} cy={29} fill={p.leaf4} rx={8.6} ry={5} transform="rotate(-18 9.6 29)" />
      <Ellipse cx={30.4} cy={29} fill={p.leaf3} rx={8.6} ry={5} transform="rotate(18 30.4 29)" />
      <Ellipse
        cx={11.4}
        cy={21.4}
        fill={p.leaf3}
        rx={7.4}
        ry={4.4}
        transform="rotate(-22 11.4 21.4)"
      />
      <Ellipse
        cx={28.6}
        cy={21.4}
        fill={p.leaf2}
        rx={7.4}
        ry={4.4}
        transform="rotate(22 28.6 21.4)"
      />
      <Circle cx={20} cy={15.4} fill={p.leaf2} r={6} />
      <Circle cx={20} cy={15.4} fill={p.leaf1} r={3.2} />
    </G>
  );
}

/** A slim stem with an open bloom at the top, which is the part it is grown for. */
function flowerGrowing(p: GlyphPalette): React.JSX.Element {
  return (
    <G>
      <Path d="M20 36V22" stroke={p.leaf3} strokeLinecap="round" strokeWidth={2} />
      <Ellipse cx={14.6} cy={27} fill={p.leaf2} rx={5} ry={3} transform="rotate(-24 14.6 27)" />
      <Ellipse cx={25.4} cy={27} fill={p.leaf1} rx={5} ry={3} transform="rotate(24 25.4 27)" />
      <Circle cx={20} cy={20.4} fill={p.leaf1} r={3} />
    </G>
  );
}

function flowerReady(p: GlyphPalette): React.JSX.Element {
  return (
    <G>
      <Path d="M20 36V16" stroke={p.leaf4} strokeLinecap="round" strokeWidth={2.2} />
      <Ellipse cx={13} cy={28} fill={p.leaf3} rx={6} ry={3.6} transform="rotate(-24 13 28)" />
      <Ellipse cx={27} cy={28} fill={p.leaf2} rx={6} ry={3.6} transform="rotate(24 27 28)" />
      <Circle cx={20} cy={10.4} fill={p.bloom} r={4} />
      <Circle cx={14.4} cy={13.4} fill={p.bloom} r={3.4} />
      <Circle cx={25.6} cy={13.4} fill={p.bloom} r={3.4} />
      <Circle cx={20} cy={16.6} fill={p.bloom} r={3.4} />
      <Circle cx={20} cy={13.4} fill={p.eye} r={2.6} />
    </G>
  );
}

/**
 * A young tree: a bare trunk already, under a canopy too small to fruit.
 *
 * The trunk is drawn before the crop is, which is the difference between a tree
 * and a bush at every stage rather than only at the last one.
 */
function treeGrowing(p: GlyphPalette): React.JSX.Element {
  return (
    <G>
      <Path d="M20 36V25" stroke={p.bark} strokeLinecap="round" strokeWidth={2.6} />
      <Ellipse cx={20} cy={19.6} fill={p.leaf3} rx={9} ry={7.2} />
      <Ellipse cx={16.4} cy={16.4} fill={p.leaf2} rx={5.4} ry={4.4} />
      <Ellipse cx={24} cy={17} fill={p.leaf1} rx={4.8} ry={4} />
    </G>
  );
}

/**
 * A cropping tree: a thick bare trunk, two limbs, a canopy, and fruit under it.
 *
 * A tree is drawn in the same box as a lettuce, so it cannot answer scale with
 * size and answers it with absence instead. The lower quarter of the box holds
 * the trunk and nothing else, because a bush carries foliage to the ground and a
 * tree does not, and that empty band is the whole silhouette. The trunk is the
 * thickest stroke in the set and the one part of any glyph drawn in `bark`, so
 * it reads as wood rather than as a stem even where the canopy is clipped.
 *
 * The harvest hangs in the clear air the trunk leaves, which is the vine's rule
 * applied to a new shape: a crop laid over the canopy would sit on a green off
 * the same ramp as its own skin and read as more leaf.
 *
 * One silhouette for fruit and for nut. An apple and a walnut are a trunk, a
 * canopy and a round crop hanging under it, and at this size there is no honest
 * second shape to draw; what separates them is the record's own harvest colour,
 * which is the same conclusion the vine reached for its three cucurbits.
 *
 * The geometry is transcribed from `g-tree-mature` on the plant glyph card
 * rather than drawn again by eye.
 */
function treeReady(p: GlyphPalette): React.JSX.Element {
  return (
    <G>
      <Path d="M20 36V21.6" stroke={p.bark} strokeLinecap="round" strokeWidth={3.4} />
      <Path
        d="M20 29L14 23.6M20 29l6-5.4"
        fill="none"
        stroke={p.bark}
        strokeLinecap="round"
        strokeWidth={2.2}
      />
      <Ellipse cx={20} cy={17} fill={p.leaf4} rx={12.6} ry={8.6} />
      <Ellipse cx={12.6} cy={13} fill={p.leaf3} rx={7.6} ry={5.6} />
      <Ellipse cx={27.4} cy={13} fill={p.leaf2} rx={7.6} ry={5.6} />
      <Ellipse cx={20} cy={9.2} fill={p.leaf1} rx={6.6} ry={4.8} />
      <Circle cx={12.4} cy={30.2} fill={p.fruit} r={3.4} />
      <Circle cx={27.8} cy={30.8} fill={p.fruit} r={3.2} />
    </G>
  );
}

/** Many seedlings shoulder to shoulder, cut as one, so the drawing is a stand. */
function microGrowing(p: GlyphPalette): React.JSX.Element {
  return (
    <G>
      <Path
        d="M9 36V29M13 36V27.4M17 36V28.6M21 36V27M25 36V28.8M29 36V27.6M33 36V29.2"
        stroke={p.leaf2}
        strokeLinecap="round"
        strokeWidth={2}
      />
    </G>
  );
}

function microReady(p: GlyphPalette): React.JSX.Element {
  return (
    <G>
      <Path
        d="M8 36V22M11.4 36V19M15 36V21M18.6 36V18M22.2 36V20.6M25.8 36V18.6M29.4 36V21.4M33 36V19.6"
        stroke={p.leaf3}
        strokeLinecap="round"
        strokeWidth={2.2}
      />
      <Path
        d="M8 24.6c1.6-1.6 3-1.6 4.6 0M18.6 20.6c1.6-1.6 3-1.6 4.6 0M25.8 21.2c1.6-1.6 3-1.6 4.6 0"
        fill="none"
        stroke={p.leaf1}
        strokeLinecap="round"
        strokeWidth={2}
      />
    </G>
  );
}

/** The two stages each archetype draws for itself. */
const SHAPES: Readonly<
  Record<
    PlantArchetype,
    readonly [(p: GlyphPalette) => React.JSX.Element, (p: GlyphPalette) => React.JSX.Element]
  >
> = {
  rosette: [rosetteGrowing, rosetteReady],
  root: [rootGrowing, rootReady],
  tuber: [tuberGrowing, tuberReady],
  fruiting: [fruitingGrowing, fruitingReady],
  vine: [vineGrowing, vineReady],
  herb: [herbGrowing, herbReady],
  allium: [alliumGrowing, alliumReady],
  brassica: [brassicaGrowing, brassicaReady],
  flower: [flowerGrowing, flowerReady],
  tree: [treeGrowing, treeReady],
  micro: [microGrowing, microReady],
};

/** Every archetype at every stage, drawn once, in one palette. */
function buildSprite(p: GlyphPalette): Readonly<Record<string, React.JSX.Element>> {
  const sheet: Record<string, React.JSX.Element> = {};
  for (const [archetype, [growing, ready]] of Object.entries(SHAPES)) {
    sheet[`${archetype}:sown`] = sown(p);
    sheet[`${archetype}:seedling`] = seedling(p);
    sheet[`${archetype}:growing`] = growing(p);
    sheet[`${archetype}:ready`] = ready(p);
    // Spent is the growing silhouette rather than the ready one: what is left
    // when a plant is finished is the plant, never the crop it carried.
    sheet[`${archetype}:spent`] = growing(p);
  }
  return sheet;
}

/** One sprite sheet per set of colours, so a crop's shapes are built once. */
const SHEETS = new Map<string, Readonly<Record<string, React.JSX.Element>>>();

/** The spent sheet, built once: every crop is drained to the same one colour. */
const SPENT_SHEET = buildSprite(SPENT_PALETTE);

/** What separates one crop's sheet from another's, which is only its two colours. */
function sheetKey(colours: CropColours): string {
  return `${colours.leaf ?? ''}:${colours.cropPart ?? ''}`;
}

/**
 * The sheet a crop's colours draw from, built on first use and kept.
 *
 * @param colours - What the crop record says about how it is coloured.
 * @returns Every archetype at every stage, in that crop's own tones.
 */
function sheetFor(colours: CropColours): Readonly<Record<string, React.JSX.Element>> {
  const key = sheetKey(colours);
  const held = SHEETS.get(key);
  if (held !== undefined) return held;

  const built = buildSprite(glyphPalette(colours));
  SHEETS.set(key, built);
  return built;
}

/**
 * One plant, at a size and a place the scene worked out.
 *
 * Both colours are optional and absence is not a defect. A record that predates
 * the two fields, or a hand-built one in a test, is drawn in the design system's
 * own ramp rather than not drawn at all: see `garden/glyph-palette.ts`.
 *
 * @param props.archetype - Which of the eleven shapes the crop record names.
 * @param props.stage - How far along the planting is.
 * @param props.x - The left edge of the glyph's box, in scene units.
 * @param props.y - The top edge of it.
 * @param props.size - How wide and tall the box is.
 * @param props.leaf - The step of the leaf ramp the crop record names, if it names one.
 * @param props.cropPart - The colour of the part that is harvested, if the record carries one.
 */
export function PlantGlyph({
  archetype,
  stage,
  x,
  y,
  size,
  leaf,
  cropPart,
}: {
  readonly archetype: PlantArchetype;
  readonly stage: GrowthStage;
  readonly x: number;
  readonly y: number;
  readonly size: number;
  readonly leaf?: LeafTone | undefined;
  readonly cropPart?: string | undefined;
}): React.JSX.Element | null {
  const sheet = stage === 'spent' ? SPENT_SHEET : sheetFor({ leaf, cropPart });
  const shape = sheet[`${archetype}:${stage}`];
  if (shape === undefined) return null;
  return <G transform={`translate(${x} ${y}) scale(${size / GLYPH_BOX})`}>{shape}</G>;
}
