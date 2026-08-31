import { fireEvent, render, screen, userEvent } from '@testing-library/react-native';
import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { READINESS_MARK_VALUES, type ReadinessMark } from '@trellis/domain';
import { StyleSheet, Text } from 'react-native';
import { describe, expect, it, vi } from 'vitest';

import type { CompletionPicker } from '../day/completion';
import { METRIC, taskOf } from '../day/season.test-helper';
import { HIDE_THE_REASON, SHOW_THE_REASON } from '../garden/copy';
import { colourOf, gardenSpaceOf } from '../garden/garden.test-helper';
import { plotScene } from '../garden/plot';
import { settingsRowLine } from '../garden/space-settings';
import type { GardenIndex } from '../garden/rows';
import type { SpaceCard, SpaceView } from '../garden/screen';
import type { ContainerSpec } from '../garden/spec';
import { ThemeProvider } from '../theme';
import { ChoiceButton, CountedLine, OutlineButton, PrimaryButton, QuietButton } from './controls';
import { DayPickerSheet } from './day-picker';
import { styleOf, type Drawn } from './drawn.test-helper';
import { ContainerSpecList } from './garden/container-spec-card';
import { SeasonButton } from './icons';
import { SpaceCarousel } from './garden/space-carousel';
import { SpaceIndex } from './garden/space-index';
import { SpaceViewBody } from './garden/space-view';
import { TaskCard } from './task-card';
import { Pressable } from './pressable';

/**
 * The focus ring, proved to appear when it should and to stay away when it
 * should.
 *
 * The design-system audit of 2026-08-10 found no control in this app carrying
 * any focus treatment and both focus tokens unreferenced, and called it the
 * largest genuinely-missing accessibility item in the codebase. A style that
 * merely exists does not answer it: the question is *when* the ring shows, and
 * getting that wrong in either direction is worse than drawing nothing. A ring
 * on every tap is noise a gardener will hate; a ring that never appears leaves
 * the switch-access user exactly where they started.
 *
 * So the first half of this file is about timing. React Native has no
 * `:focus-visible`, and the answer `ui/pressable` takes is that Android already
 * decides it through touch mode: a tap never moves input focus, so `onFocus` is
 * already the keyboard-and-assistive-technology signal and nothing here has to
 * classify anything. These tests hold that wiring to it, in the only two events
 * a component can see: focus arriving, and a press.
 *
 * The second half is about reach. One shared control is only worth having if
 * every control really is it, so every surface this app draws is mounted and
 * every control on it is focused. What is not mounted here is named at the foot
 * of the file, and `apps/app/pressable-import.test.ts` is the gate that covers
 * it: React Native's own `Pressable` cannot be imported into app source at all.
 */

/** The palette the control is drawn in, swapped per test. */
const palette = vi.hoisted<{ scheme: ColorScheme }>(() => ({ scheme: 'light' }));

/**
 * The theme, fixed rather than resolved.
 *
 * `use-theme` is the platform half, device storage and the light sensor, and
 * both are proved elsewhere. Replacing it is what lets this file draw a control
 * in a palette it names, which is the whole of what it needs from the theme.
 */
vi.mock('../use-theme', () => ({
  useTheme: () => ({
    choice: 'system',
    scheme: palette.scheme,
    ready: true,
    setChoice: () => undefined,
  }),
}));

/** Both palettes, because the ring and its halo swap ends between them. */
const SCHEMES: readonly ColorScheme[] = ['light', 'dark'];

/** What the bare control in the first half of this file says. */
const PROBE_LABEL = 'Done';

/**
 * A style the control asks for itself, and the one it asks for while pressed.
 *
 * Two radii rather than two colours: the point is only that the caller's own
 * style survives the ring being added to it, and a radius is a value the design
 * system carries in both states.
 */
const PROBE = StyleSheet.create({
  control: { borderRadius: tokens.radius.md },
  pressed: { borderRadius: tokens.radius.pill },
});

/** What a test may hand the bare control. */
interface ProbeProps {
  /** Called when the platform gives it focus, where a test is watching for that. */
  readonly onBlur?: () => void;
  /** Called when focus leaves it, likewise. */
  readonly onFocus?: () => void;
  /**
   * Holds the control in the pressed state.
   *
   * React Native's own way of drawing a pressed control without a gesture, and
   * the only way to read the pressed style rather than watch it go past.
   */
  readonly pressed?: boolean;
}

