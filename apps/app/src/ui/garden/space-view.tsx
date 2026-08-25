import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import type { ReadinessMark, Task, UnitPreferences } from '@trellis/domain';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { RESTING_BAND } from '../../band';
import type { QuietContainer } from '../../garden/attention';
import {
  ADD_A_PLANT,
  ASKING_TODAY,
  CHANGE_HOW_MANY_THERE_ARE,
  CHANGE_WHAT_THIS_BED_IS_FOR,
  NOTHING_DATED,
  NOTHING_PLANTED,
  NOTHING_PLANTED_SENTENCE,
  THIS_SPACE,
} from '../../garden/copy';
import type { PlantGroup } from '../../garden/group';
import type { NameRow, NameTarget } from '../../garden/naming';
import type { SpaceView } from '../../garden/screen';
import { textStyle, useScheme, useThemed } from '../../theme';
import { Band } from '../band';
import { OutlineButton } from '../controls';
import { LeafIcon, PlantingSiteIcon, PotIcon, SeedIcon } from '../icons';
import { PickRow } from '../pick-row';
import { Pressable } from '../pressable';
import { TaskCard } from '../task-card';
import { ContainerSpecList } from './container-spec-card';
import { PlotSceneView } from './plot-scene';
import { SpaceThumbnail } from './space-thumbnail';
import { PROSE_MEASURE } from '../prose';

/**
 * One space, opened: the place drawn, then everything the picture cannot carry.
 *
 * The order is the design system's own and it is an argument rather than a
 * layout. The drawing comes first because the question this tab answers is what
 * have I got, and a picture answers it in less time than a list. What is growing
 * follows it, one chip per group, and nothing at all where the picture has
 * become a shortlist. The jobs open here come next, drawn with the
 * same card the Tasks screen uses, because two drawings of one job would be two
 * claims about it. What each plant needs to grow in is last, because it is the
 * only part of the screen that is a job rather than a fact.
 *
 * Nothing on this screen opens a per-plant history. The diary is one book for
 * the whole garden and is never filed by plant, so a plant glyph is not a target
 * and tapping one does nothing. What is a target is the group: the captain
 * settled on 9 August 2026 that "the whole tomato group is interactive, and same
 * with other groups", and the chip under the picture is where that lives. It is
 * outside the drawing on purpose, because a shape inside an SVG cannot carry the
 * focus ring and a glyph in a full bed is drawn far under the touch floor.
 */

/**
 * The chip the design system draws, whose remaining numbers sit off the token
 * scale.
 *
 * The shared component stylesheet, identical across the cards, states it as
 * `padding:0 12px; gap:6px; font-size:14px; font-weight:600` with a 16px glyph.
 * Only the padding lands on a step of the spacing scale, so the rest are stated
 * here with the rule they came from, and they belong with the window bar's track
 * height in the set of numbers the system draws and carries no token for.
 *
 * **Its height is the label height whether it is a control or not**, which is
 * what `garden-plot.html` draws under a plot and what `CHIP_REACH` below exists
 * to leave alone. `component-inputs.html` reads like it says otherwise, and the
 * two are reconciled where the reach is defined.
 */
const CHIP_ICON_GAP = 6;
const CHIP_ICON_SIZE = 16;
const CHIP_LABEL_SIZE = 14;
const CHIP_LABEL_WEIGHT = '600' as const;

/**
 * The box the drawing at the head of a quiet container's row sits in.
 *
 * `garden-scale.html` draws `.crow .mini` 34 wide. It is the index thumbnail's
 * own column at two thirds the width, because a row inside a folded panel is
 * shorter than a row on a screen of its own; the width is no step of any scale,
 * in the same way the index thumbnail's is not.
 *
 * The radius is a token, and the same rule names it: `var(--radius-xs)`, one
 * step under the index thumbnail's, which is the rest of the card's own
 * relationship between the two boxes.
 *
 * The height follows the width at `layout.drawnBoxAspect`, which is the one
 * shape every box that holds a drawing takes. The 26 the card drew was that
 * shape guessed by eye, and the system says so by name.
 */
const MINI_WIDTH = 34;
const MINI_HEIGHT = MINI_WIDTH / tokens.layout.drawnBoxAspect;

