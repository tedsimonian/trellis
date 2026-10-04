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
  NOT_SAID,
  SHOW_WHAT_IT_NEEDS,
  WHAT_EACH_NEEDS,
  putOnTheListLabel,
} from './copy';
import { MARK_LABEL_ROLE, MARK_SHAPE, MARK_SHAPE_SIZE, markBoxStyle } from './mark-appearance';
import type { ContainerSpec } from './spec';
import { textStyle, useScheme, useThemed } from '../ui/theme';
import { CountedLine, DisclosureButton } from '../ui/controls';
import { CheckIcon } from '../ui/icons';
import { Pressable } from '../ui/pressable';

const SHAPE_TO_WORD_GAP = 6;

const MARK_WORDS: Readonly<Record<ReadinessMark, string>> = {
  have_it: HAVE_IT,
  need_it: NEED_IT,
  not_said: NOT_SAID,
};

// `mixed` is the one value in the platform's own checkbox vocabulary that means neither yes nor no.
const MARK_CHECKED: Readonly<Record<ReadinessMark, boolean | 'mixed'>> = {
  have_it: true,
  need_it: false,
  not_said: 'mixed',
};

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
    mark: {
      alignItems: 'center',
      borderRadius: tokens.radius.md,
      flexDirection: 'row',
      gap: SHAPE_TO_WORD_GAP,
      justifyContent: 'center',
      minHeight: tokens.touch.min,
      paddingHorizontal: tokens.space['2xs'],
    },
    markBox: markBoxStyle('box', scheme),
    markBoxUnanswered: markBoxStyle('dashedBox', scheme),
    markLabel: {
      ...textStyle('titleMedium'),
    },
    markPressed: {
      backgroundColor: color('bg.sunken', scheme),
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

function Mark({
  spec,
  onMark,
}: {
  readonly spec: ContainerSpec;
  readonly onMark: (plantingId: string, current: ReadinessMark) => void;
}): React.JSX.Element {
  const scheme = useScheme();
  const styles = useThemed(THEMES);
  const shape = MARK_SHAPE[spec.mark];

  return (
    <Pressable
      accessibilityLabel={`${spec.cropName}: ${MARK_WORDS[spec.mark]}`}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: MARK_CHECKED[spec.mark] }}
      onPress={() => {
        onMark(spec.plantingId, spec.mark);
      }}
      style={({ pressed }) => [styles.mark, pressed && styles.markPressed]}
    >
      {shape === 'tick' ? (
        <CheckIcon color={color(MARK_LABEL_ROLE.have_it, scheme)} size={MARK_SHAPE_SIZE} />
      ) : (
        <View style={shape === 'dashedBox' ? styles.markBoxUnanswered : styles.markBox} />
      )}
      <Text style={[styles.markLabel, { color: color(MARK_LABEL_ROLE[spec.mark], scheme) }]}>
        {MARK_WORDS[spec.mark]}
      </Text>
    </Pressable>
  );
}

function SpecCard({
  spec,
  onMark,
}: {
  readonly spec: ContainerSpec;
  readonly onMark: (plantingId: string, current: ReadinessMark) => void;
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
        <Mark onMark={onMark} spec={spec} />
      </View>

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
  readonly onMark: (plantingId: string, current: ReadinessMark) => void;
}): React.JSX.Element | null {
  const styles = useThemed(THEMES);
  if (specs.length === 0) return null;
  const counted = putOnTheListLabel(outstanding);

  return (
    <View style={styles.list}>
      <Text accessibilityRole="header" style={styles.heading}>
        {WHAT_EACH_NEEDS}
      </Text>
      {specs.map((spec) => (
        <SpecCard key={spec.plantingId} onMark={onMark} spec={spec} />
      ))}
      <View style={styles.foot}>
        {counted === null ? null : <CountedLine label={counted} />}
        <Text style={styles.footNote}>
          {outstanding === 0 ? NOTHING_OUTSTANDING : MARK_THEM_OFF}
        </Text>
      </View>
    </View>
  );
}
