import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import type { ClimateCell, UnitPreferences } from '@trellis/domain';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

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
import {
  ALREADY_TICKED,
  CANNOT_PLAN_THIS_ONE,
  EVERYTHING_THAT_GROWS_HERE,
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
  TELL_ME_THE_TOWN,
  SEE_EVERYTHING_ELSE,
  WILL_STRUGGLE_HERE,
  CHANGE_SOMETHING,
  everythingBody,
  groupHeading,
  nothingLeftToSowBody,
  shortlistBody,
  shortlistTitle,
} from '../../onboarding/copy';
import { carriedTicks, plantListGroups } from '../../onboarding/chosen';
import type { GrowOutcome } from '../../onboarding/grow-anyway';
import { shortlistFrom } from '../../onboarding/facts';
import type { Shortlist, ShortlistRow } from '../../onboarding/shortlist';
import { seasonSpanFor, shortlistOpensOn } from '../../onboarding/span';
import type { OnboardingHandle } from '../../onboarding/use-onboarding';
import { textStyle, useThemed } from '../../theme';
import { useClock } from '../../use-clock';
import { ChoiceButton, QuietButton } from '../../ui/controls';
import { Card, CropPick, MissingAnswer, Question, type CardRule } from '../../ui/onboarding';
import { StandingFailure } from '../../ui/statements';

/**
 * One step and two screens: everything that grows here, and the shortlist
 * behind it.
 *
 * The plant list moved in front of the shortlist on 5 September 2026, on the
 * captain's own ask for "a step before recommending plants and allowing the user
 * to select the plants they want", so the gardener chooses out of the whole
 * catalogue first and the recommendation answers what they chose.
 *
 * The shortlist is four out of forty and the plant list is the other
 * thirty-six, and `scenario-plant-list.html` says plainly that the shortlist is
 * only defensible because the plant list exists: "Without this screen the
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
    // The control a row on the plant list carries, held off the line above it.
    control: {
      marginTop: tokens.space.sm,
    },
    // Each crop on the long list, spaced the way the card spaces them.
    plant: {
      marginBottom: tokens.space.xs,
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
   * What taking a crop off the plant list does, and what that press did.
   *
   * One handler for both of the list's groups, because both draw one act; the
   * words on the control are the group's and the act is not. The row rather than
   * the slug, because one of the nine struggles is refused; see
   * `onboarding/grow-anyway.ts`. The card draws the refusal off the answer.
   */
  readonly onGrow: (row: ShortlistRow) => GrowOutcome;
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
          rows={props.shortlist.offered}
        />
        <CarriedTicks
          at={at}
          climate={props.climate}
          onToggle={props.onToggle}
          picks={props.picks}
          rows={carriedTicks(props.shortlist, props.picks)}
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
 * A list of crops to tick, or nothing where there are none.
 *
 * @param props - The crops, what is ticked, and what a press does.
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
  /** What is ticked. */
  readonly picks: readonly string[];
  /** What ticking or unticking one does. */
  readonly onToggle: (slug: string) => void;
  /** The cell each season bar is drawn against. */
  readonly climate: ClimateCell;
  /** The day the season bars are drawn against. */
  readonly at: Date;
}

/**
 * The crops the gardener ticked off the whole catalogue, carried onto the
 * shortlist.
 *
 * **An extension to the design system, marked as one.** The plant-list card
 * carries the shortlist into its own first group "so the gardener never loses
 * what they already ticked", and this is that rule read in the other direction:
 * a crop chosen with "Grow it anyway" is the gardener's choice, and the screen
 * that counts those choices on its own button has to be able to show them. It is
 * staged for hand-back in
 * `docs/design-requests/2026-08-14-a-pick-made-behind-the-escape-route.md`.
 *
 * Nothing new is drawn and nothing new is written: the rows are the shortlist's
 * own `CropPick`, the heading is the plant list's own group heading, and both
 * come from vocabulary the system already publishes. Unticking works here, which
 * is the whole reason the rows are controls rather than statements.
 *
 * @param props - The ticked crops the shortlist did not offer, and the rest of
 *        what a list of them is drawn from.
 */
