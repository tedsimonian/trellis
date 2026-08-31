import { render, screen } from '@testing-library/react-native';
import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { defaultUnitPreferences, type UnitPreferences } from '@trellis/domain';
import { describe, expect, it, vi } from 'vitest';

import type { TableFigure } from '../../figures';
import { CROP_CATALOGUE } from '../../generated/crop-catalogue';
import { NO_ANSWERS, type OnboardingAnswers } from '../../onboarding/answers';
import { depthBands, lengthBands } from '../../onboarding/bands';
import { GROWING_AREA, SHADED_FROM, SOIL_DEPTH } from '../../onboarding/copy';
import { readBackFrom } from '../../onboarding/facts';
import { firstCursor } from '../../onboarding/flow';
import { loadSeason } from '../../day/season';
import type { OnboardingHandle } from '../../onboarding/use-onboarding';
import { ThemeProvider } from '../../theme';
import { drawn, styleOf, type Drawn } from '../../ui/drawn.test-helper';
import { ReadBackScreen } from './space';

/**
 * The read-back, held to the two things the card says about its answers.
 *
 * Both were wrong on 19 August 2026 and neither was reachable from a pure
 * module. The answers were flushed to the card's right edge under a comment
 * claiming the card put them there, so the one column every answer stands on
 * did not exist; and every answer was drawn in one weight, because the value
 * was assembled into a single string before it reached a `Text`. The measured
 * figures could not be marked out of the words beside them from inside a string.
 *
 * `read-back.test.ts` proves which runs of an answer are measurements. This is
 * the other half: that the screen draws that claim rather than ignoring it,
 * which is the same shape as the have-or-need mark of 2026-08-10.
 */

/** The palette, fixed rather than read off a sensor and device storage. */
const palette = vi.hoisted<{ scheme: ColorScheme }>(() => ({ scheme: 'light' }));

vi.mock('../../use-theme', () => ({
  useTheme: () => ({
    choice: 'system',
    scheme: palette.scheme,
    ready: true,
    setChoice: () => undefined,
  }),
}));

/** Both palettes, because a mark drawn in ink is a mark that can fail in one of them. */
const SCHEMES: readonly ColorScheme[] = ['light', 'dark'];

const UNITS: UnitPreferences = defaultUnitPreferences('DE');

/**
 * The day the screen is drawn on, pinned.
 *
 * The read-back reads the clock now, because which crops this space would be
 * offered is a fact about the day as well as about the space. Nothing here is a
 * claim about the verdict, so the day only has to hold still; `crops.test.tsx`
 * pins one the same way and for the same reason.
 */
const APRIL: Date = new Date('2027-04-15T12:00:00.000Z');

vi.mock('../../use-clock', () => ({ useClock: () => APRIL }));

/**
 * The seeded cell, which is the place the read-back narrows its offer against.
 *
 * The real derived Minneapolis one rather than a hand-written cell, exactly as
 * `flow.test.ts` takes it: no claim below turns on the climate, and a cell typed
 * in here would be a second thing to keep true.
 */
const FOUND_PLACE = {
  location: {
    latitude: 44.98,
    longitude: -93.27,
    label: 'Minneapolis',
    country: 'US',
    timezone: 'America/Chicago',
    source: 'gps',
  },
  climate: loadSeason().climate,
} as const;

/** The gardener the card itself describes: two raised beds, open on one side. */
const TWO_BEDS: OnboardingAnswers = {
  ...NO_ANSWERS,
  place: FOUND_PLACE,
  exposure: 'outdoor',
  containerKind: 'raised_bed',
  count: 2,
  lengthBandId: lengthBands('metric')[1]?.id ?? '',
  widthBandId: lengthBands('metric')[0]?.id ?? '',
  depthBandId: depthBands('metric')[2]?.id ?? '',
  sunHours: '6h_to_8h',
  beside: 'one_side',
  above: 'open_sky',
};

