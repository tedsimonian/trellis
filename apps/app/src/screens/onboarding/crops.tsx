import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import type { ClimateCell, UnitPreferences } from '@trellis/domain';
import { StyleSheet, Text, View } from 'react-native';

import { dateOfDayOfYear, deviceDateOf, monthName } from '../../day/calendar';
import { plantingRoomIsSpent } from '../../entitlement/caps';
import { PLANTING_ROOM_NOTE, roomHeading } from '../../entitlement/copy';
import {
  ALREADY_TICKED,
  BEARING_CLAUSE,
  EVERYTHING_THAT_GROWS_HERE,
  FITS_YOUR_SEASON,
  GROW_IT_ANYWAY,
  INCLUDING_THE_ONES_I_LEFT_OFF,
  NOTHING_SUITS_BODY,
  NOTHING_SUITS_YET,
  NOT_ENOUGH_YET_HEADING,
  NOT_ENOUGH_YET_SENTENCE,
  NO_PLACE_HEADING,
  NO_PLACE_SENTENCE,
  TELL_ME_THE_TOWN,
  PLANT_NOTHING_YET,
  SEE_EVERYTHING_ELSE,
  WILL_STRUGGLE_HERE,
  PURPOSE_CLAUSE,
  CHANGE_SOMETHING,
  everythingBody,
  groupHeading,
  plantLabel,
  shortlistBody,
  shortlistTitle,
} from '../../onboarding/copy';
import type { OnboardingAnswers } from '../../onboarding/answers';
import { shortlistFrom } from '../../onboarding/facts';
import type { ShortlistRow } from '../../onboarding/shortlist';
import { seasonSpanFor } from '../../onboarding/span';
import type { OnboardingHandle } from '../../onboarding/use-onboarding';
import { textStyle, useThemed } from '../../theme';
import { useClock } from '../../use-clock';
import { ChoiceButton, PrimaryButton, QuietButton } from '../../ui/controls';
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

/** How many characters of a calendar date are its year. */
const YEAR_LENGTH = 4;

/** The season being drawn, which is the year the phone thinks it is. */
function yearOf(date: string): number {
  return Number(date.slice(0, YEAR_LENGTH));
}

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
  const styles = useThemed(THEMES);
  const today = deviceDateOf(useClock());
  const year = yearOf(today);
  const shortlist = shortlistFrom(flow.state.answers, units, flow.catalogue);
  const place = flow.state.answers.place;
  if (shortlist === null || place === null) return <NothingToNarrow flow={flow} />;
  const { offered } = shortlist;
  if (offered.length === 0) {
    return <Question body={NOTHING_SUITS_BODY} title={NOTHING_SUITS_YET} />;
  }
  return (
    <>
      <Question
        body={shortlistLine(flow.state.answers, place.climate, today)}
        title={shortlistTitle(offered.length)}
      />
      <PlantingRoom flow={flow} />
      <View style={styles.list}>
        {offered.map((row) => (
          <Pick climateYear={year} flow={flow} key={row.crop.slug} row={row} />
        ))}
      </View>
      <View style={styles.escape}>
        <QuietButton
          label={SEE_EVERYTHING_ELSE}
          onPress={() => {
            flow.openPlants(true);
          }}
        />
        <Text style={styles.escapeNote}>{INCLUDING_THE_ONES_I_LEFT_OFF}</Text>
      </View>
    </>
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
 * @param answers - Everything said so far.
 * @param climate - The cell for this place.
 * @param today - The day the phone thinks it is.
 * @returns The line.
 */
function shortlistLine(answers: OnboardingAnswers, climate: ClimateCell, today: string): string {
  const opens = dateOfDayOfYear(today, climate.last_spring_frost.p50_day_of_year);
  return shortlistBody(
    BEARING_CLAUSE[answers.aspect ?? 'not_sure'],
    climate.hardiness_zone,
    PURPOSE_CLAUSE[answers.purpose ?? 'trying_it'],
    opens === null ? '' : monthName(opens),
  );
}

/** Why a row is where it is, which a struggling row states in two sentences. */
function reasonOf(row: ShortlistRow): string {
  return row.struggle === null ? row.reason : `${row.struggle.label}. ${row.reason}`;
}

/** One row of the shortlist, which is the only place a crop is ticked. */
function Pick({
  row,
  flow,
  climateYear,
}: {
  readonly row: ShortlistRow;
  readonly flow: OnboardingHandle;
  readonly climateYear: number;
}): React.JSX.Element {
  const place = flow.state.answers.place;
  return (
    <CropPick
      chosen={flow.state.answers.picks.includes(row.crop.slug)}
      name={row.crop.common_name}
      onToggle={() => {
        flow.toggle(row.crop.slug);
      }}
      reason={reasonOf(row)}
      span={place === null ? null : seasonSpanFor(row.crop, place.climate, climateYear)}
    />
  );
}

/** The one control under step 7, which counts what has been ticked. */
export function ShortlistFoot({ flow }: { readonly flow: OnboardingHandle }): React.JSX.Element {
  const picks = flow.state.answers.picks.length;
  return (
    <PrimaryButton
      disabled={picks === 0}
      label={picks === 0 ? PLANT_NOTHING_YET : plantLabel(picks)}
      onPress={flow.finish}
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
      <Card body={reasonOf(row)} heading={row.crop.common_name} rule={rule}>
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
  const shortlist = shortlistFrom(flow.state.answers, units, flow.catalogue);
  const place = flow.state.answers.place;
  if (shortlist === null || place === null) return <></>;
  const { picks } = flow.state.answers;
  const groups: readonly {
    readonly label: string;
    readonly rows: readonly ShortlistRow[];
    readonly rule: CardRule | null;
    readonly offersGrowing: boolean;
  }[] = [
    {
      label: ALREADY_TICKED,
      rows: shortlist.fits.filter((row) => picks.includes(row.crop.slug)),
      rule: 'growth',
      offersGrowing: false,
    },
    {
      label: FITS_YOUR_SEASON,
      rows: shortlist.fits.filter((row) => !picks.includes(row.crop.slug)),
      rule: null,
      offersGrowing: false,
    },
    {
      label: WILL_STRUGGLE_HERE,
      rows: shortlist.struggles,
      rule: 'late',
      offersGrowing: true,
    },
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