function CarriedTicks(props: PickListProps): React.JSX.Element | null {
  const styles = useThemed(THEMES);
  if (props.rows.length === 0) return null;
  return (
    <>
      <Text style={styles.group}>{groupHeading(ALREADY_TICKED, props.rows.length)}</Text>
      <PickList {...props} />
    </>
  );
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
 * the plant list as well as on the shortlist, because "grow it anyway" is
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

/** One row of the shortlist, which is the only place a crop is ticked. */
function Pick({
  row,
  picks,
  onToggle,
  climate,
  at,
}: PickListProps & { readonly row: ShortlistRow }): React.JSX.Element {
  return (
    <CropPick
      chosen={picks.includes(row.crop.slug)}
      name={row.crop.common_name}
      onToggle={() => {
        onToggle(row.crop.slug);
      }}
      reason={row.reason}
      span={seasonSpanFor(row.crop, climate, at)}
    />
  );
}

/** The control one group's rows carry, and what a press of it does. */
interface PlantChoice {
  /** What the control says, which is the group's own word and never the row's. */
  readonly label: string;
  /** What the press does, and what it did. */
  readonly onChoose: (row: ShortlistRow) => GrowOutcome;
}

/**
 * One crop on the plant list, which is a card and never a tick box.
 *
 * A tick box drawn on all forty rows would make the shortlist's narrowing look
 * like a suggestion, so a crop is taken one row at a time, by pressing a named
 * control under the line.
 *
 * **The shortlist moved from in front of this list to behind it on 5 September
 * 2026**, on the captain's own ask for "a step before recommending plants and
 * allowing the user to select the plants they want". So the gardener chooses
 * from the whole catalogue first and the recommendation answers what they
 * chose, which is the argument for the named control rather than against it:
 * the shortlist is no longer the screen holding the authority a tick box would
 * dilute.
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
 * So both groups carry a control and the words are the only difference between
 * them: `GROW_IT` where there is nothing to overrule, `GROW_IT_ANYWAY` where
 * there is. A design audit running beside this owns the presentation, so what is
 * drawn here is the plainest true thing rather than a shape argued for locally.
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
 * The screen in front of the shortlist: everything that grows here.
 *
 * Three groups, and the gardener's own ticks decide the first one rather than
 * what the shortlist offered. The card's own arithmetic says so: two ticked,
 * thirty-one fitting and seven struggling comes to forty.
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

/** One heading and the rows under it, which is how both lists are built. */
interface PlantGroup {
  readonly label: string;
  readonly rows: readonly ShortlistRow[];
  readonly rule: CardRule | null;
  readonly choice: PlantChoice | null;
}

/**
 * The groups of a plant list, drawn.
 *
 * One drawing for both lists, because the shortlist's escape route and the list
 * of what is already growing are the same cards under the same headings: what
 * separates them is which groups they build and what the control on a row says,
 * and both of those are the caller's. A second copy would be two places for one
 * list to come to look like two.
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
 * Everything that grows here, drawn.
 *
 * @param props - The narrowing, the ticks, and what each control does.
 */
export function PlantsBody(props: NarrowingProps): React.JSX.Element {
  const { shortlist, climate } = props;
  const styles = useThemed(THEMES);
  const sorted = plantListGroups(shortlist, props.picks);
  const groups: readonly PlantGroup[] = [
    // A crop leaves the group it came from when it is ticked, whichever group
    // that was. `chosen.ts` holds the rule and the card's own arithmetic behind
    // it; before 2026-08-14 this group was built out of the fitting crops alone,
    // so a crop grown anyway stayed where it was and still offered the control
    // that had just been pressed. It is also why this group carries no control
    // of its own: the press it would offer has already been made.
    { label: ALREADY_TICKED, rows: sorted.ticked, rule: 'growth', choice: null },
    // Two groups and one act. See `PlantCard` for the decision of 21 August 2026
    // that gave the fitting group a control at all, and for why the word on it
    // is the only thing that separates the two presses.
    {
      label: FITS_YOUR_SEASON,
      rows: sorted.fits,
      rule: null,
      choice: { label: GROW_IT, onChoose: props.onGrow },
    },
    {
      label: WILL_STRUGGLE_HERE,
      rows: sorted.struggles,
      rule: 'late',
      choice: { label: GROW_IT_ANYWAY, onChoose: props.onGrow },
    },
  ];
  return (
    <View style={styles.screen}>
      {props.growing}
      <View style={styles.suggestion}>
        <Question
          body={everythingBody(shortlist.fits.length, climate.hardiness_zone)}
          title={EVERYTHING_THAT_GROWS_HERE}
        />
        <PlantingRoom picks={props.picks} roomLeft={props.roomLeft} />
        <PlantGroups groups={groups} />
      </View>
    </View>
  );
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
 * The plant list, drawn a second time from the same components, because
 * `garden-containers.html` says that is what is behind the question, which is
 * the plant list narrowed to this container. Three groups and one act, exactly
 * as the escape route draws them, and the two things that differ are both said
 * out loud rather than inferred.
 *
 * **The words differ because the act does.** On the plant list a press says the
 * gardener wants to grow something; here it states a fact about a bed they are
 * looking at. So the heading names what they are doing, the line under it says
 * the product will plan for those plants as they stand, and both groups carry
 * one word rather than the plant list's two: nothing here is being overruled,
 * because the plant is in the ground whatever the product thinks of the bed.
 *
 * **The named group carries a control and the ticked group does not.** On the
 * plant list a tick can be taken back on the shortlist; there is no screen
 * behind this one, so a crop named by a mis-press would be a planting the
 * gardener could not reach until the garden had been written.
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