/**
 * A flow standing on the read-back with those answers.
 *
 * Built rather than driven, for the reason `crops.test.tsx` builds one: what is
 * under test is what the screen draws from a state, and driving it there would
 * pull the device location, the geocoder and the archive into a file that
 * presses none of them.
 *
 * @returns The handle, with every act recorded and none of them pressed here.
 */
function flowOnTheReadBack(): OnboardingHandle {
  return {
    state: {
      kind: 'first-garden',
      cursor: firstCursor('first-garden'),
      answers: TWO_BEDS,
      phase: { kind: 'asking' },
      matches: [],
      town: '',
      plantsOpen: false,
      growingOpen: false,
    },
    catalogue: Object.values(CROP_CATALOGUE),
    room: { containers: null, plantings: null },
    hasWayBack: true,
    back: vi.fn(),
    answer: vi.fn(),
    choose: vi.fn(),
    next: vi.fn(),
    useMyLocation: vi.fn(),
    typeATown: vi.fn(),
    setTown: vi.fn(),
    findTown: vi.fn(),
    takeMatch: vi.fn(),
    toggle: vi.fn(),
    openPlants: vi.fn(),
    openGrowing: vi.fn(),
    nameGrowing: vi.fn(),
    doneGrowing: vi.fn(),
    grow: vi.fn(),
    // Neither screen draws the route question, so it has nothing to ask.
    routeAsked: null,
    routeEndsTheFlow: false,
    chooseRoute: vi.fn(),
    finish: vi.fn(),
  };
}

/**
 * Draws the screen in one palette.
 *
 * @param scheme - The palette to draw it in.
 */
async function drawTheReadBack(scheme: ColorScheme): Promise<void> {
  palette.scheme = scheme;
  await render(
    <ThemeProvider>
      <ReadBackScreen flow={flowOnTheReadBack()} units={UNITS} />
    </ThemeProvider>,
  );
}

/** What the module the screen draws from decided, so nothing here restates it. */
function decided(): readonly TableFigure[] {
  return readBackFrom(TWO_BEDS, UNITS, Object.values(CROP_CATALOGUE), APRIL)?.rows ?? [];
}

/** What the rows are called. */
function rowNames(): readonly string[] {
  return decided().map((row) => row.name);
}

/**
 * The runs of one row's answer that are measurements.
 *
 * Read off the module rather than written out, so a figure stays a figure and
 * never a unit typed into a screen: design system amendment A6, which the lint
 * rules hold every `.tsx` to including this one.
 *
 * @param name - Which row, or every row where none is named.
 * @returns The text of each measured run.
 */
function measurements(name?: string): readonly string[] {
  return decided()
    .filter((row) => name === undefined || row.name === name)
    .flatMap((row) => row.answer.filter((run) => run.measured).map((run) => run.text));
}

/**
 * The name and the answer of one row, as two cells of one row.
 *
 * @param name - What the row is called.
 * @returns Both cells.
 * @throws {Error} When the row is not two cells side by side.
 */
function cellsOf(name: string): { readonly name: Drawn; readonly answer: Drawn } {
  const nameCell = screen.getByText(name);
  const row = nameCell.parent;
  const answer = row?.children[1];
  if (answer === undefined || typeof answer === 'string') {
    throw new Error(`The ${name} row drew no answer beside its name.`);
  }
  return { name: nameCell, answer };
}

