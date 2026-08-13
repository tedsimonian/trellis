import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import type { ReadinessMark, Task, UnitPreferences } from '@trellis/domain';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { QuietContainer } from '../../garden/attention';
import {
  ASKING_TODAY,
  CHANGE_HOW_MANY_THERE_ARE,
  CHANGE_WHAT_THIS_BED_IS_FOR,
  NOTHING_DATED,
  NOTHING_PLANTED,
  NOTHING_PLANTED_SENTENCE,
  THIS_SPACE,
} from '../../garden/copy';
import type { PlantGroup } from '../../garden/group';
import type { SpaceView } from '../../garden/screen';
import { textStyle, useScheme, useThemed } from '../../theme';
import { LeafIcon, PotIcon, SeedIcon } from '../icons';
import { PickRow } from '../pick-row';
import { Pressable } from '../pressable';
import { TaskCard } from '../task-card';
import { ContainerSpecList } from './container-spec-card';
import { PlotSceneView } from './plot-scene';
import { SpaceThumbnail } from './space-thumbnail';

/**
 * One space, opened: the place drawn, then everything the picture cannot carry.
 *
 * The order is the design system's own and it is an argument rather than a
 * layout. The drawing comes first because the question this tab answers is what
 * have I got, and a picture answers it in less time than a list. What is growing
 * follows it, one chip per group. The jobs open here come next, drawn with the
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
 * **Its height follows what it is, which is the system's own rule stated twice.**
 * `component-inputs.html`: "A chip you tick is a control: 48dp tall with 8dp
 * between them, which is the touch floor and not a smaller number dressed up as
 * one. A chip that only states a fact, as under a garden plot, is a label at
 * `layout.labelChipHeight`, 32dp." So a chip with a handler on it takes the
 * floor and a chip without one stays a label, which is the same rule the purpose
 * row keeps: the mark follows the destination rather than the shape.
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
 * beds with the leaf and the two potted tomatoes with the pot. The dashed
 * outline the app used instead is the system's mark for a thing that is folded
 * or does not exist yet, which is the horizon, the add card and the panel of
 * quiet containers, and spending it here left that meaning shared between two
 * different things.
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
  if (group.sown) return <SeedIcon color={ink} size={CHIP_ICON_SIZE} />;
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
    // The whole plot, and only the plot, is inset by the small spacing step
    // instead. `garden-plot.html` and `garden-scale.html` both wrap the scene in
    // `padding:0 12px` while the cards and chips under it stay at the gutter, so
    // the picture of the place is the widest thing on the screen. It is a step of
    // the spacing scale rather than a figure of the drawing's own, and it is the
    // same step `SCENE_GUTTER` spaces the containers inside the picture by.
    scene: {
      paddingHorizontal: tokens.space.sm,
    },
    // A drawing that has become a shortlist stays in the column, because it is no
    // longer the whole space: it sits under a heading that names what it is a
    // shortlist of, and the same two cards keep both inside one group at the
    // gutter. A picture indented differently from its own heading reads as a
    // different thing.
    sceneShortlisted: {
      paddingHorizontal: tokens.layout.screenGutter,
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
    // The heading over the purpose row, at the step this tab sets a group
    // heading: `garden-plot.html` draws it 12 over 15 at 0.9 tracking, upper
    // case and muted, which is `labelSmall` down to all three of its figures.
    // The inset is the card's own `margin:0 8px 4px`, which is the xs step at
    // the sides and the 2xs step under it, and it is the same inset the You
    // tab's own group heading takes.
    purposeHeading: {
      ...textStyle('labelSmall'),
      color: color('text.muted', scheme),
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
 */
