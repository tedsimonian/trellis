import { render, screen, userEvent } from '@testing-library/react-native';
import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { describe, expect, it, vi } from 'vitest';

import type { Need } from '../../garden/attention';
import {
  ADD_A_CONTAINER,
  ADD_A_PLANT,
  LETS_GO_TO_SETUP,
  NOTHING_PLANTED,
  SEE_HOW_THIS_PLANT_IS_DOING,
  START_PLANNING_AGAIN,
  STILL_TO_SET_UP,
  WHAT_IS_GROWING_HERE,
  plantCountLabel,
  restingSinceLine,
  spaceAspect,
  spaceMeta,
} from '../../garden/copy';
import { gardenSpaceOf } from '../../garden/garden.test-helper';
import { spaceNameRow } from '../../garden/naming';
import type { PlantRow, SpaceView } from '../../garden/screen';
import { setupCall } from '../../garden/setup';
import { ThemeProvider } from '../../theme';
import { drawn, holdDown, styleOf, type Drawn } from '../drawn.test-helper';
import { SpaceViewBody } from './space-view';

/**
 * The opened space, proved to be a list a gardener can act on.
 *
 * The screen was a drawing of the bed, a row of chips under it, the jobs under
 * those, two folded panels of containers and a card per plant until 3 September
 * 2026, and this file read the borders off the chips and the panels. The
 * captain's playtest of that day refused the lot: "very hard to read and very
 * hard to navigate", the drawings "take up too much space and do not match our
 * current design system", and "we just have too much information shown at once".
 *
 * What is left is words, so what this file reads is reach rather than borders.
 * Every claim here is one only the tree can answer: which cards a press really
 * opens, that a card nothing is wired behind is not a control at all, and that
 * the one setup control stays one control however much is outstanding.
 *
 * **The block at the foot went on 11 September 2026**, on the captain's playtest
 * of the opened space, and the claims this file made about its rows went with
 * it: every answer the gardener wrote is behind the gear in the bar now and the
 * name is behind the pencil beside the title, so both doors are
 * `screens/garden-screen.tsx`'s to prove. What arrived in their place is the
 * card, which is what each row under `what is growing here` became on the same
 * day, so the badge beside a name, the line saying where the plant stands and
 * the mark that says a card is a way through are all read here.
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

/** Both palettes, because every ink and every step is a claim in each of them. */
const SCHEMES: readonly ColorScheme[] = ['light', 'dark'];

/**
 * Which way the space faces, in degrees, and the word the screen puts on the bar.
 *
 * South, which is the bearing `garden-plot.html` draws this exact bed at. The
 * word is typed because the table that spells an exposure is private to
 * `garden/screen.ts`; everything else on the line is read off the module.
 */
const SOUTH = 180;
const OUTDOORS = 'Outdoors';

/** What the one row that is asking says on the right of itself. */
const LATE: Need = { role: 'late', word: 'Late' };

/** Which thing in the bed a plant stands in, which the card says under its name. */
const FIRST_BED = 'The first bed';
const THE_POT = 'The pot by the door';

/** How many of each crop is standing, which is the figure the badge states. */
const LETTUCES = 4;
const TOMATOES = 2;

/**
 * A crop the gardener has chosen and not yet put in.
 *
 * It states no figure, which is the split `PlantGroup.shownCount` makes and the
 * reason it makes it: a count of a bed nobody has touched yet is a claim about a
 * garden, so the state travels on the name and the card carries no badge.
 */
const CHOSEN: PlantRow = {
  plantingId: 'planned',
  label: 'Beetroot to plant',
  count: null,
  where: FIRST_BED,
  need: null,
  next: null,
};

/** A crop that is asking for something, which is the pill half of the one slot. */
const LETTUCE: PlantRow = {
  plantingId: 'lettuce',
  label: 'Lettuce',
  count: LETTUCES,
  where: FIRST_BED,
  need: LATE,
  next: null,
};

/** A crop with a date ahead of it, which is the other half of that same slot. */
const TOMATO: PlantRow = {
  plantingId: 'pot',
  label: 'Tomato',
  count: TOMATOES,
  where: THE_POT,
  need: null,
  next: 'Next 20 Apr',
};

