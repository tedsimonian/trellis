import { render, screen, userEvent } from '@testing-library/react-native';
import { tokens, type ColorScheme } from '@trellis/design-tokens';
import { Text } from 'react-native';
import { describe, expect, it, vi } from 'vitest';

import { loadSeason } from '../day/season';
import { CITY } from '../garden/copy';
import { ThemeProvider } from '../theme';
import { drawn, flatten, styleOf } from '../ui/drawn.test-helper';
import { OnboardingFrame, Question } from '../ui/onboarding';
import { PUSHED_SCREEN_BODY_ID, PushedScreen } from '../ui/pushed-screen';
import { cityOf, type AccountCity } from '../you/city';
import { bedsKeepAndNewBedsUse, keepCity, takeCity, zoneLine } from '../you/copy';
import type { ChangeCityHandle } from '../you/use-change-city';
import { ChangeCityScreen } from './change-city-screen';

/**
 * The give-back the change-city flow ends on, held to `screens-your-city.html`.
 *
 * The card draws the city that was found, what its record says, the sentence
 * that states what taking it would reach, and two controls of different weight.
 * What this file is here for is the pair the card is emphatic about: only one of
 * the two is the change, the other leaves everything as it was, and there is no
 * confirmation after either. No pure module can hold that, because it is a claim
 * about which press does which.
 */

/** The palette the screen is drawn in, swapped per test. */
const palette = vi.hoisted<{ scheme: ColorScheme }>(() => ({ scheme: 'light' }));

/** The theme, fixed rather than resolved, for the reason the city screen's test gives. */
vi.mock('../use-theme', () => ({
  useTheme: () => ({
    choice: 'system',
    scheme: palette.scheme,
    ready: true,
    setChoice: () => undefined,
  }),
}));

/** How many beds the sentence counts. */
const BEDS = 3;

/** The city that stands, which is the one the garden is in. */
function standing(): AccountCity {
  return cityOf(loadSeason(), null);
}

/** The city the finder answered with, whose season is longer than the one that stands. */
function found(): AccountCity {
  const from = standing();
  return {
    location: { ...from.location, label: 'Portland, OR' },
    climate: {
      ...from.climate,
      hardiness_zone: '9a',
      growing_season_days: from.climate.growing_season_days + 40,
    },
    climateWarning: null,
  };
}

/**
 * The flow standing on the give-back, with every handler recorded.
 *
 * The flow itself is a reducer and is proved in `change-city.test.ts`. What is
 * replaced here is the finder behind it, which is the network.
 *
 * @param pressed - Every handler the screen calls, in order.
 * @returns The handle.
 */
function onTheGiveBack(pressed: string[]): ChangeCityHandle {
  return {
    state: { phase: { kind: 'asking' }, town: '', matches: [] },
    step: 'found',
    found: found(),
    useMyLocation: () => undefined,
    typeATown: () => undefined,
    setTown: () => undefined,
    findTown: () => undefined,
    takeMatch: () => undefined,
    back: () => pressed.push('back'),
    keep: () => pressed.push('keep'),
    take: () => pressed.push('take'),
  };
}

/**
 * Draws the give-back.
 *
 * @param scheme - The palette to draw it in.
 * @param pressed - Every handler the screen calls, in order.
 */
async function draw(scheme: ColorScheme, pressed: string[] = []): Promise<void> {
  palette.scheme = scheme;
  await render(
    <ThemeProvider>
      <ChangeCityScreen beds={BEDS} flow={onTheGiveBack(pressed)} standing={standing()} />
    </ThemeProvider>,
  );
}

describe.each(['light', 'dark'] as const)('the give-back, in %s', (scheme) => {
  it('names the city that was found, and what its record says', async () => {
    await draw(scheme);

    expect(screen.getByText(found().location.label)).toBeTruthy();
    expect(screen.getByText(zoneLine(found().climate.hardiness_zone))).toBeTruthy();
  });

  it('says which beds keep the city they have, and which will not', async () => {
    await draw(scheme);

    // The captain's decision of 24 August 2026, said before the press rather
    // than confirmed after it. It is the whole reason the screen needs no
    // confirmation at all.
    expect(
      screen.getByText(
        bedsKeepAndNewBedsUse(BEDS, standing().location.label, found().location.label),
      ),
    ).toBeTruthy();
  });
});