function GroupsView({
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
 * The containers the drawing stopped drawing, folded into one panel.
 *
 * Folded and never hidden. The heading says how many there are and the sentence
 * says when the soonest of them will want something, which is what turns a
 * shortlist from a truncation into a statement; opening it lists every one.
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
  const [open, setOpen] = useState(false);

  return (
    <View style={styles.panel}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => {
          setOpen(!open);
        }}
        style={styles.panelToggle}
      >
        <Text style={styles.panelHeading}>{heading}</Text>
      </Pressable>
      <Text style={styles.meta}>{sentence}</Text>
      {open
        ? containers.map((container) => (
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
          ))
        : null}
    </View>
  );
}

/**
 * What the space holds, in one line under the picture.
 *
 * A space with nothing in it says so and never apologises. The space itself is
 * the empty state: it is already the gardener's, already the right shape, and
 * the only thing missing is a plant, which is why there is no illustration of a
 * place drawn above a place.
 */
function HoldingView({ space }: { readonly space: SpaceView }): React.JSX.Element {
  const styles = useThemed(THEMES);
  if (!space.empty) return <Text style={styles.sentence}>{space.summary}</Text>;
  return (
    <View style={styles.empty}>
      <Text style={styles.emptyHeading}>{NOTHING_PLANTED}</Text>
      <Text style={styles.sentence}>{NOTHING_PLANTED_SENTENCE}</Text>
    </View>
  );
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
 * The one line on a space the gardener wrote rather than the agent worked out.
 *
 * Last on the screen and under a heading of its own, which is
 * `garden-plot.html`'s own argument for where it goes: "everything above it is
 * what the space is doing and this is the only line on the screen the gardener
 * wrote". On a full space that puts it below the fold, and the card weighs that
 * against the alternative and takes it, because a mark in the app bar would
 * need an icon-only control the controls card permits for back, close and
 * camera and nothing else.
 *
 * The row itself is the settings row from the You tab unchanged, chevron and
 * all, "because the same shape has to mean the same thing in both places". The
 * heading over it is this tab's own step rather than that tab's: the two
 * headings already on this screen are `labelSmall`, which is what
 * `garden-scale.html` draws a group heading on the garden at.
 */
function PurposeRowView({
  space,
  onOpenPurpose,
}: {
  readonly space: SpaceView;
  readonly onOpenPurpose: (() => void) | null;
}): React.JSX.Element | null {
  const styles = useThemed(THEMES);
  if (space.purpose === null) return null;
  // The chevron and the hint both follow the destination rather than the shape,
  // so a row nothing has wired yet is drawn as the statement it is. `PickRow`
  // holds that rule; this is only how a row with no destination says so.
  const destination =
    onOpenPurpose === null ? {} : { hint: CHANGE_WHAT_THIS_BED_IS_FOR, onPress: onOpenPurpose };
  return (
    <View>
      <Text style={styles.purposeHeading}>{THIS_SPACE}</Text>
      <PickRow caption={space.purpose.caption} label={space.purpose.label} {...destination} />
    </View>
  );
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
 */
export function SpaceViewBody({
  space,
  at,
  units,
  onMark,
  onOpenGroup = null,
  onOpenPurpose = null,
}: {
  readonly space: SpaceView;
  readonly at: Date;
  readonly units: UnitPreferences;
  readonly onMark: (plantingId: string, current: ReadinessMark) => void;
  readonly onOpenGroup?: ((plantingId: string) => void) | null;
  readonly onOpenPurpose?: (() => void) | null;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const shortlisted = space.askingCount !== null;

  return (
    <View style={styles.body}>
      <AskingHeading count={space.askingCount} />
      <View style={shortlisted ? styles.sceneShortlisted : styles.scene}>
        <PlotSceneView label={space.meta} needs={space.needs} scene={space.scene} />
      </View>
      <View style={[styles.column, styles.stack]}>
        <GroupsView groups={space.groups} onOpenGroup={onOpenGroup} />
        <HoldingView space={space} />
        <QuietView space={space} />
        <TaskList at={at} tasks={space.tasks} units={units} />
        <ContainerSpecList onMark={onMark} outstanding={space.outstanding} specs={space.specs} />
        <PurposeRowView onOpenPurpose={onOpenPurpose} space={space} />
      </View>
    </View>
  );
}
