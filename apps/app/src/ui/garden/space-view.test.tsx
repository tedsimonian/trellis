import { render, screen } from '@testing-library/react-native';
import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { describe, expect, it, vi } from 'vitest';

import { METRIC } from '../../day/season.test-helper';
import { gardenSpaceOf } from '../../garden/garden.test-helper';
import type { PlantChip } from '../../garden/planting';
import { plotScene } from '../../garden/plot';
import type { SpaceView } from '../../garden/screen';
import { DISPLAY_FONT_FAMILY, ThemeProvider } from '../../theme';
import { styleOf, type Drawn } from '../drawn.test-helper';
import { SpaceViewBody } from './space-view';

/**
 * The opened space, proved to draw the two surfaces the audit found invented.
 *
 * The design system's chip is one shape, shared by 35 of its 36 cards: a filled
 * pill with a glyph and a word, and no outline anywhere on it. On 2026-08-10 the
 * app drew it outlined, and drew a second dashed variant of it for a crop that
 * was still under the ground, which spent the system's one mark for a folded
 * thing on something that is not folded. The panel below it had the opposite
 * problem: the system draws that one dashed, and the app filled it.
 *
 * Both are rules about a border, and a border is only readable off the tree the
 * component produced.
 */

/** The palette the screen is drawn in, swapped per test. */
const palette = vi.hoisted<{ scheme: ColorScheme }>(() => ({ scheme: 'light' }));

/**
 * The theme, fixed rather than resolved.
 *
 * `use-theme` is device storage and the light sensor, and both are proved
 * elsewhere. Replacing it is what lets this file draw the screen in a named
 * palette.
 */
vi.mock('../../use-theme', () => ({
  useTheme: () => ({
    choice: 'system',
    scheme: palette.scheme,
    ready: true,
    setChoice: () => undefined,
  }),
}));

/** Both palettes, because a dashed edge is the weaker of the two marks in the dark one. */
const SCHEMES: readonly ColorScheme[] = ['light', 'dark'];

/** What the panel of folded containers is called here, and what it says under that. */
const QUIET_HEADING = '2 more containers';
const QUIET_SENTENCE = 'The soonest wants something on 20 Aug.';

/**
 * Three chips, one per glyph the system distinguishes.
 *
 * A crop still under the ground, a crop in a bed and a crop in a pot: the same
 * three the plot card draws, and the whole of what `glyphFor` decides between.
 */
const CHIPS: readonly PlantChip[] = [
  { key: 'sown', label: '6 carrots', sown: true, form: 'bed' },
  { key: 'bed', label: '4 lettuce', sown: false, form: 'bed' },
  { key: 'pot', label: '2 tomatoes', sown: false, form: 'pot' },
];

const SPACE = gardenSpaceOf({
  id: 'back-beds',
  name: 'Back beds',
  containers: [{ id: 'bed-one' }, { id: 'bed-two' }],
});

/** One opened space, carrying the two surfaces this file is about and nothing else. */
const VIEW: SpaceView = {
  spaceId: 'back-beds',
  name: 'Back beds',
  meta: '2 containers',
  shortlist: null,
  scene: plotScene({ space: SPACE, plants: new Map(), asking: new Set() }),
  needs: new Map(),
  chips: CHIPS,
  summary: 'Three crops growing.',
  tasks: [],
  quiet: [],
  quietHeading: QUIET_HEADING,
  quietSentence: QUIET_SENTENCE,
  specs: [],
  outstanding: 0,
  empty: false,
};

/**
 * Draws the whole opened space in one palette.
 *
 * @param scheme - The palette to draw it in.
 */
async function drawTheSpace(scheme: ColorScheme): Promise<void> {
  palette.scheme = scheme;
  await render(
    <ThemeProvider>
      <SpaceViewBody
        at={new Date('2027-04-15T09:00:00Z')}
        onMark={() => undefined}
        space={VIEW}
        units={METRIC}
      />
    </ThemeProvider>,
  );
}