/** One control, drawn with nothing on it but a word, so the ring is all there is to read. */
function ProbeControl({ onBlur, onFocus, pressed = false }: ProbeProps): React.JSX.Element {
  return (
    <Pressable
      accessibilityRole="button"
      onBlur={onBlur}
      onFocus={onFocus}
      style={({ pressed: down }) => [PROBE.control, down && PROBE.pressed]}
      testOnly_pressed={pressed}
    >
      <Text>{PROBE_LABEL}</Text>
    </Pressable>
  );
}

/**
 * Draws the bare control in one palette.
 *
 * @param scheme - The palette to draw it in.
 * @param props - Whatever the test needs the control to be doing.
 */
async function drawTheProbe(scheme: ColorScheme, props: ProbeProps = {}): Promise<void> {
  palette.scheme = scheme;
  await render(
    <ThemeProvider>
      <ProbeControl {...props} />
    </ThemeProvider>,
  );
}

/** The bare control, found the way a screen reader finds it. */
function probeControl(): Drawn {
  return screen.getByRole('button', { name: PROBE_LABEL });
}

/**
 * The ring one control is drawing, or nothing where it is drawing none.
 *
 * Read off the style the renderer resolved rather than off a flag, because the
 * ring is only real if it reached the element.
 *
 * @param control - The control to read.
 * @returns Every part of the treatment, with `null` for each part not drawn.
 */
function drawnRing(control: Drawn): Record<string, unknown> {
  const style = styleOf(control);
  return {
    boxShadow: style['boxShadow'] ?? null,
    outlineColor: style['outlineColor'] ?? null,
    outlineOffset: style['outlineOffset'] ?? null,
    outlineStyle: style['outlineStyle'] ?? null,
    outlineWidth: style['outlineWidth'] ?? null,
  };
}

/** No ring at all, which is what a control drawn with nothing on it reads as. */
const NO_RING = {
  boxShadow: null,
  outlineColor: null,
  outlineOffset: null,
  outlineStyle: null,
  outlineWidth: null,
};

/**
 * The whole treatment, as the design system declares it.
 *
 * `outline: focus.ringWidth solid var(--focus-ring); outline-offset:
 * focus.ringOffset; box-shadow: 0 0 0 focus.haloWidth var(--focus-halo)`,
 * translated. Built from the tokens here rather than copied out of the
 * component, so a value that stopped coming from the design system fails this
 * file.
 *
 * @param scheme - The palette the control is drawn in.
 * @returns Every part of the ring, at the values the card draws.
 */
function systemRing(scheme: ColorScheme): Record<string, unknown> {
  return {
    boxShadow: [
      {
        blurRadius: 0,
        color: color('focus.halo', scheme),
        offsetX: 0,
        offsetY: 0,
        spreadDistance: tokens.focus.haloWidth,
      },
    ],
    outlineColor: color('focus.ring', scheme),
    outlineOffset: tokens.focus.ringOffset,
    outlineStyle: 'solid',
    outlineWidth: tokens.focus.ringWidth,
  };
}