/**
 * What brings a chip that is a control up to the touch floor, in dp.
 *
 * `foundations-space-shape.html` settles this for the whole product: "48 is the
 * pressable area, not the drawn control", and "every size in a screen drawing is
 * the drawn size and the target is 48 regardless". It names four controls in
 * this app already drawn under the floor and pressed at it, the season ring at
 * 36 among them.
 *
 * So a chip that opens the counted field is drawn at `layout.labelChipHeight`,
 * exactly as `garden-plot.html` draws it, and reaches eight dp past its own ink
 * above and below. Growing the chip instead would have made the picture of a
 * space disagree with the card over a target nobody can see.
 *
 * Top and bottom only. A chip's width is already far past the floor, and reach
 * at the sides would put two chips' targets closer than the eight dp the same
 * card puts between any two independent targets.
 */
const CHIP_REACH = (tokens.touch.min - tokens.layout.labelChipHeight) / 2;

/** That reach, as the prop takes it. Built once, because it never varies. */
const CHIP_HIT_SLOP = { bottom: CHIP_REACH, top: CHIP_REACH } as const;

/**
 * The glyph a chip carries, which is what the design system distinguishes its
 * chips by.
 *
 * A seed for a crop with nothing above ground yet, and otherwise the shape of
 * the thing it is standing in: `garden-plot.html` draws lettuce in the raised
 * beds with the leaf and the two potted tomatoes with the pot. A crop that is
 * not in the ground at all carries neither, because both would claim something
 * is there; it carries the same planting site the picture above it draws, so one
 * mark says one thing on both surfaces. See `planting-site.tsx`.
 *
 * **Which of the three a state takes is decided in `garden/group.ts`**, and this
 * reads the answer off the group. It chose with a run of `if`s on the state
 * until 2026-08-21, so a state added to that module got the container's leaf by
 * falling through rather than by anybody deciding it should.
 *
 * It draws the glyph rather than answering which component draws it, because a
 * component chosen inside a render is a component built inside a render, and its
 * state would be thrown away on every pass.
 *
 * @param props.group - The group the chip states.
 * @param props.ink - The colour to draw it in, which steps when the chip is held.
 */
