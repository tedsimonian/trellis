import { render, screen } from '@testing-library/react-native';
import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { describe, expect, it, vi } from 'vitest';

import { dayOfMonth } from '../day/calendar';
import type { DiaryEntry, DiaryFailureEntry } from '../diary/book';
import { CHANGED_LABEL, FIRST_OF_THE_YEAR } from '../diary/copy';
import { DISPLAY_FONT_FAMILY, ThemeProvider } from '../theme';
import {
  DIARY_DATE_MARGIN_WIDTH,
  DIARY_ROW_GAP,
  DiaryEntryRow,
  DiaryFailureRow,
} from './diary-entry';
import { drawn, styleOf, type Drawn } from './drawn.test-helper';

/**
 * The two rows this lane gained, proved against the design system's diary entry
 * card in both palettes.
 *
 * The card names six variants and the app now draws four of them. The weather
 * line and the photo plate are absent on purpose: nothing joins an observation
 * history to this lane, and there is nowhere to keep a photograph, so drawing
 * either would be the interface inventing a fact.
 *
 * What is under test here is the drawing alone. Whether the book ever emits a
 * failure row or ever marks an entry as the year's first is a question about the
 * data, and `diary/book.test.ts` holds that end: both are dormant today and both
 * say in their own words what has to arrive before they are not.
 */

/** The palette every case below is drawn in, and read against. */
const palette = vi.hoisted<{ scheme: ColorScheme }>(() => ({ scheme: 'light' }));

/** The theme, fixed rather than resolved. See `controls.test.tsx`. */
vi.mock('../use-theme', () => ({
  useTheme: () => ({
    choice: 'system',
    scheme: palette.scheme,
    ready: true,
    setChoice: () => undefined,
  }),
}));

/** Both palettes, because a colour is the half of this the light theme cannot prove. */
const SCHEMES: readonly ColorScheme[] = ['light', 'dark'];

/**
 * The step every heading in this lane is set at.
 *
 * The token document's own words for `displaySmall` name the surface: "The
 * diary: its month, its dates, and an entry heading."
 */
const LANE_STEP = tokens.type.scale.displaySmall;

/**
 * How far in from the row's left edge a note starts, in dp.
 *
 * The card's 32dp date margin plus its 16dp gap. Stated here as the figure a
 * reviewer measures off a screenshot, rather than left implied by the two parts.
 */
const NOTE_STARTS_AT = 48;

/**
 * An ordinary record, in the shape the book hands one over in.
 *
 * The design card's own entries, with their depths taken out. A real entry
 * states the figure the work was done to, and it reaches the gardener through
 * the conversion layer rather than as a unit typed into a string; a fixture that
 * typed one would be teaching the wrong lesson to whoever copies it next.
 */
const RECORD: DiaryEntry = {
  id: 'job-radish',
  date: '2026-04-04',
  headline: 'Sowed again, deeper',
  note: '14 radish and 12 lettuce, once the rain had passed.',
  freezing: [],
  place: 'Back beds',
  firstOfYear: false,
};

/** The card's own failure entry, with the rule it changed. */
const FAILURE: DiaryFailureEntry = {
  ...RECORD,
  id: 'job-radish-first',
  date: '2026-04-01',
  headline: 'The first radishes never came up',
  note: 'Sown two days before the rain. It washed to the low end and rotted.',
  changed: 'No sowing within two days of heavy rain.',
};

/** The card's own first-of-the-year entry: true leaves on the tomatoes. */
const FIRST: DiaryEntry = {
  ...RECORD,
  id: 'job-tomato-leaves',
  date: '2026-04-12',
  headline: 'True leaves on the tomatoes',
  note: 'Four weeks and two days from sowing.',
  place: 'Porch step',
  firstOfYear: true,
};

/**
 * Draws one row of the lane.
 *
 * @param scheme - The palette to draw it in.
 * @param entry - The entry, which decides which of the two rows is drawn.
 */
async function draw(scheme: ColorScheme, entry: DiaryEntry | DiaryFailureEntry): Promise<void> {
  palette.scheme = scheme;
  await render(
    <ThemeProvider>
      {'changed' in entry ? <DiaryFailureRow entry={entry} /> : <DiaryEntryRow entry={entry} />}
    </ThemeProvider>,
  );
}

/**
 * The element one piece of text was drawn inside.
 *
 * @param text - The text to find.
 * @param what - What it is, named for the failure message.
 * @returns Its parent.
 */
function parentOf(text: string, what: string): Drawn {
  return drawn(screen.getByText(text).parent, what);
}