describe.each(SCHEMES)('the ring in %s, and when it shows', (scheme) => {
  it('draws nothing at all until something takes focus', async () => {
    await drawTheProbe(scheme);

    expect(drawnRing(probeControl())).toStrictEqual(NO_RING);
  });

  it('draws the whole treatment the moment the platform gives a control focus', async () => {
    await drawTheProbe(scheme);

    await fireEvent(probeControl(), 'focus');

    expect(drawnRing(probeControl())).toStrictEqual(systemRing(scheme));
  });

  it('takes it away again when focus leaves', async () => {
    await drawTheProbe(scheme);
    await fireEvent(probeControl(), 'focus');

    await fireEvent(probeControl(), 'blur');

    expect(drawnRing(probeControl())).toStrictEqual(NO_RING);
  });

  it('stays away for a whole tap, which is what focus-visible means', async () => {
    // Android decides this rather than this app: a `Pressable` is `focusable`
    // and never `focusableInTouchMode`, so a touch cannot move input focus and
    // no focus event arrives. A tap that raised a ring here would be a ring on
    // every tap on the device. This is a real gesture, down through up.
    await drawTheProbe(scheme);

    await userEvent.press(probeControl());

    expect(drawnRing(probeControl())).toStrictEqual(NO_RING);
  });

  it('stays away while a control is being held down', async () => {
    // The middle of the same gesture, which is the moment a naive answer would
    // draw one: the pressed style is on and the ring still is not.
    await drawTheProbe(scheme, { pressed: true });

    expect(styleOf(probeControl())['borderRadius']).toBe(tokens.radius.pill);
    expect(drawnRing(probeControl())).toStrictEqual(NO_RING);
  });

  it('keeps the ring on a focused control that is then held down', async () => {
    // The other direction of the same rule. A keyboard user presses the control
    // they navigated to, and the ring must not blink off underneath them.
    await drawTheProbe(scheme, { pressed: true });

    await fireEvent(probeControl(), 'focus');

    expect(styleOf(probeControl())['borderRadius']).toBe(tokens.radius.pill);
    expect(drawnRing(probeControl())).toStrictEqual(systemRing(scheme));
  });

  it('keeps the style the control asked for once the ring is added to it', async () => {
    await drawTheProbe(scheme);
    expect(styleOf(probeControl())['borderRadius']).toBe(tokens.radius.md);

    await fireEvent(probeControl(), 'focus');

    expect(styleOf(probeControl())['borderRadius']).toBe(tokens.radius.md);
  });

  it('still tells a control that asked when its own focus came and went', async () => {
    const onFocus = vi.fn();
    const onBlur = vi.fn();
    await drawTheProbe(scheme, { onBlur, onFocus });

    await fireEvent(probeControl(), 'focus');
    await fireEvent(probeControl(), 'blur');

    expect(onFocus).toHaveBeenCalledTimes(1);
    expect(onBlur).toHaveBeenCalledTimes(1);
  });
});

/* ---------------------------------------------------------------------- */
/* Every control this app draws                                            */
/* ---------------------------------------------------------------------- */

/** The words on each of the three controls the design system names. */
const PRIMARY_LABEL = 'Done';
const CHOICE_LABEL = 'It stayed dry';
const QUIET_LABEL = 'I did this on a different day';

/**
 * One plant's card, closed, so the mark and the disclosure are both on it.
 *
 * @param mark - Which of the three states the mark is in.
 * @returns The spec the card is drawn from.
 */
function specFor(mark: ReadinessMark): ContainerSpec {
  return {
    plantingId: 'planting-one',
    cropName: 'Carrot',
    archetype: 'root',
    // Read off a curated record rather than typed in, because a colour written
    // here would be a second claim about a plant that already has one.
    ...colourOf('radish'),
    summary: 'A pot.',
    mark,
    reasonLabel: SHOW_THE_REASON,
    blocks: [],
  };
}

/** The card the two spec-card controls are read off, in the state nobody has answered. */
const SPECS: readonly ContainerSpec[] = [specFor('not_said')];

/** How many of those marks are not have it, which is what the foot of the list counts. */
const OUTSTANDING = SPECS.filter((spec) => spec.mark !== 'have_it').length;

/** The day the picker's one row files against, and the words on it. */
const PICKER_ROW_LABEL = 'Yesterday';

const PICKER: CompletionPicker = {
  question: 'Which day did you put the support in?',
  rows: [{ date: '2027-04-14', label: PICKER_ROW_LABEL, detail: '14 Apr' }],
  boundary: 'The list stops at 14 Apr.',
};

/** The one space every garden fixture below is built from. */
const SPACE_NAME = 'Back beds';

const SPACE = gardenSpaceOf({
  id: 'back-beds',
  name: SPACE_NAME,
  containers: [{ id: 'bed-one' }, { id: 'bed-two' }],
});

const SCENE = plotScene({ space: SPACE, plants: new Map(), asking: new Set() });

const CARDS: readonly SpaceCard[] = [
  {
    spaceId: 'back-beds',
    name: SPACE_NAME,
    meta: '4 plants',
    current: true,
    resting: false,
    scene: SCENE,
  },
];

