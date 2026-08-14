import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import type { ClimateCell, UnitPreferences } from '@trellis/domain';
import { StyleSheet, Text, View } from 'react-native';

import {
  dateOfDayOfYear,
  dayAndMonth,
  deviceDateOf,
  monthName,
  windowDateOf,
} from '../../day/calendar';
import { plantingRoomIsSpent } from '../../entitlement/caps';
import { PLANTING_ROOM_NOTE, roomHeading } from '../../entitlement/copy';
import {
  ALREADY_TICKED,
  BEARING_CLAUSE,
  EVERYTHING_THAT_GROWS_HERE,
  FITS_YOUR_SEASON,
  GROW_IT_ANYWAY,
  INCLUDING_THE_ONES_I_LEFT_OFF,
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
  PURPOSE_CLAUSE,
  CHANGE_SOMETHING,
  everythingBody,
  groupHeading,
  nothingLeftToSowBody,
  shortlistBody,
  shortlistTitle,
} from '../../onboarding/copy';
import type { OnboardingAnswers } from '../../onboarding/answers';
import { carriedTicks, plantListGroups } from '../../onboarding/chosen';
import { shortlistFrom } from '../../onboarding/facts';
import type { Shortlist, ShortlistRow } from '../../onboarding/shortlist';
import { seasonSpanFor, shortlistOpensOn } from '../../onboarding/span';
import type { OnboardingHandle } from '../../onboarding/use-onboarding';
import { textStyle, useThemed } from '../../theme';
import { useClock } from '../../use-clock';
import { ChoiceButton, QuietButton } from '../../ui/controls';
import { Card, CropPick, MissingAnswer, Question, type CardRule } from '../../ui/onboarding';