describe.each(SCHEMES)('the failure entry, in %s', (scheme) => {
  it('sets its headline in the late ink, at the step every other entry takes', async () => {
    await draw(scheme, FAILURE);
    const headline = styleOf(screen.getByText(FAILURE.headline));

    expect(headline['color']).toBe(color('status.late.ink', scheme));
    // The colour is the whole of the difference. A failure drawn larger would
    // rank the day the radishes did not come up above the day they did.
    expect(headline['fontSize']).toBe(LANE_STEP.size);
    expect(headline['fontFamily']).toBe(DISPLAY_FONT_FAMILY);
  });

  it('quotes the rule that changed off a status rule in the late colour', async () => {
    await draw(scheme, FAILURE);
    const block = styleOf(parentOf(CHANGED_LABEL, 'changed block'));

    expect(block['borderLeftColor']).toBe(color('status.late.line', scheme));
    // The heavy weight, which is the one the system names for a line that
    // carries state. Version 3.0.0 removed the 3dp step the card used to draw
    // and settled that disagreement in favour of 4.
    expect(block['borderLeftWidth']).toBe(tokens.border.heavy);
  });

  it('labels the block in the late ink, above the rule and not beside it', async () => {
    await draw(scheme, FAILURE);
    const label = styleOf(screen.getByText(CHANGED_LABEL));
    const rule = styleOf(screen.getByText(FAILURE.changed));

    expect(label['color']).toBe(color('status.late.ink', scheme));
    expect(label['textTransform']).toBe('uppercase');
    expect(rule['color']).toBe(color('text.secondary', scheme));
  });

  it('keeps the date margin and the place, because it is one lane and not two', async () => {
    await draw(scheme, FAILURE);

    expect(screen.getByText('1')).toBeTruthy();
    expect(screen.getByText('Wed')).toBeTruthy();
    expect(screen.getByText(FAILURE.note)).toBeTruthy();
    expect(screen.getByText(FAILURE.place ?? '')).toBeTruthy();
  });
});

describe.each(SCHEMES)('the first-of-the-year badge, in %s', (scheme) => {
  it('stands over the headline in the growth ink', async () => {
    await draw(scheme, FIRST);
    const label = styleOf(screen.getByText(FIRST_OF_THE_YEAR));

    expect(label['color']).toBe(color('status.growth.ink', scheme));
    expect(label['textTransform']).toBe('uppercase');
    // The headline is untouched: the badge is a mark on an ordinary entry and
    // never a second voice.
    expect(styleOf(screen.getByText(FIRST.headline))['color']).toBe(color('text.primary', scheme));
  });

  it('carries the leaf, stroked in the same ink as the words beside it', async () => {
    await draw(scheme, FIRST);
    const badge = parentOf(FIRST_OF_THE_YEAR, 'first-of-the-year badge');
    const leaf = drawn(badge.children[0], 'leaf glyph');
    const growth = color('status.growth.ink', scheme);

    // The icon scale's floor. The captain's answer of 2026-08-11 is that there
    // is no step below 20 and an inline mark beside text is drawn at 20, which
    // outranks the 13px the card draws.
    expect(leaf.props['width']).toBe(tokens.icon.size.sm);
    expect(leaf.children.map((path): unknown => drawn(path, 'leaf path').props['stroke'])).toEqual([
      growth,
      growth,
    ]);
  });
});

describe('where the lane starts a note', () => {
  it('holds the margin and the gap the card draws, so the note starts 48dp in', async () => {
    await draw('light', RECORD);
    const margin = parentOf(dayOfMonth(RECORD.date), 'date margin');
    const row = drawn(margin.parent, 'entry row');

    // `.diary .dt { flex: 0 0 32px }` and `.diary .de { gap: 16px }` on
    // `timeline-diary-entry.html`. The gap was `space.sm` until 2026-08-12,
    // which started every note in the book 4dp short of that.
    expect(styleOf(margin)['width']).toBe(tokens.space.xl);
    expect(styleOf(row)['gap']).toBe(tokens.space.md);
    expect(DIARY_DATE_MARGIN_WIDTH + DIARY_ROW_GAP).toBe(NOTE_STARTS_AT);
  });
});

describe('what an ordinary record does not draw', () => {
  it('carries no badge and no changed block', async () => {
    await draw('light', RECORD);

    expect(screen.queryByText(FIRST_OF_THE_YEAR)).toBeNull();
    expect(screen.queryByText(CHANGED_LABEL)).toBeNull();
  });
});
