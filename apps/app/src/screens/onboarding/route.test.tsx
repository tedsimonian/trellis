import { render, screen, userEvent } from '@testing-library/react-native';
import { describe, expect, it, vi } from 'vitest';

import { NO_ANSWERS } from '../../onboarding/answers';
import {
  CHANGE_SOMETHING,
  NO_RECORD_FOR_THAT_CROP_HEADING,
  STARTING_ROUTE_LABEL,
  STARTING_ROUTE_MEANING,
  STARTING_ROUTE_REFUSED,
  WHICHEVER_YOU_PICK,
} from '../../onboarding/copy';
import { firstCursor } from '../../onboarding/flow';
import type { RouteAsk } from '../../onboarding/route';
import type { OnboardingHandle } from '../../onboarding/use-onboarding';
import { ThemeProvider } from '../../theme';
import { RouteScreen } from './route';

/**
 * How a crop is started, as it is drawn.
 *
 * The judgement is `onboarding/route.test.ts` and the engine's own
 * `starting.test.ts`; what earns a drawn test here is the one claim no pure
 * module can make, which is that a route on offer and a route the product could
 * not plan are two different things on the screen. The first is a control and
 * the second is a statement, and the design system's own rule is that a control
 * that does nothing is its own defect.
 */

/** The theme, stated rather than resolved, so no sensor and no storage is read. */
vi.mock('../../use-theme', () => ({
  useTheme: () => ({
    choice: 'system',
    scheme: 'light',
    ready: true,
    setChoice: () => undefined,
  }),
}));

/** A question about one crop, built rather than judged, because the drawing is what is under test. */
const ASKED: RouteAsk = {
  slug: 'basil',
  title: 'How should I start the basil?',
  body: 'I would start it in a tray. That gets it going on 22 Mar rather than 3 May.',
  choices: [
    { route: 'under_cover', label: STARTING_ROUTE_LABEL.under_cover },
    { route: 'where_it_grows', label: STARTING_ROUTE_LABEL.where_it_grows },
  ],
  standing: 'under_cover',
  refused: [
    {
      route: 'bought_plants',
      label: STARTING_ROUTE_LABEL.bought_plants,
      meaning: STARTING_ROUTE_MEANING.bought_plants,
      reason: STARTING_ROUTE_REFUSED.no_plants_to_buy,
    },
  ],
  note: WHICHEVER_YOU_PICK,
};

/**
 * A flow standing on a route question, with whatever it is asking.
 *
 * @param asked - The question, or null where the crop has no curated record.
 * @param chooseRoute - What pressing an answer does.
 * @returns The handle, with every other act recorded and none of them pressed.
 */
function flowAsking(asked: RouteAsk | null, chooseRoute = vi.fn()): OnboardingHandle {
  return {
    state: {
      kind: 'first-garden',
      cursor: firstCursor('first-garden'),
      answers: NO_ANSWERS,
      phase: { kind: 'asking' },
      matches: [],
      town: '',
      plantsOpen: false,
      growingOpen: false,
    },
    catalogue: [],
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
    routeAsked: asked,
    routeEndsTheFlow: false,
    chooseRoute,
    finish: vi.fn(),
  };
}

/** Draws the screen for a question. */
async function draw(asked: RouteAsk | null, chooseRoute = vi.fn()): Promise<void> {
  await render(
    <ThemeProvider>
      <RouteScreen flow={flowAsking(asked, chooseRoute)} />
    </ThemeProvider>,
  );
}

describe('the question, drawn', () => {
  it('says what the product would do before it asks anything', async () => {
    await draw(ASKED);

    expect(screen.getByText(ASKED.title)).toBeTruthy();
    expect(screen.getByText(ASKED.body)).toBeTruthy();
  });

  it('marks the recommendation, so the screen states one answer rather than two', async () => {
    await draw(ASKED);

    const marked = screen.getByRole('button', { name: STARTING_ROUTE_LABEL.under_cover });
    expect(marked.props['accessibilityState']).toMatchObject({ selected: true });
    const other = screen.getByRole('button', { name: STARTING_ROUTE_LABEL.where_it_grows });
    expect(other.props['accessibilityState']).toMatchObject({ selected: false });
  });

  it('records the route the gardener pressed, and not the one it recommended', async () => {
    const chooseRoute = vi.fn();
    await draw(ASKED, chooseRoute);

    await userEvent.press(
      screen.getByRole('button', { name: STARTING_ROUTE_LABEL.where_it_grows }),
    );
    expect(chooseRoute).toHaveBeenCalledWith('where_it_grows');
  });

  it('closes with the line that says any of them will be planned for', async () => {
    await draw(ASKED);

    expect(screen.getByText(WHICHEVER_YOU_PICK)).toBeTruthy();
  });
});

describe('a route the product could not plan', () => {
  it('is named and explained, so the gardener knows which of the three is missing', async () => {
    await draw(ASKED);

    expect(screen.getByText(STARTING_ROUTE_LABEL.bought_plants)).toBeTruthy();
    expect(
      screen.getByText(
        `${STARTING_ROUTE_MEANING.bought_plants} ${STARTING_ROUTE_REFUSED.no_plants_to_buy}`,
      ),
    ).toBeTruthy();
  });

  it('is never a control, which colour alone could not have said', async () => {
    await draw(ASKED);

    expect(screen.queryByRole('button', { name: STARTING_ROUTE_LABEL.bought_plants })).toBeNull();
    // And the two on offer really are controls, so the difference is the shape
    // rather than the words.
    expect(screen.getAllByRole('button')).toHaveLength(ASKED.choices.length);
  });
});

describe('a crop no curated record answers to', () => {
  it('draws the ruled card rather than a screen with nothing on it', async () => {
    // The failure this shape exists to prevent: a screen that renders nothing
    // under a working progress bar and a working way forward is how a whole
    // route stayed invisible through nine slices.
    await draw(null);

    expect(screen.getByText(NO_RECORD_FOR_THAT_CROP_HEADING)).toBeTruthy();
    expect(screen.getByRole('button', { name: CHANGE_SOMETHING })).toBeTruthy();
  });
});
