import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { Keyboard, ScrollView, StyleSheet, Text, View } from 'react-native';

import type { StatusRole } from '../../day/card';
import type { IndexSearch } from '../../garden/find';
import {
  ADD_A_SPACE,
  GARDEN_HEADING,
  GROWING_QUIETLY,
  AT_THE_INDEX,
  NEEDS_YOU_TODAY,
  NOTHING_DATED,
  RESTING,
  gardenMeta,
} from '../../garden/copy';
import {
  INDEX_PILL_PADDING_X,
  INDEX_THUMBNAIL_WIDTH,
  type GardenIndex,
  type SpaceRow,
} from '../../garden/rows';
import { textStyle, useScheme, useThemed } from '../../theme';
import { AppBar, UpPill } from '../app-bar';
import { ContentBlock } from '../block';
import { OutlineButton } from '../controls';
import { GridIcon } from '../icons';
import { Pressable } from '../pressable';
import { useTabBottomInset } from '../screen-edges';
import { TextField } from '../text-field';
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
 *
 * The way into adding a space is on this screen and not only under the plot.
 * The index and the space are the two shapes of one tab, and from four spaces
 * up the tab opens on this one: the row of cards goes with the space it sat
 * under, and until 22 August 2026 the only add card in the app went with it, so
 * a garden that reached four spaces could never reach five. See
 * `garden/add-entry.ts` for the whole rule and what it cost.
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
 * Its width is `INDEX_THUMBNAIL_WIDTH`, which is stated in `garden/rows.ts`
 * because the rule there has to spend it: width the drawing takes is width the
 * line under the name does not get, and two copies of one figure would let the
 * two halves disagree about how much room that line has.
 *
 * The radius is not the app's to choose: the card's own rule names
 * `var(--radius-sm)`, so it is a token rather than the 8 an earlier reading of
 * the card took off a drawn corner.
 *
 * The height is not stated at all. Every box that holds a drawing is one shape,
 * `layout.drawnBoxAspect`, and the 44 the card drew was that shape guessed by
 * eye. The width is the column this thumbnail sits in and the height follows it.
 */
