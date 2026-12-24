import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import {
  dateOfClimateDayInSeason,
  formatIsoDate,
  keepsAnOutdoorSeason,
  parseIsoDate,
  seasonYearOfDay,
  type CalendarDay,
  type ClimateCell,
  type GrowingPlace,
  type UnitPreferences,
} from '@trellis/domain';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import {
  dayAndMonth,
  dayMonthAndYear,
  dayStartOf,
  deviceDateOf,
  monthName,
  windowDateOf,
  yearOf,
} from '../../model/calendar';
import { plantingRoomIsSpent } from '../../entitlement/caps';
import { PLANTING_ROOM_NOTE, roomHeading } from '../../entitlement/copy';
import {
  ANY_TIME_SHORTLIST_BODY,
  CANNOT_PLAN_THIS_ONE,
  FITS_YOUR_SEASON,
  GOOD_TO_GROW_HERE,
  IT_IS_GROWING_HERE,
  IT_IS_NOT_IN_HERE,
  NAME_WHAT_IS_ALREADY_THERE,
  WHAT_IS_GROWING_IN_IT,
  ALREADY_NAMED,
  NOTHING_LEFT_TO_SOW,
  NOTHING_SUITS_BODY,
  ALL_ALREADY_HERE_BODY,
  NOTHING_SUITS_YET,
  NO_FLOWERS_FIT,
  NO_FLOWERS_FIT_BODY,
  NO_FOOD_FITS,
  NO_FOOD_FITS_BODY,
  TOO_LATE_FOR_FLOWERS,
  TOO_LATE_FOR_FLOWERS_BODY,
  TOO_LATE_FOR_FOOD,
  TOO_LATE_FOR_FOOD_BODY,
  CHANGE_YOUR_ANSWER,
  HERBS_FOR_A_WINDOW,
  HERBS_FOR_A_WINDOW_BODY,
  CLOSEST_FOR_SHADE,
  MAY_STRUGGLE_WITHOUT_A_LIGHT,
  NOT_ENOUGH_LIGHT_FOR_ANY,
  NOT_ENOUGH_LIGHT_FOR_ANY_BODY,
  NOT_ENOUGH_SUN_FOR_ANY,
  NOT_ENOUGH_SUN_FOR_ANY_BODY,
  NOT_ENOUGH_YET_HEADING,
  NOT_ENOUGH_YET_SENTENCE,
  NO_PLACE_HEADING,
  NO_PLACE_SENTENCE,
  PLAN_FOR_SPRING,
  NO_ROOM_ANYWHERE,
  TELL_ME_THE_TOWN,
  SEE_EVERYTHING_ELSE,
  PICK_THREE_FOR_ME,
  PURPOSE_LABEL,
  WHAT_TO_GROW,
  WILL_STRUGGLE_HERE,
  CHANGE_SOMETHING,
  groupHeading,
  nothingLeftToSowBody,
  planForSpringBody,
  SHORTLIST_BODY,
  START_ANY_TIME,
  startLine,
  verdictLine,
  type AroundTheTown,
} from '../../garden/setup/onboarding-copy';
import { plantListGroups, shortlistRows } from '../../garden/plant-list-groups';
import { cropLook } from '../../garden/crop-icon';
import { CropRow } from '../../garden/crop-row';
import {
  conditionGroups,
  plantsInsteadIn,
  lacksOnlySowingDates,
  type ConditionReport,
  type Problem,
} from '../../garden/shortlist/conditions';
import type { GrowOutcome, GrowRequest } from '../../garden/shortlist/grow-anyway';
import { shortlistFrom } from '../../garden/shortlist/shortlist-from';
import type { Shortlist, ShortlistRow } from '../../garden/shortlist/shortlist';
import {
  seasonAxisOf,
  seasonSpanFor,
  shortlistOpensOn,
  type SeasonAxis,
} from '../../garden/timeline/season-span';
import { startPlanFor } from '../../garden/setup/starting-route';
import type { OnboardingHandle } from '../../garden/setup/use-onboarding';
import { textStyle, themed, useThemed } from '../../ui/theme';
import { useClock } from '../../device/use-clock';
import { ChoiceButton, QuietButton } from '../../ui/controls';
import { PURPOSE_ANSWERS, purposeOf, type PurposeAnswer } from '../../model/onboarding-answers';
import { MissingAnswer } from '../../garden/setup/onboarding-frame';
import { Card, type CardRule } from '../../ui/card';
import { Note } from '../../ui/note';
import { QuestionHeading, useTitleUnlessUnderScreenTitle } from '../../ui/question-heading';
import { StandingFailure } from '../../ui/failure-card';

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    screen: {
      gap: tokens.space.lg,
    },
    suggestion: {
      gap: tokens.space.md,
    },
    escape: {
      borderTopColor: color('border.hairline', scheme),
      borderTopWidth: tokens.border.hairline,
      paddingTop: tokens.space.sm,
    },
    town: {
      color: color('text.primary', scheme),
      fontWeight: tokens.type.scale.titleMedium.weight,
    },
    group: {
      ...textStyle('label'),
      color: color('text.muted', scheme),
      marginBottom: tokens.space.xs,
    },
    control: {
      marginTop: tokens.space.sm,
    },
    plant: {
      marginBottom: tokens.space.xs,
    },
    chrome: {
      gap: tokens.space.sm,
      marginTop: tokens.space.md,
    },
    filters: {
      columnGap: tokens.touch.gap,
      flexDirection: 'row',
      flexWrap: 'wrap',
      rowGap: tokens.touch.gap,
    },
    list: {
      marginTop: tokens.space.md,
    },
  });
}

