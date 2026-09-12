import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import type { ClimateCell, UnitPreferences } from '@trellis/domain';
import { useState } from 'react';
import { Keyboard, ScrollView, StyleSheet, Text, View } from 'react-native';

import {
  dateOfDayOfYear,
  dayAndMonth,
  dayStartOf,
  deviceDateOf,
  monthName,
  windowDateOf,
} from '../../day/calendar';
import { plantingRoomIsSpent } from '../../entitlement/caps';
import { PLANTING_ROOM_NOTE, roomHeading } from '../../entitlement/copy';
import { useContainerWidth } from '../../layout/use-width';
import {
  ALREADY_ADDED,
  CANNOT_PLAN_THIS_ONE,
  CONDITION_LABEL,
  EVERY_PLANT_THERE_IS,
  FILTER_LABEL,
  FITS_YOUR_SEASON,
  GROW_IT,
  GROW_IT_ANYWAY,
  INCLUDING_THE_ONES_I_LEFT_OFF,
  IT_IS_GROWING_HERE,
  IT_IS_NOT_IN_HERE,
  NAME_WHAT_IS_ALREADY_THERE,
  WHAT_IS_GROWING_IN_IT,
  ALREADY_NAMED,
  NOTHING_LEFT_TO_SOW,
  NOTHING_SUITS_BODY,
  NOTHING_SUITS_YET,
  NOT_ENOUGH_YET_HEADING,
  NOT_ENOUGH_YET_SENTENCE,
  NO_PLACE_HEADING,
  NO_PLACE_SENTENCE,
  SEARCH_PLANTS,
  SHOW_AS_GRID,
  SHOW_AS_LIST,
  STATUS_LABEL,
  TELL_ME_THE_TOWN,
  SEE_EVERYTHING_ELSE,
  WILL_STRUGGLE_HERE,
  CHANGE_SOMETHING,
  conditionRowLabel,
  groupHeading,
  nothingLeftToSowBody,
  nothingMatchedLine,
  shortlistBody,
  shortlistTitle,
} from '../../onboarding/copy';
import {
  CATALOGUE_COLUMN_GAP,
  CATALOGUE_FILTERS,
  catalogueArrangement,
  catalogueColumns,
  catalogueCounts,
  gridLines,
  narrowedCatalogue,
  type CatalogueArrangement,
  type CatalogueFilter,
} from '../../onboarding/catalogue';
import { plantListGroups, shortlistRows } from '../../onboarding/chosen';
import {
  CONDITION_INK,
  CONDITION_MARK_GAP,
  CONDITION_SHAPE,
  CONDITION_SHAPE_SIZE,
  CONDITION_SHAPE_TO_WORD_GAP,
  conditionBoxStyle,
} from '../../onboarding/condition-appearance';
import {
  refusingCondition,
  type ConditionMark,
  type ConditionVerdict,
  type CropStatus,
  type GrowingCondition,
  type Struggle,
} from '../../onboarding/conditions';
import type { GrowOutcome, GrowRequest } from '../../onboarding/grow-anyway';
import { shortlistFrom } from '../../onboarding/facts';
import type { CatalogueRow, Shortlist, ShortlistRow } from '../../onboarding/shortlist';
import { seasonSpanFor, shortlistOpensOn } from '../../onboarding/span';
import type { OnboardingHandle } from '../../onboarding/use-onboarding';
import { textStyle, useScheme, useThemed } from '../../theme';
import { useClock } from '../../use-clock';
import { ChoiceButton, QuietButton } from '../../ui/controls';
import { CheckIcon, CrossIcon } from '../../ui/icons';
import { Card, CropPick, MissingAnswer, Note, Question, type CardRule } from '../../ui/onboarding';
import { StandingFailure } from '../../ui/statements';
import { TextField } from '../../ui/text-field';

/**
 * One step and two screens: the catalogue of every plant there is, and the
 * shortlist behind it.
 *
 * The plant list moved in front of the shortlist on 5 September 2026, on the
 * captain's own ask for "a step before recommending plants and allowing the user
 * to select the plants they want", so the gardener chooses out of the whole
 * catalogue first and the recommendation answers what they chose. That screen
 * became the catalogue on 11 September 2026, and `PlantsBody` below is where
 * that is argued.
 *
 * The shortlist is a few of the curated set and the catalogue is the whole of
 * it, and `scenario-plant-list.html` says plainly that the shortlist is only
 * defensible because the screen in front of it exists: "Without this screen the
 * narrowing is a decision in disguise, and the gardener who came to this product
 * wanting to grow one specific thing has been told no by a screen that never
 * said the word." That argument is about the two screens both being there rather
 * than about which of them comes first, so it reads the same either way round.
 *
 * Nothing is pre-ticked. `component-inputs.html` states that as the rule for
 * this control and the primary stays disabled until something is: the prototype
 * draws three of four ticked because it is showing a filled-in state, not a
 * first paint.
 */

/**
 * What colour each status codes a card in.
 *
 * The captain asked for it in one line: "Each card can be color coded based on
 * there status or grouping." So the colour is read off the status and nowhere
 * else, which is what keeps the rule down a card's edge, the word under its
 * heading and the filter that selected it saying one thing about one crop.
 *
 * A total `Record`, so a fourth status cannot reach the catalogue without
 * somebody having chosen its hue. `due` is the middle one because a crop that
 * will struggle is a warning rather than a refusal, and `ui/onboarding.tsx`
 * carries the argument for that rule existing at all.
 */
