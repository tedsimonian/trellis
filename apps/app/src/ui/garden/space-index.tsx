import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import type { StatusRole } from '../../day/card';
import {
  GARDEN_HEADING,
  GROWING_QUIETLY,
  AT_THE_INDEX,
  NEEDS_YOU_TODAY,
  NOTHING_DATED,
  gardenMeta,
} from '../../garden/copy';
import type { GardenIndex, SpaceRow } from '../../garden/rows';
import { textStyle, useScheme, useThemed } from '../../theme';
import { AppBar, UpPill } from '../app-bar';
import { ContentBlock } from '../block';
import { GridIcon } from '../icons';
import { Pressable } from '../pressable';
import { useTabBottomInset } from '../screen-edges';
import { SpaceThumbnail } from './space-thumbnail';
import { PROSE_MEASURE } from '../prose';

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
 * Every row is drawn as well as named. A space is a place and a place has a
 * shape, and the index is the surface where that has to survive at scale: a
 * gardener with eleven spaces should still recognise the greenhouse without
 * reading its name.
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

/** The surface each of those words is set on. */
const SURFACE_ROLE: Readonly<Record<StatusRole, Parameters<typeof color>[0]>> = {
  late: 'status.late.surface',
  cold: 'status.cold.surface',
  due: 'status.due.surface',
  growth: 'status.growth.surface',
  rest: 'status.rest.surface',
};

/**
 * The box the drawing at the head of a row sits in.
 *
 * `garden-scale.html` draws `.index .sp .thumb` 56 wide. The width is the
 * system's own and has no token, in the same way the window bar's track height
 * has none.
 *
 * The radius is not the app's to choose: the same rule names `var(--radius-sm)`,
 * so it is a token rather than the 8 an earlier reading of the card took off a
 * drawn corner.
 *
 * The height is not stated at all. Every box that holds a drawing is one shape,
 * `layout.drawnBoxAspect`, and the 44 the card drew was that shape guessed by
 * eye. The width is the column this thumbnail sits in and the height follows it.
 */
const THUMBNAIL_WIDTH = 56;
const THUMBNAIL_HEIGHT = THUMBNAIL_WIDTH / tokens.layout.drawnBoxAspect;

/**
 * How wide the status pill is inside its own edge.
 *
 * `.index .sp .need` is `padding: 4px 10px`. The vertical half is the spacing
 * scale's 2xs step; the horizontal half falls between its xs and sm steps, so it
 * is stated rather than moved onto a step the system did not draw.
 */
const PILL_PADDING_X = 10;

/**
 * The weight a quiet space's name is set in.
 *
 * `.index .sp.quiet .txt b` drops to 500 and to secondary ink, which is how a
 * row below the rule reads as quieter without moving or losing anything. It is
 * the one weight in the app that is not a step of the type scale, because the
 * scale carries the step and not the state.
 */
