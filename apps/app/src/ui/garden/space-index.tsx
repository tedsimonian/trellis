import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { Keyboard, ScrollView, StyleSheet, Text, View } from 'react-native';

import {
  GARDEN_HEADING,
  GROWING_QUIETLY,
  AT_THE_INDEX,
  NEEDS_YOU_TODAY,
  NOTHING_DATED,
  RESTING,
  gardenMeta,
} from '../../garden/copy';
import type { IndexSearch } from '../../garden/find';
import type { GardenIndex, SpaceRow } from '../../garden/rows';
import { textStyle, useThemed } from '../../theme';
import { AppBar, UpPill } from '../app-bar';
import { ContentBlock } from '../block';
import { GridIcon } from '../icons';
import { PROSE_MEASURE } from '../prose';
import { useTabBottomInset } from '../screen-edges';
import { TextField } from '../text-field';
import { AddSpaceCard, SpaceCardView } from './space-card';

/**
 * The garden overview: one card per space, grouped into what is asking and what
 * is growing quietly, with a card that adds a space last among them.
 *
 * A screen rather than a picker. The answer to "which space needs me" deserves
 * the surface, and a dropdown would hide exactly that fact behind a tap. Both groups are drawn at once and a quiet space is one tap
 * away rather than folded shut, because a gardener looking for the greenhouse
 * should not have to know first whether the greenhouse is fine.
 *
 * Every card is words. It opened with a drawing of the bed until 3 September
 * 2026, and the captain's playtest that day named those drawings first: they
 * take up too much space and do not match the design system. A gardener with
 * eleven spaces reads eleven names down one column now, and the width the
 * drawing took is width the line under the name gets, which `rows.ts` spends on
 * naming more of a bed's crops before it counts the rest.
 *
 * **This is what the Garden tab opens on from two spaces up**, since the
 * captain's playtest of 11 September 2026 asked for an overview of every space
 * in card format. A gardener with one space is routed to that space instead,
 * because a list of one is a click nobody should have to make; see
 * `garden/scale.ts`. It was a ruled list of rows until that day and the rows
 * began at four spaces.
 *
 * Every card says what it wants in a word and never in a count. A number on the
 * six spaces that are perfectly fine is the crowding this screen exists to
 * prevent, and there is no badge on any of them. Kind and urgency are the same
 * axis here as everywhere else, so the word carries the hue and the hue adds
 * nothing the word did not already say.
 *
 * Nothing on this screen is alphabetical, and there are no folders, tags or
 * nesting. A garden is not a filing system.
 *
 * **The way in to adding a space is on this screen and nowhere else**, as the
 * last card in the list, which is the captain's playtest of 11 September 2026:
 * "remove '+ add a space' button since we are now showing that add a space
 * button on the garden overview section". So the overview is the one shape that
 * carries it, and the up control in a space's own bar is what every count below
 * two reaches it by. Until 22 August 2026 the only add card in the app was the
 * one under a space, and a garden that reached four spaces could never reach
 * five; `garden/screen.test.ts` holds the invariant that replaced that rule, at
 * ten counts from nought to forty.
 */

/**
 * The step between any two cards in the list.
 *
 * `space.sm`, which is the step the design system puts between two cards that
 * are read as one list. The rows this list drew until 11 September 2026 sat at
 * `space.2xs`, because each carried a hairline of its own and the hairline was
 * the division; a card carries its own boundary, so the division is the gap.
 */
const CARD_GAP = tokens.space.sm;

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // A group and the heading over it. `.index .grouphd` is `margin: 16px 0 4px`,
    // so the step above a heading is `space.md` and the step under it is
    // `space.2xs`. It had been `space.lg` above, which put every row below the
    // first heading 8dp lower than the card draws it, and 16 lower below the
    // second.
    group: {
      gap: CARD_GAP,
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
    // The card that adds a space, last in the list and held off the card above
    // it by exactly the step that holds any two cards apart, because it is one
    // of them rather than a control under them.
    addSpace: {
      paddingTop: CARD_GAP,
    },
    // The field over the cards, held off them by the step the groups are held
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
    // `.index .sum` is `margin: 12px 0 0`, which is `space.sm`. It stood at
    // `space.lg` from the day this screen was drawn, which put the sentence
    // 12dp further off the last row than the card draws it.
    summary: {
      ...textStyle('bodyLarge'),
      ...PROSE_MEASURE,
      color: color('text.secondary', scheme),
      paddingTop: tokens.space.sm,
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/**
 * One space, as a card.
 *
 * @param props.row - The space.
 * @param props.quiet - True below the rule, where the system sets the name lighter.
 * @param props.onOpen - What tapping it does.
 */
function SpaceCardOf({
  row,
  quiet,
  onOpen,
}: {
  readonly row: SpaceRow;
  readonly quiet: boolean;
  readonly onOpen: (spaceId: string) => void;
}): React.JSX.Element {
  return (
    <SpaceCardView
      meta={row.meta}
      name={row.name}
      need={row.need}
      // A space with no dated thing says so, where a plant with none says
      // nothing at all. A list of beds has to tell a bed with nothing coming
      // apart from one nobody has looked at, and a plant's own row already says
      // where it has got to.
      next={row.next ?? NOTHING_DATED}
      onPress={() => {
        onOpen(row.spaceId);
      }}
      quiet={quiet}
    />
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
        <SpaceCardOf key={row.spaceId} onOpen={onOpen} quiet={quiet} row={row} />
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
          // Nothing acts on this title: the overview is the garden itself
          // rather than a thing the gardener named, so there is no answer here
          // for a pencil to open.
          titleControl={null}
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
          {/*
            Last among the cards and not under them, which is what the captain
            asked for on 11 September 2026: an overview of every space "with a
            add space card in there as well". A card and not the outlined
            control it replaced, because every other thing in this list is a
            card and a control of another shape beneath them would read as
            chrome rather than as the next thing a gardener can do.

            It keeps its place where the field has narrowed the list to nothing,
            because a gardener who looked for a bed they have not described yet
            is exactly the gardener this card is for.
          */}
          <View style={styles.addSpace}>
            <AddSpaceCard onAdd={onAdd} />
          </View>
          {index.summary === null ? null : <Text style={styles.summary}>{index.summary}</Text>}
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