describe('the bar over it', () => {
  it('is titled with the word the row that opened it is named with', async () => {
    await draw('light');

    // The captain's playtest of 11 September 2026 asked for this header to read
    // `City`, and the way it is kept is that there is one word rather than two
    // agreeing: the title is `CITY` from `garden/copy.ts`, which is the same
    // constant the row on the You tab is named from, so renaming the row
    // renames the screen it opens.
    expect(screen.getByText(CITY)).toBeTruthy();
  });
});

describe('what the two controls do', () => {
  it('takes the new city from the filled control, and nothing else', async () => {
    const pressed: string[] = [];
    await draw('light', pressed);

    await userEvent.press(screen.getByRole('button', { name: takeCity(found().location.label) }));

    expect(pressed).toStrictEqual(['take']);
  });

  it('leaves everything exactly as it was from the quiet one', async () => {
    const pressed: string[] = [];
    await draw('light', pressed);

    await userEvent.press(
      screen.getByRole('button', { name: keepCity(standing().location.label) }),
    );

    expect(pressed).toStrictEqual(['keep']);
  });

  it('offers those two and no third, because nothing here is confirmed', async () => {
    await draw('light');

    // The back control in the bar, and the two on the give-back. A screen that
    // asked again after the press would be asking the gardener to answer the
    // sentence they have just read.
    expect(screen.getAllByRole('button')).toHaveLength(3);
  });
});

/**
 * Where this flow's two screens stand under the bar, read off the rendered tree.
 *
 * The captain's playtest of 11 September 2026 reported the question as standing
 * in the wrong place, and the figures it now spends were not chosen here: two
 * frames already state them and already agree with each other, which are
 * `PushedScreen`'s own body and `OnboardingFrame`'s stage. So the claim under
 * test is agreement rather than a pair of numbers, and it is read off the frames
 * themselves: a figure moved in either of them moves this screen's with it, and
 * a screen that hand-rolls its frame is exactly the one that can drift from both
 * at once.
 *
 * It is a drawn test because it is a claim about what this screen came out with.
 * No pure module holds it: the styles are private to the component, and the
 * whole defect was a hand-rolled frame disagreeing with the two published ones.
 */

/** The flow standing on the question rather than on the give-back. */
function onTheQuestion(): ChangeCityHandle {
  return { ...onTheGiveBack([]), step: 'live', found: null };
}

/**
 * The one scroll a screen draws, found by the prop only a scroll carries.
 *
 * `contentContainerStyle` is where a `ScrollView` puts the padding a reader
 * sees, which `drawn.test-helper.ts` says in as many words, and it is the one
 * prop that names the box rather than a colour or a role.
 *
 * @param node - Where to start, which is the rendered root.
 * @returns The flattened content padding.
 * @throws {Error} When the screen drew no scroll at all.
 */
function contentPaddingOf(node: unknown): Record<string, unknown> {
  const found = firstWithContent(node);
  if (found === null) throw new Error('The screen drew no scroll for its content to stand in.');
  return flatten(found);
}

/**
 * The first `contentContainerStyle` in a rendered tree.
 *
 * @param node - A node of the rendered tree.
 * @returns That prop, or null where the subtree has none.
 */
function firstWithContent(node: unknown): unknown {
  if (node === null || typeof node !== 'object') return null;
  const element = node as { props?: Record<string, unknown>; children?: readonly unknown[] };
  const own = element.props?.['contentContainerStyle'];
  if (own !== undefined) return own;
  for (const child of element.children ?? []) {
    const inside = firstWithContent(child);
    if (inside !== null) return inside;
  }
  return null;
}

/**
 * The gap a frame leaves between the bar and the first thing under it.
 *
 * Read rather than named, because the two frames state it two ways: a pushed
 * body sets the top alone and an onboarding stage sets both ends at once. The
 * gardener sees one gap either way, so this is what the comparison is made on.
 *
 * @param style - A flattened content padding.
 * @returns The gap in dp.
 */
function gapUnderTheBar(style: Record<string, unknown>): unknown {
  return style['paddingTop'] ?? style['paddingVertical'];
}

/**
 * What one of the two published frames spends on a body of a given shape.
 *
 * @param listed - True for a body that is a list, false for a centred answer.
 * @returns The flattened content padding of that frame.
 */
