import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, View } from 'react-native';

import { BACK_FROM_SETTINGS } from '../garden/copy';
import type { Fitting, SettingsGroup, SettingsRow } from '../garden/space-settings';
import { TitledScroll } from '../ui/titled-scroll';
import { ContentBlock } from '../ui/block';
import { PickGroup, type PickRowProps } from '../ui/pick-row';
import { useFootPadding } from '../ui/screen-edges';
import { SETTINGS_LIST_INSET } from '../ui/settings-list-inset';
import { useThemed } from '../ui/theme';

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    block: {
      flex: 1,
    },
    list: {
      gap: tokens.space.md,
      paddingHorizontal: SETTINGS_LIST_INSET,
      paddingTop: tokens.space.xs,
    },
    page: {
      backgroundColor: color('bg.canvas', scheme),
      flex: 1,
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

export interface SettingsWaysOut {
  readonly onName: () => void;
  readonly onCity: () => void;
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
  waysOut: SettingsWaysOut,
): PickRowProps {
  return {
    label: row.label,
    caption: row.caption,
    danger: true,
    onOpen: waysOut.onDelete,
    ...(row.hint === null ? {} : { hint: row.hint }),
  };
}

const ROW_DRAWN: {
  readonly [K in SettingsRow['kind']]: (
    row: Extract<SettingsRow, { kind: K }>,
    waysOut: SettingsWaysOut,
  ) => PickRowProps;
} = {
  name: (row, waysOut) => ({ label: row.label, value: row.value, onOpen: waysOut.onName }),
  sun: (row, waysOut) => ({ label: row.label, value: row.value, onOpen: waysOut.onSun }),
  goal: (row, waysOut) => ({ label: row.label, value: row.value, onOpen: waysOut.onGoal }),
  city: (row, waysOut) => ({
    label: row.label,
    caption: row.caption,
    onOpen: waysOut.onCity,
  }),
  stated: (row) => ({ label: row.label, value: row.value }),
  containers: (row, waysOut) => ({
    label: row.label,
    value: row.value,
    onOpen: waysOut.onContainers,
  }),
  setup: (row, waysOut) => ({ label: row.label, onOpen: waysOut.onSetup }),
  fitting: (row, waysOut) => ({
    label: row.label,
    caption: row.caption,
    on: row.fitted,
    onPress: () => {
      waysOut.onFitting(row.fitting, row.fitted);
    },
  }),
  resting: (row, waysOut) => ({ label: row.label, value: row.value, onOpen: waysOut.onResting }),
  delete: deleteRow,
};

function rowFor(row: SettingsRow, waysOut: SettingsWaysOut): PickRowProps {
  const drawn = ROW_DRAWN[row.kind] as (
    given: SettingsRow,
    waysOut: SettingsWaysOut,
  ) => PickRowProps;
  return drawn(row, waysOut);
}

export function SpaceSettingsScreen({
  title,
  subtitle,
  groups,
  waysOut,
  onBack,
}: {
  readonly title: string;
  readonly subtitle: string;
  readonly groups: readonly SettingsGroup[];
  readonly waysOut: SettingsWaysOut;
  readonly onBack: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const footPadding = useFootPadding(tokens.space.lg);
  return (
    <View style={styles.page}>
      <ContentBlock style={styles.block}>
        <TitledScroll
          backLabel={BACK_FROM_SETTINGS}
          contentStyle={[styles.list, { paddingBottom: footPadding }]}
          onBack={onBack}
          subtitle={subtitle}
          title={title}
        >
          {groups.map((group) => (
            <PickGroup
              key={group.heading ?? ''}
              rows={group.rows.map((row) => rowFor(row, waysOut))}
              {...(group.heading === null ? {} : { label: group.heading })}
            />
          ))}
        </TitledScroll>
      </ContentBlock>
    </View>
  );
}