const STATUS_RULE: Readonly<Record<CropStatus, CardRule>> = {
  fits_here: 'growth',
  will_struggle: 'due',
  cannot_grow_here: 'late',
};

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // The three blocks of the reading order, at the step `space-view.tsx` puts
    // between the blocks of a screen: what is here, what I suggest, and the way
    // to everything else. The captain played this view on 11 September 2026 and
    // called it "cramped and hard to navigate", and what made it so was that it
    // had no blocks at all: every piece of it stood in one run and held itself
    // off its neighbour with a margin of its own, so nothing on the screen said
    // which pieces belonged together.
    screen: {
      gap: tokens.space.lg,
    },
    // What I suggest, which is the statement, the note about room, and the
    // crops under them. One step in, because these really are one block and the
    // gap between blocks has to read as the larger of the two.
    suggestion: {
      gap: tokens.space.md,
    },
    // The escape route, held off the list by a rule so it never reads as a
    // fifth crop. The gap above it is the screen's, so the rule is the whole of
    // what this holds.
    escape: {
      borderTopColor: color('border.hairline', scheme),
      borderTopWidth: tokens.border.hairline,
      paddingTop: tokens.space.sm,
    },
    escapeNote: {
      ...textStyle('bodyMedium'),
      color: color('text.muted', scheme),
      marginTop: tokens.space['2xs'],
      textAlign: 'center',
    },
    group: {
      ...textStyle('label'),
      color: color('text.muted', scheme),
      marginBottom: tokens.space.xs,
    },
    // The control a row carries, held off the line above it.
    control: {
      marginTop: tokens.space.sm,
    },
    // Each crop on a headed list, spaced the way the card spaces them.
    plant: {
      marginBottom: tokens.space.xs,
    },
    // The catalogue's own chrome: the field, the filters and the one press that
    // changes the arrangement, each held one step off the last.
    chrome: {
      gap: tokens.space.sm,
      marginTop: tokens.space.md,
    },
    // The filters, which run off the trailing edge rather than stacking. Four
    // controls stacked is four rows of chrome standing over a list the captain
    // has already called cramped.
    filters: {
      columnGap: tokens.touch.gap,
      flexDirection: 'row',
    },
    // Every plant the narrowing left, held off the chrome above it. It wraps
    // the whole grid rather than one line, so the step between the chrome and
    // the first card is stated once.
    list: {
      marginTop: tokens.space.md,
    },
    // One line of the grid. Its cards stretch to the tallest of them, so a line
    // of three draws one boundary rather than three of different heights.
    line: {
      columnGap: CATALOGUE_COLUMN_GAP,
      flexDirection: 'row',
      marginBottom: tokens.space.xs,
    },
    // One card's share of its line, and the empty share a short last line ends
    // on. Both take the same share, which is what stops a last card of one
    // drawing three times the width of every card above it.
    cell: {
      flex: 1,
    },
    // The conditions, wrapped rather than stacked. Eight rows down a card's own
    // length is the tall card the playtest asked to have made shorter, and the
    // set is the same on every card, so a gardener reads the wrap once and scans
    // the marks afterwards.
    marks: {
      columnGap: CONDITION_MARK_GAP,
      flexDirection: 'row',
      flexWrap: 'wrap',
      marginTop: tokens.space.xs,
      rowGap: tokens.space['2xs'],
    },
    // One condition: its shape, then its name.
    mark: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: CONDITION_SHAPE_TO_WORD_GAP,
    },
    // The one shape that is an outline rather than a glyph, which is the row
    // nobody has answered.
    markBox: conditionBoxStyle(scheme),
    markLabel: {
      ...textStyle('counted'),
    },
    // What a card says where the crop has already been added, in place of the
    // control it would otherwise carry.
    added: {
      ...textStyle('counted'),
      color: color('text.muted', scheme),
      marginTop: tokens.space.sm,
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/**
 * What either screen of this step draws when it cannot narrow anything.
 *
 * Two different facts, and they need two different actions. No place at all
 * means the frost dates behind every bar are missing and the way to give them is
 * the town; a place with an answer about the bed missing means the way is back a
 * step. Neither is a state the flow can reach now that step one routes properly,
 * and both used to be an empty fragment: a shortlist of nothing under a
 * permanently disabled button reading "Tick at least one to carry on".
 *
 * It speaks for the whole catalogue as well as for the shortlist, because the
 * two screens read one narrowing: a `useNarrowing` that answers null answers
 * null on both of them, so drawing the card on one and an empty fragment on the
 * other would put the blank stage back on the screen the gardener meets first.
 *
 * @param props.flow - The flow.
 */
function NothingToNarrow({ flow }: { readonly flow: OnboardingHandle }): React.JSX.Element {
  if (flow.state.answers.place === null) {
    return (
      <MissingAnswer
        action={TELL_ME_THE_TOWN}
        heading={NO_PLACE_HEADING}
        onAction={flow.typeATown}
        sentence={NO_PLACE_SENTENCE}
      />
    );
  }
  return (
    <MissingAnswer
      action={CHANGE_SOMETHING}
      heading={NOT_ENOUGH_YET_HEADING}
      onAction={flow.back}
      sentence={NOT_ENOUGH_YET_SENTENCE}
    />
  );
}

/**
 * Everything the two narrowing screens are drawn from, whichever act reached
 * them.
 *
 * Stated rather than taken off a flow, because two acts reach these screens and
 * only one of them has a flow behind it. `scenario-add-planting.html` says the
 * component is setting up's own and that "four things about the answer are not"
 * the same: the list is shorter, the line names a place rather than the answers
 * just given, what is already growing is carried on to it, and the month is this
 * month. All four fall out of the values below, which is why the drawing needs
 * no branch for which act it is serving.
 */
export interface NarrowingProps {
  /** The narrowing itself, already computed against this place and this day. */
  readonly shortlist: Shortlist;
  /** The cell for this place, which every season bar is drawn against. */
  readonly climate: ClimateCell;
  /** The day the phone thinks it is, as its own calendar states it. */
  readonly today: string;
  /** What the gardener has ticked, in the order they ticked it. */
  readonly picks: readonly string[];
  /** How many more plantings the plan holds, or null where it sets no ceiling. */
  readonly roomLeft: number | null;
  /** What ticking or unticking one crop does. */
  readonly onToggle: (slug: string) => void;
  /**
   * Where the escape route goes.
   *
   * Two flows and two destinations, which is why it is a handler rather than a
   * screen name. Setting up draws the whole catalogue as the step in front of
   * the shortlist, so this is the way back to it; adding a plant to a bed that
   * already exists still opens it over the top.
   */
  readonly onSeeEverything: () => void;
  /**
   * What taking a crop off the catalogue does, and what that press did.
   *
   * One handler for every card, because every card draws one act; the words on
   * the control are the status's and the act is not. The crop and its refusing
   * condition rather than the slug, because one of the struggles is refused; see
   * `onboarding/grow-anyway.ts`. The card draws the refusal off the answer.
   *
   * A `GrowRequest` rather than a `ShortlistRow`, since 11 September 2026: a
   * catalogue card holds a report rather than a row, and the struggle it hands
   * over is the one its status was decided on. A `ShortlistRow` satisfies the
   * shape as it stands, so the list of what is already growing still calls this
   * with one.
   */
  readonly onGrow: (asked: GrowRequest) => GrowOutcome;
  /**
   * What is already growing here, drawn first of the three blocks, or nothing.
   *
   * A node rather than a list, because it is the space's own drawing carried on
   * rather than one of this screen's: "Not a new component, and not a fourth
   * group on the escape-route screen." It was the chip row under the line until
   * 11 September 2026, when the captain's playtest moved it to the head of the
   * reading order and made it the plant list the Garden tab draws. Setting up has
   * no garden behind it and passes nothing.
   */
  readonly growing?: React.ReactNode;
  /**
   * How much room the container has for each crop, keyed on slug, or nothing.
   *
   * The captain's last ask of 11 September 2026: "we need a way for them to add
   * it to a container, and know how many they can plant based on the container
   * restrictions and the plant guide." Only the flow that adds a plant to a bed
   * the gardener already has can answer it, because only there is a real
   * `Container` in hand; setting up holds `ContainerFacts`, which carries the
   * kind, the depth and the medium and no measured ground at all. That is the
   * captain's own wording as well, which says "when we add a plant to a
   * container", so the two onboarding flows pass nothing and the row draws no
   * line.
   *
   * A crop the space has nowhere to put carries no entry rather than a nought,
   * because there is no container for a figure to be about; `unplacedIn` is what
   * says so on the control at the foot of the screen.
   */
  readonly room?: ReadonlyMap<string, string>;
}

/**
 * The crops that suit this bed, which is the second screen of that step.
 *
 * @param props.flow - The flow.
 * @param props.units - The gardener's own units.
 */
export function ShortlistScreen({
  flow,
  units,
}: {
  readonly flow: OnboardingHandle;
  readonly units: UnitPreferences;
}): React.JSX.Element {
  const narrowing = useNarrowing(flow, units);
  if (narrowing === null) return <NothingToNarrow flow={flow} />;
  return <ShortlistBody {...narrowing} />;
}

/**
 * The crops that suit this bed, drawn.
 *
 * @param props - The narrowing, the ticks, and what each control does.
 */
export function ShortlistBody(props: NarrowingProps): React.JSX.Element {
  const at = dayStartOf(props.today);
  const styles = useThemed(THEMES);
  return (
    <View style={styles.screen}>
      {props.growing}
      <View style={styles.suggestion}>
        <Narrowing climate={props.climate} shortlist={props.shortlist} today={props.today} />
        <PlantingRoom picks={props.picks} roomLeft={props.roomLeft} />
        <PickList
          at={at}
          climate={props.climate}
          onToggle={props.onToggle}
          picks={props.picks}
          room={props.room}
          rows={shortlistRows(props.shortlist, props.picks)}
        />
      </View>
      <EscapeRoute onSeeEverything={props.onSeeEverything} />
    </View>
  );
}

/**
 * The flow's own state, in the shape both screens read.
 *
 * One adapter for the two of them, so the flow is named in one place and the
 * drawing in none. It reads the clock as well as the answers, because the
 * narrowing is computed against a day and two screens reading it separately is
 * how the shortlist and the escape route come to disagree about which
 * crops the year has run down past.
 *
 * @param flow - The flow.
 * @param units - The gardener's own units.
 * @returns Everything the drawing reads, or null where there is nothing to narrow.
 */
function useNarrowing(flow: OnboardingHandle, units: UnitPreferences): NarrowingProps | null {
  const today = deviceDateOf(useClock());
  const shortlist = shortlistFrom(flow.state.answers, units, flow.catalogue, dayStartOf(today));
  const place = flow.state.answers.place;
  if (shortlist === null || place === null) return null;
  return {
    shortlist,
    climate: place.climate,
    today,
    picks: flow.state.answers.picks,
    roomLeft: flow.room.plantings,
    onToggle: flow.toggle,
    // The whole catalogue is the step in front of the shortlist on both of
    // these flows, so the way through to it is the way back.
    onSeeEverything: flow.back,
    onGrow: flow.grow,
  };
}

/**
 * What the shortlist says it has done, which is one of two different things.
 *
 * The narrowing either offered something or it did not, and the second is two
 * different silences of its own. Splitting the statement out of the screen keeps
 * the screen a list of four blocks in the order they are drawn, and keeps each
 * of the two decisions where a reader can see it whole.
 *
 * @param props.shortlist - The narrowing, which says which sentence this is.
 * @param props.climate - The cell for this place.
 * @param props.today - The day the phone thinks it is.
 */
function Narrowing({
  shortlist,
  climate,
  today,
}: {
  readonly shortlist: Shortlist;
  readonly climate: ClimateCell;
  readonly today: string;
}): React.JSX.Element {
  const { offered } = shortlist;
  if (offered.length === 0) {
    return <NothingOffered climate={climate} shortlist={shortlist} today={today} />;
  }
  return (
    <Question
      body={shortlistLine(offered, climate, today)}
      title={shortlistTitle(offered.length)}
    />
  );
}

/**
 * Every crop the shortlist draws, or nothing where there are none.
 *
 * **One list rather than two, since the captain's playtest of 11 September
 * 2026**: "Remove the 'Already ticked', instead on the list item, show a remove
 * icon, we will assume anything on that list is what they want to plant." The
 * crops taken off the whole catalogue used to stand under a heading of their
 * own, saying in words what each row now says for itself by carrying the
 * control that takes it off. `shortlistRows` is the order, so which crops the
 * screen draws is decided in the pure half rather than by an array spread here.
 *
 * @param props - The crops, what is chosen, and what a press does.
 */
function PickList(props: PickListProps): React.JSX.Element | null {
  if (props.rows.length === 0) return null;
  return (
    <View>
      {props.rows.map((row) => (
        <Pick {...props} key={row.crop.slug} row={row} />
      ))}
    </View>
  );
}

/** What a list of tickable crops is drawn from. */
interface PickListProps {
  /** The crops, in the order they are drawn. */
  readonly rows: readonly ShortlistRow[];
  /** What the gardener has added. */
  readonly picks: readonly string[];
  /** What adding or removing one does. */
  readonly onToggle: (slug: string) => void;
  /** The cell each season bar is drawn against. */
  readonly climate: ClimateCell;
  /** The day the season bars are drawn against. */
  readonly at: Date;
  /** How much room the container has for each crop, keyed on slug, or nothing. */
  readonly room?: ReadonlyMap<string, string> | undefined;
}

/**
 * The way through to the full curated set, which every narrowing screen carries.
 *
 * `voice-rules.html` states it as a rule of the product rather than of this
 * screen: "A shortlist that cannot be escaped is a decision in disguise. Every
 * narrowing screen carries a way through to the full curated set." So it is
 * drawn under an empty shortlist as well as under a full one, where until now it
 * was not: the sentence there said "Look at everything that does grow here" and
 * there was no control to do it with. That sentence went on 11 September 2026,
 * because the control under it now says where the gardener goes next; see
 * `NOTHING_SUITS_BODY`.
 *
 * It is the way **back** from 5 September 2026 rather than a way forward,
 * because the whole catalogue is the step in front of the shortlist now rather
 * than a screen behind it. What the card asks for is that a narrowing screen
 * carry a control reaching the full curated set, which is a claim about where
 * the control goes and not about which direction it travels, so the rule is kept
 * as written and `useNarrowing` is the only thing that moved.
 *
 * @param props.onSeeEverything - What it reaches.
 */
function EscapeRoute({
  onSeeEverything,
}: {
  readonly onSeeEverything: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View style={styles.escape}>
      <QuietButton label={SEE_EVERYTHING_ELSE} onPress={onSeeEverything} />
      <Text style={styles.escapeNote}>{INCLUDING_THE_ONES_I_LEFT_OFF}</Text>
    </View>
  );
}

/**
 * What the shortlist says when it has nothing to offer, which is two different
 * facts.
 *
 * `nothing_curated` is the honest failure the plant-list card names: no curated
 * record suits this place. `nothing_left_to_sow` is the year having run out,
 * which is the state the captain accepted on 13 August 2026 as the cost of a
 * shortlist that only offers what can still be sown.
 *
 * Both carry the escape route, because both are a narrowing.
 *
 * @param props.shortlist - The narrowing, which says which silence this is.
 * @param props.climate - The cell for this place.
 * @param props.today - The day the phone thinks it is.
 */
function NothingOffered({
  shortlist,
  climate,
  today,
}: {
  readonly shortlist: Shortlist;
  readonly climate: ClimateCell;
  readonly today: string;
}): React.JSX.Element {
  const outOfYear = shortlist.offeredNothingBecause === 'nothing_left_to_sow';
  const frost = dateOfDayOfYear(today, climate.first_autumn_frost.p50_day_of_year);
  return (
    <Question
      body={
        outOfYear && frost !== null ? nothingLeftToSowBody(dayAndMonth(frost)) : NOTHING_SUITS_BODY
      }
      title={outOfYear ? NOTHING_LEFT_TO_SOW : NOTHING_SUITS_YET}
    />
  );
}

/**
 * What the agent says once the plan has room for no more plantings.
 *
 * Above whichever list is up rather than under it, which is the placement rule
 * the failure card sets: the ticks are what the note is about. It is drawn on
 * the catalogue as well as on the shortlist, because "grow it anyway" is
 * refused by the same ceiling and a screen that refused silently would be a
 * control that does not behave.
 *
 * @param props.picks - What is ticked.
 * @param props.roomLeft - How much room is left, or null where there is no ceiling.
 */
function PlantingRoom({
  picks,
  roomLeft,
}: {
  readonly picks: readonly string[];
  readonly roomLeft: number | null;
}): React.JSX.Element | null {
  if (roomLeft === null || !plantingRoomIsSpent(picks, roomLeft)) return null;
  return <Card body={PLANTING_ROOM_NOTE} heading={roomHeading('plantings', roomLeft)} />;
}

/**
 * The line under the title: the zone the list was picked for, and the month it
 * opens.
 *
 * It named the bearing and what the bed was for as well until 5 September 2026,
 * and both went with the questions that asked them; the sentence is shorter for
 * it rather than poorer, because neither clause ever changed a row.
 *
 * The month is the month this list's own earliest crop can go in. It used to be
 * the median last spring frost, which is a fact about the place rather than
 * about the list, so a gardener setting a garden up in August read "starting in
 * April" under four crops they could not sow.
 *
 * @param offered - The crops the shortlist offers, which decide the month.
 * @param climate - The cell for this place.
 * @param today - The day the phone thinks it is.
 * @returns The line.
 */
function shortlistLine(
  offered: readonly ShortlistRow[],
  climate: ClimateCell,
  today: string,
): string {
  const opens = shortlistOpensOn(
    offered.map((row) => row.crop),
    climate,
    dayStartOf(today),
  );
  return shortlistBody(
    climate.hardiness_zone,
    opens === null ? null : monthName(windowDateOf(opens)),
  );
}

/**
 * One row of the shortlist, which is the only place a crop is added or removed.
 *
 * **The conditions stand where the sentence stood, since the captain's playtest
 * of 11 September 2026**: "Remove the description, and show the list of
 * conditions instead". It is the catalogue's own `ConditionMarks` rather than a
 * second drawing of the same report, because two displays of one fact drift and
 * a gardener comparing the shortlist against the catalogue behind it would be
 * reading two answers about one crop.
 *
 * **What that costs is the two sowing days, and it is named rather than
 * hidden.** The row's own sentence carried "I will not sow it until 14 August,
 * and I will take no sowing after 4 September", which is the captain's decision
 * of 24 August 2026 that a row a crop can be taken from carries those two days.
 * The sowing-time condition still says whether the timing is met, so the fact
 * survives and the dates do not; it is staged for hand-back in
 * `docs/design-requests/2026-09-12-a-shortlist-row-that-reads.md`.
 *
 * @param props.row - The crop, its report and its season.
 * @param props.picks - What the gardener has added.
 * @param props.onToggle - What adding or removing this crop does.
 * @param props.climate - The cell the season bar is drawn against.
 * @param props.at - The day the season bar is drawn against.
 * @param props.room - How much room each container has, or nothing on the onboarding flows.
 */
function Pick({
  row,
  picks,
  onToggle,
  climate,
  at,
  room,
}: PickListProps & { readonly row: ShortlistRow }): React.JSX.Element {
  return (
    <CropPick
      chosen={picks.includes(row.crop.slug)}
      name={row.crop.common_name}
      onToggle={() => {
        onToggle(row.crop.slug);
      }}
      room={room?.get(row.crop.slug) ?? null}
      span={seasonSpanFor(row.crop, climate, at)}
    >
      <ConditionMarks verdicts={row.report.verdicts} />
    </CropPick>
  );
}

/** The control one group's rows carry, and what a press of it does. */
interface PlantChoice {
  /** What the control says, which is the group's own word and never the row's. */
  readonly label: string;
  /** What the press does, and what it did. */
  readonly onChoose: (asked: GrowRequest) => GrowOutcome;
}

/**
 * One crop of the list of what is already growing, which is a card and never a
 * tick box.
 *
 * A tick box drawn on every row would make the shortlist's narrowing look like
 * a suggestion, so a crop is taken one row at a time, by pressing a named
 * control under the line.
 *
 * **It drew the plant list's rows as well until 11 September 2026**, when that
 * screen became the catalogue and `CatalogueCard` took its cards over, so
 * `GrowingBody` is the one reader left. The decision below is recorded here
 * because it was made here and because both cards keep it; `CataloguePress` is
 * where the control it settled is drawn now.
 *
 * **The plant list stood in front of the shortlist rather than behind it from
 * 5 September 2026**, on the captain's own ask for "a step before recommending
 * plants and allowing the user to select the plants they want". So the gardener
 * chooses from the whole catalogue first and the recommendation answers what
 * they chose, which is the argument for the named control rather than against
 * it: the shortlist is no longer the screen holding the authority a tick box
 * would dilute.
 *
 * **What the captain settled on 21 August 2026 is which rows carry that
 * control.** Until then only the struggling group had one, so a gardener could
 * press "Grow it anyway" through to a crop this app says will fail and could not
 * reach a cucumber it says will thrive: the tenth walkthrough pressed both
 * melons on the long list of a deep bed and the ticks did not move. The harder
 * the app judged a crop, the easier it was to insist on it, which is backwards.
 * The decision is that this is a question about how the control is drawn and not
 * about whether the crop can be reached, and that making the good crops
 * unreachable to protect the shortlist's authority costs more than it buys while
 * the failing ones stay reachable.
 *
 * So every row carries a control and the words are the only difference between
 * them: `GROW_IT` where there is nothing to overrule and `GROW_IT_ANYWAY` where
 * there is, which is the pair `CataloguePress` draws. The words here are the
 * group's own instead, because naming a plant already standing in the bed is
 * one act whichever group it falls in. A design audit running beside this owns
 * the presentation, so what is drawn here is the plainest true thing rather
 * than a shape argued for locally.
 *
 * A press the app cannot honour replaces that control rather than sitting above
 * it. A failure the app has to say normally goes over the control that failed,
 * because that control is the retry the message offers; this one offers no
 * retry, so leaving the button under it would be a second press asking the same
 * question and getting the same answer. `NoticeStrip` draws the day's own
 * refusal the same way, with nothing under it. Only a struggling row can reach
 * it, because only a struggling row has a struggle to refuse.
 *
 * @param props.row - The crop and its reason.
 * @param props.rule - What the rule down the card's edge says about the group.
 * @param props.choice - The group's control, or null where the group offers none.
 */
function PlantCard({
  row,
  rule,
  choice = null,
}: {
  readonly row: ShortlistRow;
  readonly rule: CardRule | null;
  readonly choice?: PlantChoice | null;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const [refused, setRefused] = useState(false);
  return (
    <View style={styles.plant}>
      <Card body={row.reason} heading={row.crop.common_name} rule={rule}>
        {choice === null ? null : (
          <View style={styles.control}>
            {refused ? (
              // The row's own sentence, not a second one written for this card.
              // Standing, because it has replaced the control rather than being
              // raised over it: a refusal offers no retry, so the card is what
              // this row now says and letting it go would put the refused
              // control back where the gardener had just been told there is no
              // route.
              <StandingFailure heading={CANNOT_PLAN_THIS_ONE} sentence={row.reason} />
            ) : (
              <ChoiceButton
                label={choice.label}
                onPress={() => {
                  setRefused(choice.onChoose(row) === 'no_route');
                }}
              />
            )}
          </View>
        )}
      </Card>
    </View>
  );
}

/**
 * The screen in front of the shortlist: every plant there is.
 *
 * A thin adapter over `useNarrowing`, exactly as `ShortlistScreen` is. What the
 * catalogue draws, and why the three headed groups became three statuses on the
 * cards themselves, is `PlantsBody`'s own docblock.
 *
 * @param props.flow - The flow.
 * @param props.units - The gardener's own units.
 */
export function PlantsScreen({
  flow,
  units,
}: {
  readonly flow: OnboardingHandle;
  readonly units: UnitPreferences;
}): React.JSX.Element {
  const narrowing = useNarrowing(flow, units);
  if (narrowing === null) return <NothingToNarrow flow={flow} />;
  return <PlantsBody {...narrowing} />;
}

/** One heading and the rows under it, which is how the list is built. */
interface PlantGroup {
  readonly label: string;
  readonly rows: readonly ShortlistRow[];
  readonly rule: CardRule | null;
  readonly choice: PlantChoice | null;
}

/**
 * The headed groups of a list of crops, drawn.
 *
 * One drawing for two lists until 11 September 2026, because the shortlist's
 * escape route and the list of what is already growing were the same cards
 * under the same headings: what separated them was which groups they built and
 * what the control on a row said, and both of those are the caller's. The
 * escape route became the catalogue that day and draws its own cards, so
 * `GrowingBody` is the one caller left; the shape is kept as it is, because
 * what it takes from a caller is what makes a second list cost no second copy.
 *
 * A group with nothing in it draws nothing at all, heading included, because a
 * heading over no rows is a claim about a garden that is not true.
 *
 * @param props.groups - The groups, in the order they are drawn.
 */
function PlantGroups({ groups }: { readonly groups: readonly PlantGroup[] }): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <>
      {groups.map((group) =>
        group.rows.length === 0 ? null : (
          <View key={group.label}>
            <Text style={styles.group}>{groupHeading(group.label, group.rows.length)}</Text>
            {group.rows.map((row) => (
              <PlantCard choice={group.choice} key={row.crop.slug} row={row} rule={group.rule} />
            ))}
          </View>
        ),
      )}
    </>
  );
}

