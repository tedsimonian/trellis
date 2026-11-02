import { tokens } from '@trellis/design-tokens';
import { StyleSheet, View } from 'react-native';

import { BACK_FROM_SETTINGS } from '../garden/copy';
import type { Fitting, SettingsGroup, SettingsRow } from '../garden/space-settings';
import { PickGroup, type PickRowProps } from '../ui/pick-row';
import { PushedScreen } from '../ui/pushed-screen';

const styles = StyleSheet.create({
  group: {
    paddingTop: tokens.space.md,
  },
});

export interface SettingsActs {
  readonly onName: () => void;
  readonly onSun: () => void;
  readonly onGoal: () => void;
  readonly onContainers: () => void;
  readonly onSetup: () => void;
  readonly onFitting: (fitting: Fitting, fitted: boolean) => void;
  readonly onResting: () => void;
  readonly onDelete: () => void;
}

function deleteRow(
  row: Extract<SettingsRow, { kind: 'delete' }>,
  acts: SettingsActs,
): PickRowProps {
  return {
    label: row.label,
    caption: row.caption,
    danger: true,
    onOpen: acts.onDelete,
    ...(row.hint === null ? {} : { hint: row.hint }),
  };
}

const ROW_DRAWN: {
  readonly [K in SettingsRow['kind']]: (
    row: Extract<SettingsRow, { kind: K }>,
    acts: SettingsActs,
  ) => PickRowProps;
} = {
  name: (row, acts) => ({ label: row.label, value: row.value, onOpen: acts.onName }),
  sun: (row, acts) => ({ label: row.label, value: row.value, onOpen: acts.onSun }),
  goal: (row, acts) => ({ label: row.label, value: row.value, onOpen: acts.onGoal }),
  city: (row) => ({ label: row.label, value: row.value, caption: row.caption }),
  stated: (row) => ({ label: row.label, value: row.value }),
  containers: (row, acts) => ({ label: row.label, value: row.value, onOpen: acts.onContainers }),
  setup: (row, acts) => ({ label: row.label, onOpen: acts.onSetup }),
  fitting: (row, acts) => ({
    label: row.label,
    on: row.fitted,
    onPress: () => {
      acts.onFitting(row.fitting, row.fitted);
    },
  }),
  resting: (row, acts) => ({ label: row.label, value: row.value, onOpen: acts.onResting }),
  delete: deleteRow,
};

function rowFor(row: SettingsRow, acts: SettingsActs): PickRowProps {
  const drawn = ROW_DRAWN[row.kind] as (given: SettingsRow, acts: SettingsActs) => PickRowProps;
  return drawn(row, acts);
}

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
