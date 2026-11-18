import { tokens } from '@trellis/design-tokens';
import type { ClimateCell, GrowingPlace, UnitPreferences } from '@trellis/domain';
import { useState } from 'react';
import { Keyboard, ScrollView, StyleSheet, View } from 'react-native';

import { dayStartOf } from '../../model/calendar';
import { PLANTS } from '../../garden/copy';
import {
  ALL_PLANTS_BODY,
  FILTER_LABEL,
  SEARCH_PLANTS,
  SEARCH_PLANTS_PLACEHOLDER,
  groupHeading,
  nothingMatchedLine,
} from '../../garden/setup/onboarding-copy';
import { catalogueCounts, narrowedCatalogue } from '../../garden/shortlist/catalogue';
import { seasonAxisOf, seasonSpanFor, type SeasonAxis } from '../../garden/timeline/season-span';
import { cropLook } from '../../garden/crop-icon';
import { CropRow, type Refusal } from '../../garden/crop-row';
import { refusingCondition } from '../../garden/shortlist/conditions';
import type { GrowOutcome, GrowRequest } from '../../garden/shortlist/grow-anyway';
import type { CatalogueRow } from '../../garden/shortlist/shortlist';
import type { OnboardingHandle } from '../../garden/setup/use-onboarding';
import { CATALOGUE_FILTERS, type CatalogueFilter } from '../../garden/shortlist/verdicts';
import { ChoiceButton } from '../../ui/controls';
import { Note } from '../../ui/note';
import { QuestionHeading } from '../../ui/question-heading';
import { TextField } from '../../ui/text-field';
import {
  NoRoom,
  NothingToNarrow,
  PlantingRoom,
  problemsOf,
  useNarrowing,
  verdictFor,
  type NarrowingProps,
} from './crops';

const styles = StyleSheet.create({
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

export function PlantsScreen({
  onboarding,
  units,
}: {
  readonly onboarding: OnboardingHandle;
  readonly units: UnitPreferences;
}): React.JSX.Element {
  const narrowing = useNarrowing(onboarding, units);
  if (narrowing === null) return <NothingToNarrow onboarding={onboarding} />;
  return <PlantsBody {...narrowing} />;
}

export function PlantsBody(props: NarrowingProps): React.JSX.Element {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<CatalogueFilter>('everything');
  const catalogue = props.shortlist.catalogue;
  return (
    <>
      <QuestionHeading body={ALL_PLANTS_BODY} title={PLANTS} />
      <PlantingRoom picks={props.picks} roomLeft={props.roomLeft} />
      <NoRoom noRoom={props.noRoom === true} />
      <CatalogueChrome
        counts={catalogueCounts(catalogue, search)}
        filter={filter}
        onFilter={setFilter}
        onSearch={setSearch}
        search={search}
      />
      <CatalogueRows
        at={dayStartOf(props.today)}
        climate={props.climate}
        place={props.shortlist.place}
        onGrow={props.onGrow}
        onToggle={props.onToggle}
        picks={props.picks}
        here={props.here}
        room={props.room}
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
  onSearch,
  onFilter,
}: {
  readonly search: string;
  readonly filter: CatalogueFilter;
  readonly counts: Readonly<Record<CatalogueFilter, number>>;
  readonly onSearch: (next: string) => void;
  readonly onFilter: (next: CatalogueFilter) => void;
}): React.JSX.Element {
  return (
    <View style={styles.chrome}>
      <TextField
        label={SEARCH_PLANTS}
        onChange={onSearch}
        onSubmit={() => {
          Keyboard.dismiss();
        }}
        placeholder={SEARCH_PLANTS_PLACEHOLDER}
        searching
        value={search}
      />
      <ScrollView
        contentContainerStyle={styles.filters}
        horizontal
        keyboardShouldPersistTaps="handled"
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
    </View>
  );
}

function CatalogueRows({
  rows,
  climate,
  at,
  place,
  picks,
  here,
  room,
  search,
  onGrow,
  onToggle,
}: {
  readonly rows: readonly CatalogueRow[];
  readonly climate: ClimateCell;
  readonly at: Date;
  readonly place: GrowingPlace;
  readonly picks: readonly string[];
  readonly here?: ReadonlyMap<string, string> | undefined;
  readonly room?: ReadonlyMap<string, string> | undefined;
  readonly search: string;
  readonly onGrow: (asked: GrowRequest) => GrowOutcome;
  readonly onToggle: (slug: string) => void;
}): React.JSX.Element {
  if (rows.length === 0) return <Note>{nothingMatchedLine(search)}</Note>;
  const axis = seasonAxisOf(
    rows.map((row) => row.crop),
    { climate, at, place },
  );
  return (
    <View style={styles.list}>
      {rows.map((row) => (
        <CataloguePick
          at={at}
          axis={axis}
          chosen={picks.includes(row.crop.slug)}
          climate={climate}
          place={place}
          key={row.crop.slug}
          onGrow={onGrow}
          onToggle={onToggle}
          here={here?.get(row.crop.slug) ?? null}
          room={room?.get(row.crop.slug) ?? null}
          row={row}
        />
      ))}
    </View>
  );
}

function growRefusal(
  row: CatalogueRow,
  onGrow: (asked: GrowRequest) => GrowOutcome,
): Refusal | null {
  const struggle = refusingCondition(row.report);
  const outcome = onGrow({ crop: row.crop, struggle });
  return outcome === 'no_route' && struggle !== null ? { sentence: struggle.reason } : null;
}

function CataloguePick({
  row,
  axis,
  chosen,
  climate,
  at,
  place,
  here,
  room,
  onGrow,
  onToggle,
}: {
  readonly row: CatalogueRow;
  readonly axis: SeasonAxis | null;
  readonly chosen: boolean;
  readonly climate: ClimateCell;
  readonly at: Date;
  readonly place: GrowingPlace;
  readonly here: string | null;
  readonly room: string | null;
  readonly onGrow: (asked: GrowRequest) => GrowOutcome;
  readonly onToggle: (slug: string) => void;
}): React.JSX.Element {
  const [refusal, setRefusal] = useState<Refusal | null>(null);
  const problems = problemsOf(row.report, place);
  return (
    <CropRow
      chosen={chosen}
      here={here}
      look={cropLook(row.crop)}
      name={row.crop.common_name}
      onToggle={() => {
        if (chosen) onToggle(row.crop.slug);
        else setRefusal(growRefusal(row, onGrow));
      }}
      problems={problems}
      refusal={chosen ? null : refusal}
      room={room}
      span={seasonSpanFor(row.crop, { climate, at, place }, axis)}
      starts={null}
      verdict={verdictFor(row.report, problems)}
    />
  );
}