const THEMES = themed(createStyles);

export function NothingToNarrow({
  onboarding,
}: {
  readonly onboarding: OnboardingHandle;
}): React.JSX.Element {
  if (onboarding.state.answers.place === null) {
    return (
      <MissingAnswer
        action={TELL_ME_THE_TOWN}
        heading={NO_PLACE_HEADING}
        onAction={onboarding.typeATown}
        sentence={NO_PLACE_SENTENCE}
      />
    );
  }
  return (
    <MissingAnswer
      action={CHANGE_SOMETHING}
      heading={NOT_ENOUGH_YET_HEADING}
      onAction={onboarding.back}
      sentence={NOT_ENOUGH_YET_SENTENCE}
    />
  );
}

const PICK_COUNT = 3;

export interface GoalChips {
  readonly standing: PurposeAnswer;
  readonly onChoose: (purpose: PurposeAnswer) => void;
  readonly onPickThree: () => void;
}

export interface NarrowingProps {
  readonly shortlist: Shortlist;
  readonly climate: ClimateCell;
  readonly town: string;
  readonly today: CalendarDay;
  readonly picks: readonly string[];
  readonly roomLeft: number | null;
  readonly onToggle: (slug: string) => void;
  readonly onSeeEverything: () => void;
  readonly onGrow: (asked: GrowRequest) => GrowOutcome;
  readonly goal?: GoalChips;
  readonly here?: ReadonlyMap<string, string>;
  readonly room?: ReadonlyMap<string, string>;
  readonly noRoom?: boolean;
}

export function ShortlistScreen({
  onboarding,
  units,
}: {
  readonly onboarding: OnboardingHandle;
  readonly units: UnitPreferences;
}): React.JSX.Element {
  const narrowing = useNarrowing(onboarding, units);
  if (narrowing === null) return <NothingToNarrow onboarding={onboarding} />;
  return <ShortlistBody {...narrowing} />;
}

export function ShortlistBody(props: NarrowingProps): React.JSX.Element {
  const at = dayStartOf(props.today);
  const styles = useThemed(THEMES);
  const rows = shortlistRows(props.shortlist, props.picks);
  const struggleSaid = everyOfferedStruggles(props.shortlist);
  return (
    <View style={styles.screen}>
      <View style={styles.suggestion}>
        <Narrowing
          climate={props.climate}
          rows={rows}
          shortlist={props.shortlist}
          today={props.today}
          town={props.town}
        />
        {props.goal === undefined ? null : <GoalRow goal={props.goal} />}
        <PlantingRoom picks={props.picks} roomLeft={props.roomLeft} />
        <NoRoom noRoom={props.noRoom === true} />
        <PickList
          at={at}
          climate={props.climate}
          place={props.shortlist.place}
          onToggle={props.onToggle}
          picks={props.picks}
          here={props.here}
          room={props.room}
          rows={rows}
          struggleSaid={struggleSaid}
        />
      </View>
      <PickThree goal={props.goal} offered={props.shortlist.offered.length} picks={props.picks} />
      <EscapeRoute onSeeEverything={props.onSeeEverything} />
    </View>
  );
}

