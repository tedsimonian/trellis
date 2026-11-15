import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import type { ReadinessMark } from '@trellis/domain';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import {
  HAVE_IT,
  HIDE_WHAT_THE_PLANTS_NEED,
  MARK_THEM_OFF,
  NEED_IT,
  NOTHING_OUTSTANDING,
  SHOW_WHAT_THE_PLANTS_NEED,
  putOnTheListLabel,
} from './copy';
import { WHAT_YOU_NEED_TO_GET } from '../copy';
import { unansweredRowCount, type ContainerRow, type ContainerSpec } from './container-spec';
import { textStyle, useThemed } from '../../ui/theme';
import { ChoiceButton, DisclosureButton, OutlineButton } from '../../ui/controls';

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    blockBody: {
      ...textStyle('bodyMedium'),
      color: color('text.secondary', scheme),
    },
    blockHeading: {
      ...textStyle('labelSmall'),
      color: color('text.muted', scheme),
    },
    blocks: {
      borderTopColor: color('border.hairline', scheme),
      borderTopWidth: tokens.border.hairline,
      gap: tokens.space.sm,
      marginTop: tokens.space.sm,
      paddingTop: tokens.space.sm,
    },
    card: {
      backgroundColor: color('bg.raised', scheme),
      borderColor: color('border.hairline', scheme),
      borderRadius: tokens.radius.md,
      borderWidth: tokens.border.hairline,
      gap: tokens.touch.gap,
      padding: tokens.space.md,
    },
    foot: {
      alignItems: 'center',
      gap: tokens.space.xs,
      paddingTop: tokens.space.sm,
    },
    footNote: {
      ...textStyle('bodyMedium'),
      color: color('text.muted', scheme),
      textAlign: 'center',
    },
    head: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: tokens.space.sm,
    },
    headBody: {
      flexGrow: 1,
      flexShrink: 1,
      gap: tokens.space['2xs'],
    },
    heading: {
      ...textStyle('labelSmall'),
      color: color('text.muted', scheme),
    },
    plant: {
      gap: tokens.space['2xs'],
    },
    plantName: {
      ...textStyle('titleSmall'),
      color: color('text.primary', scheme),
    },
    list: {
      gap: tokens.space.sm,
    },
    marks: {
      flexDirection: 'row',
      gap: tokens.space.sm,
    },
    markChoice: {
      flex: 1,
    },
    name: {
      ...textStyle('titleMedium'),
      color: color('text.primary', scheme),
    },
    summary: {
      ...textStyle('bodyMedium'),
      color: color('text.secondary', scheme),
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

function Marks({
  row,
  onMark,
}: {
  readonly row: ContainerRow;
  readonly onMark: (plantingIds: readonly string[], mark: ReadinessMark) => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);

  return (
    <View style={styles.marks}>
      <View style={styles.markChoice}>
        <ChoiceButton
          label={HAVE_IT}
          onPress={() => {
            onMark(row.plantingIds, 'have_it');
          }}
          selected={row.mark === 'have_it'}
          spokenLabel={`${row.label}: ${HAVE_IT}`}
        />
      </View>
      <View style={styles.markChoice}>
        <ChoiceButton
          label={NEED_IT}
          onPress={() => {
            onMark(row.plantingIds, 'need_it');
          }}
          selected={row.mark === 'need_it'}
          spokenLabel={`${row.label}: ${NEED_IT}`}
        />
      </View>
    </View>
  );
}

function PlantNeeds({ spec }: { readonly spec: ContainerSpec }): React.JSX.Element {
  const styles = useThemed(THEMES);

  return (
    <View style={styles.plant}>
      <Text style={styles.plantName}>{spec.cropName}</Text>
      {spec.need === null ? null : <Text style={styles.blockBody}>{spec.need}</Text>}
      {spec.blocks.map((block) => (
        <View key={block.heading}>
          <Text accessibilityRole="header" style={styles.blockHeading}>
            {block.heading}
          </Text>
          <Text style={styles.blockBody}>{block.body}</Text>
        </View>
      ))}
    </View>
  );
}

function ContainerCard({
  row,
  onMark,
}: {
  readonly row: ContainerRow;
  readonly onMark: (plantingIds: readonly string[], mark: ReadinessMark) => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const [open, setOpen] = useState(false);
  const toggleLabel = open ? HIDE_WHAT_THE_PLANTS_NEED : SHOW_WHAT_THE_PLANTS_NEED;

  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <View style={styles.headBody}>
          <Text style={styles.name}>{row.label}</Text>
          <Text style={styles.summary}>{row.summary}</Text>
        </View>
      </View>
      <Marks onMark={onMark} row={row} />

      <DisclosureButton
        expanded={open}
        label={toggleLabel}
        name={`${row.label}: ${toggleLabel}`}
        onPress={() => {
          setOpen((current) => !current);
        }}
      />

      {open ? (
        <View style={styles.blocks}>
          {row.plants.map((spec) => (
            <PlantNeeds key={spec.plantingId} spec={spec} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

export function ContainerSpecList({
  rows,
  outstanding,
  onMark,
}: {
  readonly rows: readonly ContainerRow[];
  readonly outstanding: number;
  readonly onMark: (plantingIds: readonly string[], mark: ReadinessMark) => void;
}): React.JSX.Element | null {
  const styles = useThemed(THEMES);
  if (rows.length === 0) return null;
  const addLabel = putOnTheListLabel(unansweredRowCount(rows));

  return (
    <View style={styles.list}>
      <Text accessibilityRole="header" style={styles.heading}>
        {WHAT_YOU_NEED_TO_GET}
      </Text>
      {rows.map((row) => (
        <ContainerCard key={row.containerId} onMark={onMark} row={row} />
      ))}
      <View style={styles.foot}>
        {addLabel === null ? null : (
          <OutlineButton
            label={addLabel}
            onPress={() => {
              for (const row of rows) {
                if (row.mark !== 'not_said') continue;
                const unanswered = row.plants.filter((plant) => plant.mark === 'not_said');
                onMark(
                  unanswered.map((plant) => plant.plantingId),
                  'need_it',
                );
              }
            }}
          />
        )}
        <Text style={styles.footNote}>
          {outstanding === 0 ? NOTHING_OUTSTANDING : MARK_THEM_OFF}
        </Text>
      </View>
    </View>
  );
}