/**
 * The catalogue of every plant there is, drawn.
 *
 * The captain played this view on 11 September 2026 and asked for the whole of
 * it: "Clean up this view, the UI and UX is aweful and cramped. Make the item
 * cards shorter and make it a grid format so we can see more at one time, but on
 * smaller screens make it a list", then "Have a dynamic list / grid view option,
 * and have it filterable and searchable", and "We want to list every plant there
 * is, and allow the user to make the decision."
 *
 * So what is drawn is every plant the catalogue holds, narrowed by what the
 * gardener typed and pressed and never by what the product thinks of their
 * garden. `onboarding/catalogue.ts` holds every one of those decisions, because
 * which plants a search leaves and how many cards stand across a band are claims
 * a test can make without a renderer.
 *
 * **Three groups became three statuses on the cards themselves.** The headings
 * went with the prose: the filter row carries the grouping now, each chip saying
 * how many plants that status holds, and a card states and colours its own. That
 * is what lets one list hold every plant at once, which is what the playtest
 * asked for and what three headings over three lists could not do.
 *
 * **The description and the roll call of what already grows here are gone**, on
 * the captain's own words: the description "can removed, and also the list of
 * what currently grows here can be removed as well since it is redundant to have
 * that information when the previous screen had it". So this body draws neither,
 * and `ShortlistBody` still draws the roll call, which is the screen the captain
 * meant by the previous one.
 *
 * @param props - The narrowing, the ticks, and what each control does.
 */
