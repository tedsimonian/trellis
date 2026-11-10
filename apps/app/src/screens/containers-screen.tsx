import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text, View } from 'react-native';

import type {
  ContainerGroup,
  ContainerList,
  ContainerRow,
} from '../garden/containers/container-model';
import { ADD_A_PLANT, BACK_FROM_CONTAINERS } from '../garden/copy';
import { textStyle, useThemed } from '../ui/theme';
import { GlyphControl } from '../ui/app-bar';
import { PlusIcon } from '../ui/icons';
import { PickGroup, PickRow, type PickRowProps } from '../ui/pick-row';
import { ContentBlock } from '../ui/block';
import { PushedScreen } from '../ui/pushed-screen';
import { useFootPadding } from '../ui/screen-edges';
import { TitledScroll } from '../ui/titled-scroll';
import { SETTINGS_LIST_INSET } from '../ui/settings-list-inset';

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
    heading: {
      ...textStyle('actionTitle'),
      color: color('text.primary', scheme),
      paddingBottom: tokens.space.sm,
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

export interface ContainerActs {
  readonly onCount: () => void;
  readonly onLabel: () => void;
  readonly onSize: (dimension: 'length' | 'width' | 'depth' | 'planterSize') => void;
  readonly onFilled: () => void;
  readonly onResting: () => void;
  readonly onRemove: () => void;
}

function rowFor(row: ContainerRow, acts: ContainerActs): PickRowProps {
  const { label } = row;
  switch (row.kind) {
    case 'stated':
      return { label, value: row.value };
    case 'count':
      return { label, value: row.value, onOpen: acts.onCount };
    case 'name':
      return { label, caption: row.caption, onOpen: acts.onLabel };
    case 'size':
      return {
        label,
        value: row.value,
        onOpen: () => {
          acts.onSize(row.dimension);
        },
      };
    case 'filled':
      return { label, value: row.value, onOpen: acts.onFilled };
    case 'resting':
      return { label, value: row.value, onOpen: acts.onResting };
    case 'remove':
      return { label, caption: row.caption, danger: true, onOpen: acts.onRemove };
  }
}

export function ContainerListScreen({
  title,
  list,
  onOpen,
  onAdd,
  onBack,
}: {
  readonly title: string;
  readonly list: ContainerList;
  readonly onOpen: (containerId: string) => void;
  readonly onAdd: () => void;
  readonly onBack: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <PushedScreen
      backLabel={BACK_FROM_CONTAINERS}
      listed
      onBack={onBack}
      title={title}
      trailing={<GlyphControl glyph={PlusIcon} label={list.add} onPress={onAdd} />}
    >
      <View>
        <Text accessibilityRole="header" style={styles.heading}>
          {list.heading}
        </Text>
        {list.rows.map((row, index) => (
          <PickRow
            caption={row.caption}
            divided={index > 0}
            key={row.containerId}
            label={row.label}
            onOpen={() => {
              onOpen(row.containerId);
            }}
          />
        ))}
      </View>
    </PushedScreen>
  );
}

export function ContainerScreen({
  title,
  subtitle,
  groups,
  acts,
  onAddPlant,
  onBack,
}: {
  readonly title: string;
  readonly subtitle: string | null;
  readonly groups: readonly ContainerGroup[];
  readonly acts: ContainerActs;
  readonly onAddPlant: () => void;
  readonly onBack: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const footPadding = useFootPadding(tokens.space.lg);
  return (
    <View style={styles.page}>
      <ContentBlock style={styles.block}>
        <TitledScroll
          backLabel={BACK_FROM_CONTAINERS}
          contentStyle={[styles.list, { paddingBottom: footPadding }]}
          onBack={onBack}
          subtitle={subtitle}
          title={title}
          trailing={<GlyphControl glyph={PlusIcon} label={ADD_A_PLANT} onPress={onAddPlant} />}
        >
          {groups.map((group) => (
            <PickGroup
              key={group.heading}
              label={group.heading}
              rows={group.rows.map((row) => rowFor(row, acts))}
            />
          ))}
        </TitledScroll>
      </ContentBlock>
    </View>
  );
}