describe.each(SCHEMES)('the read-back as it draws itself in %s', (scheme) => {
  it('rules a hairline under every row, which is the whole of the table’s furniture', async () => {
    // The screen drew none at all until 2026-08-22, because it had hand-rolled a
    // second copy of `ui/figures-table.tsx` and lost the furniture doing it.
    // `table.data td` rules under each cell, the card draws all five, and a rule
    // is drawn in ink, so it is a rule that can go missing in one palette alone.
    await drawTheReadBack(scheme);

    const names = rowNames();
    expect(names.length).toBeGreaterThan(0);
    for (const name of names) {
      const row = drawn(cellsOf(name).name.parent, `the ${name} row`);
      expect(styleOf(row)).toMatchObject({
        borderBottomColor: color('border.hairline', scheme),
        borderBottomWidth: tokens.border.hairline,
      });
    }
  });

  it('pads each cell rather than spacing the row, which is what the class states', async () => {
    // `table.data td` is `padding: 8px 12px`, and both steps belong to the cell:
    // `space.xs` above and below, `space.sm` at each end. Half of it drew a card
    // 55dp shorter than the drawing of it, and the block above the rows carried a
    // margin standing in for the padding the row did not have. The 12 was then a
    // `gap` on the row until 24 August 2026, which spends it once across the
    // middle and nought at the two ends, so the figure sat hard against the
    // card's right edge and the hairline started where no cell did.
    await drawTheReadBack(scheme);

    for (const name of rowNames()) {
      const cells = cellsOf(name);
      const row = drawn(cells.name.parent, `the ${name} row`);
      expect(styleOf(row)['paddingVertical']).toBeUndefined();
      expect(styleOf(row)['gap']).toBeUndefined();
      for (const cell of [cells.name, cells.answer]) {
        expect(styleOf(cell)).toMatchObject({
          paddingHorizontal: tokens.space.sm,
          paddingVertical: tokens.space.xs,
        });
      }
    }
  });

  it('gives the name and the answer one share of the row each, so the answers share a column', async () => {
    // `table.data` gives each column a share of the row in proportion to its own
    // widest cell, and on this card those two are near enough equal. Equal
    // shares are what puts every answer's left edge in one place; flushing each
    // one to the card's right edge is what took that column away.
    await drawTheReadBack(scheme);

    for (const name of rowNames()) {
      const cells = cellsOf(name);
      expect(styleOf(cells.name)).toMatchObject({ flexBasis: 0, flexGrow: 1 });
      expect(styleOf(cells.answer)).toMatchObject({ flexBasis: 0, flexGrow: 1 });
    }
  });

  it('leaves no answer flushed to the card’s right edge', async () => {
    await drawTheReadBack(scheme);

    for (const name of rowNames()) {
      expect(styleOf(cellsOf(name).answer)['textAlign']).not.toBe('right');
    }
  });

  it('marks a measurement out of the words beside it', async () => {
    // The card sets `1.5 m`, `1 m` and `25 cm` apart from the words around them.
    // Ink rather than weight, which is how this product already marks a figure
    // in a table: see `ui/figures-table.tsx`.
    await drawTheReadBack(scheme);

    const figures = measurements();
    expect(figures.length).toBeGreaterThan(0);
    for (const figure of figures) {
      expect(styleOf(screen.getByText(figure))).toMatchObject({
        color: color('text.primary', scheme),
      });
    }
  });

  it('leaves an answer that is not a measurement in the weight of the row', async () => {
    // `one side` is an answer and not a figure, so nothing sets it apart. The
    // joiner between two lengths is the same case inside one answer.
    await drawTheReadBack(scheme);

    const [depth] = measurements(SOIL_DEPTH);
    if (depth === undefined) throw new Error('The soil depth row states no measurement.');
    const plain = styleOf(cellsOf(SHADED_FROM).answer);
    expect(measurements(SHADED_FROM)).toEqual([]);
    expect(plain['color']).toBe(color('text.secondary', scheme));
    expect(plain['color']).not.toBe(styleOf(screen.getByText(depth))['color']);
  });

  it('marks the area and leaves the word after it alone', async () => {
    await drawTheReadBack(scheme);

    const [area] = measurements(GROWING_AREA);
    if (area === undefined) throw new Error('The growing area row states no measurement.');
    expect(styleOf(cellsOf(GROWING_AREA).answer)['color']).toBe(color('text.secondary', scheme));
    expect(styleOf(screen.getByText(area))).toMatchObject({
      color: color('text.primary', scheme),
    });
  });

  it('draws both columns at the one step the system gives this table', async () => {
    // `table.data` sets both cells at one size. The answer had been a step above
    // the name, which is a second difference between the two columns that the
    // card does not draw.
    await drawTheReadBack(scheme);

    const cells = cellsOf(SOIL_DEPTH);
    expect(styleOf(cells.answer)['fontSize']).toBe(styleOf(cells.name)['fontSize']);
  });
});
