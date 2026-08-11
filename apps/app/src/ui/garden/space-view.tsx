import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import type { ReadinessMark, Task, UnitPreferences } from '@trellis/domain';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { QuietContainer } from '../../garden/attention';
import { NOTHING_DATED, NOTHING_PLANTED, NOTHING_PLANTED_SENTENCE } from '../../garden/copy';
import type { PlantChip } from '../../garden/planting';
import type { SpaceView } from '../../garden/screen';
import { textStyle, useScheme, useThemed } from '../../theme';
import { LeafIcon, PotIcon, SeedIcon, type IconProps } from '../icons';
import { Pressable } from '../pressable';
import { TaskCard } from '../task-card';
import { ContainerSpecList } from './container-spec-card';
import { PlotSceneView } from './plot-scene';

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
 * The chip the design system draws, whose numbers sit off the token scale.
 *
 * The shared component stylesheet, identical across the cards, states it as
 * `min-height:34px; padding:0 12px; gap:6px; font-size:14px; font-weight:600`
 * with a 16px glyph. Only the padding lands on a step of the spacing scale, so
 * the rest are stated here with the rule they came from, and they belong with
 * the window bar's track height in the set of numbers the system draws and
 * carries no token for. The height is not a touch floor: this chip states what
 * is growing and is not a target, unlike the 48dp choice chips on the inputs
 * card.
 */
const CHIP_HEIGHT = 34;
const CHIP_ICON_GAP = 6;
const CHIP_ICON_SIZE = 16;
const CHIP_LABEL_SIZE = 14;
const CHIP_LABEL_WEIGHT = '600' as const;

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
    body: {
      gap: tokens.space.lg,
      padding: tokens.layout.screenGutter,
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
      minHeight: CHIP_HEIGHT,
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
    // The space's name, which is this screen's title and takes the step the
    // system gives one: `displayMedium`, the serif at 25, as `garden-scale.html`
    // and `garden-plot.html` both draw `.appbar .title`. A space is a place
    // being described rather than a job being handed over.
    name: {
      ...textStyle('displayMedium'),
      color: color('text.primary', scheme),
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
      justifyContent: 'space-between',
      minHeight: tokens.touch.min,
    },
    panelToggle: {
      justifyContent: 'center',
      minHeight: tokens.touch.min,
    },
    section: {
      gap: tokens.space.sm,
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
              <Text style={styles.sentence}>{container.label}</Text>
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
 * Draws one opened space.
 *
 * @param props.space - The space, as a value.
 * @param props.at - The instant every window state on it was derived at.
 * @param props.units - The gardener's two unit settings, which every figure is written in.
 * @param props.onMark - What tapping a have-or-need mark does.
 */
export function SpaceViewBody({
  space,
  at,
  units,
  onMark,
}: {
  readonly space: SpaceView;
  readonly at: Date;
  readonly units: UnitPreferences;
  readonly onMark: (plantingId: string, current: ReadinessMark) => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);

  return (
    <View style={styles.body}>
      <View style={styles.section}>
        <Text style={styles.name}>{space.name}</Text>
        <Text style={styles.meta}>{space.shortlist ?? space.meta}</Text>
      </View>
      <PlotSceneView label={space.meta} needs={space.needs} scene={space.scene} />
      <ChipsView chips={space.chips} />
      <HoldingView space={space} />
      <QuietView space={space} />
      <TaskList at={at} tasks={space.tasks} units={units} />
      <ContainerSpecList onMark={onMark} outstanding={space.outstanding} specs={space.specs} />
    </View>
  );
}