function PickThree({
  goal,
  offered,
  picks,
}: {
  readonly goal: GoalChips | undefined;
  readonly offered: number;
  readonly picks: readonly string[];
}): React.JSX.Element | null {
  if (goal === undefined || offered < PICK_COUNT || picks.length > 0) return null;
  return <QuietButton label={PICK_THREE_FOR_ME} onPress={goal.onPickThree} />;
}

function GoalRow({ goal }: { readonly goal: GoalChips }): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View>
      <Text style={styles.group}>{WHAT_TO_GROW}</Text>
      <View style={styles.filters}>
        {PURPOSE_ANSWERS.map((each) => (
          <ChoiceButton
            key={each}
            label={PURPOSE_LABEL[each]}
            onPress={() => {
              goal.onChoose(each);
            }}
            selected={each === goal.standing}
          />
        ))}
      </View>
    </View>
  );
}

export function useNarrowing(
  onboarding: OnboardingHandle,
  units: UnitPreferences,
): NarrowingProps | null {
  const today = deviceDateOf(useClock());
  const shortlist = shortlistFrom(
    onboarding.state.answers,
    units,
    onboarding.catalogue,
    dayStartOf(today),
  );
  const place = onboarding.state.answers.place;
  if (shortlist === null || place === null) return null;
  return {
    shortlist,
    climate: place.climate,
    town: place.location.label,
    today,
    picks: onboarding.state.answers.picks,
    roomLeft: onboarding.room.plantings,
    onToggle: onboarding.toggle,
    onSeeEverything: onboarding.seeEverything,
    onGrow: onboarding.grow,
    ...(onboarding.state.answers.exposure === 'indoor'
      ? {}
      : {
          goal: {
            standing: purposeOf(onboarding.state.answers),
            onChoose: onboarding.chooseGoal,
            onPickThree: () => {
              onboarding.pickOnly(
                shortlist.offered.slice(0, PICK_COUNT).map((row) => row.crop.slug),
              );
            },
          },
        }),
  };
}

const SHORT_OF_LIGHT_SAID = {
  not_enough_sun: { title: NOT_ENOUGH_SUN_FOR_ANY, body: NOT_ENOUGH_SUN_FOR_ANY_BODY },
  not_enough_light: { title: NOT_ENOUGH_LIGHT_FOR_ANY, body: NOT_ENOUGH_LIGHT_FOR_ANY_BODY },
} as const;

const OTHER_KIND_SAID: Partial<
  Record<NonNullable<Shortlist['offeredNothingBecause']>, { title: string; body: string }>
> = {
  no_flowers_fit: { title: NO_FLOWERS_FIT, body: NO_FLOWERS_FIT_BODY },
  no_food_fits: { title: NO_FOOD_FITS, body: NO_FOOD_FITS_BODY },
  too_late_for_flowers: { title: TOO_LATE_FOR_FLOWERS, body: TOO_LATE_FOR_FLOWERS_BODY },
  too_late_for_food: { title: TOO_LATE_FOR_FOOD, body: TOO_LATE_FOR_FOOD_BODY },
};

function EmptyNarrowing({
  shortlist,
  climate,
  today,
}: {
  readonly shortlist: Shortlist;
  readonly climate: ClimateCell;
  readonly today: CalendarDay;
}): React.JSX.Element {
  const because = shortlist.offeredNothingBecause;
  const said = because === null ? undefined : OTHER_KIND_SAID[because];
  if (said !== undefined) {
    return <QuestionHeading body={`${said.body} ${CHANGE_YOUR_ANSWER}`} title={said.title} />;
  }
  if (because === 'not_enough_sun' || because === 'not_enough_light') {
    const said = SHORT_OF_LIGHT_SAID[because];
    return <QuestionHeading body={said.body} title={said.title} />;
  }
  return <NothingOffered climate={climate} shortlist={shortlist} today={today} />;
}

function everyOfferedStruggles({ offered }: Shortlist): boolean {
  return offered.length > 0 && offered.every((row) => row.struggle !== null);
}

function Narrowing({
  shortlist,
  rows,
  climate,
  today,
  town,
}: {
  readonly shortlist: Shortlist;
  readonly rows: readonly ShortlistRow[];
  readonly climate: ClimateCell;
  readonly today: CalendarDay;
  readonly town: string;
}): React.JSX.Element {
  const { offered } = shortlist;
  if (offered.length === 0) {
    return <EmptyNarrowing climate={climate} shortlist={shortlist} today={today} />;
  }
  if (everyOfferedStruggles(shortlist)) return <StrugglingHeading offered={offered} rows={rows} />;
  return <ShortlistHeading climate={climate} shortlist={shortlist} today={today} town={town} />;
}

