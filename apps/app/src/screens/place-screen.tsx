import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import type { UnitPreferences } from '@trellis/domain';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { deviceDateOf } from '../day/calendar';
import { textStyle, useThemed } from '../theme';
import { BackBar } from '../ui/app-bar';
import { ContentBlock } from '../ui/block';
import { useFootPadding } from '../ui/screen-edges';
import { Disclosure } from '../ui/controls';
import { FiguresTable } from '../ui/figures-table';
import { Band } from '../ui/band';
import { useClock } from '../use-clock';
import { useSeason } from '../use-season';
import {
  BACK_TO_YOU,
  HIDE_WHERE_THESE_COME_FROM,
  PLACE_TITLE,
  WHAT_THE_RECORD_SAYS,
  WHERE_THESE_COME_FROM,
  YOUR_GARDEN_IS_IN,
} from '../you/copy';
import { placeDetail, type PlaceDetail } from '../you/place';

/**
 * The place screen: where the zone and the frost date came from, and what they
 * mean for this garden's season.
 *
 * The You tab states two of these figures on one row, and a gardener who taps
 * that row is asking the question the row cannot answer on its own: says who?
 * So this screen states the place the numbers belong to, the map the zone came
 * off, the whole of both frost bands rather than only their medians, and the
 * note the derivation wrote down about how it counted them.
 *
 * **It states and it does not correct.** Changing where the garden is re-derives
 * the climate cell and re-plans the season, which is a different act with its
 * own design and its own screen. Onboarding already promises the place can be
 * changed; that promise is kept by the work that builds the change, not by a
 * control smuggled onto a screen that exists to explain a number.
 *
 * **It is drawn from the give-back onboarding already showed.** The kicker, the
 * place in the serif at `displayMedium` and the zone under it are the shape of
 * step 1c, so a gardener meets the same three facts in the same arrangement the
 * second time they see them. What is new is the table under it, which is the
 * design system's `table.data`: the one place in this product a figure is
 * stated on its own rather than inside a sentence.
 *
 * **The terrain guard is said here or nowhere.** `guardFrostDates` pulls the
 * planting window in at both ends where a cell's own two hardiness figures
 * disagree, and until now the app computed that warning and drew it on no
 * surface at all. It belongs beside the dates it is about, in the tone
 * `component-states.html` gives a figure the product is less sure of than usual.
 */

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // The whole of the screen's content, at the same 8dp inside the scroll's own
    // 12 that the account screen sets, so the two screens behind the You tab
    // share one leading edge.
    body: {
      gap: tokens.space.sm,
      paddingHorizontal: tokens.space.xs,
      paddingTop: tokens.space.xs,
    },
    // The card pads its scroll `0 12px 16px`, which is the list geometry both
    // the You tab and the account screen draw. The 16 at the foot is added to
    // whatever the phone reserved, because the tab bar is not drawn over this
    // screen. See `useFootPadding`.
    list: {
      paddingHorizontal: tokens.space.sm,
    },
    // The one block the screen is drawn in: the bar and everything under it take
    // the same left edge and the same width.
    block: {
      flex: 1,
    },
    page: {
      backgroundColor: color('bg.canvas', scheme),
      flex: 1,
    },
    // A panel title, at the step the task detail view and the Garden tab already
    // set one: a legend over a block, muted, never a heading that competes with
    // the screen's own.
    panelTitle: {
      ...textStyle('labelSmall'),
      color: color('text.muted', scheme),
      marginTop: tokens.space.xs,
    },
    // The place itself, in the serif, at the step onboarding's own give-back
    // sets it. It is the subject of the screen: everything under it is true
    // because the garden is here and nowhere else.
    place: {
      ...textStyle('displayMedium'),
      color: color('text.primary', scheme),
    },
    // The kicker over it, which is the legend the account screen sets over the
    // address at the same step and the same ink.
    placeLegend: {
      ...textStyle('label'),
      color: color('text.muted', scheme),
    },
    // Which map named the zone, under it, in the ink a sentence explaining a
    // fact above it takes.
    zoneFrom: {
      ...textStyle('bodyMedium'),
      color: color('text.secondary', scheme),
      marginTop: tokens.space['2xs'],
    },
    // The zone, at the step the account screen states its one fact at. It is a
    // heading over the table rather than the screen's subject, which is why it
    // is not the serif.
    zoneLabel: {
      ...textStyle('titleMedium'),
      color: color('text.primary', scheme),
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/** Everything between the app bar and the foot of the scroll. */
function PlaceBody({ detail }: { readonly detail: PlaceDetail }): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View style={styles.body}>
      <View>
        <Text style={styles.placeLegend}>{YOUR_GARDEN_IS_IN}</Text>
        <Text style={styles.place}>{detail.where}</Text>
      </View>
      <View>
        <Text style={styles.zoneLabel}>{detail.zone}</Text>
        <Text style={styles.zoneFrom}>{detail.zoneFrom}</Text>
      </View>
      <View>
        <Text style={styles.panelTitle}>{WHAT_THE_RECORD_SAYS}</Text>
        <FiguresTable columns="questionLed" rows={detail.figures} />
      </View>
      {/* Due and the alert, which is the hue and the mark `component-states.html`
          gives a caution about how certain a figure the product is already showing
          really is. A number the gardener will act on, which the product knows
          less about than usual, has to say so where the number is. */}
      {detail.warning === null ? null : (
        <Band hue="due" mark="alert" sentence={detail.warning} />
      )}
      <Disclosure
        closed={WHERE_THESE_COME_FROM}
        open={HIDE_WHERE_THESE_COME_FROM}
        text={detail.sourceNote}
      />
    </View>
  );
}

/**
 * The place screen.
 *
 * The clock is read here, at the edge, because the two frost bands are day
 * numbers and have to be placed into the year being lived through. Everything
 * downstream of `placeDetail` takes the day as an argument.
 *
 * @param props.units - The gardener's two unit settings, which every figure is
 *        written in.
 * @param props.onBack - The way back to the You tab.
 * @returns The screen.
 */
export function PlaceScreen({
  units,
  onBack,
}: {
  readonly units: UnitPreferences;
  readonly onBack: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const season = useSeason();
  const today = deviceDateOf(useClock());
  const footPadding = useFootPadding(tokens.space.md);

  return (
    <View style={styles.page}>
      <ContentBlock style={styles.block}>
        <BackBar backLabel={BACK_TO_YOU} onBack={onBack} title={PLACE_TITLE} />
        <ScrollView contentContainerStyle={[styles.list, { paddingBottom: footPadding }]}>
          <PlaceBody detail={placeDetail(season, today, units)} />
        </ScrollView>
      </ContentBlock>
    </View>
  );
}
