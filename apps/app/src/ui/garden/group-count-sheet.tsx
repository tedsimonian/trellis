import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text, View } from 'react-native';

import { CLOSE_AND_KEEP_THE_COUNT, ONE_FEWER, ONE_MORE } from '../../garden/copy';
import { GROUP_STEP, stepIsSpent, type PlantGroup } from '../../garden/group';
import { HOW_MANY_OF_THEM } from '../../onboarding/copy';
import { textStyle, useThemed } from '../../theme';
import { CountedField } from '../counted-field';
import { SheetSurface } from '../sheet';

/**
 * How many plants are in one group, asked on the group.
 *
 * A sheet rather than a pushed screen, because `component-surfaces.html` gives
 * the sheet to "a detail that should not lose its place" and says of this tab
 * that a sheet "keeps the space you are in named above the sheet". The gardener
 * is looking at their bed and has to go on looking at it: the app bar over the
 * sheet still carries the space's name and what is in it.
 *
 * **It has no close control, like every sheet in this product.** The scrim is
 * how it goes away. There is no confirm either: each press of the counted field
 * is the change, which is the same rule the choice screens keep, "one press is
 * the whole act, and there is no Next".
 *
 * The question is the one the product already asks about a count, step 3's own
 * `How many of them?`, and the crop names itself under the number, so nothing
 * here is a second wording of a settled question.
 */

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // The field stands off the question by the same step the day picker's own
    // list does, which is what puts one sheet's head at the height of another's.
    field: {
      paddingTop: tokens.space.md,
    },
    // `displayHeader`, whose stated use is a sheet's title: serif at 22 inside
    // the sheet's own head, exactly as the completion picker draws its question.
    heading: {
      ...textStyle('displayHeader'),
      color: color('text.primary', scheme),
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/**
 * The sheet, over the space the group is in.
 *
 * @param props.group - The group being counted.
 * @param props.onCount - What a press leaves the count at.
 * @param props.onDismiss - Closing it, which changes nothing further.
 */
export function GroupCountSheet({
  group,
  onCount,
  onDismiss,
}: {
  readonly group: PlantGroup;
  readonly onCount: (plantingId: string, step: number) => void;
  readonly onDismiss: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <SheetSurface dismissLabel={CLOSE_AND_KEEP_THE_COUNT} onDismiss={onDismiss}>
      <Text style={styles.heading}>{HOW_MANY_OF_THEM}</Text>
      <View style={styles.field}>
        <CountedField
          fewerDisabled={stepIsSpent(group.count, -GROUP_STEP)}
          fewerLabel={ONE_FEWER}
          moreLabel={ONE_MORE}
          noun={group.cropName}
          onFewer={() => {
            onCount(group.plantingId, -GROUP_STEP);
          }}
          onMore={() => {
            onCount(group.plantingId, GROUP_STEP);
          }}
          value={group.count}
        />
      </View>
    </SheetSurface>
  );
}
