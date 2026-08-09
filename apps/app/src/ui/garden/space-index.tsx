import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import type { StatusRole } from '../../day/card';
import {
  GARDEN_HEADING,
  GROWING_QUIETLY,
  NEEDS_YOU_TODAY,
  NOTHING_DATED,
  gardenMeta,
} from '../../garden/copy';
import type { GardenIndex, SpaceRow } from '../../garden/rows';
import { textStyle, useScheme, useThemed } from '../../theme';

/**
 * The garden index: one row per space, grouped into what is asking and what is
 * growing quietly.
 *
 * A screen rather than a picker. From four spaces upward the answer to "which
 * space needs me" deserves the surface, and a dropdown would hide exactly that
 * fact behind a tap. Both groups are drawn at once and a quiet space is one tap
 * away rather than folded shut, because a gardener looking for the greenhouse
 * should not have to know first whether the greenhouse is fine.
 *
 * Every row says what it wants in a word and never in a count. A number on the
 * six spaces that are perfectly fine is the crowding this screen exists to
 * prevent, and there is no badge on any of them. Kind and urgency are the same
 * axis here as everywhere else, so the word carries the hue and the hue adds
 * nothing the word did not already say.
 *
 * Nothing on this screen is alphabetical, and there are no folders, tags or
 * nesting. A garden is not a filing system.
 */

/** The colour role each status hue writes its word in. */
const INK_ROLE: Readonly<Record<StatusRole, Parameters<typeof color>[0]>> = {
  late: 'status.late.ink',
  cold: 'status.cold.ink',
  due: 'status.due.ink',
  growth: 'status.growth.ink',
  rest: 'status.rest.ink',
};

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    group: {
      gap: tokens.space['2xs'],
      paddingTop: tokens.space.lg,
    },
    groupHeading: {
      ...textStyle('label'),
      color: color('text.muted', scheme),
    },
    heading: {
      ...textStyle('titleLarge'),
      color: color('text.primary', scheme),
    },
    meta: {
      ...textStyle('bodyMedium'),
      color: color('text.muted', scheme),
    },
    page: {
      backgroundColor: color('bg.canvas', scheme),
      flex: 1,
    },
    pageContent: {
      padding: tokens.layout.screenGutter,
    },
    row: {
      alignItems: 'center',
      borderBottomColor: color('border.hairline', scheme),
      borderBottomWidth: tokens.border.hairline,
      flexDirection: 'row',
      gap: tokens.space.sm,
      minHeight: tokens.touch.control,
      paddingVertical: tokens.space.xs,
    },
    rowBody: {
      flexGrow: 1,
      flexShrink: 1,
      gap: tokens.space['2xs'],
    },
    rowPressed: {
      backgroundColor: color('bg.sunken', scheme),
    },
    // The word on the right of a row. Never a pill and never a badge: a word in
    // its own hue, at the step the system sets status words in.
    say: {
      ...textStyle('label'),
      textAlign: 'right',
    },
    sayQuiet: {
      color: color('text.muted', scheme),
    },
    spaceName: {
      ...textStyle('titleMedium'),
      color: color('text.primary', scheme),
    },
    subheading: {
      ...textStyle('bodyMedium'),
      color: color('text.muted', scheme),
    },
    summary: {
      ...textStyle('bodyLarge'),
      color: color('text.secondary', scheme),
      paddingTop: tokens.space.lg,
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/** One space. */
function SpaceRowView({
  row,
  onOpen,
}: {
  readonly row: SpaceRow;
  readonly onOpen: (spaceId: string) => void;
}): React.JSX.Element {
  const scheme = useScheme();
  const styles = useThemed(THEMES);
  const need = row.need;

  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        onOpen(row.spaceId);
      }}
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
    >
      <View style={styles.rowBody}>
        <Text style={styles.spaceName}>{row.name}</Text>
        <Text style={styles.meta}>{row.meta}</Text>
      </View>
      {need === null ? (
        <Text style={[styles.say, styles.sayQuiet]}>{row.next ?? NOTHING_DATED}</Text>
      ) : (
        <Text style={[styles.say, { color: color(INK_ROLE[need.role], scheme) }]}>{need.word}</Text>
      )}
    </Pressable>
  );
}

/** One of the two groups, or nothing at all where it holds no spaces. */
function GroupView({
  heading,
  rows,
  onOpen,
}: {
  readonly heading: string;
  readonly rows: readonly SpaceRow[];
  readonly onOpen: (spaceId: string) => void;
}): React.JSX.Element | null {
  const styles = useThemed(THEMES);
  if (rows.length === 0) return null;
  return (
    <View style={styles.group}>
      <Text style={styles.groupHeading}>{heading}</Text>
      {rows.map((row) => (
        <SpaceRowView key={row.spaceId} onOpen={onOpen} row={row} />
      ))}
    </View>
  );
}

/**
 * The whole index.
 *
 * @param props.index - The two groups and the sentence under them.
 * @param props.plantings - How many plantings there are across the whole garden.
 * @param props.onOpen - What tapping a space does.
 */
export function SpaceIndex({
  index,
  plantings,
  onOpen,
}: {
  readonly index: GardenIndex;
  readonly plantings: number;
  readonly onOpen: (spaceId: string) => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const spaces = index.asking.length + index.quiet.length;

  return (
    <ScrollView contentContainerStyle={styles.pageContent} style={styles.page}>
      <Text style={styles.heading}>{GARDEN_HEADING}</Text>
      <Text style={styles.subheading}>{gardenMeta(spaces, plantings)}</Text>
      <GroupView heading={NEEDS_YOU_TODAY} onOpen={onOpen} rows={index.asking} />
      <GroupView heading={GROWING_QUIETLY} onOpen={onOpen} rows={index.quiet} />
      {index.summary === null ? null : <Text style={styles.summary}>{index.summary}</Text>}
    </ScrollView>
  );
}
