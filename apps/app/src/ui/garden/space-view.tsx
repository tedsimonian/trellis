import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import type { ReadinessMark, Task, UnitPreferences } from '@trellis/domain';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { QuietContainer } from '../../garden/attention';
import {
  ASKING_TODAY,
  CHANGE_WHAT_THIS_BED_IS_FOR,
  NOTHING_DATED,
  NOTHING_PLANTED,
  NOTHING_PLANTED_SENTENCE,
  THIS_SPACE,
} from '../../garden/copy';
import type { PlantChip } from '../../garden/planting';
import type { SpaceView } from '../../garden/screen';
import { textStyle, useScheme, useThemed } from '../../theme';
import { LeafIcon, PotIcon, SeedIcon, type IconProps } from '../icons';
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
 * follows it in at most two chips. The jobs open here come next, drawn with the
 * same card the Tasks screen uses, because two drawings of one job would be two
 * claims about it. What each plant needs to grow in is last, because it is the
 * only part of the screen that is a job rather than a fact.
 *
 * Nothing on this screen opens a per-plant history. The diary is one book for
 * the whole garden and is never filed by plant, so a plant glyph is not a target
 * and tapping one does nothing.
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
 * The height is `layout.labelChipHeight` and not a touch floor: the system's own
 * rule is that a chip you tick is a control and carries the floor, while a chip
 * that only states a fact is a label at that height and is not a target. This
 * chip states what is growing, unlike the 48dp choice chips on the inputs card.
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
 * Which glyph a chip carries, which is what the design system distinguishes its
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
 * @param chip - The chip.
 * @returns The component that draws its glyph.
 */
function glyphFor(chip: PlantChip): (props: IconProps) => React.JSX.Element {
  if (chip.sown) return SeedIcon;
  return chip.form === 'pot' ? PotIcon : LeafIcon;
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
    // because an outline in this system is a control and a chip is a statement,
    // and it never counts anything the gardener could be blamed for.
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
    chips: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: tokens.touch.gap,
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

/** What is growing here, in at most two chips. */
function ChipsView({ chips }: { readonly chips: readonly PlantChip[] }): React.JSX.Element | null {
  const scheme = useScheme();
  const styles = useThemed(THEMES);
  if (chips.length === 0) return null;
  return (
    <View style={styles.chips}>
      {chips.map((chip) => {
        const Glyph = glyphFor(chip);
        return (
          <View key={chip.key} style={styles.chip}>
            <Glyph color={color('text.secondary', scheme)} size={CHIP_ICON_SIZE} />
            <Text style={styles.chipLabel}>{chip.label}</Text>
          </View>
        );
      })}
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
 * @param props.onOpenPurpose - What tapping the purpose row does, or null where
 *        nothing has wired the screen behind it. The chevron follows the
 *        handler, so a row that leads nowhere is drawn as the statement it is.
 */
export function SpaceViewBody({
  space,
  at,
  units,
  onMark,
  onOpenPurpose = null,
}: {
  readonly space: SpaceView;
  readonly at: Date;
  readonly units: UnitPreferences;
  readonly onMark: (plantingId: string, current: ReadinessMark) => void;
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
        <ChipsView chips={space.chips} />
        <HoldingView space={space} />
        <QuietView space={space} />
        <TaskList at={at} tasks={space.tasks} units={units} />
        <ContainerSpecList onMark={onMark} outstanding={space.outstanding} specs={space.specs} />
        <PurposeRowView onOpenPurpose={onOpenPurpose} space={space} />
      </View>
    </View>
  );
}