export function PlantsBody(props: NarrowingProps): React.JSX.Element {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<CatalogueFilter>('everything');
  const [arrangement, setArrangement] = useState<CatalogueArrangement | null>(null);
  const width = useContainerWidth();
  const catalogue = props.shortlist.catalogue;
  return (
    <>
      <Question title={EVERY_PLANT_THERE_IS} />
      <PlantingRoom picks={props.picks} roomLeft={props.roomLeft} />
      <CatalogueChrome
        arrangement={catalogueArrangement(arrangement, width)}
        counts={catalogueCounts(catalogue, search)}
        filter={filter}
        onArrange={setArrangement}
        onFilter={setFilter}
        onSearch={setSearch}
        search={search}
      />
      <CatalogueRows
        columns={catalogueColumns(arrangement, width)}
        onGrow={props.onGrow}
        picks={props.picks}
        rows={narrowedCatalogue(catalogue, { filter, search })}
        search={search}
      />
    </>
  );
}

/**
 * The field, the filters and the one press that changes the arrangement.
 *
 * Three controls and no heading over any of them, because the captain met this
 * view as cramped and each of the three says what it is on itself: the field
 * draws its own label above itself, a filter says the status and how many plants
 * are in it, and the arrangement control says what pressing it does rather than
 * what is drawn now.
 *
 * **That label is drawn rather than announced alone**, which is the correction
 * of 12 September 2026. The field passed `labelled={false}` until then, on the
 * premise that it carried its own name, and that premise was false here: an
 * unlabelled `TextField` draws no name above itself and states no placeholder
 * inside itself, so `SEARCH_PLANTS` reached it as an accessibility label alone,
 * and the screen's own heading is `Every plant`, which asks nothing. So a
 * sighted gardener met an empty rounded box at every width in both palettes.
 * The two other fields in the app that draw no label each stand under a heading
 * asking that same question in those same words, which is the reason this one
 * could not borrow.
 *
 * The filters run off the trailing edge rather than stacking, which is the
 * carousel's own arrangement in `ui/garden/space-carousel.tsx`: four controls
 * stacked is four rows of chrome standing over the list they narrow.
 *
 * @param props.search - Whatever is in the field.
 * @param props.filter - Which status the gardener asked for.
 * @param props.counts - How many plants each filter would leave.
 * @param props.arrangement - Which arrangement is drawn.
 * @param props.onSearch - What typing does.
 * @param props.onFilter - What pressing a filter does.
 * @param props.onArrange - What pressing the arrangement control does.
 */