function GroupGlyph({
  group,
  ink,
}: {
  readonly group: PlantGroup;
  readonly ink: string;
}): React.JSX.Element {
  if (group.mark === 'site') return <PlantingSiteIcon color={ink} size={CHIP_ICON_SIZE} />;
  if (group.mark === 'seed') return <SeedIcon color={ink} size={CHIP_ICON_SIZE} />;
  if (group.form === 'pot') return <PotIcon color={ink} size={CHIP_ICON_SIZE} />;
  return <LeafIcon color={ink} size={CHIP_ICON_SIZE} />;
}

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // The gutter above and below, and nothing down the sides: the drawing reaches
    // further out than the words do, so each child states its own column. See
    // `column` and `scene`.
    body: {
      gap: tokens.space.lg,
      paddingVertical: tokens.layout.screenGutter,
    },
    // Everything that is read rather than looked at sits in the screen's own
    // column.
    column: {
      paddingHorizontal: tokens.layout.screenGutter,
    },
    // The same rhythm the body has between its own children, for the run of them
    // that shares that column.
    stack: {
      gap: tokens.space.lg,
    },
    // A chip: a filled pill with a glyph and a word. Filled and never outlined,
    // because an outline in this system belongs to the choice control, and it
    // never counts anything the gardener could be blamed for. One height whether
    // it is pressed or not, which is `CHIP_REACH`'s own argument.
    chip: {
      alignItems: 'center',
      backgroundColor: color('bg.sunken', scheme),
      borderRadius: tokens.radius.pill,
      flexDirection: 'row',
      gap: CHIP_ICON_GAP,
      minHeight: tokens.layout.labelChipHeight,
      paddingHorizontal: tokens.space.sm,
    },
    chipLabel: {
      color: color('text.secondary', scheme),
      fontSize: CHIP_LABEL_SIZE,
      fontWeight: CHIP_LABEL_WEIGHT,
    },
    // Pressed. The ink steps and the ground stays, which is what the counted
    // line already does for a control the system draws with no fill of its own:
    // a chip already sits on the sunken step, so a second step of the paper ramp
    // would have to go the wrong way up it.
    chipLabelPressed: {
      color: color('text.primary', scheme),
    },
    // The row of them. Eight apart across, which is the system's own gap between
    // two targets, and 24 apart down, because a chip reaches `CHIP_REACH` past
    // its own ink at the top and the bottom: 8 of gap plus two reaches of 8 is
    // exactly `space.lg`, so two wrapped rows still stand 8 apart where it
    // counts, which is under the finger rather than in the picture.
    chips: {
      columnGap: tokens.touch.gap,
      flexDirection: 'row',
      flexWrap: 'wrap',
      rowGap: tokens.space.lg,
    },
    empty: {
      gap: tokens.space['2xs'],
    },
    // The band over a resting bed, and the drawing under it. The band takes the
    // scene's own column rather than the screen's, because it stands over the
    // picture and `garden-paused-space.html` draws the two on one edge. The gap
    // under it is the card's own `margin: 8px 0 12px`, read as the lower half;
    // the upper half is the body's own padding over its first child.
    scene: {
      gap: tokens.space.sm,
    },
    restingBand: {
      paddingHorizontal: tokens.space.sm,
    },
    emptyHeading: {
      ...textStyle('titleMedium'),
      color: color('text.primary', scheme),
    },
    meta: {
      ...textStyle('bodyMedium'),
      color: color('text.muted', scheme),
    },
    // The heading over a drawing that has become a shortlist: a word on the left
    // and the figure it is a shortlist of on the right. Without it the picture
    // claims to be the whole space, which is the one thing this rung of the
    // ladder must not do.
    groupHeading: {
      alignItems: 'baseline',
      flexDirection: 'row',
      gap: tokens.space.xs,
      justifyContent: 'space-between',
    },
    // The figure beside that heading. `counted` and not `label`, because the
    // label step is upper case by definition and this is a number rather than a
    // kicker: `garden-scale.html` draws it in mixed case, on no case transform at
    // all. It is the one step the token document names for a count.
    groupHeadingCount: {
      ...textStyle('counted'),
      color: color('text.muted', scheme),
    },
    // The same step the index's group heading takes, and for the same reason:
    // `garden-scale.html` draws both at 12, which is `labelSmall` and the type
    // floor. One heading written twice reads as one heading only if it is.
    groupHeadingLabel: {
      ...textStyle('labelSmall'),
      color: color('text.muted', scheme),
    },
    // The inset the heading over the naming and purpose rows takes, on top of
    // the row shape every counted heading on this screen shares. The inset is
    // the card's own `margin:0 8px 4px`, which is the xs step at the sides and
    // the 2xs step under it, and it is the same inset the You tab's own group
    // heading takes. Its type is `groupHeadingLabel` and its count is
    // `groupHeadingCount`, because `garden-plot.html` draws this heading at the
    // same 12 over 15 at 0.9 tracking the group heading above it takes, and one
    // heading written twice reads as one heading only if it is.
    purposeHeading: {
      paddingBottom: tokens.space['2xs'],
      paddingHorizontal: tokens.space.xs,
    },
    // The frame around a quiet row's drawing. A hairline, as the index row's is,
    // because the box is small enough that a heavier line would be most of what
    // a gardener saw of it.
    mini: {
      backgroundColor: color('bg.sunken', scheme),
      borderColor: color('border.hairline', scheme),
      borderRadius: tokens.radius.xs,
      borderWidth: tokens.border.hairline,
      overflow: 'hidden',
    },
    // The panel the drawing folded its quiet containers into. Dashed, which is
    // this system's one mark for a thing that is here and folded: the horizon on
    // the season screen and the card that adds a space carry the same outline.
    // A fill would say the panel was a surface of its own.
    panel: {
      borderColor: color('border.strong', scheme),
      borderRadius: tokens.radius.md,
      borderStyle: 'dashed',
      borderWidth: tokens.border.hairline,
      gap: tokens.space.xs,
      padding: tokens.space.md,
    },
    panelHeading: {
      ...textStyle('titleMedium'),
      color: color('text.primary', scheme),
    },
    panelRow: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: tokens.space.sm,
      minHeight: tokens.touch.min,
    },
    // The container's own name takes the rest of the row, so the date stays hard
    // against the right edge whatever the name's length.
    panelRowLabel: {
      ...textStyle('bodyLarge'),
      color: color('text.secondary', scheme),
      flexGrow: 1,
      flexShrink: 1,
    },
    panelToggle: {
      justifyContent: 'center',
      minHeight: tokens.touch.min,
    },
    sentence: {
      ...textStyle('bodyLarge'),
      ...PROSE_MEASURE,
      color: color('text.secondary', scheme),
    },
    // One waiting crop: the name it is called by and the two dates under it.
    waiting: {
      gap: tokens.space.md,
    },
    // The same step `emptyHeading` above takes and stated separately rather than
    // borrowed, because the space this heads is not an empty one and a style
    // named for the other case is how the two start being changed together.
    waitingName: {
      ...textStyle('titleMedium'),
      color: color('text.primary', scheme),
    },
    waitingRow: {
      gap: tokens.space.xs,
    },
    // The same pair the shortlist row already draws, because it is the same
    // statement: the crop at `titleMedium` over the reason at `bodyMedium`, and
    // the reason is prose so it takes the measure every run of prose takes. See
    // `CropPick` in `ui/onboarding.tsx`.
    waitingWhy: {
      ...textStyle('bodyMedium'),
      ...PROSE_MEASURE,
      color: color('text.secondary', scheme),
    },
    tasks: {
      gap: tokens.space.sm,
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/**
 * One group, as the chip that states it and opens the counted field.
 *
 * A statement where nothing has wired the sheet behind it, which is the rule the
 * purpose row keeps and for the same reason: a control that does not behave is
 * worse than a line that simply states the fact. Both are drawn identically,
 * because the system draws one chip under a garden plot and the difference
 * between them is a press rather than a shape: the control answers a finger over
 * a taller area than it paints, it holds the focus ring the statement cannot,
 * and it steps its ink when it is held.
 */
function GroupChip({
  group,
  onOpen,
}: {
  readonly group: PlantGroup;
  readonly onOpen: ((plantingId: string) => void) | null;
}): React.JSX.Element {
  const scheme = useScheme();
  const styles = useThemed(THEMES);

  if (onOpen === null) {
    return (
      <View style={styles.chip}>
        <GroupGlyph group={group} ink={color('text.secondary', scheme)} />
        <Text style={styles.chipLabel}>{group.label}</Text>
      </View>
    );
  }

  return (
    <Pressable
      accessibilityHint={CHANGE_HOW_MANY_THERE_ARE}
      accessibilityRole="button"
      hitSlop={CHIP_HIT_SLOP}
      onPress={() => {
        onOpen(group.plantingId);
      }}
      style={styles.chip}
    >
      {({ pressed }: { readonly pressed: boolean }) => (
        <>
          <GroupGlyph
            group={group}
            ink={color(pressed ? 'text.primary' : 'text.secondary', scheme)}
          />
          <Text style={[styles.chipLabel, pressed && styles.chipLabelPressed]}>{group.label}</Text>
        </>
      )}
    </Pressable>
  );
}

/**
 * What is growing here, one chip per group.
 *
 * Every group and never a shortlist. The chips were capped at two and merged by
 * crop while they were statements; a group is what a tap acts on, so a cap would
 * leave a group with no way to be reached and a merge would leave a control that
 * could not say which sowing it was changing. See `garden/group.ts`.
 *
 * Exported because the flow that adds a plant carries this same row on to its
 * own screen, with no handler behind it: `scenario-add-planting.html` calls it
 * "the same chip row, in the same order, with no count and no reason added to
 * it, because it is evidence rather than a list of choices", and says plainly
 * that it is "Not a new component".
 */
export function GroupsView({
  groups,
  onOpenGroup,
}: {
  readonly groups: readonly PlantGroup[];
  readonly onOpenGroup: ((plantingId: string) => void) | null;
}): React.JSX.Element | null {
  const styles = useThemed(THEMES);
  if (groups.length === 0) return null;
  return (
    <View style={styles.chips}>
      {groups.map((group) => (
        <GroupChip group={group} key={group.plantingId} onOpen={onOpenGroup} />
      ))}
    </View>
  );
}

/**
 * The crops here a sowing window has not opened for yet, one line each.
 *
 * **The other half of what a chip cannot say.** A chosen plant's chip reads
 * `Radish to plant`, which is a promise with no date in it, and PR 246 gave that
 * promise an ending by turning the chip into the plant list's own refusal once
 * the last window shut. This is the beginning: the two days the engine is
 * waiting on, in the sentence the crop shortlist already says them in, so a
 * gardener meets one fact twice rather than two facts.
 *
 * It is a statement and not a control. There is nothing behind a waiting crop to
 * open, so it carries no mark, no rule and no surface of its own, which is the
 * captain's decision of 12 August 2026 about a mark that promises a destination.
 *
 * The pair is the shortlist row's own, without the box and the season bar that
 * make that row a choice. See `CropPick` in `ui/onboarding.tsx`.
 */
function WaitingView({ space }: { readonly space: SpaceView }): React.JSX.Element | null {
  const styles = useThemed(THEMES);
  if (space.waiting.length === 0) return null;
  return (
    <View style={styles.waiting}>
      {space.waiting.map((crop) => (
        <View key={crop.cropSlug} style={styles.waitingRow}>
          <Text style={styles.waitingName}>{crop.cropName}</Text>
          <Text style={styles.waitingWhy}>{crop.sentence}</Text>
        </View>
      ))}
    </View>
  );
}

/**
 * A heading, a sentence and whatever the two of them fold away.
 *
 * Folded and never hidden, which is the whole of what this shape is for: the
 * heading says what is in it and the sentence says why it is worth opening, so
 * a fold is a statement rather than a truncation.
 *
 * One component and three callers, because they are one shape: the containers a
 * shortlisted drawing set aside, the containers the box ran out of room for, and
 * the chips on a space too large to draw the row open. Three copies is how three
 * surfaces come to disagree about the same drawing, which is the argument
 * `ui/purpose-choices.tsx` already makes.
 *
 * @param props.heading - What is in it.
 * @param props.sentence - The line under the heading, drawn open or shut.
 * @param props.children - What opening it shows.
 */
function FoldedPanel({
  heading,
  sentence,
  children,
}: {
  readonly heading: string;
  readonly sentence: string;
  readonly children: React.ReactNode;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const [open, setOpen] = useState(false);

  return (
    <View style={styles.panel}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => {
          setOpen((current) => !current);
        }}
        style={styles.panelToggle}
      >
        <Text style={styles.panelHeading}>{heading}</Text>
      </Pressable>
      <Text style={styles.meta}>{sentence}</Text>
      {open ? children : null}
    </View>
  );
}

/**
 * The containers the drawing is not showing, folded into one panel.
 *
 * The heading says how many there are and the sentence says when the soonest of
 * them will want something, which is what turns a shortlist from a truncation
 * into a statement; opening it lists every one.
 */
function QuietPanel({
  heading,
  sentence,
  containers,
}: {
  readonly heading: string;
  readonly sentence: string;
  readonly containers: readonly QuietContainer[];
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <FoldedPanel heading={heading} sentence={sentence}>
      {containers.map((container) => (
        <View key={container.containerId} style={styles.panelRow}>
          <SpaceThumbnail
            height={MINI_HEIGHT}
            scene={container.scene}
            style={styles.mini}
            width={MINI_WIDTH}
          />
          <Text style={styles.panelRowLabel}>{container.label}</Text>
          <Text style={styles.meta}>{container.next ?? NOTHING_DATED}</Text>
        </View>
      ))}
    </FoldedPanel>
  );
}

/**
 * What a space with nothing in it says, and nothing at all where it holds something.
 *
 * A space with nothing in it says so and never apologises. The space itself is
 * the empty state: it is already the gardener's, already the right shape, and
 * the only thing missing is a plant, which is why there is no illustration of a
 * place drawn above a place.
 *
 * A planted space said `Eleven plants in two containers.` here until 2026-08-14.
 * No card in the bundle draws that line, and the chips above it already state
 * the same two counts, so the captain's decision of that date dropped it and put
 * nothing in its place. See `data/decisions/2026-08-14-space-summary-line.md`.
 */
function HoldingView({ space }: { readonly space: SpaceView }): React.JSX.Element | null {
  const styles = useThemed(THEMES);
  if (!space.empty) return null;
  return (
    <View style={styles.empty}>
      <Text style={styles.emptyHeading}>{NOTHING_PLANTED}</Text>
      <Text style={styles.sentence}>{NOTHING_PLANTED_SENTENCE}</Text>
    </View>
  );
}

/**
 * The one control on a bed at rest, and nothing at all on a bed being tended.
 *
 * It is drawn only where something is wired behind it, which is the rule every
 * other control on this screen keeps: a control that promises a destination is
 * drawn only where the destination exists.
 */
function RestingControl({
  space,
  onStartAgain,
}: {
  readonly space: SpaceView;
  readonly onStartAgain: (() => void) | null;
}): React.JSX.Element | null {
  const resting = space.resting;
  if (resting === null || onStartAgain === null) return null;
  return <OutlineButton label={resting.control} onPress={onStartAgain} />;
}

/**
 * The jobs open in this space, drawn with the card the Tasks screen uses.
 *
 * The same card and never a second drawing of one, because two drawings of one
 * job would be two claims about it. This screen does not pace the work, so it
 * shows every job rather than the day's first four.
 */
function TaskList({
  tasks,
  at,
  units,
}: {
  readonly tasks: readonly Task[];
  readonly at: Date;
  readonly units: UnitPreferences;
}): React.JSX.Element | null {
  const styles = useThemed(THEMES);
  if (tasks.length === 0) return null;
  return (
    <View style={styles.tasks}>
      {tasks.map((task) => (
        <TaskCard at={at} key={task.id} task={task} units={units} />
      ))}
    </View>
  );
}

/**
 * The heading over a drawing that is only what is asking.
 *
 * Drawn nowhere else. A space whose picture holds every container it has needs
 * no heading over it, because there is nothing the picture is leaving out.
 */
function AskingHeading({ count }: { readonly count: string | null }): React.JSX.Element | null {
  const styles = useThemed(THEMES);
  if (count === null) return null;
  return (
    <View style={[styles.column, styles.groupHeading]}>
      <Text style={styles.groupHeadingLabel}>{ASKING_TODAY}</Text>
      <Text style={styles.groupHeadingCount}>{count}</Text>
    </View>
  );
}

/** The panel of quiet containers, where the drawing has become a shortlist. */
function QuietView({ space }: { readonly space: SpaceView }): React.JSX.Element | null {
  if (space.quietHeading === null || space.quietSentence === null) return null;
  return (
    <QuietPanel
      containers={space.quiet}
      heading={space.quietHeading}
      sentence={space.quietSentence}
    />
  );
}

/**
 * The panel of containers the picture ran out of room for.
 *
 * The same panel as the quiet one and never a second drawing of it, because they
 * are the same thing to a gardener: a container the drawing above is not
 * showing, one tap from here. What differs is why, and the two headings say so.
 *
 * Nothing at all on a picture that drew everything, which is every garden until
 * one is big enough for the frame to run out at a readable plant size.
 */
function CrowdedView({ space }: { readonly space: SpaceView }): React.JSX.Element | null {
  if (space.crowdedHeading === null || space.crowdedSentence === null) return null;
  return (
    <QuietPanel
      containers={space.crowded}
      heading={space.crowdedHeading}
      sentence={space.crowdedSentence}
    />
  );
}

/**
 * The chips and the sentences under them, open on most beds and folded on a
 * large one.
 *
 * **Folded, and never dropped.** The row was dropped outright on the shortlist
 * rung until 25 August 2026, on the reading that fifteen chips over five rows is
 * most of a screen of scrolling. That is true of the row drawn open and says
 * nothing about the row drawn shut, and dropping it took the only way there is
 * to reach a group with it: a gardener with thirteen containers could not change
 * how many plants stood in any of them. The captain's ruling of that day is that
 * where a very large garden is genuinely hard to draw, the drawing changes, and
 * nothing becomes unreachable because there is a lot of it.
 *
 * @param props.space - The space being drawn.
 * @param props.onOpenGroup - What tapping a chip does, or null where nothing is
 *        wired behind it.
 */
function RollCall({
  space,
  onOpenGroup,
}: {
  readonly space: SpaceView;
  readonly onOpenGroup: ((plantingId: string) => void) | null;
}): React.JSX.Element | null {
  const inFull = (
    <>
      <GroupsView groups={space.groups} onOpenGroup={onOpenGroup} />
      {/*
        Straight under the chips, because every sentence in it is about a chip in
        the row above: the chip names the crop and says it is still to plant, and
        the line under the row says when. Anything between the two would be an
        answer separated from its question.
      */}
      <WaitingView space={space} />
    </>
  );
  if (!space.folded) return inFull;
  if (space.foldedHeading === null || space.foldedSentence === null) return inFull;
  return (
    <FoldedPanel heading={space.foldedHeading} sentence={space.foldedSentence}>
      {inFull}
    </FoldedPanel>
  );
}

/**
 * The control that adds one plant to this space, or nothing where none is wired.
 *
 * The outlined control, which `component-controls.html` gives one meaning: this
 * is worth doing on its own. Not the primary, because the space screen's subject
 * is the drawing above it and one ink fill here would outrank the job the space
 * is actually asking for; not the quiet control, which means a way out; and not
 * a chevron row, because the block below it holds what the gardener wrote about
 * this bed and an act is not an answer.
 *
 * Drawn at every plant count, including none. It is the same reasoning that
 * draws the add card from one space up: an empty space is a place whose only
 * missing thing is a plant, so a way in that arrived once something was growing
 * would leave that space with nothing to press.
 *
 * @param props.onAddPlanting - What it opens, or null where nothing has wired
 *        the flow behind it.
 */
function AddPlantingControl({
  onAddPlanting,
}: {
  readonly onAddPlanting: (() => void) | null;
}): React.JSX.Element | null {
  if (onAddPlanting === null) return null;
  return <OutlineButton label={ADD_A_PLANT} onPress={onAddPlanting} />;
}

/**
 * Every line on a space the gardener wrote rather than the agent worked out.
 *
 * Last on the screen and under a heading of its own, which is
 * `garden-plot.html`'s own argument for where it goes: "everything above it is
 * what the space is doing and this is the only line on the screen the gardener
 * wrote". On a full space that puts it below the fold, and the card weighs that
 * against the alternative and takes it, because a mark in the app bar would
 * need an icon-only control the controls card permits for back, close and
 * camera and nothing else.
 *
 * The naming card is what made it a block rather than one row, and the order is
 * that card's: what the gardener calls the space, then what they call each thing
 * in it, then what the space is for. The purpose row is the last of them and is
 * unchanged, chevron and all.
 *
 * Every row is the settings row from the You tab unchanged, "because the same
 * shape has to mean the same thing in both places". The heading over them is
 * this tab's own step rather than that tab's: the two headings already on this
 * screen are `labelSmall`, which is what `garden-scale.html` draws a group
 * heading on the garden at.
 *
 * **The heading also states what is in the space**, which is where the fourth
 * fact of the app bar went on 20 August 2026: four facts beside a 98dp back
 * control wrapped the bar and pushed every row of this screen down with them.
 * It is here rather than anywhere else on the screen because the rows under it
 * are what the gardener calls each thing in the space, so the fact and the things
 * it is about are read together. See `garden/copy.ts`.
 *
 * @param props.space - The space, as a value.
 * @param props.onOpenPurpose - What tapping the purpose row does, or null.
 * @param props.onOpenName - What tapping a naming row does, or null.
 * @param props.onOpenSettings - What tapping the last row does, or null. Same
 *        rule again.
 */
function SpaceBlockView({
  space,
  onOpenPurpose,
  onOpenName,
  onOpenSettings,
}: {
  readonly space: SpaceView;
  readonly onOpenPurpose: (() => void) | null;
  readonly onOpenName: ((target: NameTarget) => void) | null;
  readonly onOpenSettings: (() => void) | null;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  // The chevron and the hint both follow the destination rather than the shape,
  // so a row nothing has wired yet is drawn as the statement it is. `PickRow`
  // holds that rule; this is only how a row with no destination says so.
  const changePurpose =
    onOpenPurpose === null ? {} : { hint: CHANGE_WHAT_THIS_BED_IS_FOR, onPress: onOpenPurpose };
  const openSettings =
    onOpenSettings === null ? {} : { hint: space.settings.hint, onPress: onOpenSettings };
  return (
    <View>
      {/*
        The heading states what is in the space, which the app bar carried until
        20 August 2026 and had no room for beside the back control. It is the
        same heading-and-count shape the shortlist heading takes at the top of
        this screen, drawn over the rows naming each thing in the space.
      */}
      <View style={[styles.groupHeading, styles.purposeHeading]}>
        <Text style={styles.groupHeadingLabel}>{THIS_SPACE}</Text>
        <Text style={styles.groupHeadingCount}>{space.containers}</Text>
      </View>
      {space.names.map((row) => (
        <NameRowView key={rowKey(row.target)} onOpenName={onOpenName} row={row} />
      ))}
      {space.purpose === null ? null : (
        <PickRow caption={space.purpose.caption} label={space.purpose.label} {...changePurpose} />
      )}
      {/* Last of the block, which is where `garden-space-settings.html` puts
          it and why: the three rows above are the answers the gardener wrote,
          and this one is what the product worked out. Its heading is the same
          three facts the app bar states, in the same words, because two
          wordings would let the bar and the row disagree about the same bed.
          Which city this bed is in and how it goes were both rows here until
          24 August 2026, and both are on the screen this row opens now, so
          each of the two has one place to be read and one door. */}
      <PickRow caption={space.settings.caption} label={space.meta} {...openSettings} />
    </View>
  );
}

/** What tells one row of the block apart from the next, for React's own list. */
function rowKey(target: NameTarget): string {
  return target.thing === 'space' ? target.spaceId : target.containerId;
}

/**
 * One naming row, drawn exactly as the purpose row under it.
 *
 * The same rule as every other row on this tab: the chevron and the hint follow
 * the handler, so a row that leads nowhere is drawn as the statement it is.
 *
 * @param props.row - What it is called, what that answers, and where it leads.
 * @param props.onOpenName - What tapping it does, or null.
 */
function NameRowView({
  row,
  onOpenName,
}: {
  readonly row: NameRow;
  readonly onOpenName: ((target: NameTarget) => void) | null;
}): React.JSX.Element {
  const open = onOpenName;
  const destination =
    open === null
      ? {}
      : {
          hint: row.hint,
          onPress: () => {
            open(row.target);
          },
        };
  return <PickRow caption={row.caption} label={row.label} {...destination} />;
}

/**
 * Draws one opened space.
 *
 * @param props.space - The space, as a value.
 * @param props.at - The instant every window state on it was derived at.
 * @param props.units - The gardener's two unit settings, which every figure is written in.
 * @param props.onMark - What tapping a have-or-need mark does.
 * @param props.onOpenGroup - What tapping a group's chip does, or null where
 *        nothing has wired the counted field behind it. The chip follows the
 *        handler, so a chip that leads nowhere is drawn as the statement it is.
 * @param props.onOpenPurpose - What tapping the purpose row does, or null where
 *        nothing has wired the screen behind it. The chevron follows the
 *        handler, so a row that leads nowhere is drawn as the statement it is.
 * @param props.onOpenName - What tapping a naming row does, or null. Same rule.
 * @param props.onAddPlanting - What the outlined control under the roll call
 *        does, or null where nothing has wired the flow behind it. Same rule as
 *        the two above: a control that leads nowhere is not drawn at all.
 * @param props.onOpenSettings - What tapping the last row of the block does, or
 *        null. Same rule again.
 * @param props.onStartAgain - What the control on a resting bed does, or null.
 *        Same rule again.
 */
export function SpaceViewBody({
  space,
  at,
  units,
  onMark,
  onOpenGroup = null,
  onOpenPurpose = null,
  onOpenName = null,
  onAddPlanting = null,
  onOpenSettings = null,
  onStartAgain = null,
}: {
  readonly space: SpaceView;
  readonly at: Date;
  readonly units: UnitPreferences;
  readonly onMark: (plantingId: string, current: ReadinessMark) => void;
  readonly onOpenGroup?: ((plantingId: string) => void) | null;
  readonly onOpenPurpose?: (() => void) | null;
  readonly onOpenName?: ((target: NameTarget) => void) | null;
  readonly onAddPlanting?: (() => void) | null;
  readonly onOpenSettings?: (() => void) | null;
  readonly onStartAgain?: (() => void) | null;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const shortlisted = space.askingCount !== null;

  return (
    <View style={styles.body}>
      <AskingHeading count={space.askingCount} />
      <View style={styles.scene}>
        {/*
          The band states it and the control below changes it, which is two jobs
          and two components. It stands over the drawing because it is about the
          whole bed rather than about anything under it.
        */}
        {space.resting === null ? null : (
          <View style={styles.restingBand}>
            <Band hue={RESTING_BAND.hue} mark={RESTING_BAND.mark} sentence={space.resting.line} />
          </View>
        )}
        <PlotSceneView
          label={space.meta}
          needs={space.needs}
          resting={space.resting !== null}
          scene={space.scene}
          width={shortlisted ? 'column' : 'space'}
        />
      </View>
      <View style={[styles.column, styles.stack]}>
        {/*
          The one control on a resting bed, and it stands where the jobs would
          have been. `garden-paused-space.html`: "Under the drawing is where a
          bed says what it is asking of the gardener, and on a resting bed that
          region is empty for exactly one reason. So it holds the one control
          that changes that reason." A resting bed has no jobs, so this and the
          list under it are never both drawn.

          The outlined control and never the filled one: starting again is a way
          back into the product rather than the answer the screen exists to
          collect, and it is not urgent, because a bed the gardener rested is
          resting because they wanted it to.
        */}
        <RestingControl onStartAgain={onStartAgain} space={space} />
        {/*
          The jobs come first, and the chips follow them. `garden-plot.html`
          orders the space plot, caption, space row, card, chips, and the reason
          is the one job the space is asking for: a card pushed under two rows of
          chips is the answer put below the inventory of the question. This
          screen drew the chips first until 2026-08-14.
        */}
        <TaskList at={at} tasks={space.tasks} units={units} />
        <RollCall onOpenGroup={onOpenGroup} space={space} />
        <HoldingView space={space} />
        {/*
          The way in to adding a plant, under the roll call of what is growing
          here "because that roll call is what it adds to". The chips and the
          sentence a bare space draws in their place are the same slot, which is
          why it follows both. `scenario-add-planting.html` also draws it as the
          last thing above `This space`; the two readings differ only on a space
          whose drawing has become a shortlist, and the roll call is the one the
          card argues for.
        */}
        <AddPlantingControl onAddPlanting={onAddPlanting} />
        <QuietView space={space} />
        <CrowdedView space={space} />
        <ContainerSpecList onMark={onMark} outstanding={space.outstanding} specs={space.specs} />
        <SpaceBlockView
          onOpenName={onOpenName}
          onOpenPurpose={onOpenPurpose}
          onOpenSettings={onOpenSettings}
          space={space}
        />
      </View>
    </View>
  );
}