const QUIET_NAME_WEIGHT = '500';

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // A group and the heading over it. `.index .grouphd` is `margin: 16px 0 4px`,
    // so the step above a heading is `space.md` and the step under it is
    // `space.2xs`. It had been `space.lg` above, which put every row below the
    // first heading 8dp lower than the card draws it, and 16 lower below the
    // second.
    group: {
      gap: tokens.space['2xs'],
      paddingTop: tokens.space.md,
    },
    // The heading over a group: a word and a rule across the rest of the line.
    // The same shape the diary draws over a month, and for the same reason: a
    // heading with nothing beside it reads as a row rather than as a division.
    groupHeading: {
      alignItems: 'baseline',
      flexDirection: 'row',
      gap: tokens.space.sm,
    },
    // `labelSmall` rather than `label`, because `garden-scale.html` draws this
    // heading at 12 and the design system is the source of truth for anything a
    // gardener sees. It is the type floor, and nothing in the app draws under it.
    groupHeadingLabel: {
      ...textStyle('labelSmall'),
      color: color('text.muted', scheme),
    },
    groupHeadingRule: {
      backgroundColor: color('border.hairline', scheme),
      flexGrow: 1,
      flexShrink: 1,
      height: tokens.border.hairline,
    },
    meta: {
      ...textStyle('bodyMedium'),
      color: color('text.muted', scheme),
    },
    // The word on the right of a row that wants something: on its own status
    // surface, which is the pair the sunlight results were measured on. The
    // count badge the system bans is a number on a row that is fine; this is a
    // word on a row that is not, and the system draws it as a pill.
    need: {
      alignItems: 'center',
      borderRadius: tokens.radius.pill,
      flexShrink: 0,
      justifyContent: 'center',
      paddingHorizontal: PILL_PADDING_X,
      paddingVertical: tokens.space['2xs'],
    },
    needWord: {
      ...textStyle('label'),
    },
    // The one block the index is drawn in: the bar and every row take the same
    // left edge and the same width, and the block fills. The index is a list at
    // every width and never a grid: a second region is the widest band's own
    // arrangement and it is ruled and undrawn, so there is nothing to grid into
    // below `layout.bandWideFrom`.
    block: {
      flex: 1,
    },
    page: {
      backgroundColor: color('bg.canvas', scheme),
      flex: 1,
    },
    // `.index` is `padding: 4px var(--gutter) 24px`, which is three different
    // figures and not one: the gutter down both sides, `space.lg` under the last
    // row, and `space.2xs` on top of the first heading over what the bar above
    // already ends on.
    pageContent: {
      paddingBottom: tokens.space.lg,
      paddingHorizontal: tokens.layout.screenGutter,
      paddingTop: tokens.space['2xs'],
    },
    // What a quiet row says instead: when it will next want something, in muted
    // ink and on nothing. A surface here would put a mark on a space that is
    // fine, which is the crowding this screen exists to prevent.
    //
    // `counted` and not `label`. The label step is upper case by definition,
    // because it is the step for a kicker or a status word, and this is a date:
    // `garden-scale.html` draws `.index .sp .rest` in mixed case on no transform
    // at all, and a shouted date reads as a warning on a row that is fine.
    rest: {
      ...textStyle('counted'),
      color: color('text.muted', scheme),
      flexShrink: 0,
      textAlign: 'right',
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
    spaceName: {
      ...textStyle('titleMedium'),
      color: color('text.primary', scheme),
    },
    spaceNameQuiet: {
      color: color('text.secondary', scheme),
      fontWeight: QUIET_NAME_WEIGHT,
    },
    summary: {
      ...textStyle('bodyLarge'),
      ...PROSE_MEASURE,
      color: color('text.secondary', scheme),
      paddingTop: tokens.space.lg,
    },
    // The frame around a row's drawing. A hairline, where the carousel card's is
    // two: this box is a fifth of the area and the heavier line would be most of
    // what a gardener saw of it.
    thumb: {
      backgroundColor: color('bg.sunken', scheme),
      borderColor: color('border.hairline', scheme),
      borderRadius: tokens.radius.sm,
      borderWidth: tokens.border.hairline,
      overflow: 'hidden',
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/** One space. */
function SpaceRowView({
  row,
  quiet,
  onOpen,
}: {
  readonly row: SpaceRow;
  /** True below the rule, where the system sets the name lighter. */
  readonly quiet: boolean;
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
      <SpaceThumbnail
        height={THUMBNAIL_HEIGHT}
        scene={row.scene}
        style={styles.thumb}
        width={THUMBNAIL_WIDTH}
      />
      <View style={styles.rowBody}>
        <Text style={[styles.spaceName, quiet && styles.spaceNameQuiet]}>{row.name}</Text>
        {/*
          One line, and never two. `garden-scale.html` draws every row of its own
          index at one line under the name, and a row that takes a second one
          pushes every row below it down the screen: an allotment with its crops
          spelled out took this row from about 68dp to about 130dp. What the row
          says is capped in `rows.ts`, which is where the rule belongs; this is
          the floor under it, because a container the gardener named themselves
          has no length the content rule can hold it to. It is the same guard the
          switcher's own card already puts on the same line.
        */}
        <Text numberOfLines={1} style={styles.meta}>
          {row.meta}
        </Text>
      </View>
      {need === null ? (
        <Text style={styles.rest}>{row.next ?? NOTHING_DATED}</Text>
      ) : (
        <View style={[styles.need, { backgroundColor: color(SURFACE_ROLE[need.role], scheme) }]}>
          <Text style={[styles.needWord, { color: color(INK_ROLE[need.role], scheme) }]}>
            {need.word}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

/** One of the two groups, or nothing at all where it holds no spaces. */
function GroupView({
  heading,
  rows,
  quiet,
  onOpen,
}: {
  readonly heading: string;
  readonly rows: readonly SpaceRow[];
  /** True for the group below the rule, which is drawn quieter throughout. */
  readonly quiet: boolean;
  readonly onOpen: (spaceId: string) => void;
}): React.JSX.Element | null {
  const styles = useThemed(THEMES);
  if (rows.length === 0) return null;
  return (
    <View style={styles.group}>
      <View style={styles.groupHeading}>
        <Text style={styles.groupHeadingLabel}>{heading}</Text>
        <View style={styles.groupHeadingRule} />
      </View>
      {rows.map((row) => (
        <SpaceRowView key={row.spaceId} onOpen={onOpen} quiet={quiet} row={row} />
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
  const tabInset = useTabBottomInset();
  const spaces = index.asking.length + index.quiet.length;

  return (
    <View style={[styles.page, { paddingBottom: tabInset }]}>
      <ContentBlock style={styles.block}>
        <AppBar
          leading={null}
          meta={gardenMeta(spaces, plantings)}
          title={GARDEN_HEADING}
          trailing={<UpPill glyph={GridIcon} label={AT_THE_INDEX} onPress={null} />}
        />
        <ScrollView contentContainerStyle={styles.pageContent}>
          <GroupView heading={NEEDS_YOU_TODAY} onOpen={onOpen} quiet={false} rows={index.asking} />
          <GroupView heading={GROWING_QUIETLY} onOpen={onOpen} quiet rows={index.quiet} />
          {index.summary === null ? null : <Text style={styles.summary}>{index.summary}</Text>}
        </ScrollView>
      </ContentBlock>
    </View>
  );
}