function CatalogueChrome({
  search,
  filter,
  counts,
  arrangement,
  onSearch,
  onFilter,
  onArrange,
}: {
  readonly search: string;
  readonly filter: CatalogueFilter;
  readonly counts: Readonly<Record<CatalogueFilter, number>>;
  readonly arrangement: CatalogueArrangement;
  readonly onSearch: (next: string) => void;
  readonly onFilter: (next: CatalogueFilter) => void;
  readonly onArrange: (next: CatalogueArrangement) => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const grid = arrangement === 'grid';
  return (
    <View style={styles.chrome}>
      <TextField
        label={SEARCH_PLANTS}
        onChange={onSearch}
        onSubmit={() => {
          // The list narrows as the gardener types, so the keyboard's own key
          // has nothing left to run and puts itself away instead. That is
          // `ui/garden/space-index.tsx`'s own reading of the same field.
          Keyboard.dismiss();
        }}
        value={search}
      />
      <ScrollView
        contentContainerStyle={styles.filters}
        horizontal
        showsHorizontalScrollIndicator={false}
      >
        {CATALOGUE_FILTERS.map((each) => (
          <ChoiceButton
            key={each}
            label={groupHeading(FILTER_LABEL[each], counts[each])}
            onPress={() => {
              onFilter(each);
            }}
            selected={each === filter}
          />
        ))}
      </ScrollView>
      <QuietButton
        label={grid ? SHOW_AS_LIST : SHOW_AS_GRID}
        onPress={() => {
          onArrange(grid ? 'list' : 'grid');
        }}
      />
    </View>
  );
}

/**
 * What a line of the grid is keyed on.
 *
 * The first card's own slug, which is unique across the catalogue and stable
 * while the gardener narrows, so a line keeps its identity as cards leave it.
 * `gridLines` never returns an empty line, so the second arm is unreachable; it
 * is written rather than asserted, because a thrown error over a key would cost
 * the gardener the whole screen.
 *
 * @param line - One line of the grid, padded to the column count.
 * @returns The key.
 */
function lineKey(line: readonly (CatalogueRow | null)[]): string {
  return line[0]?.crop.slug ?? '';
}

/**
 * Every plant the gardener's own narrowing left, as lines of cards.
 *
 * A line is a row of cells that each take an equal share of it, which is what
 * makes one drawing serve both arrangements: a list is that grid at one column.
 * `gridLines` pads a short last line, so a last card of one is drawn the width
 * of every card above it rather than three times it.
 *
 * A search that matched nothing draws its own line rather than an empty screen,
 * because an empty screen under a field the gardener has just typed into reads
 * as the product having failed.
 *
 * @param props.rows - The plants to draw, in the order they are drawn.
 * @param props.columns - How many cards stand across.
 * @param props.picks - What the gardener has ticked.
 * @param props.search - Whatever is in the field.
 * @param props.onGrow - What taking a crop does.
 */
function CatalogueRows({
  rows,
  columns,
  picks,
  search,
  onGrow,
}: {
  readonly rows: readonly CatalogueRow[];
  readonly columns: number;
  readonly picks: readonly string[];
  readonly search: string;
  readonly onGrow: (asked: GrowRequest) => GrowOutcome;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  if (rows.length === 0) return <Note>{nothingMatchedLine(search)}</Note>;
  return (
    <View style={styles.list}>
      {gridLines(rows, columns).map((line) => (
        <View key={lineKey(line)} style={styles.line}>
          {line.map((row, index) =>
            row === null ? (
              <View key={`gap-${String(index)}`} style={styles.cell} />
            ) : (
              <View key={row.crop.slug} style={styles.cell}>
                <CatalogueCard added={picks.includes(row.crop.slug)} onGrow={onGrow} row={row} />
              </View>
            ),
          )}
        </View>
      ))}
    </View>
  );
}

/**
 * One plant of the catalogue, which is a name, a status and the conditions.
 *
 * It carries no sentence at all, which is the whole of what the playtest asked
 * for: "THe descriptions on each cards are incorrect most of the time and do not
 * make sense. Instead of it being dynamic, have a list of conditions and show a
 * checkmark, and a x mark based on which conditions your garden and environment
 * meet with the plant."
 *
 * So the status under the heading, the colour down the edge and every mark in
 * the card are three readings of one report, and none of them is written prose.
 * The status is the card's `body`, which keeps the crop's name at the heading
 * step rather than promoting it to the answer step a card with no body draws.
 *
 * **A crop already added is greyed out and stays where it is**, which is the
 * captain's playtest of 11 September 2026: "if we go to add more plants, the
 * plants we already added should be disabled or highlighted in some way to show
 * we already added it. Or we can just grey it out and show a watermark saying
 * already added." Filtering it out instead would make a list the gardener is
 * scanning shorter every time they add something, so the card keeps its place,
 * takes the sunken ground, and says `ALREADY_ADDED` where its control stood.
 *
 * @param props.row - The crop and every condition answered against this garden.
 * @param props.added - Whether the gardener has already taken this crop.
 * @param props.onGrow - What taking it does.
 */
function CatalogueCard({
  row,
  added,
  onGrow,
}: {
  readonly row: CatalogueRow;
  readonly added: boolean;
  readonly onGrow: (asked: GrowRequest) => GrowOutcome;
}): React.JSX.Element {
  const { status } = row.report;
  return (
    <Card
      body={STATUS_LABEL[status]}
      heading={row.crop.common_name}
      rule={STATUS_RULE[status]}
      taken={added}
    >
      <ConditionMarks verdicts={row.report.verdicts} />
      <CatalogueFoot added={added} onGrow={onGrow} row={row} />
    </Card>
  );
}

/**
 * What stands at the foot of a card, which is a control or a statement.
 *
 * A crop the gardener has already added says so and carries no control: the
 * press it would offer has already been made, and the way to take it back is
 * the control on that crop's own row of the shortlist behind this screen.
 *
 * @param props.row - The crop and its report.
 * @param props.added - Whether the gardener has already taken it.
 * @param props.onGrow - What taking it does.
 */
function CatalogueFoot({
  row,
  added,
  onGrow,
}: {
  readonly row: CatalogueRow;
  readonly added: boolean;
  readonly onGrow: (asked: GrowRequest) => GrowOutcome;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  if (added) return <Text style={styles.added}>{ALREADY_ADDED}</Text>;
  return <CataloguePress onGrow={onGrow} row={row} />;
}

/**
 * The one control a card carries, and what it says when the press is refused.
 *
 * **Every card carries it, at every status**, which is the captain's own ruling:
 * "If they decide to plant something that is clearly impossible to grow, we
 * provide the necessary information, but it is ultimately there decision to go
 * forward with it." So a crop this garden cannot grow is reached the same way a
 * crop that fits is, and the crosses on the card are the information.
 *
 * Two of the refusals are the product saying it has no plan it could build
 * rather than the garden being wrong, and those are the two the press cannot go
 * through; `CAN_BE_OVERRULED` in `onboarding/conditions.ts` carries the whole
 * argument, and the measured evidence behind it is in `AGENTS.md`. Where that
 * happens the card says so in the refusing condition's own words and drops the
 * control, because a refusal offers no retry and a second press would ask the
 * same question and get the same answer.
 *
 * **The struggle handed over is the refusing one and never the first unmet
 * one.** The card is coloured by its status, so the struggle the press reads has
 * to be the one the status was decided on; `refusingCondition` is that reading.
 *
 * @param props.row - The crop and its report.
 * @param props.onGrow - What taking it does.
 */
function CataloguePress({
  row,
  onGrow,
}: {
  readonly row: CatalogueRow;
  readonly onGrow: (asked: GrowRequest) => GrowOutcome;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const [refusal, setRefusal] = useState<Struggle | null>(null);
  const refusing = refusingCondition(row.report);
  return (
    <View style={styles.control}>
      {refusal === null ? (
        <ChoiceButton
          label={row.report.status === 'fits_here' ? GROW_IT : GROW_IT_ANYWAY}
          onPress={() => {
            const outcome = onGrow({ crop: row.crop, struggle: refusing });
            if (outcome === 'no_route') setRefusal(refusing);
          }}
        />
      ) : (
        // Standing, because it has replaced the control rather than being raised
        // over it: a refusal offers no retry, so the card is what this row now
        // says and letting it go would put the refused control back where the
        // gardener had just been told there is no route.
        <StandingFailure heading={CANNOT_PLAN_THIS_ONE} sentence={refusal.reason} />
      )}
    </View>
  );
}

/**
 * Every condition, ticked or crossed against this garden.
 *
 * The captain's own comparison is a pricing table: "Think of how we do pricing
 * plants and we show what the plan comes with and what it doesn't. We can use
 * something similar with growing conditions that every plant uses." The set is
 * the same on every card and in the same order, so a gardener reads the rows
 * once and scans the marks afterwards.
 *
 * They wrap rather than stacking, which is the departure from the aligned column
 * a pricing table draws: eight rows down a card is the tall card the same
 * playtest asked to have made shorter, and a wrapped row of eight marks is
 * readable at a glance while a card three across is not tall enough to hold a
 * column. That is staged in the design request rather than decided quietly.
 *
 * @param props.verdicts - Every condition, answered, in the catalogue's order.
 */
function ConditionMarks({
  verdicts,
}: {
  readonly verdicts: readonly ConditionVerdict[];
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View style={styles.marks}>
      {verdicts.map((verdict) => (
        <ConditionRow condition={verdict.condition} key={verdict.condition} mark={verdict.mark} />
      ))}
    </View>
  );
}

/**
 * One condition: its shape, then its name.
 *
 * The row is one accessible element carrying the answer in words, because a
 * screen reader announcing eight names and no marks tells the gardener nothing
 * at all; `conditionRowLabel` in `onboarding/copy.ts` writes it.
 *
 * The name takes the mark's own ink, which is the have-or-need mark's idiom in
 * `ui/garden/container-spec-card.tsx` read across: the shape carries the answer
 * and the colour agrees with it, so neither is left doing the job alone.
 *
 * @param props.condition - Which condition.
 * @param props.mark - What this garden answered.
 */
function ConditionRow({
  condition,
  mark,
}: {
  readonly condition: GrowingCondition;
  readonly mark: ConditionMark;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const scheme = useScheme();
  return (
    <View accessible accessibilityLabel={conditionRowLabel(condition, mark)} style={styles.mark}>
      <ConditionGlyph mark={mark} />
      <Text style={[styles.markLabel, { color: color(CONDITION_INK[mark], scheme) }]}>
        {CONDITION_LABEL[condition]}
      </Text>
    </View>
  );
}

/**
 * The shape one condition is drawn as.
 *
 * Three shapes rather than two, and the third is the dashed box the have-or-need
 * mark already publishes for a row nobody has answered. All three take the same
 * side, so a row's words never move when its answer changes.
 *
 * @param props.mark - What this garden answered.
 */
function ConditionGlyph({ mark }: { readonly mark: ConditionMark }): React.JSX.Element {
  const styles = useThemed(THEMES);
  const scheme = useScheme();
  const ink = color(CONDITION_INK[mark], scheme);
  const shape = CONDITION_SHAPE[mark];
  if (shape === 'tick') return <CheckIcon color={ink} size={CONDITION_SHAPE_SIZE} />;
  if (shape === 'cross') return <CrossIcon color={ink} size={CONDITION_SHAPE_SIZE} />;
  return <View style={styles.markBox} />;
}

/** Everything the list of what is already growing is drawn from. */
export interface GrowingProps {
  /**
   * The narrowing, computed for this container on this day.
   *
   * `garden/already-growing.ts` builds it. It offers nothing, so `offered` is
   * empty and `size` is nought: the product is not recommending a crop here, the
   * gardener is naming one.
   */
  readonly list: Shortlist;
  /** What the gardener has named, in the order they named it. */
  readonly named: readonly string[];
  /** Names or unnames one crop. */
  readonly onName: (slug: string) => void;
}

/**
 * The second screen of question six: what is already growing in the container.
 *
 * The curated set narrowed to this container, because `garden-containers.html`
 * says that is what is behind the question. Three groups and one act, which is
 * how the escape route drew every crop until 11 September 2026; it became the
 * catalogue that day and this is the one caller of `PlantGroups` left. The two
 * things that differ from that screen are both said out loud rather than
 * inferred.
 *
 * **The words differ because the act does.** On the catalogue a press says the
 * gardener wants to grow something; here it states a fact about a bed they are
 * looking at. So the heading names what they are doing, the line under it says
 * the product will plan for those plants as they stand, and every group carries
 * one word rather than the catalogue's two: nothing here is being overruled,
 * because the plant is in the ground whatever the product thinks of the bed.
 *
 * **The named group carries a control and a ticked card does not.** A crop
 * ticked on the catalogue can be unticked on the shortlist that follows it;
 * there is no screen behind this one, so a crop named by a mis-press would be a
 * planting the gardener could not reach until the garden had been written.
 *
 * Every string here is an extension to the design system, marked as one where it
 * is written in `onboarding/copy.ts` and staged in
 * `docs/design-requests/2026-08-29-what-is-already-growing-in-it.md`.
 *
 * @param props - The narrowing, what has been named, and what naming one does.
 */
export function GrowingBody(props: GrowingProps): React.JSX.Element {
  const sorted = plantListGroups(props.list, props.named);
  // One act for all three groups, because naming a crop and taking the name back
  // are the same press on a list where nothing can be refused. `no_route` is
  // unreachable here for the reason `growingList` gives: a plant already in the
  // ground has no route in left to plan.
  const name: PlantChoice = {
    label: IT_IS_GROWING_HERE,
    onChoose: (row) => {
      props.onName(row.crop.slug);
      return 'picked';
    },
  };
  const groups: readonly PlantGroup[] = [
    {
      label: ALREADY_NAMED,
      rows: sorted.ticked,
      rule: 'growth',
      choice: { ...name, label: IT_IS_NOT_IN_HERE },
    },
    { label: FITS_YOUR_SEASON, rows: sorted.fits, rule: null, choice: name },
    { label: WILL_STRUGGLE_HERE, rows: sorted.struggles, rule: 'late', choice: name },
  ];
  return (
    <>
      <Question body={NAME_WHAT_IS_ALREADY_THERE} title={WHAT_IS_GROWING_IN_IT} />
      <PlantGroups groups={groups} />
    </>
  );
}
