import { render, screen, userEvent, within } from '@testing-library/react-native';
import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { containerCount, containersNamed, uniformContainerKind } from '@trellis/domain';
import { describe, expect, it, vi } from 'vitest';

import { METRIC } from '../../day/season.test-helper';
import type { QuietContainer } from '../../garden/attention';
import {
  ASKING_TODAY,
  START_PLANNING_AGAIN,
  THIS_SPACE,
  WHAT_IS_GROWING_HERE,
  WHAT_THIS_BED_IS_FOR,
  restingSinceLine,
  spaceAspect,
  spaceMeta,
} from '../../garden/copy';
import { gardenSpaceOf } from '../../garden/garden.test-helper';
import type { PlantGroup } from '../../garden/group';
import { nameRows, type NameTarget } from '../../garden/naming';
import { plotScene } from '../../garden/plot';
import { settingsRowLine } from '../../garden/space-settings';
import type { SpaceView } from '../../garden/screen';
import { ThemeProvider } from '../../theme';
import { drawn, styleOf, type Drawn } from '../drawn.test-helper';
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

/**
 * Which way the space faces, in degrees, and the word the screen puts on the bar.
 *
 * South, which is the bearing `garden-plot.html` draws this exact scene at. The
 * word is typed because the table that spells an exposure is private to
 * `garden/screen.ts`; everything else on the line is read off the module.
 */
const SOUTH = 180;
const OUTDOORS = 'Outdoors';

/** What the panel of folded containers is called here, and what it says under that. */
const QUIET_HEADING = '2 more containers';
const QUIET_SENTENCE = 'The soonest wants something on 20 Aug.';

/**
 * Three groups, one per glyph the system distinguishes.
 *
 * A crop the gardener has chosen and not yet put in, a crop still under the
 * ground, a crop in a bed and a crop in a pot: the three the plot card draws
 * plus the planting site the design system has no glyph for, and the whole of
 * what `GroupGlyph` decides between.
 */
const GROUPS: readonly PlantGroup[] = [
  {
    plantingId: 'planned',
    containerId: 'bed-one',
    cropName: 'Beetroot',
    count: 1,
    label: 'Beetroot to plant',
    state: 'planned',
    form: 'bed',
    mark: 'site',
  },
  {
    plantingId: 'sown',
    containerId: 'bed-one',
    cropName: 'Carrot',
    count: 6,
    label: '6 carrots',
    state: 'sown',
    form: 'bed',
    mark: 'seed',
  },
  {
    plantingId: 'bed',
    containerId: 'bed-one',
    cropName: 'Lettuce',
    count: 4,
    label: '4 lettuce',
    state: 'growing',
    form: 'bed',
    mark: 'container',
  },
  {
    plantingId: 'pot',
    containerId: 'bed-two',
    cropName: 'Tomato',
    count: 2,
    label: '2 tomatoes',
    state: 'growing',
    form: 'pot',
    mark: 'container',
  },
];

const SPACE = gardenSpaceOf({
  id: 'back-beds',
  name: 'Back beds',
  aspect: SOUTH,
  containers: [{ id: 'bed-one' }, { id: 'bed-two' }],
});

/**
 * What is in the space, named by the function that names it on every surface.
 *
 * Read off the module rather than typed, because this is the fact the app bar
 * dropped on 20 August 2026 and the body took on: a test that typed the words
 * would still pass on a screen drawing a different count from the one the
 * decision half worked out.
 */
const CONTAINERS = containersNamed(uniformContainerKind(SPACE.containers), containerCount(SPACE));

/** The line the app bar over this body draws, written the way the screen writes it. */
const META = spaceMeta(OUTDOORS, spaceAspect(SPACE.aspect_degrees), SPACE.sun_hours_estimate);

/** One opened space, carrying the two surfaces this file is about and nothing else. */
const VIEW: SpaceView = {
  settings: settingsRowLine(),
  folded: false,
  foldedHeading: null,
  foldedSentence: null,
  crowded: [],
  crowdedHeading: null,
  crowdedSentence: null,
  resting: null,
  spaceId: 'back-beds',
  name: 'Back beds',
  meta: META,
  containers: CONTAINERS,
  shortlist: null,
  askingCount: null,
  scene: plotScene({ space: SPACE, plants: new Map(), asking: new Set() }),
  needs: new Map(),
  groups: GROUPS,
  tasks: [],
  quiet: [],
  quietHeading: QUIET_HEADING,
  quietSentence: QUIET_SENTENCE,
  // Nothing here is waiting on a sowing: every plant in this fixture is already in.
  waiting: [],
  specs: [],
  outstanding: 0,
  empty: false,
  purpose: null,
  names: nameRows(SPACE),
};

