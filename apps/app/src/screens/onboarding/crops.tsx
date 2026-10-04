import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import type { CalendarDay, ClimateCell, Exposure, UnitPreferences } from '@trellis/domain';
import { useState } from 'react';
import { Keyboard, ScrollView, StyleSheet, Text, View } from 'react-native';

import {
  dateOfDayOfYear,
  dayAndMonth,
  dayStartOf,
  deviceDateOf,
  monthName,
  windowDateOf,
} from '../../model/calendar';
import { plantingRoomIsSpent } from '../../entitlement/caps';
import { PLANTING_ROOM_NOTE, roomHeading } from '../../entitlement/copy';
import { useContainerWidth } from '../../layout/use-width';
import {
  ALREADY_ADDED,
  ANY_TIME_SHORTLIST_BODY,
  CANNOT_PLAN_THIS_ONE,
  EVERY_PLANT_THERE_IS,
  FILTER_LABEL,
  FITS_YOUR_SEASON,
  GROW_IT,
  GROW_IT_ANYWAY,
  IT_IS_GROWING_HERE,
  IT_IS_NOT_IN_HERE,
  NAME_WHAT_IS_ALREADY_THERE,
  WHAT_IS_GROWING_IN_IT,
  ALREADY_NAMED,
  NOTHING_LEFT_TO_SOW,
  NOTHING_SUITS_BODY,
  NOTHING_SUITS_YET,
  NOT_ENOUGH_LIGHT_FOR_ANY,
  NOT_ENOUGH_LIGHT_FOR_ANY_BODY,
  NOT_ENOUGH_SUN_FOR_ANY,
  NOT_ENOUGH_SUN_FOR_ANY_BODY,
  NOT_ENOUGH_YET_HEADING,
  NOT_ENOUGH_YET_SENTENCE,
  NO_PLACE_HEADING,
  NO_PLACE_SENTENCE,
  PLANT_CATALOGUE,
  PLAN_FOR_SPRING,
  NOT_ANSWERED_YET,
  SEARCH_PLANTS,
  SHOW_AS_GRID,
  SHOW_AS_LIST,
  STATUS_LABEL,
  TELL_ME_THE_TOWN,
  SEE_EVERYTHING_ELSE,
  WILL_STRUGGLE_HERE,
  WORKS,
  CHANGE_SOMETHING,
  groupHeading,
  nothingLeftToSowBody,
  notAnsweredLine,
  nothingMatchedLine,
  planForSpringBody,
  shortlistBody,
  worksLine,
  type AroundTheTown,
} from '../../garden/onboarding-copy';
import {
  CATALOGUE_COLUMN_GAP,
  catalogueArrangement,
  catalogueColumns,
  catalogueCounts,
  gridLines,
  narrowedCatalogue,
  type CatalogueArrangement,
} from '../../garden/catalogue';
import { plantListGroups, shortlistRows } from '../../garden/chosen';
import {
  CONDITION_SHAPE_SIZE,
  CONDITION_SHAPE_TO_WORD_GAP,
} from '../../garden/condition-appearance';
import {
  conditionGroups,
  refusingCondition,
  type ConditionVerdict,
  type Problem,
  type Struggle,
} from '../../garden/conditions';
import type { GrowOutcome, GrowRequest } from '../../garden/grow-anyway';
import { shortlistFrom } from '../../garden/facts';
import type { CatalogueRow, Shortlist, ShortlistRow } from '../../garden/shortlist';
import { seasonSpanFor, shortlistOpensOn } from '../../garden/span';
import type { OnboardingHandle } from '../../garden/use-onboarding';
import { CATALOGUE_FILTERS, type CatalogueFilter, type CropStatus } from '../../garden/verdicts';
import { textStyle, useScheme, useThemed } from '../../ui/theme';
import { useClock } from '../../device/use-clock';
import { ChoiceButton, OutlineButton, QuietButton } from '../../ui/controls';
import { CrossIcon } from '../../ui/icons';
import {
  Card,
  CropPick,
  MissingAnswer,
  Note,
  Question,
  WIZARD_GUTTER,
  type CardRule,
} from '../../garden/onboarding';
import { StandingFailure } from '../../message/statements';
import { TextField } from '../../ui/text-field';