async function pushedFrame(listed: boolean): Promise<Record<string, unknown>> {
  palette.scheme = 'light';
  await render(
    <ThemeProvider>
      <PushedScreen backLabel="Back" listed={listed} onBack={() => undefined} title="Add a space">
        <Text>One space is what your plan holds</Text>
      </PushedScreen>
    </ThemeProvider>,
  );
  const body = drawn(screen.getByTestId(PUSHED_SCREEN_BODY_ID), 'pushed body');
  return flatten(body.props['contentContainerStyle']);
}

/**
 * What setting up's own frame spends on the very same question.
 *
 * @returns The flattened content padding of that frame.
 */
async function onboardingFrame(): Promise<Record<string, unknown>> {
  palette.scheme = 'light';
  await render(
    <ThemeProvider>
      <OnboardingFrame count="1 OF 6" onBack={() => undefined} progress={0}>
        <Question title="Where do you live?" />
      </OnboardingFrame>
    </ThemeProvider>,
  );
  return contentPaddingOf(screen.root);
}

describe('where the question stands under the bar', () => {
  it('takes the gutter the two published frames take, rather than a column of its own', async () => {
    const pushed = await pushedFrame(false);
    const onboarding = await onboardingFrame();
    palette.scheme = 'light';
    await render(
      <ThemeProvider>
        <ChangeCityScreen beds={BEDS} flow={onTheQuestion()} standing={standing()} />
      </ThemeProvider>,
    );

    // It stood at `space.xs` until the captain's playtest of 11 September 2026,
    // which is 8 where both frames draw 20, so this case fails on the reading
    // that shipped.
    const question = contentPaddingOf(screen.root);
    expect(question['paddingHorizontal']).toBe(pushed['paddingHorizontal']);
    expect(question['paddingHorizontal']).toBe(onboarding['paddingHorizontal']);
    expect(question['paddingHorizontal']).toBe(tokens.layout.screenGutter);
  });

  it('leaves the gap under the bar those frames leave, rather than none at all', async () => {
    const pushed = await pushedFrame(false);
    const onboarding = await onboardingFrame();
    palette.scheme = 'light';
    await render(
      <ThemeProvider>
        <ChangeCityScreen beds={BEDS} flow={onTheQuestion()} standing={standing()} />
      </ThemeProvider>,
    );

    // `ContentBlock` and `BackBar` add nothing under the bar, so before the
    // playtest this really was nought rather than a gap paid somewhere else.
    const question = contentPaddingOf(screen.root);
    expect(gapUnderTheBar(question)).toBe(gapUnderTheBar(pushed));
    expect(gapUnderTheBar(question)).toBe(gapUnderTheBar(onboarding));
  });

  it('centres the question the way a frame centres an answer', async () => {
    palette.scheme = 'light';
    await render(
      <ThemeProvider>
        <ChangeCityScreen beds={BEDS} flow={onTheQuestion()} standing={standing()} />
      </ThemeProvider>,
    );

    // The half the two figures above are only correct inside: the gutter and the
    // gap are the frame's, and so is what the stage does with the room left.
    const question = contentPaddingOf(screen.root);
    expect(question['justifyContent']).toBe('center');
  });
});

describe('where the give-back stands under the bar', () => {
  it('reaches the same leading edge, in the two steps its own scroll and column take', async () => {
    await draw('light');

    // The scroll sets 12 and the column inside it sets 8, which is the screen
    // gutter reached in two steps. So both screens of one flow stand the same
    // distance from the edge.
    const scroll = contentPaddingOf(screen.root);
    const column = styleOf(
      drawn(screen.getByText(found().location.label).parent, 'give-back column'),
    );
    expect(Number(scroll['paddingHorizontal']) + Number(column['paddingHorizontal'])).toBe(
      tokens.layout.screenGutter,
    );
  });

  it('takes the gap a listed body takes, which is the shorter of the two', async () => {
    const listed = await pushedFrame(true);
    const centred = await pushedFrame(false);
    await draw('light');

    // A list starts at the top and takes less than a centred answer does, which
    // is what both published frames say one line apart. It took `space.xs`
    // until 11 September 2026, so this case fails on the reading that shipped.
    const column = styleOf(
      drawn(screen.getByText(found().location.label).parent, 'give-back column'),
    );
    expect(column['paddingTop']).toBe(gapUnderTheBar(listed));
    expect(column['paddingTop']).not.toBe(gapUnderTheBar(centred));
  });
});