/** What the heading over a shortlisted drawing counts, on the surface below. */
const ASKING_COUNT = '2 of 14';

/** Two containers the drawing stopped drawing, each with a shape of its own. */
const QUIET: readonly QuietContainer[] = [
  {
    containerId: 'bed-one',
    label: 'Bed one, onions',
    kind: 'raised_bed',
    next: 'Next 20 Apr',
    nextDate: '2027-04-20',
    scene: plotScene({
      space: gardenSpaceOf({ id: 'back-beds', name: 'Back beds', containers: [{ id: 'bed-one' }] }),
      plants: new Map(),
      asking: new Set(),
    }),
  },
  {
    containerId: 'bed-two',
    label: 'Bed two, asparagus',
    kind: 'raised_bed',
    next: 'Next 27 Apr',
    nextDate: '2027-04-27',
    scene: plotScene({
      space: gardenSpaceOf({ id: 'back-beds', name: 'Back beds', containers: [{ id: 'bed-two' }] }),
      plants: new Map(),
      asking: new Set(),
    }),
  },
];

/** What the panel a shortlisted space folds its chips into is called here. */
const FOLDED_HEADING = WHAT_IS_GROWING_HERE;

/**
 * The same space at the rung where the drawing has become a shortlist.
 *
 * It carries every group and folds them, which is `screen.ts`'s decision and is
 * held from both sides in `screen.test.ts`. The chip row was dropped outright on
 * this rung between 18 and 25 August 2026, which took the only way there is to
 * reach a group with it. Built the way the screen builds one, so a view of a
 * shape the product cannot produce is never drawn here.
 */
const SHORTLISTED: SpaceView = {
  ...VIEW,
  folded: true,
  foldedHeading: FOLDED_HEADING,
  foldedSentence: 'Four plants in two containers.',
  shortlist: '14 containers · 2 asking',
  askingCount: ASKING_COUNT,
  quiet: QUIET,
};

/**
 * Draws the whole opened space in one palette.
 *
 * @param scheme - The palette to draw it in.
 */
async function drawTheSpace(
  scheme: ColorScheme,
  space: SpaceView = VIEW,
  onOpenGroup: ((plantingId: string) => void) | null = null,
  onOpenName: ((target: NameTarget) => void) | null = null,
  onOpenSettings: (() => void) | null = null,
  onStartAgain: (() => void) | null = null,
): Promise<void> {
  palette.scheme = scheme;
  await render(
    <ThemeProvider>
      <SpaceViewBody
        at={new Date('2027-04-15T09:00:00Z')}
        onMark={() => undefined}
        onOpenGroup={onOpenGroup}
        onOpenName={onOpenName}
        onOpenSettings={onOpenSettings}
        onStartAgain={onStartAgain}
        space={space}
        units={METRIC}
      />
    </ThemeProvider>,
  );
}

/**
 * The first shape of one kind anywhere under an element.
 *
 * @param root - The element to search under.
 * @param type - The shape to look for.
 * @returns True where the drawing holds one.
 */
function holdsShape(root: Drawn, type: string): boolean {
  return root.children.some(
    (child) => typeof child !== 'string' && (child.type === type || holdsShape(child, type)),
  );
}

/**
 * The pill one chip is drawn as, found from the words on it.
 *
 * @param chip - The chip to find.
 * @returns The element carrying the chip's own style.
 * @throws {Error} When the chip drew a word with nothing around it.
 */
function chipElementOf(group: PlantGroup): Drawn {
  const pill = screen.getByText(group.label).parent;
  if (pill === null) throw new Error(`The ${group.label} chip drew no pill around its word.`);
  return pill;
}

/**
 * Every path in one drawing, which is the whole of what a glyph is.
 *
 * @param element - The element to read, and everything under it.
 * @returns The path data, in the order it was drawn.
 */
