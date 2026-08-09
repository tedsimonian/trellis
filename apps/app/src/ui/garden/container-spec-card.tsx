import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import type { ReadinessMark } from '@trellis/domain';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg from 'react-native-svg';

import {
  HAVE_IT,
  HIDE_THE_REASON,
  MARK_THEM_OFF,
  NEED_IT,
  NOTHING_OUTSTANDING,
  NOT_SAID,
  SHOW_THE_REASON,
  WHAT_EACH_NEEDS,
  putOnTheListLabel,
} from '../../garden/copy';
import type { ContainerSpec } from '../../garden/spec';
import { textStyle, useThemed } from '../../theme';
import { CountedLine } from '../controls';
import { PlantGlyph } from './plant-glyph';

/**
 * What each plant needs to grow in, one card per plant.
 *
 * The card is closed by default and carries one line: what kind of thing, and
 * how big. That is a specification rather than a description, which is the
 * difference between a gardener standing in a shed being able to check what they
 * own and not. Everything behind the disclosure is the same figure with its
 * working shown, and every one of those figures is read from a curated crop
 * record with three sources behind it. Nothing on this card is chosen and
 * nothing is averaged.
 *
 * The mark is the card's real job. A specification nobody has confirmed is a
 * document, so each card carries three states and the two that mean "not sorted"
 * are counted the same way. It never says buy: where a gardener gets a pot is
 * not this product's business, and what happens next is a job in a window.
 *
 * All four blocks are drawn even where a record publishes nothing for one of
 * them, because a missing block reads as a card that failed to load and the
 * honest statement is that nobody has curated the figure yet.
 */

/** The box the glyph beside a crop's name is drawn in. */
const GLYPH_BOX = tokens.icon.size.lg;

/** What each state of the mark says, and how a screen reader hears it. */
const MARK_WORDS: Readonly<Record<ReadinessMark, string>> = {
  have_it: HAVE_IT,
  need_it: NEED_IT,
  not_said: NOT_SAID,
};

/**
 * The three states as a checkbox hears them.
 *
 * `mixed` for not said, which is the one value in the platform's own vocabulary
 * that means neither yes nor no. Reporting it as unchecked would tell a screen
 * reader the gardener had answered when they had not.
 */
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
      ...textStyle('label'),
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
      borderRadius: tokens.radius.md,
      gap: tokens.touch.gap,
      padding: tokens.space.md,
    },
    // The disclosure. Inline, left aligned and carrying a rule, which is what
    // tells it apart from the quiet control at the foot of the screen.
    disclosure: {
      alignSelf: 'flex-start',
      borderBottomColor: color('border.strong', scheme),
      borderBottomWidth: tokens.border.hairline,
      justifyContent: 'center',
      minHeight: tokens.touch.min,
    },
    disclosureLabel: {
      ...textStyle('bodyMedium'),
      color: color('action.quietLabel', scheme),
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
      ...textStyle('label'),
      color: color('text.muted', scheme),
    },
    list: {
      gap: tokens.space.sm,
    },
    // The mark. An outlined control at the system's own choice size, so the two
    // answers a gardener has are equally easy to give and neither is the default.
    mark: {
      alignItems: 'center',
      borderColor: color('action.outline', scheme),
      borderRadius: tokens.radius.md,
      borderWidth: tokens.border.meaningful,
      justifyContent: 'center',
      minHeight: tokens.touch.min,
      paddingHorizontal: tokens.space.sm,
    },
    markHave: {
      backgroundColor: color('status.growth.surface', scheme),
      borderColor: color('status.growth.line', scheme),
    },
    markLabel: {
      ...textStyle('titleMedium'),
      color: color('action.secondaryLabel', scheme),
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

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/** One plant's card, closed or open. */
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
        <Svg height={GLYPH_BOX} width={GLYPH_BOX}>
          <PlantGlyph archetype={spec.archetype} size={GLYPH_BOX} stage="ready" x={0} y={0} />
        </Svg>
        <View style={styles.headBody}>
          <Text style={styles.name}>{spec.cropName}</Text>
          <Text style={styles.summary}>{spec.summary}</Text>
        </View>
        <Pressable
          accessibilityLabel={`${spec.cropName}: ${MARK_WORDS[spec.mark]}`}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: MARK_CHECKED[spec.mark] }}
          onPress={() => {
            onMark(spec.plantingId, spec.mark);
          }}
          style={({ pressed }) => [
            styles.mark,
            spec.mark === 'have_it' && styles.markHave,
            pressed && styles.markPressed,
          ]}
        >
          <Text style={styles.markLabel}>{MARK_WORDS[spec.mark]}</Text>
        </Pressable>
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => {
          setOpen(!open);
        }}
        style={styles.disclosure}
      >
        <Text style={styles.disclosureLabel}>{open ? HIDE_THE_REASON : SHOW_THE_REASON}</Text>
      </Pressable>

      {open ? (
        <View style={styles.blocks}>
          {spec.blocks.map((block) => (
            <View key={block.heading}>
              <Text style={styles.blockHeading}>{block.heading}</Text>
              <Text style={styles.blockBody}>{block.body}</Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

/**
 * The whole list, and the count of what is still outstanding under it.
 *
 * @param props.specs - One per planting, in the order the gardener added them.
 * @param props.outstanding - How many marks are not have it.
 * @param props.onMark - What tapping a mark does.
 */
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
      <Text style={styles.heading}>{WHAT_EACH_NEEDS}</Text>
      {specs.map((spec) => (
        <SpecCard key={spec.plantingId} onMark={onMark} spec={spec} />
      ))}
      <View style={styles.foot}>
        {/* The count states what is outstanding and leads nowhere, because the
            list it would open is not drawn. The line under it says where the
            marking actually happens, which is on the cards above. */}
        {counted === null ? null : <CountedLine label={counted} />}
        <Text style={styles.footNote}>
          {outstanding === 0 ? NOTHING_OUTSTANDING : MARK_THEM_OFF}
        </Text>
      </View>
    </View>
  );
}