const STATUS_RULE: Readonly<Record<CropStatus, CardRule>> = {
  fits_here: 'growth',
  will_struggle: 'due',
  cannot_grow_here: 'late',
};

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
    },
    list: {
      marginTop: tokens.space.md,
    },
    line: {
      columnGap: CATALOGUE_COLUMN_GAP,
      flexDirection: 'row',
      marginBottom: tokens.space.xs,
    },
    cell: {
      flex: 1,
    },
    sentences: {
      gap: tokens.space.xs,
      marginTop: tokens.space.xs,
    },
    problem: {
      alignItems: 'flex-start',
      flexDirection: 'row',
      gap: CONDITION_SHAPE_TO_WORD_GAP,
    },
    sentence: {
      ...textStyle('bodyMedium'),
      color: color('text.secondary', scheme),
      flexShrink: 1,
    },
    problemLead: {
      color: color('status.late.ink', scheme),
      fontWeight: tokens.type.scale.titleSmall.weight,
    },
    worksLead: {
      color: color('status.growth.ink', scheme),
      fontWeight: tokens.type.scale.titleSmall.weight,
    },
    openLead: {
      color: color('text.muted', scheme),
      fontWeight: tokens.type.scale.titleSmall.weight,
    },
    added: {
      ...textStyle('counted'),
      color: color('text.muted', scheme),
      marginTop: tokens.space.sm,
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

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
  readonly growing?: React.ReactNode;
  readonly room?: ReadonlyMap<string, string>;
}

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

export function ShortlistBody(props: NarrowingProps): React.JSX.Element {
  const at = dayStartOf(props.today);
  const styles = useThemed(THEMES);
  return (
    <View style={styles.screen}>
      {props.growing}
      <View style={styles.suggestion}>
        <Narrowing
          climate={props.climate}
          shortlist={props.shortlist}
          today={props.today}
          town={props.town}
        />
        <PlantingRoom picks={props.picks} roomLeft={props.roomLeft} />
        <PickList
          at={at}
          climate={props.climate}
          exposure={props.shortlist.exposure}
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

function useNarrowing(flow: OnboardingHandle, units: UnitPreferences): NarrowingProps | null {
  const today = deviceDateOf(useClock());
  const shortlist = shortlistFrom(flow.state.answers, units, flow.catalogue, dayStartOf(today));
  const place = flow.state.answers.place;
  if (shortlist === null || place === null) return null;
  return {
    shortlist,
    climate: place.climate,
    town: place.location.label,
    today,
    picks: flow.state.answers.picks,
    roomLeft: flow.room.plantings,
    onToggle: flow.toggle,
    onSeeEverything: flow.seeEverything,
    onGrow: flow.grow,
  };
}

const SHORT_OF_LIGHT_SAID = {
  not_enough_sun: { title: NOT_ENOUGH_SUN_FOR_ANY, body: NOT_ENOUGH_SUN_FOR_ANY_BODY },
  not_enough_light: { title: NOT_ENOUGH_LIGHT_FOR_ANY, body: NOT_ENOUGH_LIGHT_FOR_ANY_BODY },
} as const;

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
  if (because === 'not_enough_sun' || because === 'not_enough_light') {
    const said = SHORT_OF_LIGHT_SAID[because];
    return <Question body={said.body} title={said.title} />;
  }
  return <NothingOffered climate={climate} shortlist={shortlist} today={today} />;
}

function Narrowing({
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
  const { offered } = shortlist;
  if (offered.length === 0) {
    return <EmptyNarrowing climate={climate} shortlist={shortlist} today={today} />;
  }
  const line = shortlistLine(offered, climate, today, shortlist.exposure, shortlist.forSpring);
  return (
    <Question
      body={
        <>
          {line.before}
          <Text style={styles.town}>{town}</Text>
          {line.after}
        </>
      }
      title={shortlist.forSpring ? PLAN_FOR_SPRING : PLANT_CATALOGUE}
    />
  );
}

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

interface PickListProps {
  readonly rows: readonly ShortlistRow[];
  readonly picks: readonly string[];
  readonly onToggle: (slug: string) => void;
  readonly climate: ClimateCell;
  readonly at: Date;
  readonly room?: ReadonlyMap<string, string> | undefined;
  readonly exposure: Exposure;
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

function shortlistLine(
  offered: readonly ShortlistRow[],
  climate: ClimateCell,
  today: CalendarDay,
  exposure: Exposure,
  forSpring: boolean,
): AroundTheTown {
  const opens = shortlistOpensOn(
    offered.map((row) => row.crop),
    climate,
    dayStartOf(today),
    exposure,
  );
  if (opens === 'any_time') return ANY_TIME_SHORTLIST_BODY;
  const month = opens === null ? null : monthName(windowDateOf(opens));
  return forSpring ? planForSpringBody(month) : shortlistBody(month);
}

function Pick({
  row,
  picks,
  onToggle,
  climate,
  at,
  room,
  exposure,
}: PickListProps & { readonly row: ShortlistRow }): React.JSX.Element {
  return (
    <CropPick
      chosen={picks.includes(row.crop.slug)}
      name={row.crop.common_name}
      onToggle={() => {
        onToggle(row.crop.slug);
      }}
      room={room?.get(row.crop.slug) ?? null}
      span={seasonSpanFor(row.crop, climate, at, exposure)}
    >
      <ConditionSentences exposure={exposure} verdicts={row.report.verdicts} />
    </CropPick>
  );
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

export function PlantsScreen({
  flow,
  units,
}: {
  readonly flow: OnboardingHandle;
  readonly units: UnitPreferences;
}): React.JSX.Element {
  const narrowing = useNarrowing(flow, units);
  if (narrowing === null) return <NothingToNarrow flow={flow} />;
  return <PlantsBody {...narrowing} gutter={WIZARD_GUTTER} />;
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

export function PlantsBody(
  props: NarrowingProps & { readonly gutter?: number },
): React.JSX.Element {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<CatalogueFilter>('everything');
  const [arrangement, setArrangement] = useState<CatalogueArrangement | null>(null);
  const width = useContainerWidth(props.gutter);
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
        exposure={props.shortlist.exposure}
        onGrow={props.onGrow}
        picks={props.picks}
        rows={narrowedCatalogue(catalogue, { filter, search })}
        search={search}
      />
    </>
  );
}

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

function lineKey(line: readonly (CatalogueRow | null)[]): string {
  return line[0]?.crop.slug ?? '';
}

function CatalogueRows({
  rows,
  columns,
  exposure,
  picks,
  search,
  onGrow,
}: {
  readonly rows: readonly CatalogueRow[];
  readonly columns: number;
  readonly exposure: Exposure;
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
                <CatalogueCard
                  added={picks.includes(row.crop.slug)}
                  exposure={exposure}
                  onGrow={onGrow}
                  row={row}
                />
              </View>
            ),
          )}
        </View>
      ))}
    </View>
  );
}