const INDEX: GardenIndex = {
  asking: [
    {
      spaceId: 'back-beds',
      name: SPACE_NAME,
      scene: SCENE,
      meta: '2 containers',
      need: { role: 'late', word: 'Late' },
      next: null,
      nextDate: null,
      resting: false,
    },
  ],
  quiet: [],
  resting: [],
  summary: null,
  spaces: 1,
};

/** What the panel of folded containers on an opened space is called here. */
const QUIET_HEADING = '2 more containers';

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
  name: SPACE_NAME,
  meta: 'Outdoors · south · 6 h sun',
  containers: '2 containers',
  shortlist: null,
  askingCount: null,
  scene: SCENE,
  needs: new Map(),
  groups: [],
  tasks: [],
  quiet: [],
  quietHeading: QUIET_HEADING,
  quietSentence: 'The soonest wants something on 20 Aug.',
  // Nothing here is waiting on a sowing: every plant in this fixture is already in.
  waiting: [],
  specs: [],
  outstanding: 0,
  empty: false,
  purpose: null,
  names: [],
};

/** The instant the opened space is drawn at, which nothing here depends on. */
const AT = new Date('2027-04-15T09:00:00Z');

/**
 * Whether anything under an element is a word.
 *
 * @param element - The element to read, and everything under it.
 * @returns True where any text at all was drawn.
 */
function hasWords(element: Drawn): boolean {
  return element.children.some((child) => typeof child === 'string' || hasWords(child));
}

/**
 * The dimmed surface behind the day picker's sheet.
 *
 * It is the one control in this app that draws no words, because it has none to
 * draw: it is the area around the sheet, and pressing it closes the sheet
 * without a control that competes with the answers.
 *
 * @returns The scrim.
 * @throws {Error} When the sheet drew any number of wordless controls but one,
 *   which would mean this query had started finding something else.
 */
function scrimControl(): Drawn {
  const wordless = screen.getAllByRole('button').filter((control) => !hasWords(control));
  const [scrim] = wordless;
  if (wordless.length !== 1 || scrim === undefined) {
    throw new Error(`The sheet drew ${wordless.length} controls with no words on them, not one.`);
  }
  return scrim;
}

/** The verb the outline control carries in the system's own season screen. */
const OUTLINE_LABEL = 'Add a note about the garden';

/** The count the season holds back, which is what the counted line states. */
const COUNTED_LABEL = '20 more things before September';

/** What a screen reader says in place of the season control's rings. */
const SEASON_LABEL = 'The whole season';

/** One job, for the card that leads to the task detail screen. */
const A_JOB = taskOf({ id: 'ringed-job', from: '2026-08-09', to: '2026-08-16', urgency: 3 });

/** One control the app draws, and the surface it has to be drawn on to exist. */
interface ControlCase {
  /** What the control is, in the words the design system uses for it. */
  readonly what: string;
  /** The surface carrying it. */
  readonly surface: React.JSX.Element;
  /** How to reach the control once that surface is drawn. */
  readonly find: () => Drawn;
  /**
   * How to reach it again once it has been tapped, where the tap changed what
   * it says. Only the disclosure does that, and it is the point of it: its label
   * states what the next press will do rather than carrying a rotating glyph.
   */
  readonly findAfterTap?: () => Drawn;
}

/**
 * Every control a gardener can reach, on the surface that draws it.
 *
 * Walked out of the app rather than guessed at: it is every `Pressable` in
 * `apps/app/src` that can be mounted without a session or a navigator. The four
 * that cannot are named under `pressable-import.test.ts`, which is the gate that
 * covers them.
 */
