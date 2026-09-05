import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text, View } from 'react-native';

import { BACK_FROM_SETTINGS } from '../garden/copy';
import type { SettingsGroup, SettingsRow } from '../garden/space-settings';
import { textStyle, useThemed } from '../theme';
import { PickGroup, type PickRowProps } from '../ui/pick-row';
import { PICK_ROW_HEADING_INSET } from '../ui/pick-row-inset';
import { PushedScreen } from '../ui/pushed-screen';

/**
 * What one garden space lets a gardener change, and why the rest of it does not.
 *
 * `garden-space-settings.html` draws it, pushed over the Garden tab from the row
 * at the foot of the space with the space named in its own bar, which is what
 * the purpose screen and the naming screen beside it in the same block already
 * do.
 *
 * This file draws and decides nothing. `garden/space-settings.ts` answers which
 * groups there are and what every row says, so the greenhouse group appearing is
 * a property of the space rather than a branch inside a component.
 *
 * **A read-only row is the same row with the chevron and the press taken off**,
 * which is what `PickRow` already does for a row with no `onPress`: same box,
 * same height, same two lines, same hairline, same ink, drawn as a `View` so it
 * takes no focus and is announced as text. It is never greyed out. The card is
 * emphatic about why: `text.disabled` means a control is shut, which is a thing
 * that could be open and is not, and these three could never be open.
 */

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // The line under a group that has one, inset the way the card insets it,
    // which is the same gutter the group's own heading takes. That gutter is
    // `PICK_ROW_HEADING_INSET`, so it is read from `PickGroup`'s own definition
    // rather than restated here: a figure typed in twice is two figures, and
    // this one stood six dp left of the heading it claimed to line up with from
    // the day the row's inset moved until 5 September 2026.
    caption: {
      ...textStyle('bodyMedium'),
      color: color('text.secondary', scheme),
      paddingHorizontal: PICK_ROW_HEADING_INSET,
      paddingTop: tokens.space.xs,
    },
    // `margin-top:16px` on every heading after the first, which is the gap
    // between one group and the next. The first group starts where the block
    // does, so it is handed no style at all rather than one overriding this with
    // a zero: nothing in the design system names that figure.
    group: {
      paddingTop: tokens.space.md,
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/** What pressing each kind of row does, supplied by whatever route drew the screen. */
export interface SettingsActs {
  /** Opens the two shade questions the sun figure is worked out from. */
  readonly onSun: () => void;
  /** Opens the list of what there is in the bed to plant in. */
  readonly onContainers: () => void;
  /** Opens the list of what each plant in the bed is standing in. */
  readonly onSetup: () => void;
  /** Turns one greenhouse fitting over, which is the whole of that answer. */
  readonly onFitting: (fitting: 'thermometer' | 'vents') => void;
  /** Opens the two answers about whether the bed is being tended. */
  readonly onResting: () => void;
  /** Opens the confirmation that takes the bed out. */
  readonly onDelete: () => void;
}

/**
 * One row, as the row primitive the You tab and the block at the foot of the
 * space are both already built out of.
 *
 * A row that opens nothing is handed no `onPress` at all rather than one that
 * does nothing: a handler that answers a press with silence would leave a
 * focusable row announcing itself as a button.
 *
 * @param row - What the pure module decided.
 * @param acts - What each kind of press does.
 * @returns The row.
 */
function rowFor(row: SettingsRow, acts: SettingsActs): PickRowProps {
  const { label, caption } = row;
  switch (row.kind) {
    case 'sun':
      return { label, caption, onPress: acts.onSun };
    case 'stated':
      return { label, caption };
    case 'containers':
      return { label, caption, onPress: acts.onContainers };
    case 'setup':
      return { label, caption, onPress: acts.onSetup };
    case 'fitting':
      return {
        label,
        caption,
        value: row.value,
        onPress: () => {
          acts.onFitting(row.fitting);
        },
      };
    case 'resting':
      return { label, caption, onPress: acts.onResting };
    case 'delete':
      // The hint is absent rather than empty on the only bed a garden has, so
      // the prop is left off entirely rather than passed as undefined.
      return {
        label,
        caption,
        onPress: acts.onDelete,
        ...(row.hint === null ? {} : { hint: row.hint }),
      };
  }
}

/**
 * One group, and the line under it where it has one.
 *
 * @param props.group - What the pure module decided.
 * @param props.acts - What each kind of press does.
 * @param props.first - Whether it is the first group, which pays no gap above.
 */
function SettingsBlock({
  group,
  acts,
  first,
}: {
  readonly group: SettingsGroup;
  readonly acts: SettingsActs;
  readonly first: boolean;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View style={first ? undefined : styles.group}>
      <PickGroup label={group.heading} rows={group.rows.map((row) => rowFor(row, acts))} />
      {group.caption === null ? null : <Text style={styles.caption}>{group.caption}</Text>}
    </View>
  );
}

/**
 * The screen the row at the foot of the space opens.
 *
 * @param props.title - What the gardener calls the bed, which the bar carries.
 * @param props.groups - What `spaceSettings` decided.
 * @param props.acts - What each kind of press does.
 * @param props.onBack - The way back to the space.
 */
export function SpaceSettingsScreen({
  title,
  groups,
  acts,
  onBack,
}: {
  readonly title: string;
  readonly groups: readonly SettingsGroup[];
  readonly acts: SettingsActs;
  readonly onBack: () => void;
}): React.JSX.Element {
  return (
    <PushedScreen backLabel={BACK_FROM_SETTINGS} listed onBack={onBack} title={title}>
      <View>
        {groups.map((group, index) => (
          <SettingsBlock acts={acts} first={index === 0} group={group} key={group.heading} />
        ))}
      </View>
    </PushedScreen>
  );
}