const THUMBNAIL_HEIGHT = INDEX_THUMBNAIL_WIDTH / tokens.layout.drawnBoxAspect;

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
      paddingHorizontal: INDEX_PILL_PADDING_X,
      paddingVertical: tokens.space['2xs'],
    },
    needWord: {
      ...textStyle('label'),
    },
    // The way in to adding a space, under the sentence that closes the list, in
    // the step the space's own column puts between its blocks. That column is
    // where the other add control in this tab stands, so the two are drawn the
    // same distance off what they add to.
    addSpace: {
      paddingTop: tokens.space.lg,
    },
    // The field over the rows, held off them by the step the groups are held
    // apart by, so it reads as one more thing on the list rather than as chrome.
    find: {
      paddingBottom: tokens.space.md,
    },
    // What the screen says where nothing answers to what was typed: a heading
    // and one line, in the shape a space with nothing in it already draws.
    missing: {
      gap: tokens.space['2xs'],
      paddingTop: tokens.space.md,
    },
    missingHeading: {
      ...textStyle('titleMedium'),
      color: color('text.primary', scheme),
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
    // `.index .sum` is `margin: 12px 0 0`, which is `space.sm`. It stood at
    // `space.lg` from the day this screen was drawn, which put the sentence
    // 12dp further off the last row than the card draws it.
    summary: {
      ...textStyle('bodyLarge'),
      ...PROSE_MEASURE,
      color: color('text.secondary', scheme),
      paddingTop: tokens.space.sm,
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
    // A bed at rest. `.index .sp.resting .thumb` is `1px dashed
    // var(--border-strong)`, which is this row's own width with the style and
    // the colour changed and nothing else: the dash is the mark this system
    // already spends on a thing that is present and set apart, so nothing new is
    // minted for resting. Nothing is greyed and nothing is dimmed, because the
    // bed has not gone anywhere.
    thumbResting: {
      borderColor: color('border.strong', scheme),
      borderStyle: 'dashed',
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
        style={[styles.thumb, row.resting && styles.thumbResting]}
        width={INDEX_THUMBNAIL_WIDTH}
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
 * @param props.onAdd - What the control at the foot opens, which is the six
 *        steps that describe one more space.
 */
export function SpaceIndex({
  index,
  plantings,
  search,
  onOpen,
  onAdd,
  onFind,
}: {
  readonly index: GardenIndex;
  readonly plantings: number;
  /** The field over the rows, or null on a rung that draws none. */
  readonly search: IndexSearch | null;
  readonly onOpen: (spaceId: string) => void;
  readonly onAdd: () => void;
  /** What typing into that field does. */
  readonly onFind: (typed: string) => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const tabInset = useTabBottomInset();
  // Every space the gardener has, resting ones included: the card's own table
  // says the count of a gardener's spaces counts a resting bed, "because it is
  // still theirs".
  //
  // The index's own figure and never the rows on the screen, because the field
  // takes rows out of the three groups and this is a fact about the garden.
  const spaces = index.spaces;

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
          <FindField onFind={onFind} search={search} />
          <GroupView heading={NEEDS_YOU_TODAY} onOpen={onOpen} quiet={false} rows={index.asking} />
          <GroupView heading={GROWING_QUIETLY} onOpen={onOpen} quiet rows={index.quiet} />
          {/*
            Third, last, and under a heading of its own.
            `garden-paused-space.html`: "The index is sorted by what needs the
            gardener, and a resting bed needs nothing, so it sits under
            everything that does. Its own group heading is what stops it reading
            as the quietest of the quiet beds, which is a different thing and is
            the group above it."

            It is drawn `quiet`, because the card sets a resting row's name in
            exactly the weight and ink a quiet row's takes.
          */}
          <GroupView heading={RESTING} onOpen={onOpen} quiet rows={index.resting} />
          <NothingFound search={search} />
          {index.summary === null ? null : <Text style={styles.summary}>{index.summary}</Text>}
          {/*
            Last, under the sentence that closes the list, for the reason the
            other add control in this tab is drawn under the roll call it adds
            to: the rows are what the gardener opened this screen to read, and a
            control over them would put the rare job above the frequent one.

            The outlined control, which `component-controls.html` gives one
            meaning: this is worth doing on its own. Not the primary, because
            the subject of this screen is the space that is asking and an ink
            fill here would outrank it; not the quiet control, which means a way
            out; and not a row, because every row on this screen is a place and
            a control shaped like one would say that adding a space is a space.
            An icon in the bar is ruled out too: the controls card permits an
            icon-only control for back, close and camera and nothing else, and
            the trailing slot already states which shape the tab is in.
          */}
          <View style={styles.addSpace}>
            <OutlineButton label={ADD_A_SPACE} onPress={onAdd} />
          </View>
        </ScrollView>
      </ContentBlock>
    </View>
  );
}

/**
 * The field that finds one bed, on the rung that draws one and nowhere else.
 *
 * The list narrows as the gardener types, so the keyboard's own key has nothing
 * left to run and puts itself away instead. There is no control beside the
 * field for the same reason: what the typing did is already on the screen.
 *
 * @param props.search - The field, or null on a rung that draws none.
 * @param props.onFind - What typing does.
 */
function FindField({
  search,
  onFind,
}: {
  readonly search: IndexSearch | null;
  readonly onFind: (typed: string) => void;
}): React.JSX.Element | null {
  const styles = useThemed(THEMES);
  if (search === null) return null;
  return (
    <View style={styles.find}>
      <TextField
        label={search.label}
        onChange={onFind}
        onSubmit={() => {
          Keyboard.dismiss();
        }}
        value={search.typed}
      />
    </View>
  );
}

/**
 * What stands where the rows would be when nothing answers to the typing.
 *
 * A heading and one line, which is the shape a space with nothing in it draws,
 * and no control: the field is the way out and a second offer of it would be
 * two. It stands under the three empty groups rather than in place of them,
 * because a group with no rows draws nothing at all.
 *
 * @param props.search - The field, or null on a rung that draws none.
 */
function NothingFound({
  search,
}: {
  readonly search: IndexSearch | null;
}): React.JSX.Element | null {
  const styles = useThemed(THEMES);
  if (search === null) return null;
  if (search.missingHeading === null || search.missingSentence === null) return null;
  return (
    <View style={styles.missing}>
      <Text style={styles.missingHeading}>{search.missingHeading}</Text>
      <Text style={styles.summary}>{search.missingSentence}</Text>
    </View>
  );
}