function StrugglingHeading({
  offered,
  rows,
}: {
  readonly offered: readonly ShortlistRow[];
  readonly rows: readonly ShortlistRow[];
}): React.JSX.Element {
  if (offered.every((row) => row.struggle?.kind === 'not_enough_sun')) {
    return <QuestionHeading body={CLOSEST_FOR_SHADE} title={NOT_ENOUGH_SUN_FOR_ANY} />;
  }
  const allHerbs = rows.every((row) => row.crop.crop_category === 'herb');
  return (
    <QuestionHeading
      body={HERBS_FOR_A_WINDOW_BODY}
      title={allHerbs ? HERBS_FOR_A_WINDOW : MAY_STRUGGLE_WITHOUT_A_LIGHT}
    />
  );
}

function ShortlistHeading({
  shortlist,
  climate,
  today,
  town,
}: {
  readonly shortlist: Shortlist;
  readonly climate: ClimateCell;
  readonly today: CalendarDay;
  readonly town: string;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const { title, line } = shortlistSaid(
    shortlist.offered,
    climate,
    today,
    shortlist.place,
    shortlist.forSpring,
  );
  const shownTitle = useTitleUnlessUnderScreenTitle(title);
  return (
    <QuestionHeading
      body={
        <>
          {line.before}
          <Text style={styles.town}>{town}</Text>
          {line.after}
        </>
      }
      title={shownTitle}
    />
  );
}

function PickList(props: PickListProps): React.JSX.Element | null {
  if (props.rows.length === 0) return null;
  const axis = seasonAxisOf(
    props.rows.map((row) => row.crop),
    { climate: props.climate, at: props.at, place: props.place },
  );
  return (
    <View>
      {props.rows.map((row) => (
        <Pick {...props} axis={axis} key={row.crop.slug} row={row} />
      ))}
    </View>
  );
}

interface PickListProps {
  readonly rows: readonly ShortlistRow[];
  readonly picks: readonly string[];
  readonly onToggle: (slug: string) => void;
  readonly climate: ClimateCell;
  readonly at: Date;
  readonly room?: ReadonlyMap<string, string> | undefined;
  readonly here?: ReadonlyMap<string, string> | undefined;
  readonly place: GrowingPlace;
  readonly struggleSaid?: boolean;
}

function EscapeRoute({
  onSeeEverything,
}: {
  readonly onSeeEverything: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View style={styles.escape}>
      <QuietButton label={SEE_EVERYTHING_ELSE} onPress={onSeeEverything} />
    </View>
  );
}

function NothingOffered({
  shortlist,
  climate,
  today,
}: {
  readonly shortlist: Shortlist;
  readonly climate: ClimateCell;
  readonly today: CalendarDay;
}): React.JSX.Element {
  const outOfYear = shortlist.offeredNothingBecause === 'nothing_left_to_sow';
  const frost = formatIsoDate(
    dateOfClimateDayInSeason(
      climate,
      seasonYearOfDay(climate, parseIsoDate(today)),
      climate.first_autumn_frost.p50_day_of_year,
    ),
  );
  return (
    <QuestionHeading
      body={
        outOfYear
          ? nothingLeftToSowBody(dayAndMonth(frost))
          : nothingSuitsBody(shortlist.offeredNothingBecause)
      }
      title={outOfYear ? NOTHING_LEFT_TO_SOW : NOTHING_SUITS_YET}
    />
  );
}

function nothingSuitsBody(because: Shortlist['offeredNothingBecause']): string {
  return because === 'all_already_here' ? ALL_ALREADY_HERE_BODY : NOTHING_SUITS_BODY;
}

export function PlantingRoom({
  picks,
  roomLeft,
}: {
  readonly picks: readonly string[];
  readonly roomLeft: number | null;
}): React.JSX.Element | null {
  if (roomLeft === null || !plantingRoomIsSpent(picks, roomLeft)) return null;
  return <Card body={PLANTING_ROOM_NOTE} heading={roomHeading('plantings', roomLeft)} />;
}

function anyTimeBodyFor(place: GrowingPlace): AroundTheTown {
  return ANY_TIME_SHORTLIST_BODY[place.exposure === 'greenhouse' ? 'greenhouse' : 'indoor'];
}

function shortlistSaid(
  offered: readonly ShortlistRow[],
  climate: ClimateCell,
  today: CalendarDay,
  place: GrowingPlace,
  forSpring: boolean,
): { readonly title: string; readonly line: AroundTheTown } {
  const at = dayStartOf(today);
  const opens = shortlistOpensOn(
    offered.map((row) => row.crop),
    { climate, at, place },
  );
  const title = forSpring ? PLAN_FOR_SPRING : GOOD_TO_GROW_HERE;
  if (opens === 'any_time') return { title, line: anyTimeBodyFor(place) };
  if (forSpring) {
    const month = opens === null ? null : monthName(windowDateOf(opens));
    return { title, line: planForSpringBody(month) };
  }
  return { title, line: SHORTLIST_BODY };
}

function startsFor(
  row: ShortlistRow,
  climate: ClimateCell,
  at: Date,
  place: GrowingPlace,
): string | null {
  if (row.report.status === 'cannot_grow_here' || lacksOnlySowingDates(row.report)) return null;
  if (!keepsAnOutdoorSeason(place)) return START_ANY_TIME;
  const plan = startPlanFor(row.crop, { climate, place, at, soilTemperatureC: null });
  if (plan === null) return null;
  return startLine(plan.route, startOpensSaid(plan.opens, at), place.exposure);
}

function startOpensSaid(opens: Date | null, at: Date): string | null {
  if (opens === null) return null;
  const day = windowDateOf(opens);
  const year = yearOf(day);
  return year === null || year === String(at.getUTCFullYear())
    ? dayAndMonth(day)
    : dayMonthAndYear(day);
}

export function problemsOf(report: ConditionReport, place: GrowingPlace): readonly Problem[] {
  return conditionGroups(report.verdicts, place).problems;
}

export function verdictFor(report: ConditionReport, problems: readonly Problem[]): string {
  return verdictLine(
    report.status,
    problems[0]?.label ?? null,
    lacksOnlySowingDates(report),
    plantsInsteadIn(report) !== null,
  );
}

function pickVerdict(
  row: ShortlistRow,
  problems: readonly Problem[],
  struggleSaid: boolean,
): string {
  return struggleSaid && row.struggle?.kind === 'needs_a_grow_light'
    ? ''
    : verdictFor(row.report, problems);
}

function Pick({
  row,
  axis,
  picks,
  onToggle,
  climate,
  at,
  room,
  here,
  place,
  struggleSaid,
}: PickListProps & {
  readonly row: ShortlistRow;
  readonly axis: SeasonAxis | null;
}): React.JSX.Element {
  const problems = problemsOf(row.report, place);
  return (
    <CropRow
      chosen={picks.includes(row.crop.slug)}
      here={here?.get(row.crop.slug) ?? null}
      look={cropLook(row.crop)}
      name={row.crop.common_name}
      onToggle={() => {
        onToggle(row.crop.slug);
      }}
      problems={problems}
      refusal={null}
      room={room?.get(row.crop.slug) ?? null}
      span={seasonSpanFor(row.crop, { climate, at, place }, axis)}
      starts={startsFor(row, climate, at, place)}
      verdict={pickVerdict(row, problems, struggleSaid === true)}
    />
  );
}

export function NoRoom({ noRoom }: { readonly noRoom: boolean }): React.JSX.Element | null {
  return noRoom ? <Note>{NO_ROOM_ANYWHERE}</Note> : null;
}

interface PlantChoice {
  readonly label: string;
  readonly onChoose: (asked: GrowRequest) => GrowOutcome;
}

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

interface PlantGroup {
  readonly label: string;
  readonly rows: readonly ShortlistRow[];
  readonly rule: CardRule | null;
  readonly choice: PlantChoice | null;
}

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

export interface GrowingProps {
  readonly list: Shortlist;
  readonly named: readonly string[];
  readonly onName: (slug: string) => void;
}

export function GrowingBody(props: GrowingProps): React.JSX.Element {
  const sorted = plantListGroups(props.list, props.named);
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
      <QuestionHeading body={NAME_WHAT_IS_ALREADY_THERE} title={WHAT_IS_GROWING_IN_IT} />
      <PlantGroups groups={groups} />
    </>
  );
}
