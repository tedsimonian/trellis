import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import type { ReadinessMark } from '@trellis/domain';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import {
  HAVE_IT,
  HIDE_WHAT_IT_NEEDS,
  MARK_THEM_OFF,
  NEED_IT,
  NOTHING_OUTSTANDING,
  SHOW_WHAT_IT_NEEDS,
  putOnTheListLabel,
} from './copy';
import { WHAT_YOU_NEED_TO_GET } from '../copy';
import { unansweredCount, type ContainerSpec } from './container-spec';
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
  spec,
  onMark,
}: {
  readonly spec: ContainerSpec;
  readonly onMark: (plantingId: string, mark: ReadinessMark) => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);

  return (
    <View style={styles.marks}>
      <View style={styles.markChoice}>
        <ChoiceButton
          label={HAVE_IT}
          onPress={() => {
            onMark(spec.plantingId, 'have_it');
          }}
          selected={spec.mark === 'have_it'}
          spokenLabel={`${spec.cropName}: ${HAVE_IT}`}
        />
      </View>
      <View style={styles.markChoice}>
        <ChoiceButton
          label={NEED_IT}
          onPress={() => {
            onMark(spec.plantingId, 'need_it');
          }}
          selected={spec.mark === 'need_it'}
          spokenLabel={`${spec.cropName}: ${NEED_IT}`}
        />
      </View>
    </View>
  );
}

function SpecCard({
  spec,
  onMark,
}: {
  readonly spec: ContainerSpec;
  readonly onMark: (plantingId: string, mark: ReadinessMark) => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const [open, setOpen] = useState(false);

  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <View style={styles.headBody}>
          <Text style={styles.name}>{spec.cropName}</Text>
          <Text style={styles.summary}>{spec.summary}</Text>
        </View>
      </View>
      <Marks onMark={onMark} spec={spec} />

      <DisclosureButton
        expanded={open}
        label={open ? HIDE_WHAT_IT_NEEDS : SHOW_WHAT_IT_NEEDS}
        name={`${spec.cropName}: ${open ? HIDE_WHAT_IT_NEEDS : SHOW_WHAT_IT_NEEDS}`}
        onPress={() => {
          setOpen((current) => !current);
        }}
      />

      {open ? (
        <View style={styles.blocks}>
          {spec.blocks.map((block) => (
            <View key={block.heading}>
              <Text accessibilityRole="header" style={styles.blockHeading}>
                {block.heading}
              </Text>
              <Text style={styles.blockBody}>{block.body}</Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

export function ContainerSpecList({
  specs,
  outstanding,
  onMark,
}: {
  readonly specs: readonly ContainerSpec[];
  readonly outstanding: number;
  readonly onMark: (plantingId: string, mark: ReadinessMark) => void;
}): React.JSX.Element | null {
  const styles = useThemed(THEMES);
  if (specs.length === 0) return null;
  const addLabel = putOnTheListLabel(unansweredCount(specs));

  return (
    <View style={styles.list}>
      <Text accessibilityRole="header" style={styles.heading}>
        {WHAT_YOU_NEED_TO_GET}
      </Text>
      {specs.map((spec) => (
        <SpecCard key={spec.plantingId} onMark={onMark} spec={spec} />
      ))}
      <View style={styles.foot}>
        {addLabel === null ? null : (
          <OutlineButton
            label={addLabel}
            onPress={() => {
              for (const spec of specs) {
                if (spec.mark === 'not_said') onMark(spec.plantingId, 'need_it');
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