/**
 * Step seven, and the screen behind it.
 *
 * The shortlist is four out of forty and the plant list is the other
 * thirty-six, and `scenario-plant-list.html` says plainly that the first is only
 * defensible because the second exists: "Without this screen the narrowing is a
 * decision in disguise, and the gardener who came to this product wanting to
 * grow one specific thing has been told no by a screen that never said the
 * word."
 *
 * Nothing is pre-ticked. `component-inputs.html` states that as the rule for
 * this control and the primary stays disabled until something is: the prototype
 * draws three of four ticked because it is showing a filled-in state, not a
 * first paint.
 */

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // The escape route, held off the list by a rule so it never reads as a
    // fifth crop.
    escape: {
      borderTopColor: color('border.hairline', scheme),
      borderTopWidth: tokens.border.hairline,
      marginTop: tokens.space.md,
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
      marginTop: tokens.space.md,
    },
    list: {
      marginTop: tokens.space.md,
    },
    // The one control a struggling crop offers, held off the line above it.
    anyway: {
      marginTop: tokens.space.sm,
    },
    // Each crop on the long list, spaced the way the card spaces them.
    plant: {
      marginBottom: tokens.space.xs,
    },
    // The note about what the plan has room for, over whichever list is up.
    capped: {
      marginTop: tokens.space.md,
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/**
 * What step 7 draws when it cannot narrow anything.
 *
 * Two different facts, and they need two different actions. No place at all
 * means the frost dates behind every bar are missing and the way to give them is
 * the town; a place with an answer about the bed missing means the way is back a
 * step. Neither is a state the flow can reach now that step one routes properly,
 * and both used to be an empty fragment: a shortlist of nothing under a
 * permanently disabled button reading "Tick at least one to carry on".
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
 * Step 7: the crops that suit this bed.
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
  const today = deviceDateOf(useClock());
  const shortlist = shortlistFrom(flow.state.answers, units, flow.catalogue, dayOf(today));
  const place = flow.state.answers.place;
  if (shortlist === null || place === null) return <NothingToNarrow flow={flow} />;
  return (
    <>
      <Narrowing
        answers={flow.state.answers}
        climate={place.climate}
        shortlist={shortlist}
        today={today}
      />
      <PlantingRoom flow={flow} />
      <PickList at={dayOf(today)} flow={flow} rows={shortlist.offered} />
      <CarriedTicks
        at={dayOf(today)}
        flow={flow}
        rows={carriedTicks(shortlist, flow.state.answers.picks)}
      />
      <EscapeRoute flow={flow} />
    </>
  );
}

/**
 * What step 7 says it has done, which is one of two different things.
 *
 * The narrowing either offered something or it did not, and the second is two
 * different silences of its own. Splitting the statement out of the screen keeps
 * the screen a list of four blocks in the order they are drawn, and keeps each
 * of the two decisions where a reader can see it whole.
 *
 * @param props.shortlist - The narrowing, which says which sentence this is.
 * @param props.answers - Everything said so far, which the shortlist line names.
 * @param props.climate - The cell for this place.
 * @param props.today - The day the phone thinks it is.
 */
function Narrowing({
  shortlist,
  answers,
  climate,
  today,
}: {
  readonly shortlist: Shortlist;
  readonly answers: OnboardingAnswers;
  readonly climate: ClimateCell;
  readonly today: string;
}): React.JSX.Element {
  const { offered } = shortlist;
  if (offered.length === 0) {
    return <NothingOffered climate={climate} shortlist={shortlist} today={today} />;
  }
  return (
    <Question
      body={shortlistLine(answers, offered, climate, today)}
      title={shortlistTitle(offered.length)}
    />
  );
}

/**
 * A list of crops to tick, or nothing where there are none.
 *
 * @param props.rows - The crops, in the order they are drawn.
 * @param props.flow - The flow, for what is ticked and what a press does.
 * @param props.at - The day the season bars are drawn against.
 */
function PickList({
  rows,
  flow,
  at,
}: {
  readonly rows: readonly ShortlistRow[];
  readonly flow: OnboardingHandle;
  readonly at: Date;
}): React.JSX.Element | null {
  const styles = useThemed(THEMES);
  if (rows.length === 0) return null;
  return (
    <View style={styles.list}>
      {rows.map((row) => (
        <Pick at={at} flow={flow} key={row.crop.slug} row={row} />
      ))}
    </View>
  );
}

/**
 * The crops the gardener ticked behind the escape route, carried onto step 7.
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
 * @param props.rows - The ticked crops the shortlist did not offer.
 * @param props.flow - The flow.
 * @param props.at - The day the season bars are drawn against.
 */
function CarriedTicks({
  rows,
  flow,
  at,
}: {
  readonly rows: readonly ShortlistRow[];
  readonly flow: OnboardingHandle;
  readonly at: Date;
}): React.JSX.Element | null {
  const styles = useThemed(THEMES);
  if (rows.length === 0) return null;
  return (
    <>
      <Text style={styles.group}>{groupHeading(ALREADY_TICKED, rows.length)}</Text>
      <PickList at={at} flow={flow} rows={rows} />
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
 * was not: the sentence there says "Look at everything that does grow here" and
 * there was no control to do it with.
 *
 * @param props.flow - The flow.
 */
function EscapeRoute({ flow }: { readonly flow: OnboardingHandle }): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View style={styles.escape}>
      <QuietButton
        label={SEE_EVERYTHING_ELSE}
        onPress={() => {
          flow.openPlants(true);
        }}
      />
      <Text style={styles.escapeNote}>{INCLUDING_THE_ONES_I_LEFT_OFF}</Text>
    </View>
  );
}

/**
 * What step 7 says when it has nothing to offer, which is two different facts.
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

/** The day the phone thinks it is, as the instant every date rule takes. */
function dayOf(today: string): Date {
  return new Date(`${today}T00:00:00.000Z`);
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
 * @param props.flow - The flow, for what is ticked and how much room is left.
 */
function PlantingRoom({ flow }: { readonly flow: OnboardingHandle }): React.JSX.Element | null {
  const styles = useThemed(THEMES);
  const left = flow.room.plantings;
  if (left === null || !plantingRoomIsSpent(flow.state.answers.picks, left)) return null;
  return (
    <View style={styles.capped}>
      <Card body={PLANTING_ROOM_NOTE} heading={roomHeading('plantings', left)} />
    </View>
  );
}

/**
 * The line under the title, which names every answer that shaped the list.
 *
 * It says the bearing, the zone, what the bed is for and the month it opens,
 * because a shortlist that did not show its working would be a narrowing the
 * gardener has no way to argue with. `not_sure` and `trying_it` are the two
 * answers that stand for having no preference, and both are real answers rather
 * than defaults filling a gap.
 *
 * The month is the month this list's own earliest crop can go in. It used to be
 * the median last spring frost, which is a fact about the place rather than
 * about the list, so a gardener setting a garden up in August read "starting in
 * April" under four crops they could not sow.
 *
 * @param answers - Everything said so far.
 * @param offered - The crops the shortlist offers, which decide the month.
 * @param climate - The cell for this place.
 * @param today - The day the phone thinks it is.
 * @returns The line.
 */
function shortlistLine(
  answers: OnboardingAnswers,
  offered: readonly ShortlistRow[],
  climate: ClimateCell,
  today: string,
): string {
  const opens = shortlistOpensOn(
    offered.map((row) => row.crop),
    climate,
    dayOf(today),
  );
  return shortlistBody(
    BEARING_CLAUSE[answers.aspect ?? 'not_sure'],
    climate.hardiness_zone,
    PURPOSE_CLAUSE[answers.purpose ?? 'trying_it'],
    opens === null ? '' : monthName(windowDateOf(opens)),
  );
}

/** One row of the shortlist, which is the only place a crop is ticked. */
function Pick({
  row,
  flow,
  at,
}: {
  readonly row: ShortlistRow;
  readonly flow: OnboardingHandle;
  readonly at: Date;
}): React.JSX.Element {
  const place = flow.state.answers.place;
  return (
    <CropPick
      chosen={flow.state.answers.picks.includes(row.crop.slug)}
      name={row.crop.common_name}
      onToggle={() => {
        flow.toggle(row.crop.slug);
      }}
      reason={row.reason}
      span={place === null ? null : seasonSpanFor(row.crop, place.climate, at)}
    />
  );
}

/**
 * One crop on the plant list, which is a card and never a tick box.
 *
 * The list is the product showing its working rather than asking anything: the
 * shortlist is where a crop is chosen, and drawing a tick box on all forty
 * would make the shortlist's narrowing look like a suggestion. A crop that will
 * struggle carries the one control the system gives it, and `growAnyway` is why
 * this is a card with something under the line rather than a row of text.
 *
 * @param props.row - The crop and its reason.
 * @param props.rule - What the rule down the card's edge says about the group.
 * @param props.onGrowAnyway - What the control does, or null where there is none.
 */
function PlantCard({
  row,
  rule,
  onGrowAnyway = null,
}: {
  readonly row: ShortlistRow;
  readonly rule: CardRule | null;
  readonly onGrowAnyway?: (() => void) | null;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View style={styles.plant}>
      <Card body={row.reason} heading={row.crop.common_name} rule={rule}>
        {onGrowAnyway === null ? null : (
          <View style={styles.anyway}>
            <ChoiceButton label={GROW_IT_ANYWAY} onPress={onGrowAnyway} />
          </View>
        )}
      </Card>
    </View>
  );
}

/**
 * The screen behind the escape route: everything that grows here.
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
  const styles = useThemed(THEMES);
  const shortlist = shortlistFrom(
    flow.state.answers,
    units,
    flow.catalogue,
    dayOf(deviceDateOf(useClock())),
  );
  const place = flow.state.answers.place;
  if (shortlist === null || place === null) return <></>;
  const sorted = plantListGroups(shortlist, flow.state.answers.picks);
  const groups: readonly {
    readonly label: string;
    readonly rows: readonly ShortlistRow[];
    readonly rule: CardRule | null;
    readonly offersGrowing: boolean;
  }[] = [
    // A crop leaves the group it came from when it is ticked, whichever group
    // that was. `chosen.ts` holds the rule and the card's own arithmetic behind
    // it; before 2026-08-14 this group was built out of the fitting crops alone,
    // so a crop grown anyway stayed where it was and still offered the control
    // that had just been pressed.
    { label: ALREADY_TICKED, rows: sorted.ticked, rule: 'growth', offersGrowing: false },
    { label: FITS_YOUR_SEASON, rows: sorted.fits, rule: null, offersGrowing: false },
    { label: WILL_STRUGGLE_HERE, rows: sorted.struggles, rule: 'late', offersGrowing: true },
  ];
  const aspect = BEARING_CLAUSE[flow.state.answers.aspect ?? 'not_sure'];
  return (
    <>
      <Question
        body={everythingBody(shortlist.fits.length, aspect, place.climate.hardiness_zone)}
        title={EVERYTHING_THAT_GROWS_HERE}
      />
      <PlantingRoom flow={flow} />
      {groups.map((group) =>
        group.rows.length === 0 ? null : (
          <View key={group.label}>
            <Text style={styles.group}>{groupHeading(group.label, group.rows.length)}</Text>
            {group.rows.map((row) => (
              <PlantCard
                key={row.crop.slug}
                onGrowAnyway={
                  group.offersGrowing
                    ? () => {
                        flow.growAnyway(row.crop.slug);
                      }
                    : null
                }
                row={row}
                rule={group.rule}
              />
            ))}
          </View>
        ),
      )}
    </>
  );
}
