import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, View } from 'react-native';

import type {
  ContainerGroup,
  ContainerList,
  ContainerRow,
} from '../garden/containers/container-model';
import { ADD_A_PLANT, BACK_FROM_CONTAINERS } from '../garden/copy';
import { useThemed } from '../ui/theme';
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
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

export interface ContainerWaysOut {
  readonly onCount: () => void;
  readonly onLabel: () => void;
  readonly onType: () => void;
  readonly onSize: (dimension: 'length' | 'width' | 'depth' | 'planterSize') => void;
  readonly onFilled: () => void;
  readonly onResting: () => void;
  readonly onRemove: () => void;
}

const OPENED_BY = {
  count: 'onCount',
  type: 'onType',
  filled: 'onFilled',
  resting: 'onResting',
} as const satisfies Partial<Record<ContainerRow['kind'], keyof ContainerWaysOut>>;

function rowFor(row: ContainerRow, waysOut: ContainerWaysOut): PickRowProps {
  const { label } = row;
  switch (row.kind) {
    case 'stated':
      return { label, value: row.value };
    case 'name':
      return { label, caption: row.caption, onOpen: waysOut.onLabel };
    case 'size':
      return {
        label,
        value: row.value,
        onOpen: () => {
          waysOut.onSize(row.dimension);
        },
      };
    case 'remove':
      return { label, caption: row.caption, danger: true, onOpen: waysOut.onRemove };
    default:
      return { label, value: row.value, onOpen: waysOut[OPENED_BY[row.kind]] };
  }
}

export function ContainerListScreen({
  title,
  subtitle,
  list,
  onOpen,
  onAdd,
  onBack,
}: {
  readonly title: string;
  readonly subtitle: string;
  readonly list: ContainerList;
  readonly onOpen: (containerId: string) => void;
  readonly onAdd: () => void;
  readonly onBack: () => void;
}): React.JSX.Element {
  return (
    <PushedScreen
      backLabel={BACK_FROM_CONTAINERS}
      listed
      onBack={onBack}
      subtitle={subtitle}
      title={title}
      trailing={<GlyphControl glyph={PlusIcon} label={list.add} onPress={onAdd} />}
    >
      <View>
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
  waysOut,
  onAddPlant,
  onBack,
}: {
  readonly title: string;
  readonly subtitle: string | null;
  readonly groups: readonly ContainerGroup[];
  readonly waysOut: ContainerWaysOut;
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
              rows={group.rows.map((row) => rowFor(row, waysOut))}
            />
          ))}
        </TitledScroll>
      </ContentBlock>
    </View>
  );
}
