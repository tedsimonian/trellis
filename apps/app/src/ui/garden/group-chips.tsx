import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text, View } from 'react-native';

import type { PlantGroup } from '../../garden/group';
import { useScheme, useThemed } from '../../theme';
import { LeafIcon, PlantingSiteIcon, PotIcon, SeedIcon } from '../icons';

/**
 * What is growing here, one chip per group, as evidence rather than as a list of
 * choices.
 *
 * It was the roll call under a garden plot until 3 September 2026, and it is
 * drawn on one surface now: the screen that has just added a plant to a bed.
 * `scenario-add-planting.html` calls it "the same chip row, in the same order,
 * with no count and no reason added to it, because it is evidence rather than a
 * list of choices", and says plainly that it is "Not a new component".
 *
 * **Every chip is a statement.** It was a control on the bed itself, because the
 * captain settled on 9 August 2026 that a whole group is what a tap acts on and
 * the chip was where that lived. The bed draws a list of plants now and each row
 * of it opens the plant, so the tap has a row rather than a chip to live on and
 * this row is left saying what it always said.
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
 */
const CHIP_ICON_GAP = 6;
const CHIP_ICON_SIZE = 16;
const CHIP_LABEL_SIZE = 14;
const CHIP_LABEL_WEIGHT = '600' as const;

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // A chip: a filled pill with a glyph and a word. Filled and never outlined,
    // because an outline in this system belongs to the choice control, and it
    // never counts anything the gardener could be blamed for.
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
    // The row of them. Eight apart across, which is the system's own gap between
    // two things, and the small step down, because nothing in this row is a
    // target any more and the reach that set the row gap went with the press.
    chips: {
      columnGap: tokens.touch.gap,
      flexDirection: 'row',
      flexWrap: 'wrap',
      rowGap: tokens.space.xs,
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/**
 * The glyph a chip carries, which is what the design system distinguishes its
 * chips by.
 *
 * A seed for a crop with nothing above ground yet, and otherwise the shape of
 * the thing it is standing in: `garden-plot.html` draws lettuce in the raised
 * beds with the leaf and the two potted tomatoes with the pot. A crop that is
 * not in the ground at all carries neither, because both would claim something
 * is there; it carries the planting site mark instead, which is the dashed
 * outline this system already spends on a thing that is here and not yet.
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
 */
function GroupGlyph({ group }: { readonly group: PlantGroup }): React.JSX.Element {
  const ink = color('text.secondary', useScheme());
  if (group.mark === 'site') return <PlantingSiteIcon color={ink} size={CHIP_ICON_SIZE} />;
  if (group.mark === 'seed') return <SeedIcon color={ink} size={CHIP_ICON_SIZE} />;
  if (group.form === 'pot') return <PotIcon color={ink} size={CHIP_ICON_SIZE} />;
  return <LeafIcon color={ink} size={CHIP_ICON_SIZE} />;
}

/**
 * One group, as the chip that states it.
 *
 * @param props.group - The group.
 */
function GroupChip({ group }: { readonly group: PlantGroup }): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View style={styles.chip}>
      <GroupGlyph group={group} />
      <Text style={styles.chipLabel}>{group.label}</Text>
    </View>
  );
}

/**
 * The row of them, or nothing at all where the bed holds no group.
 *
 * Every group and never a shortlist. The chips were capped at two and merged by
 * crop once; a merge cannot say which sowing it is naming and a cap leaves one
 * unstated while its neighbour is stated. See `garden/group.ts`.
 *
 * @param props.groups - Every group in the bed, in the order they were planted.
 */
export function GroupsView({
  groups,
}: {
  readonly groups: readonly PlantGroup[];
}): React.JSX.Element | null {
  const styles = useThemed(THEMES);
  if (groups.length === 0) return null;
  return (
    <View style={styles.chips}>
      {groups.map((group) => (
        <GroupChip group={group} key={group.plantingId} />
      ))}
    </View>
  );
}
