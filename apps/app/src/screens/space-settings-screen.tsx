import { tokens } from '@trellis/design-tokens';
import { StyleSheet, View } from 'react-native';

import { BACK_FROM_SETTINGS } from '../garden/copy';
import type { SettingsGroup, SettingsRow } from '../garden/space-settings';
import { PickGroup, type PickRowProps } from '../ui/pick-row';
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
 * which is what `PickRow` already does for a row with no handler: same box,
 * same height, same one line, same hairline, same ink, drawn as a `View` so it
 * takes no focus and is announced as text. It is never greyed out. The card is
 * emphatic about why: `text.disabled` means a control is shut, which is a thing
 * that could be open and is not, and these three could never be open.
 *
 * **A row states its answer beside its name**, which is `PickRow`'s own `value`,
 * and the two rows that answer under their name instead hand it a `caption`. The
 * screen carried a line under each group as well, which the pure module no
 * longer writes: nothing between two groups explains either of them now.
 */

const styles = StyleSheet.create({
  // `margin-top:16px` on every heading after the first, which is the gap
  // between one group and the next. The first group starts where the block
  // does, so it is handed no style at all rather than one overriding this with
  // a zero: nothing in the design system names that figure.
  group: {
    paddingTop: tokens.space.md,
  },
});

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
 * The row that takes the bed out.
 *
 * An arm of its own rather than one written into the table below, because of the
 * hint: it is absent rather than empty on the only bed a garden has, so the prop
 * is left off entirely rather than passed as undefined.
 *
 * @param row - What the pure module decided.
 * @param acts - What each kind of press does.
 * @returns The row.
 */
function deleteRow(
  row: Extract<SettingsRow, { kind: 'delete' }>,
  acts: SettingsActs,
): PickRowProps {
  return {
    label: row.label,
    caption: row.caption,
    onOpen: acts.onDelete,
    ...(row.hint === null ? {} : { hint: row.hint }),
  };
}

/**
 * What each kind of row draws, as the row primitive the You tab and the block at
 * the foot of the space are both already built out of.
 *
 * A record keyed on the row's own kind rather than a switch, so a kind added to
 * `SettingsRow` fails to compile here rather than falling through and drawing
 * nothing at all. The mapped type is what hands each arm its own member of the
 * union, which is the shape `REASON_SAID` in `onboarding/route.ts` already takes.
 *
 * A row that opens a screen is handed `onOpen`, which is what draws the chevron.
 * The greenhouse fittings take `onPress` instead, because the press is the whole
 * change: the answer turns over on the row and there is nowhere to go, so the
 * row states its answer and carries no chevron. A row that does neither is
 * handed no handler at all rather than one that does nothing: a handler that
 * answers a press with silence would leave a focusable row announcing itself as
 * a button.
 */
const ROW_DRAWN: {
  readonly [K in SettingsRow['kind']]: (
    row: Extract<SettingsRow, { kind: K }>,
    acts: SettingsActs,
  ) => PickRowProps;
} = {
  sun: (row, acts) => ({ label: row.label, value: row.value, onOpen: acts.onSun }),
  city: (row) => ({ label: row.label, caption: row.caption }),
  stated: (row) => ({ label: row.label, value: row.value }),
  containers: (row, acts) => ({ label: row.label, value: row.value, onOpen: acts.onContainers }),
  setup: (row, acts) => ({ label: row.label, onOpen: acts.onSetup }),
  fitting: (row, acts) => ({
    label: row.label,
    value: row.value,
    onPress: () => {
      acts.onFitting(row.fitting);
    },
  }),
  resting: (row, acts) => ({ label: row.label, value: row.value, onOpen: acts.onResting }),
  delete: deleteRow,
};

/**
 * One row, drawn by whichever arm of the table its own kind names.
 *
 * @param row - What the pure module decided.
 * @param acts - What each kind of press does.
 * @returns The row.
 */
function rowFor(row: SettingsRow, acts: SettingsActs): PickRowProps {
  // The table is keyed on the union's own discriminant, so the narrowing the
  // caller cannot express is safe here and is asserted once rather than at every
  // arm.
  const drawn = ROW_DRAWN[row.kind] as (given: SettingsRow, acts: SettingsActs) => PickRowProps;
  return drawn(row, acts);
}

/**
 * One group, under its own heading.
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
  return (
    <View style={first ? undefined : styles.group}>
      <PickGroup label={group.heading} rows={group.rows.map((row) => rowFor(row, acts))} />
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