function shapeOf(element: Drawn): readonly string[] {
  const props: Record<string, unknown> = element.props;
  if (typeof props['d'] === 'string') return [props['d']];
  if (typeof props['width'] !== 'number') return [];
  const box = `${String(props['width'])} ${String(props['height'])}`;
  return [`rect ${box} ${String(props['strokeDasharray'])}`];
}

/**
 * Every shape in one drawing, which is the whole of what a glyph is.
 *
 * A path states itself as its own data and a rectangle as its box and its dash:
 * the planting site is a rectangle rather than a path, and reading only paths
 * would have found its chip empty and called two different chips one drawing.
 *
 * @param element - The element to read, and everything under it.
 * @returns The geometry, in the order it was drawn.
 */
function shapesUnder(element: Drawn): readonly string[] {
  const below = element.children.flatMap((child) =>
    typeof child === 'string' ? [] : shapesUnder(child),
  );
  return [...shapeOf(element), ...below];
}

/**
 * The glyph one chip carries.
 *
 * @param group - The chip to read.
 * @returns Its shapes, which is what separates one glyph from another.
 * @throws {Error} When the chip carries no glyph, which the system's chip always does.
 */
function glyphOf(group: PlantGroup): readonly string[] {
  const shapes = shapesUnder(chipElementOf(group));
  if (shapes.length === 0) throw new Error(`The ${group.label} chip carries no glyph.`);
  return shapes;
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

/**
 * What a screen reader hears on one row of the block, which is how it is found.
 *
 * The row joins its label and its caption, so naming one by its label alone
 * would find nothing.
 *
 * @param label - What the row is called.
 * @returns The name to press by.
 * @throws {Error} When the block draws no row with that label.
 */
function rowNamed(label: string): string {
  const row = VIEW.names.find((held) => held.label === label);
  if (row === undefined) throw new Error(`The block draws no row called ${label}.`);
  return `${row.label}, ${row.caption}`;
}

describe.each(SCHEMES)('the opened space as it draws itself in %s', (scheme) => {
  it('draws every chip filled, in the one shape the system gives a chip', async () => {
    await drawTheSpace(scheme);

    for (const group of GROUPS) {
      const style = styleOf(chipElementOf(group));

      expect(style).toMatchObject({
        backgroundColor: color('bg.sunken', scheme),
        borderRadius: tokens.radius.pill,
      });
      expect(style['borderWidth']).toBeUndefined();
      expect(style['borderStyle']).toBeUndefined();
    }
  });

  it('separates every chip by its glyph and not by its outline', async () => {
    // The defect of 2026-08-10 in one assertion. A dashed chip said "still under
    // the ground" with the mark this system reserves for a folded thing, and it
    // said nothing at all about what the plant is standing in. The glyph carries
    // both, so all four chips can stay the same shape.
    //
    // The fourth is the crop the gardener has chosen and not yet put in, and it
    // is here for the same reason: a gardener has to be able to tell at a glance
    // which of their crops are in the ground, and a chip that borrowed the seed
    // would say seed is in soil nobody has touched.
    await drawTheSpace(scheme);

    const glyphs = GROUPS.map((group) => JSON.stringify(glyphOf(group)));

    expect(new Set(glyphs).size).toBe(GROUPS.length);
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

describe('the space whose drawing has become a shortlist', () => {
  it('says so over the picture, and says how much of the space it is', async () => {
    // Without this the picture claims to be the whole space, which is the one
    // thing this rung of the ladder must not do. `garden-scale.html` draws it as
    // a group heading with the figure hard against the right edge.
    await drawTheSpace('light', SHORTLISTED);

    expect(screen.getByText(ASKING_TODAY)).toBeTruthy();
    expect(screen.getByText(ASKING_COUNT)).toBeTruthy();
  });

  it('draws no such heading where the picture holds the whole space', async () => {
    await drawTheSpace('light');

    expect(screen.queryByText(ASKING_TODAY)).toBeNull();
  });

  it('folds the roll call away rather than dropping it, and opens it on a press', async () => {
    // The whole of the fix of 25 August 2026. Shut, the row costs one line,
    // which is what the captain's decision of 18 August asked for; open, every
    // group is a chip and every chip opens the counted field, which is what
    // that decision cost until this one. A garden of any size keeps both.
    await drawTheSpace('light', SHORTLISTED);

    for (const group of GROUPS) {
      expect(screen.queryByText(group.label)).toBeNull();
    }

    await userEvent.press(screen.getByRole('button', { name: FOLDED_HEADING }));

    for (const group of GROUPS) {
      expect(screen.getByText(group.label)).toBeTruthy();
    }
  });

  it('opens the counted field from a chip inside that fold', async () => {
    // Reachable means pressed, not present. The counted field is opened from a
    // chip and from nowhere else, so this is the acceptance the ruling of 25
    // August 2026 is held to on a space of thirteen containers and above.
    const opened: string[] = [];
    await drawTheSpace('light', SHORTLISTED, (plantingId) => {
      opened.push(plantingId);
    });
    await userEvent.press(screen.getByRole('button', { name: FOLDED_HEADING }));

    const chip = GROUPS[0];
    if (chip === undefined)
      throw new Error('the shortlisted space states groups, so it states one.');
    await userEvent.press(screen.getByText(chip.label));

    expect(opened).toStrictEqual([chip.plantingId]);
  });

  it('draws each folded container at the head of its own row', async () => {
    await drawTheSpace('light', SHORTLISTED);
    await userEvent.press(screen.getByRole('button', { name: QUIET_HEADING }));

    for (const container of QUIET) {
      const row = drawn(screen.getByText(container.label).parent, `${container.label} row`);
      expect(holdsShape(row, 'Svg')).toBe(true);
    }
  });

  it('folds the panel shut again on a second press', async () => {
    // The heading is a disclosure, so it has to fold both ways. What a screen
    // reader is told about it is read off the same press, because the expanded
    // state is the only thing on the control that says which way it will go.
    await drawTheSpace('light', SHORTLISTED);
    const heading = screen.getByRole('button', { name: QUIET_HEADING });
    const oneQuietContainer = QUIET[0];
    if (oneQuietContainer === undefined) {
      throw new Error('the shortlisted space states quiet containers, so it states one.');
    }

    expect(heading.props['accessibilityState']).toMatchObject({ expanded: false });
    expect(screen.queryByText(oneQuietContainer.label)).toBeNull();

    await userEvent.press(heading);
    expect(heading.props['accessibilityState']).toMatchObject({ expanded: true });
    expect(screen.getByText(oneQuietContainer.label)).toBeTruthy();

    await userEvent.press(heading);
    expect(heading.props['accessibilityState']).toMatchObject({ expanded: false });
    expect(screen.queryByText(oneQuietContainer.label)).toBeNull();
  });
});

describe.each(SCHEMES)('a group chip as the control on its group, in %s', (scheme) => {
  it('is drawn at the label height, and carries no reach, while it opens nothing', async () => {
    // The mark follows the destination rather than the shape, which is the rule
    // the purpose row already keeps: a chip nothing has wired is a statement,
    // and a statement is not a target at all.
    await drawTheSpace(scheme);

    for (const group of GROUPS) {
      const chip = chipElementOf(group);

      expect(styleOf(chip)['minHeight']).toBe(tokens.layout.labelChipHeight);
      expect(chip.props['hitSlop']).toBeUndefined();
    }
  });

  it('reaches the touch floor once it opens the counted field, without drawing to it', async () => {
    // `garden-plot.html` draws one chip under a plot, at
    // `layout.labelChipHeight`, and `foundations-space-shape.html` settles what
    // happens when that becomes a control: "every size in a screen drawing is
    // the drawn size and the target is 48 regardless". So the ink does not
    // move and the finger gets the difference, shared between top and bottom.
    // A chip grown to 48 would be a picture that disagreed with the card over
    // an area with no ink in it.
    await drawTheSpace(scheme, VIEW, () => undefined);

    for (const group of GROUPS) {
      const chip = chipElementOf(group);
      const slop = chip.props['hitSlop'] as { readonly top: number; readonly bottom: number };
      const drawnHeight = Number(styleOf(chip)['minHeight']);

      expect(drawnHeight).toBe(tokens.layout.labelChipHeight);
      expect(drawnHeight).toBeLessThan(tokens.touch.min);
      expect(drawnHeight + slop.top + slop.bottom).toBe(tokens.touch.min);
    }
  });

  it('acts on the group it names, and never on one plant of it', async () => {
    const opened: string[] = [];
    await drawTheSpace(scheme, VIEW, (plantingId) => {
      opened.push(plantingId);
    });

    await userEvent.press(screen.getByText('2 tomatoes'));

    expect(opened).toStrictEqual(['pot']);
  });
});

describe('the naming rows in the block under a space', () => {
  it('opens the thing the row stands for, and never the one under it', async () => {
    // What makes the screen reachable by a person rather than only callable. A
    // space and everything in it are named from one block, so the row has to
    // carry which of them it is about; a row that opened the space would rename
    // the wrong thing from the right screen.
    const opened: NameTarget[] = [];
    await drawTheSpace('light', VIEW, null, (target) => {
      opened.push(target);
    });

    const [space, container] = VIEW.names;
    if (space === undefined || container === undefined) {
      throw new Error('The block drew no row for the space and the thing in it.');
    }
    await userEvent.press(screen.getByRole('button', { name: rowNamed(space.label) }));
    await userEvent.press(screen.getByRole('button', { name: rowNamed(container.label) }));

    expect(opened).toStrictEqual([space.target, container.target]);
  });

  it('draws a row that leads nowhere as the statement it is', async () => {
    // The rule every row on this tab keeps: the chevron follows the handler, so
    // a naming row with nothing behind it is not a control at all.
    await drawTheSpace('light');

    const [space] = VIEW.names;
    if (space === undefined) throw new Error('The block drew no row for the space.');
    expect(screen.getByText(space.label)).toBeTruthy();
    expect(screen.queryByRole('button', { name: rowNamed(space.label) })).toBeNull();
  });
});

/**
 * One row label, safe to put inside an alternation.
 *
 * A space's name and a container's label are the gardener's own words, so a
 * fixture is free to carry a bracket or a full stop and a raw string would then
 * match something else.
 *
 * @param text - The label.
 * @returns The label with every regex character escaped.
 */
function escapeForRegex(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

describe('the order of the block under a space', () => {
  it('runs what the gardener wrote, then what the product worked out', async () => {
    // `garden-space-settings.html` puts "the gardener's own words above the
    // agent's", which is the name and the purpose above the row that states
    // the three facts this bed is planned against. Which city the bed is in
    // and how it goes were both rows here until 24 August 2026 and are on the
    // screen the last row opens now, so this block ends where the card ends
    // it. Nothing else in this file reads position, so a merge that reordered
    // these rows would otherwise pass every test on the block.
    const WITH_PURPOSE: SpaceView = {
      ...VIEW,
      purpose: { label: 'Something to eat', caption: WHAT_THIS_BED_IS_FOR },
    };
    const [firstName] = WITH_PURPOSE.names;
    if (firstName === undefined) throw new Error('The block drew no row for the space.');
    const expected = [firstName.label, 'Something to eat', WITH_PURPOSE.meta];

    await drawTheSpace('light', WITH_PURPOSE, null, null, () => undefined);

    // A regex over exactly those three, because the query answers in the order
    // the tree draws them and that order is the whole subject of this test.
    const anyOfThem = new RegExp(`^(${expected.map(escapeForRegex).join('|')})$`);
    const drawnLabels = screen
      .getAllByText(anyOfThem)
      .map((node) => node.props['children'] as string);

    expect(drawnLabels).toEqual(expected);
  });
});

describe.each(SCHEMES)('what is in the space, in %s', (scheme) => {
  it('is stated in the heading over the rows that name what is in the space', async () => {
    // The fourth fact of the app bar, and where it went on 20 August 2026: four
    // facts beside a 98dp back control wrapped that bar and pushed every row of
    // this screen down a line, so the drawing's own three stayed up there and
    // this one came down here. It has to sit in the heading rather than near it,
    // because a figure adrift from the block it is about is a figure a gardener
    // has to guess the subject of.
    await drawTheSpace(scheme);

    const heading = drawn(screen.getByText(THIS_SPACE).parent, `${THIS_SPACE} heading`);

    expect(within(heading).getByText(VIEW.containers)).toBeTruthy();
  });

  it('is said once on the screen, and never twice', async () => {
    await drawTheSpace(scheme);

    expect(screen.getAllByText(VIEW.containers)).toHaveLength(1);
  });

  it('is drawn as a statement, at the muted step the heading beside it takes', async () => {
    // `garden-scale.html` draws a heading and its count in one row: the word at
    // `labelSmall` and the figure at `counted`, both muted, both hard against
    // their own edge. This is the same shape the shortlist heading above it
    // takes, and one heading written twice reads as one heading only if it is.
    await drawTheSpace(scheme);

    expect(styleOf(screen.getByText(VIEW.containers))).toMatchObject({
      color: color('text.muted', scheme),
      fontSize: tokens.type.scale.counted.size,
    });
  });
});

describe.each(SCHEMES)('the settings row at the bottom of the block, in %s', (scheme) => {
  /** What a screen reader calls the row, which `PickRow` builds out of both lines. */
  const OPENING_THE_SETTINGS = `${META}, ${VIEW.settings.caption}`;

  it('is the last row of the block, under everything the space has just stated', async () => {
    // `garden-space-settings.html` puts it there and says why: the rows above it
    // are the answers the gardener wrote, and this one is what the product
    // worked out of them.
    await drawTheSpace(scheme, VIEW, null, null, () => undefined);

    expect(screen.getByText(VIEW.settings.caption)).toBeTruthy();
  });

  it('is a control that hands the press back, where something is wired behind it', async () => {
    const pressed: number[] = [];
    await drawTheSpace(scheme, VIEW, null, null, () => {
      pressed.push(1);
    });

    await userEvent.setup().press(screen.getByRole('button', { name: OPENING_THE_SETTINGS }));

    expect(pressed).toHaveLength(1);
  });

  it('is a statement where nothing has wired the screen behind it', async () => {
    // The same rule the purpose row and the naming rows keep: the chevron and
    // the press follow the destination, so a row that leads nowhere is a
    // statement in the same box rather than a control that does nothing. It
    // keeps its place instead of vanishing, because a row that vanishes teaches
    // nothing.
    await drawTheSpace(scheme);

    expect(screen.getByText(VIEW.settings.caption)).toBeTruthy();
    expect(screen.queryByRole('button', { name: OPENING_THE_SETTINGS })).toBeNull();
  });
});

describe.each(SCHEMES)('a bed the gardener has rested, in %s', (scheme) => {
  /** The day the bed went to rest, which the band names. */
  const SINCE = '2027-04-02';

  /** The same opened space, at rest. */
  const RESTED: SpaceView = {
    ...VIEW,
    resting: { line: restingSinceLine(SINCE), control: START_PLANNING_AGAIN },
  };

  it('says on a band at the top of it what is happening, and how long it has been', async () => {
    await drawTheSpace(scheme, RESTED);

    expect(screen.getByText(restingSinceLine(SINCE))).toBeTruthy();
  });

  it('draws neither the band nor the control on a bed being tended', async () => {
    await drawTheSpace(scheme);

    expect(screen.queryByText(restingSinceLine(SINCE))).toBeNull();
    expect(screen.queryByText(START_PLANNING_AGAIN)).toBeNull();
  });

  it('stands the way back where the jobs would have been', async () => {
    // `garden-paused-space.html`: the drawing, the chips and the panel are all
    // still drawn, because the bed and everything in it is still there. What is
    // gone is the work, and the control stands in its place.
    await drawTheSpace(scheme, RESTED, null, null, null, () => undefined);

    expect(screen.getByText(START_PLANNING_AGAIN)).toBeTruthy();
    expect(screen.getByText(VIEW.containers)).toBeTruthy();
  });

  it('hands the press back to whatever is wired behind it', async () => {
    const pressed: number[] = [];
    await drawTheSpace(scheme, RESTED, null, null, null, () => {
      pressed.push(1);
    });

    await userEvent.setup().press(screen.getByRole('button', { name: START_PLANNING_AGAIN }));

    expect(pressed).toHaveLength(1);
  });

  it('draws no control at all where nothing is wired behind it', async () => {
    // The same rule the settings row keeps: a control that does nothing is
    // worse than no control, and here the band above it has already said what
    // the state is.
    await drawTheSpace(scheme, RESTED);

    expect(screen.getByText(restingSinceLine(SINCE))).toBeTruthy();
    expect(screen.queryByText(START_PLANNING_AGAIN)).toBeNull();
  });
});