const CONTROLS: readonly ControlCase[] = [
  {
    what: 'the primary control',
    surface: <PrimaryButton label={PRIMARY_LABEL} onPress={() => undefined} />,
    find: () => screen.getByRole('button', { name: PRIMARY_LABEL }),
  },
  {
    what: 'a choice control',
    surface: <ChoiceButton label={CHOICE_LABEL} onPress={() => undefined} />,
    find: () => screen.getByRole('button', { name: CHOICE_LABEL }),
  },
  {
    what: 'the quiet control',
    surface: <QuietButton label={QUIET_LABEL} onPress={() => undefined} />,
    find: () => screen.getByRole('button', { name: QUIET_LABEL }),
  },
  {
    what: 'the outline control',
    surface: <OutlineButton label={OUTLINE_LABEL} onPress={() => undefined} />,
    find: () => screen.getByRole('button', { name: OUTLINE_LABEL }),
  },
  {
    what: 'the counted line where it leads somewhere',
    surface: <CountedLine label={COUNTED_LABEL} onPress={() => undefined} />,
    find: () => screen.getByRole('button', { name: new RegExp(COUNTED_LABEL, 'u') }),
  },
  {
    what: 'the season control',
    surface: <SeasonButton label={SEASON_LABEL} onPress={() => undefined} />,
    find: () => screen.getByRole('button', { name: SEASON_LABEL }),
  },
  {
    what: 'a task card where it leads somewhere',
    surface: <TaskCard at={AT} onPress={() => undefined} task={A_JOB} units={METRIC} />,
    find: () => screen.getByRole('button', { name: new RegExp(A_JOB.headline, 'u') }),
  },
  {
    what: 'the have-or-need mark',
    surface: <ContainerSpecList onMark={() => undefined} outstanding={OUTSTANDING} specs={SPECS} />,
    find: () => screen.getByRole('checkbox'),
  },
  {
    what: 'the disclosure',
    surface: <ContainerSpecList onMark={() => undefined} outstanding={OUTSTANDING} specs={SPECS} />,
    find: () => screen.getByRole('button', { name: SHOW_THE_REASON }),
    findAfterTap: () => screen.getByRole('button', { name: HIDE_THE_REASON }),
  },
  {
    what: "a day picker's row",
    surface: (
      <DayPickerSheet onDismiss={() => undefined} onPick={() => undefined} picker={PICKER} />
    ),
    find: () => screen.getByRole('button', { name: new RegExp(PICKER_ROW_LABEL, 'u') }),
  },
  {
    what: "the day picker's scrim",
    surface: (
      <DayPickerSheet onDismiss={() => undefined} onPick={() => undefined} picker={PICKER} />
    ),
    find: scrimControl,
  },
  {
    what: 'a space card in the carousel',
    surface: <SpaceCarousel cards={CARDS} onAdd={() => undefined} onOpen={() => undefined} />,
    find: () => screen.getByRole('button', { name: new RegExp(SPACE_NAME, 'u') }),
  },
  {
    what: 'a space row in the garden index',
    surface: (
      <SpaceIndex
        index={INDEX}
        onAdd={() => undefined}
        onFind={() => undefined}
        onOpen={() => undefined}
        plantings={4}
        search={null}
      />
    ),
    find: () => screen.getByRole('button', { name: new RegExp(SPACE_NAME, 'u') }),
  },
  {
    what: "an opened space's folded panel",
    surface: <SpaceViewBody at={AT} onMark={() => undefined} space={VIEW} units={METRIC} />,
    find: () => screen.getByRole('button', { name: QUIET_HEADING }),
  },
];

describe.each(SCHEMES)('every control this app draws, in %s', (scheme) => {
  it.each(CONTROLS)('gives $what the ring when it is focused', async ({ surface, find }) => {
    palette.scheme = scheme;
    await render(<ThemeProvider>{surface}</ThemeProvider>);
    expect(drawnRing(find())).toStrictEqual(NO_RING);

    await fireEvent(find(), 'focus');

    expect(drawnRing(find())).toStrictEqual(systemRing(scheme));
  });

  it.each(CONTROLS)('leaves $what alone for a tap', async ({ surface, find, findAfterTap }) => {
    palette.scheme = scheme;
    await render(<ThemeProvider>{surface}</ThemeProvider>);

    await userEvent.press(find());

    expect(drawnRing((findAfterTap ?? find)())).toStrictEqual(NO_RING);
  });
});

describe('the mark, whichever state it is in', () => {
  it.each(READINESS_MARK_VALUES)('takes the ring on %s as well', async (mark) => {
    // The mark is the one control that draws three different things, and the
    // ring is drawn on the target rather than on the shape inside it, so no
    // state may lose it.
    palette.scheme = 'light';
    await render(
      <ThemeProvider>
        <ContainerSpecList onMark={() => undefined} outstanding={1} specs={[specFor(mark)]} />
      </ThemeProvider>,
    );

    await fireEvent(screen.getByRole('checkbox'), 'focus');

    expect(drawnRing(screen.getByRole('checkbox'))).toStrictEqual(systemRing('light'));
  });
});