function CatalogueCard({
  row,
  added,
  exposure,
  onGrow,
}: {
  readonly row: CatalogueRow;
  readonly added: boolean;
  readonly exposure: Exposure;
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
      <ConditionSentences exposure={exposure} verdicts={row.report.verdicts} />
      <CatalogueFoot added={added} onGrow={onGrow} row={row} />
    </Card>
  );
}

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
        <OutlineButton
          fit
          label={row.report.status === 'fits_here' ? GROW_IT : GROW_IT_ANYWAY}
          onPress={() => {
            const outcome = onGrow({ crop: row.crop, struggle: refusing });
            if (outcome === 'no_route') setRefusal(refusing);
          }}
        />
      ) : (
        <StandingFailure heading={CANNOT_PLAN_THIS_ONE} sentence={refusal.reason} />
      )}
    </View>
  );
}

function ConditionSentences({
  verdicts,
  exposure,
}: {
  readonly verdicts: readonly ConditionVerdict[];
  readonly exposure: Exposure;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const groups = conditionGroups(verdicts, exposure);
  const open = groups.unanswered.length + groups.notAskedYet.length > 0;
  return (
    <View style={styles.sentences}>
      {groups.problems.map((problem) => (
        <ProblemLine key={problem.label} problem={problem} />
      ))}
      {groups.works.length === 0 ? null : (
        <Text style={styles.sentence}>
          <Text style={styles.worksLead}>{WORKS}</Text> {worksLine(groups.works)}
        </Text>
      )}
      {open ? (
        <Text style={styles.sentence}>
          <Text style={styles.openLead}>{NOT_ANSWERED_YET}</Text>{' '}
          {notAnsweredLine(groups.unanswered, groups.notAskedYet)}
        </Text>
      ) : null}
    </View>
  );
}

function ProblemLine({ problem }: { readonly problem: Problem }): React.JSX.Element {
  const styles = useThemed(THEMES);
  const scheme = useScheme();
  return (
    <View style={styles.problem}>
      <CrossIcon color={color('status.late.ink', scheme)} size={CONDITION_SHAPE_SIZE} />
      <Text style={styles.sentence}>
        <Text style={styles.problemLead}>{problem.label}.</Text> {problem.reason}
      </Text>
    </View>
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
      <Question body={NAME_WHAT_IS_ALREADY_THERE} title={WHAT_IS_GROWING_IN_IT} />
      <PlantGroups groups={groups} />
    </>
  );
}
