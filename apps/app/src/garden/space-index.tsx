import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { Keyboard, ScrollView, StyleSheet, Text, View } from 'react-native';

import {
  GARDEN_HEADING,
  GROWING_QUIETLY,
  ADD_A_SPACE,
  NEEDS_YOU_THIS_WEEK,
  NOTHING_DATED,
  RESTING,
  gardenMeta,
} from './copy';
import type { IndexSearch } from './index-found';
import type { GardenIndex, SpaceRow } from './garden-index';
import type { PlantsStanding } from '../model/plant-count';
import { textStyle, useThemed } from '../ui/theme';
import { ScrollEdge, useScrollEdges } from '../ui/scroll-edge';
import { AppBar, BarActions, GlyphControl } from '../ui/app-bar';
import { ContentBlock } from '../ui/block';
import { PlusIcon } from '../ui/icons';
import { PROSE_MEASURE } from '../ui/prose';
import { useTabBottomInset } from '../ui/screen-edges';
import { TextField } from '../ui/text-field';
import { SpaceCardView } from './space-card';

const CARD_GAP = tokens.space.sm;

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    group: {
      gap: CARD_GAP,
      paddingTop: tokens.space.md,
    },
    groupHeading: {
      alignItems: 'baseline',
      flexDirection: 'row',
      gap: tokens.space.sm,
    },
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
    find: {
      paddingBottom: tokens.space.md,
    },
    missing: {
      gap: tokens.space['2xs'],
      paddingTop: tokens.space.md,
    },
    missingHeading: {
      ...textStyle('titleMedium'),
      color: color('text.primary', scheme),
    },
    block: {
      flex: 1,
    },
    page: {
      backgroundColor: color('bg.canvas', scheme),
      flex: 1,
    },
    pageContent: {
      paddingBottom: tokens.space.lg,
      paddingHorizontal: tokens.layout.screenGutter,
      paddingTop: tokens.space['2xs'],
    },
    summary: {
      ...textStyle('bodyLarge'),
      ...PROSE_MEASURE,
      color: color('text.secondary', scheme),
      paddingTop: tokens.space.sm,
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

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
      next={row.next ?? NOTHING_DATED}
      onPress={() => {
        onOpen(row.spaceId);
      }}
      quiet={quiet}
    />
  );
}

function GroupView({
  heading,
  rows,
  quiet,
  onOpen,
}: {
  readonly heading: string;
  readonly rows: readonly SpaceRow[];
  readonly quiet: boolean;
  readonly onOpen: (spaceId: string) => void;
}): React.JSX.Element | null {
  const styles = useThemed(THEMES);
  if (rows.length === 0) return null;
  return (
    <View style={styles.group}>
      <View style={styles.groupHeading}>
        <Text accessibilityRole="header" style={styles.groupHeadingLabel}>
          {heading}
        </Text>
        <View style={styles.groupHeadingRule} />
      </View>
      {rows.map((row) => (
        <SpaceCardOf key={row.spaceId} onOpen={onOpen} quiet={quiet} row={row} />
      ))}
    </View>
  );
}

export function SpaceIndex({
  index,
  plants,
  search,
  onOpen,
  onAdd,
  onFind,
}: {
  readonly index: GardenIndex;
  readonly plants: PlantsStanding;
  readonly search: IndexSearch | null;
  readonly onOpen: (spaceId: string) => void;
  readonly onAdd: () => void;
  readonly onFind: (typed: string) => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const tabInset = useTabBottomInset();
  const edges = useScrollEdges();
  const spaces = index.spaces;

  return (
    <View style={[styles.page, { paddingBottom: tabInset }]}>
      <ContentBlock style={styles.block}>
        <AppBar
          leading={null}
          meta={gardenMeta(spaces, plants)}
          title={GARDEN_HEADING}
          titleControl={null}
          trailing={
            <BarActions>
              <GlyphControl glyph={PlusIcon} label={ADD_A_SPACE} onPress={onAdd} />
            </BarActions>
          }
        />
        <ScrollEdge shown={edges.above} />
        <ScrollView
          {...edges.scrollProps}
          contentContainerStyle={styles.pageContent}
          keyboardShouldPersistTaps="handled"
        >
          <FindField onFind={onFind} search={search} />
          <GroupView
            heading={NEEDS_YOU_THIS_WEEK}
            onOpen={onOpen}
            quiet={false}
            rows={index.asking}
          />
          <GroupView heading={GROWING_QUIETLY} onOpen={onOpen} quiet rows={index.quiet} />
          <GroupView heading={RESTING} onOpen={onOpen} quiet rows={index.resting} />
          <NothingFound search={search} />
          <ShownSummary search={search} />
        </ScrollView>
      </ContentBlock>
    </View>
  );
}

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

function ShownSummary({
  search,
}: {
  readonly search: IndexSearch | null;
}): React.JSX.Element | null {
  const styles = useThemed(THEMES);
  const shown = search?.shownSummary ?? null;
  if (shown === null) return null;
  return <Text style={styles.summary}>{shown}</Text>;
}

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
