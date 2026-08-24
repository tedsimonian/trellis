import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import type { UnitPreferences } from '@trellis/domain';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { deviceDateOf } from '../day/calendar';
import { textStyle, useThemed } from '../theme';
import { BackBar } from '../ui/app-bar';
import { ContentBlock } from '../ui/block';
import { useFootPadding } from '../ui/screen-edges';
import { Disclosure, OutlineButton } from '../ui/controls';
import { FiguresTable } from '../ui/figures-table';
import { Band } from '../ui/band';
import { FailureCard } from '../ui/statements';
import { useClock } from '../use-clock';
import type { AccountCity } from '../you/city';
import { FAILED_HEADING } from '../day/copy';
import {
  BACK_TO_YOU,
  CHANGE_MY_CITY,
  HIDE_WHERE_THESE_COME_FROM,
  PLACE_TITLE,
  WHAT_THE_RECORD_SAYS,
  WHERE_THESE_COME_FROM,
  couldNotSaveCity,
} from '../you/copy';
import { placeDetail, type PlaceDetail } from '../you/place';

/**
 * The city screen: which city a new bed is planned against, where the zone and
 * the frost date came from, and the way to change the city.
 *
 * The You tab states two of these figures on one row, and a gardener who taps
 * that row is asking the question the row cannot answer on its own: says who?
 * So this screen states the place the numbers belong to, the map the zone came
 * off, the whole of both frost bands rather than only their medians, and the
 * note the derivation wrote down about how it counted them.
 *
 * **It corrects as well as states, as of 24 August 2026.** Setting up promises
 * "Wrong city? You can change it any time" and nothing anywhere kept that
 * promise, so this screen carries the control `screens-your-city.html` draws.
 * What a change reaches is the captain's own decision: a new bed and no bed that
 * already stands, which is why the sentence at the foot is read before the
 * control is pressed and why nothing is confirmed afterwards.
 *
 * **It is drawn from the city and not from the garden.** `you/city.ts` answers
 * which city that is: the place the garden is in until a gardener changes it,
 * and the place they chose from then on.
 *
 * **It leads with the city, in the serif at `displayHeader`, with what that city
 * is for straight under it.** That is the card's own arrangement, and it is the
 * same three facts onboarding's give-back hands over, so a gardener meets them
 * a second time in an order they have already read. The table under it is the
 * design system's `table.data`: the one place in this product a figure is stated
 * on its own rather than inside a sentence.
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
    // What changing the city would and would not do, at the foot of the screen.
    // `screens-your-city.html` puts it under the control rather than over it:
    // it is read before the control is pressed, and it is what the screen offers
    // instead of a confirmation.
    foot: {
      ...textStyle('bodyMedium'),
      color: color('text.secondary', scheme),
    },
    // The city itself, in the serif, at the step the card sets it. It is the
    // subject of the screen: everything under it is true because a new bed would
    // be planned here and nowhere else.
    place: {
      ...textStyle('displayHeader'),
      color: color('text.primary', scheme),
    },
    // What the city is for, straight under it, which is the card's own line at
    // its own step.
    what: {
      ...textStyle('bodyLarge'),
      color: color('text.secondary', scheme),
      marginTop: tokens.space['2xs'],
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

/**
 * Everything between the app bar and the foot of the scroll.
 *
 * @param props.detail - What the screen states.
 * @param props.failure - What to say over the control when the last change was
 *        not kept, or null where nothing failed.
 * @param props.onChange - Where the outlined control leads.
 * @returns The body.
 */
function PlaceBody({
  detail,
  failure,
  onChange,
}: {
  readonly detail: PlaceDetail;
  readonly failure: string | null;
  readonly onChange: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View style={styles.body}>
      <View>
        <Text style={styles.place}>{detail.where}</Text>
        <Text style={styles.what}>{detail.what}</Text>
      </View>
      <View>
        <Text style={styles.zoneLabel}>{detail.zone}</Text>
        <Text style={styles.zoneFrom}>{detail.zoneFrom}</Text>
      </View>
      <View>
        <Text style={styles.panelTitle}>{WHAT_THE_RECORD_SAYS}</Text>
        <FiguresTable columns="nameLed" rows={detail.figures} />
      </View>
      {/* Due and the alert, which is the hue and the mark `component-states.html`
          gives a caution about how certain a figure the product is already showing
          really is. A number the gardener will act on, which the product knows
          less about than usual, has to say so where the number is. */}
      {detail.warning === null ? null : <Band hue="due" mark="alert" sentence={detail.warning} />}
      <Disclosure
        closed={WHERE_THESE_COME_FROM}
        open={HIDE_WHERE_THESE_COME_FROM}
        text={detail.sourceNote}
      />
      {/* Over the control and never under it, because that control is the retry
          it offers, and with none of its own for the same reason. The city above
          it has not moved, because nothing is stated until it is stored. */}
      {failure === null ? null : <FailureCard heading={FAILED_HEADING} sentence={failure} />}
      {/* The outline and not the filled control, which is what the card draws:
          this is a way out of the screen rather than the thing the screen exists
          to state, and the statement above it is what the gardener came for. */}
      <OutlineButton label={CHANGE_MY_CITY} onPress={onChange} />
      <Text style={styles.foot}>{detail.foot}</Text>
    </View>
  );
}

/**
 * The city screen.
 *
 * The clock is read here, at the edge, because the two frost bands are day
 * numbers and have to be placed into the year being lived through. Everything
 * downstream of `placeDetail` takes the day as an argument.
 *
 * The city and the count of beds are handed in rather than read here, because
 * one is the account's answer and the other is the garden's, and the route above
 * already holds both. The foot sentence is a claim about the two together.
 *
 * @param props.city - The city a new bed is planned against.
 * @param props.beds - How many spaces the gardener has.
 * @param props.units - The gardener's two unit settings, which every figure is
 *        written in.
 * @param props.saveFailed - Whether the last change could not be kept, which is
 *        the one thing this screen says that is not read off the record.
 * @param props.onBack - The way back to the You tab.
 * @param props.onChange - The way to the location question.
 * @returns The screen.
 */
export function PlaceScreen({
  city,
  beds,
  units,
  saveFailed,
  onBack,
  onChange,
}: {
  readonly city: AccountCity;
  readonly beds: number;
  readonly units: UnitPreferences;
  readonly saveFailed: boolean;
  readonly onBack: () => void;
  readonly onChange: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const today = deviceDateOf(useClock());
  const footPadding = useFootPadding(tokens.space.md);

  return (
    <View style={styles.page}>
      <ContentBlock style={styles.block}>
        <BackBar backLabel={BACK_TO_YOU} onBack={onBack} title={PLACE_TITLE} />
        <ScrollView contentContainerStyle={[styles.list, { paddingBottom: footPadding }]}>
          <PlaceBody
            detail={placeDetail(city, today, units, beds)}
            failure={saveFailed ? couldNotSaveCity(city.location.label) : null}
            onChange={onChange}
          />
        </ScrollView>
      </ContentBlock>
    </View>
  );
}