/**
 * Every plant in the space, as the list states them.
 *
 * The three shapes a card can take, which between them cover both halves of the
 * card's one trailing slot, the card that carries neither, and both answers to
 * whether a name has a figure beside it.
 */
const PLANTS: readonly PlantRow[] = [CHOSEN, LETTUCE, TOMATO];

const SPACE = gardenSpaceOf({
  id: 'back-beds',
  name: 'Back beds',
  aspect: SOUTH,
  containers: [{ id: 'bed-one' }, { id: 'bed-two' }],
});

/** The line the app bar over this body draws, written the way the screen writes it. */
const META = spaceMeta(OUTDOORS, spaceAspect(SPACE.aspect_degrees), SPACE.sun_hours_estimate);

/** The question the pencil beside the title opens, built by the module that decides it. */
const NAME_ROW = spaceNameRow(SPACE);

/** One opened space, being tended, with nothing outstanding on it. */
const VIEW: SpaceView = {
  spaceId: 'back-beds',
  name: 'Back beds',
  meta: META,
  plants: PLANTS,
  empty: false,
  setup: null,
  nameRow: NAME_ROW,
  resting: null,
};

/** The same space with nothing chosen for it at all. */
const BARE: SpaceView = { ...VIEW, plants: [], empty: true };

/** Everything a screen over this body can wire behind it, all of it optional. */
interface Wiring {
  readonly onOpenPlant?: (plantingId: string) => void;
  readonly onOpenSetup?: () => void;
  readonly onAddPlanting?: () => void;
  readonly onAddContainer?: () => void;
  readonly onStartAgain?: () => void;
}

/**
 * Draws the whole opened space in one palette.
 *
 * @param scheme - The palette to draw it in.
 * @param space - The space to draw, which is the tended one unless a test says
 *        otherwise.
 * @param wiring - What the screen over the body has behind it, which is nothing
 *        at all unless a test wires it: every mark on this screen follows its
 *        own destination, so what is wired is half of what is drawn.
 */
async function drawTheSpace(
  scheme: ColorScheme,
  space: SpaceView = VIEW,
  wiring: Wiring = {},
): Promise<void> {
  palette.scheme = scheme;
  await render(
    <ThemeProvider>
      <SpaceViewBody space={space} {...wiring} />
    </ThemeProvider>,
  );
}

/**
 * One label, safe to put inside an alternation.
 *
 * A space's name and a plant's own row are the gardener's own words by way of
 * the curated catalogue, so a fixture is free to carry a bracket or a full stop
 * and a raw string would then match something else.
 *
 * @param text - The label.
 * @returns The label with every regex character escaped.
 */