/**
 * The pill one chip is drawn as, found from the words on it.
 *
 * @param chip - The chip to find.
 * @returns The element carrying the chip's own style.
 * @throws {Error} When the chip drew a word with nothing around it.
 */
function chipElementOf(chip: PlantChip): Drawn {
  const pill = screen.getByText(chip.label).parent;
  if (pill === null) throw new Error(`The ${chip.label} chip drew no pill around its word.`);
  return pill;
}

/**
 * Every path in one drawing, which is the whole of what a glyph is.
 *
 * @param element - The element to read, and everything under it.
 * @returns The path data, in the order it was drawn.
 */
function pathsUnder(element: Drawn): readonly string[] {
  const here = typeof element.props['d'] === 'string' ? [element.props['d']] : [];
  const below = element.children.flatMap((child) =>
    typeof child === 'string' ? [] : pathsUnder(child),
  );
  return [...here, ...below];
}

/**
 * The glyph one chip carries.
 *
 * @param chip - The chip to read.
 * @returns Its paths, which is what separates one glyph from another.
 * @throws {Error} When the chip carries no glyph, which the system's chip always does.
 */
function glyphOf(chip: PlantChip): readonly string[] {
  const paths = pathsUnder(chipElementOf(chip));
  if (paths.length === 0) throw new Error(`The ${chip.label} chip carries no glyph.`);
  return paths;
}

/**
 * The panel the folded containers sit in.
 *
 * @returns The element carrying the panel's own style.
 * @throws {Error} When the panel's heading is not inside a panel.
 */
function panelElement(): Drawn {
  const panel = screen.getByText(QUIET_HEADING).parent?.parent;
  if (panel === null || panel === undefined) throw new Error('The quiet panel drew no container.');
  return panel;
}

describe.each(SCHEMES)('the opened space as it draws itself in %s', (scheme) => {
  it('draws every chip filled, in the one shape the system gives a chip', async () => {
    await drawTheSpace(scheme);

    for (const chip of CHIPS) {
      const style = styleOf(chipElementOf(chip));

      expect(style).toMatchObject({
        backgroundColor: color('bg.sunken', scheme),
        borderRadius: tokens.radius.pill,
      });
      expect(style['borderWidth']).toBeUndefined();
      expect(style['borderStyle']).toBeUndefined();
    }
  });

  it('separates the three chips by their glyph and not by their outline', async () => {
    // The defect of 2026-08-10 in one assertion. A dashed chip said "still under
    // the ground" with the mark this system reserves for a folded thing, and it
    // said nothing at all about what the plant is standing in. The glyph carries
    // both, so all three chips can stay the same shape.
    await drawTheSpace(scheme);

    const glyphs = CHIPS.map((chip) => JSON.stringify(glyphOf(chip)));

    expect(new Set(glyphs).size).toBe(CHIPS.length);
  });

  it('draws the panel of folded containers dashed, on no surface of its own', async () => {
    await drawTheSpace(scheme);

    const style = styleOf(panelElement());

    expect(style).toMatchObject({
      borderColor: color('border.strong', scheme),
      borderRadius: tokens.radius.md,
      borderStyle: 'dashed',
      borderWidth: tokens.border.hairline,
    });
    expect(style['backgroundColor']).toBeUndefined();
  });
});

describe('the name at the head of an opened space', () => {
  it('takes the step the system gives a screen title, in the bundled serif', async () => {
    await drawTheSpace('light');

    // `displayMedium`, the serif at 25, which is what `garden-scale.html` and
    // `garden-plot.html` both set `.appbar .title` in. A space is a place being
    // described rather than a job being handed over.
    expect(styleOf(screen.getByText(VIEW.name))).toMatchObject({
      fontFamily: DISPLAY_FONT_FAMILY,
      fontSize: tokens.type.scale.displayMedium.size,
      lineHeight: tokens.type.scale.displayMedium.lineHeight,
    });
  });
});