function escapeForRegex(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * The order a run of lines was really drawn in.
 *
 * The query answers in the order the tree draws them, so a regex over exactly
 * the lines a test is about is how position is read at all.
 *
 * @param lines - The lines to look for.
 * @returns Those of them the screen drew, in the order it drew them.
 */
function drawnOrderOf(lines: readonly string[]): readonly string[] {
  const anyOfThem = new RegExp(`^(${lines.map(escapeForRegex).join('|')})$`, 'u');
  return screen.getAllByText(anyOfThem).map((node) => node.props['children'] as string);
}

/**
 * How many drawn marks stand inside something.
 *
 * Lifted from `ui/pick-row.test.tsx`, which counts the same mark for the same
 * reason: the chevron is one `Svg`, and counting it is the only way to tell a
 * card that says it is a way through from one that merely is one. Nothing else
 * this body draws on a bed being tended is an `Svg`, so a count over the whole
 * tree is a count of the chevrons on it.
 *
 * @param root - The element to look inside.
 * @returns How many marks it drew.
 */
function marksUnder(root: Drawn): number {
  let found = 0;
  for (const child of root.children) {
    if (typeof child === 'string') continue;
    found += child.type === 'Svg' ? 1 : marksUnder(child);
  }
  return found;
}

/**
 * Anything at all that carries a name of its own.
 *
 * The badge is the one thing a plant card names: the crop and the line under it
 * are read as the words they are, and a card with nothing wired behind it is not
 * a control, so it has no name either. So a card that names nothing is a card
 * with no badge on it.
 */
const ANYTHING_NAMED = /./u;

describe('the list of what is growing here', () => {
  it('draws one card per plant, in the order the gardener planted them', async () => {
    // Every plant and never a shortlist, because a plant is what a tap acts on
    // and a cap leaves one unreachable while its neighbour is reached. The chips
    // this replaced said the same thing in a shape that wrapped over five rows
    // on a full bed, and the drawing above them said it a third time.
    await drawTheSpace('light');

    expect(screen.getByText(WHAT_IS_GROWING_HERE)).toBeTruthy();
    expect(drawnOrderOf(PLANTS.map((plant) => plant.label))).toEqual(
      PLANTS.map((plant) => plant.label),
    );
  });

  it('says on each card which thing in the bed the plant stands in', async () => {
    // The basic information the captain asked a card to carry on 11 September
    // 2026, and the fact a gardener reading a bed of four containers needs.
    // `containerNameUnder` is the one place it is decided, so what is read here
    // is that the card draws what that module wrote, once per plant.
    await drawTheSpace('light');

    expect(screen.getByText(THE_POT)).toBeTruthy();
    expect(screen.getAllByText(FIRST_BED)).toHaveLength(
      PLANTS.filter((plant) => plant.where === FIRST_BED).length,
    );
  });

  it('opens the plant a card names, and never the bed it stands in', async () => {
    const opened: string[] = [];
    await drawTheSpace('light', VIEW, {
      onOpenPlant: (plantingId) => {
        opened.push(plantingId);
      },
    });

    await userEvent.press(screen.getByText(TOMATO.label));

    expect(opened).toStrictEqual([TOMATO.plantingId]);
  });

  it('marks a card as a way through, and says where it goes', async () => {
    // The captain's own reading of the rows this replaced: "show that the card
    // is clickable, because currently it is hard to tell that if it is a CTA or
    // just text on the screen with the current UI and UX". So the card carries
    // the one mark this product draws for a press that leads somewhere, which is
    // `PickRow`'s chevron, and it says in words where that is, because a mark is
    // not a word.
    await drawTheSpace('light', VIEW, { onOpenPlant: () => undefined });

    const card = screen.getByRole('button', {
      name: new RegExp(escapeForRegex(TOMATO.label), 'u'),
    });

    expect(marksUnder(drawn(screen.root, 'drawn tree'))).toBe(PLANTS.length);
    expect(card.props['accessibilityHint']).toBe(SEE_HOW_THIS_PLANT_IS_DOING);
  });

  it('draws a card that leads nowhere as the statement it is, mark and all', async () => {
    // The rule every card and every row on this tab keeps: the mark follows the
    // handler, so a card with nothing wired behind it is not a control and
    // carries nothing promising it is one.
    await drawTheSpace('light');

    expect(screen.getByText(TOMATO.label)).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
    expect(marksUnder(drawn(screen.root, 'drawn tree'))).toBe(0);
  });

  it('says the position instead where the gardener has chosen nothing', async () => {
    // `empty` is nothing chosen and never nothing growing: a bed whose crops are
    // all chosen and none of them in the ground is a bed the gardener has filled
    // in, and this fixture is the other one.
    await drawTheSpace('light', BARE);

    expect(screen.getByText(NOTHING_PLANTED)).toBeTruthy();
    expect(screen.queryByText(WHAT_IS_GROWING_HERE)).toBeNull();
  });
});

describe('the one control that leads to setting the space up', () => {
  /** How many plants are outstanding on the space this file draws with one. */
  const A_FEW = 3;

  /** Enough of them that a list would be most of a screen. */
  const A_BEDFUL = 12;

  /** The same space with some of its plants still to be set up. */
  function withSetup(outstanding: number): SpaceView {
    return { ...VIEW, setup: setupCall(outstanding) };
  }

  it('stays one control however much of the bed is outstanding', async () => {
    // The captain's own words of 3 September 2026: "just have simple CTA's that
    // will say let's go to setup instead of showing a huge list of things that
    // they need to do". A card per outstanding plant is what this replaced, so
    // the claim is that the screen does not grow a control as the work does.
    await drawTheSpace('light', withSetup(A_FEW), { onOpenSetup: () => undefined });
    expect(screen.getAllByRole('button')).toHaveLength(1);
    expect(screen.getByText(LETS_GO_TO_SETUP)).toBeTruthy();

    await screen.unmount();

    await drawTheSpace('light', withSetup(A_BEDFUL), { onOpenSetup: () => undefined });
    expect(screen.getAllByRole('button')).toHaveLength(1);
  });

  it('says on a line under the control that setting up is not finished', async () => {
    // The line says setting up is unfinished rather than what is left of it,
    // because naming each thing is the screen behind the control. It goes under
    // rather than over: a failure's reason stands above the control that retries
    // it, and nothing here has gone wrong.
    await drawTheSpace('light', withSetup(A_FEW), { onOpenSetup: () => undefined });

    expect(drawnOrderOf([LETS_GO_TO_SETUP, STILL_TO_SET_UP])).toEqual([
      LETS_GO_TO_SETUP,
      STILL_TO_SET_UP,
    ]);
  });

  it('hands the press back to whatever is wired behind it', async () => {
    const pressed: number[] = [];
    await drawTheSpace('light', withSetup(A_FEW), {
      onOpenSetup: () => {
        pressed.push(1);
      },
    });

    await userEvent.press(screen.getByRole('button', { name: LETS_GO_TO_SETUP }));

    expect(pressed).toHaveLength(1);
  });

  it('is not drawn at all where the space has nothing outstanding', async () => {
    await drawTheSpace('light', VIEW, { onOpenSetup: () => undefined });

    expect(screen.queryByText(LETS_GO_TO_SETUP)).toBeNull();
  });

  it('is not drawn where nothing has wired the screen behind it', async () => {
    // A control that promises a destination is drawn only where the destination
    // exists, which is the rule every row and every control on this tab keeps.
    await drawTheSpace('light', withSetup(A_FEW));

    expect(screen.queryByText(LETS_GO_TO_SETUP)).toBeNull();
  });
});

describe('the way in to adding a plant', () => {
  it('is drawn on a space holding nothing at all, and hands the press back', async () => {
    // At every plant count, including none. It is the reasoning that draws the
    // add card from one space up: an empty space is a place whose only missing
    // thing is a plant, so a way in that arrived once something was growing
    // would leave that space with nothing to press.
    const pressed: number[] = [];
    await drawTheSpace('light', BARE, {
      onAddPlanting: () => {
        pressed.push(1);
      },
    });

    await userEvent.press(screen.getByRole('button', { name: ADD_A_PLANT }));

    expect(pressed).toHaveLength(1);
  });

  it('is not drawn where nothing has wired the flow behind it', async () => {
    await drawTheSpace('light');

    expect(screen.queryByText(ADD_A_PLANT)).toBeNull();
  });
});

describe('the way in to describing something to plant in', () => {
  it('hands the press back, on a bed that already holds containers', async () => {
    // The captain met this act three presses deep on 11 September 2026, behind a
    // screen nobody looking at a bed would open in order to plant something. It
    // is drawn at every container count, including a bed that has several,
    // because a ceiling is asked at the door of the flow rather than by
    // withholding the door.
    const pressed: number[] = [];
    await drawTheSpace('light', VIEW, {
      onAddContainer: () => {
        pressed.push(1);
      },
    });

    await userEvent.press(screen.getByRole('button', { name: ADD_A_CONTAINER }));

    expect(pressed).toHaveLength(1);
  });

  it('stands under the way in to adding a plant rather than over it', async () => {
    // The plant is what a gardener opened the bed to do, and describing
    // something to plant in is the step they reach for only when the bed has
    // nowhere left to put one. Read off the tree, because the order of two
    // controls is exactly what no pure module can say.
    await drawTheSpace('light', VIEW, {
      onAddPlanting: () => undefined,
      onAddContainer: () => undefined,
    });

    expect(drawnOrderOf([ADD_A_PLANT, ADD_A_CONTAINER])).toEqual([ADD_A_PLANT, ADD_A_CONTAINER]);
  });

  it('is not drawn where nothing has wired the flow behind it', async () => {
    await drawTheSpace('light');

    expect(screen.queryByText(ADD_A_CONTAINER)).toBeNull();
  });
});

describe.each(SCHEMES)('the badge beside a plant name, in %s', (scheme) => {
  /**
   * The badge on the one card this reads, found by what it says out loud.
   *
   * The figure is a digit and several cards can state the same one, so the
   * accessible name is what tells one badge from another and is the thing worth
   * reading anyway: it is the noun the label carried until the count moved off
   * the words.
   *
   * @returns The figure inside the badge.
   */
  function badgeFigure(): Drawn {
    return screen.getByLabelText(plantCountLabel(TOMATOES));
  }

  it('states how many plants are standing, and says so in words to a screen reader', async () => {
    // The captain's own ask of 11 September 2026: "'What is growing here' Have
    // the plant names listed with a badge next to it showing the number of
    // plants." The words are `plantCountLabel`'s, so a badge saying `2` is heard
    // as two plants rather than as a number nobody has given a noun.
    await drawTheSpace(scheme);

    expect(badgeFigure().props['children']).toBe(TOMATOES);
  });

  it('is not drawn at all on a card that states no figure', async () => {
    // The card takes the figure the name already carried rather than counting
    // the bed, so a crop the gardener has only chosen reads `to plant` and has
    // nothing beside it; `PlantGroup.shownCount` is where that null is decided
    // and why. Drawn on a bed holding that one plant, because the absence of a
    // badge is only readable where no other card has one.
    await drawTheSpace(scheme, { ...VIEW, plants: [CHOSEN] });

    expect(screen.getByText(CHOSEN.label)).toBeTruthy();
    expect(screen.queryByLabelText(ANYTHING_NAMED)).toBeNull();
  });

  it('is the chip the design system publishes, filled and inked as that card draws it', async () => {
    // `.chip` whole: `bg.sunken` under `text.secondary` at `radius.pill`, with
    // the figure on the `counted` step that stylesheet's own comment names for
    // it. Nothing was invented for the badge, which is half of what makes the
    // departure the design request stages a small one.
    await drawTheSpace(scheme);

    const figure = badgeFigure();

    expect(styleOf(figure)).toMatchObject({
      color: color('text.secondary', scheme),
      fontSize: tokens.type.scale.counted.size,
    });
    expect(styleOf(drawn(figure.parent, 'badge'))).toMatchObject({
      backgroundColor: color('bg.sunken', scheme),
      borderRadius: tokens.radius.pill,
    });
  });

  it('swaps surfaces with the card under a press rather than dissolving into it', async () => {
    // A card being pressed steps down to `bg.sunken`, which is the badge's own
    // fill, so the pill would disappear at the one moment the gardener is acting
    // on it. The two roles swap instead, which separates by the same amount
    // either way because it is the same pair either way.
    await drawTheSpace(scheme, VIEW, { onOpenPlant: () => undefined });
    const card = (): Drawn =>
      screen.getByRole('button', { name: new RegExp(escapeForRegex(TOMATO.label), 'u') });

    await holdDown(card());

    expect(styleOf(card())['backgroundColor']).toBe(color('bg.sunken', scheme));
    expect(styleOf(drawn(badgeFigure().parent, 'badge'))['backgroundColor']).toBe(
      color('bg.raised', scheme),
    );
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
    // `garden-paused-space.html`: the bed and everything in it is still there,
    // so the list of what is growing here is drawn exactly as it is on any other
    // bed. What is gone is the work, and the control stands in its place.
    await drawTheSpace(scheme, RESTED, { onStartAgain: () => undefined });

    expect(screen.getByText(START_PLANNING_AGAIN)).toBeTruthy();
    expect(screen.getByText(WHAT_IS_GROWING_HERE)).toBeTruthy();
    expect(drawnOrderOf(PLANTS.map((plant) => plant.label))).toHaveLength(PLANTS.length);
  });

  it('hands the press back to whatever is wired behind it', async () => {
    const pressed: number[] = [];
    await drawTheSpace(scheme, RESTED, {
      onStartAgain: () => {
        pressed.push(1);
      },
    });

    await userEvent.press(screen.getByRole('button', { name: START_PLANNING_AGAIN }));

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
