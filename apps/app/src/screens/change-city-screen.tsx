import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { dateOfDayOfYear, dayAndMonth, deviceDateOf } from '../day/calendar';
import { frostDatesLine, seasonLengthLine } from '../onboarding/copy';
import { textStyle, useScheme, useThemed } from '../theme';
import { BackBar } from '../ui/app-bar';
import { Band } from '../ui/band';
import { ContentBlock } from '../ui/block';
import { PrimaryButton, QuietButton } from '../ui/controls';
import { LeafIcon } from '../ui/icons';
import { Card } from '../ui/onboarding';
import { useFootPadding } from '../ui/screen-edges';
import { useClock } from '../use-clock';
import type { AccountCity } from '../you/city';
import {
  A_LONGER_SEASON,
  BACK_TO_YOU,
  PLACE_TITLE,
  bedsKeepAndNewBedsUse,
  keepCity,
  useCityFromNowOn,
  zoneLine,
} from '../you/copy';
import type { ChangeCityHandle } from '../you/use-change-city';

import { LiveFoot, LiveScreen, TownFoot, TownScreen } from './onboarding/place';

/**
 * Changing the city a new bed is planned against.
 *
 * `screens-your-city.html` draws two screens and this is both of them: the
 * location question the product already asks, and the give-back that states
 * what a change would do before it is taken.
 *
 * **The question is the one setting up asks, drawn by the same components.**
 * `LiveScreen`, `LiveFoot`, `TownScreen` and `TownFoot` are the onboarding
 * screens themselves, taken through `PlaceQuestionHandle`, because the card
 * settles that "nothing about finding a city is drawn twice".
 *
 * **It is a screen and not a step bar.** Setting up counts its seven steps
 * because a gardener needs to know how much is left of a flow they cannot leave
 * half done; this is one answer with a way out at every point, so it takes the
 * app bar the rest of the You tab's screens take.
 *
 * **The give-back offers one filled control and one quiet one, never two
 * filled.** Only one of the two is the thing the gardener came here to do, and
 * the quiet one leaves everything exactly as it was, which is why nothing on
 * this screen is confirmed afterwards.
 */

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // The one block the screen is drawn in: the bar and everything under it take
    // the same left edge and the same width.
    block: {
      flex: 1,
    },
    // The give-back's own column, at the same 8dp inside the scroll's 12 the
    // city screen sets, so the two screens share one leading edge.
    body: {
      gap: tokens.space.sm,
      paddingHorizontal: tokens.space.xs,
      paddingTop: tokens.space.xs,
    },
    // The two controls, in the foot, which is where setting up pins the way out
    // of every one of its own screens.
    foot: {
      gap: tokens.space.xs,
      paddingHorizontal: tokens.space.sm,
      paddingTop: tokens.space.sm,
    },
    list: {
      paddingHorizontal: tokens.space.sm,
    },
    page: {
      backgroundColor: color('bg.canvas', scheme),
      flex: 1,
    },
    // The city itself, in the serif, at the step onboarding's own give-back sets
    // it. It is what the gardener came to be told.
    place: {
      ...textStyle('displayMedium'),
      color: color('text.primary', scheme),
      marginBottom: tokens.space.xs,
      marginTop: tokens.space.xs,
    },
    // The question's own stage, which centres what it asks the way setting up
    // does rather than listing it from the top.
    stage: {
      flexGrow: 1,
      justifyContent: 'center',
      paddingHorizontal: tokens.space.xs,
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/**
 * What the new city's record says, in the sentence onboarding's give-back uses.
 *
 * The same two lines step 1c writes, because it is the same give-back: the two
 * median frost dates placed into the year being lived through, and how long the
 * season between them is. The clause about a longer season is the card's own and
 * is said only where it is true; the card publishes no clause for a shorter one,
 * so the product says nothing and the figures speak for themselves.
 *
 * @param city - The city they just found.
 * @param standing - The city that stands today.
 * @param today - The date the phone thinks it is.
 * @returns The card's body.
 */
function recordLine(city: AccountCity, standing: AccountCity, today: string): string {
  const { climate } = city;
  const lastFrost = dateOfDayOfYear(today, climate.last_spring_frost.p50_day_of_year);
  const firstFrost = dateOfDayOfYear(today, climate.first_autumn_frost.p50_day_of_year);
  const dates =
    lastFrost === null || firstFrost === null
      ? ''
      : `${frostDatesLine(dayAndMonth(lastFrost), dayAndMonth(firstFrost))} `;
  const longer =
    climate.growing_season_days > standing.climate.growing_season_days ? ` ${A_LONGER_SEASON}` : '';
  return `${dates}${seasonLengthLine(climate.growing_season_days)}${longer}`;
}

/**
 * The give-back: the city that was found, and what taking it would reach.
 *
 * @param props.found - The city they found, with its cell already guarded.
 * @param props.standing - The city that stands today.
 * @param props.beds - How many spaces the gardener has.
 * @param props.today - The date the phone thinks it is.
 * @returns The screen.
 */
function GiveBack({
  found,
  standing,
  beds,
  today,
}: {
  readonly found: AccountCity;
  readonly standing: AccountCity;
  readonly beds: number;
  readonly today: string;
}): React.JSX.Element {
  const scheme = useScheme();
  const styles = useThemed(THEMES);
  return (
    <View style={styles.body}>
      <LeafIcon color={color('status.growth.base', scheme)} size={tokens.icon.size.xl} />
      <Text style={styles.place}>{found.location.label}</Text>
      <Card
        body={recordLine(found, standing, today)}
        heading={zoneLine(found.climate.hardiness_zone)}
        rule="growth"
      />
      {/* Resting, because nothing has gone wrong and nothing is being warned
          about, and the clock because the sentence is about what happens from
          now on. The system draws this band with a mark of its own and publishes
          none, which
          `docs/design-requests/2026-08-24-changing-the-city-a-new-bed-is-planned-against.md`
          asks for. */}
      <Band
        hue="rest"
        mark="clock"
        sentence={bedsKeepAndNewBedsUse(beds, standing.location.label, found.location.label)}
      />
    </View>
  );
}

/**
 * Whichever of the three screens is up.
 *
 * @param props.flow - The flow.
 * @param props.standing - The city that stands today.
 * @param props.beds - How many spaces the gardener has.
 * @param props.today - The date the phone thinks it is.
 * @returns The screen.
 */
function Stage({
  flow,
  standing,
  beds,
  today,
}: {
  readonly flow: ChangeCityHandle;
  readonly standing: AccountCity;
  readonly beds: number;
  readonly today: string;
}): React.JSX.Element {
  const { found } = flow;
  if (flow.step === 'found' && found !== null) {
    return <GiveBack beds={beds} found={found} standing={standing} today={today} />;
  }
  if (flow.step === 'town') return <TownScreen flow={flow} />;
  return <LiveScreen flow={flow} />;
}

/**
 * Whichever controls that screen leaves by.
 *
 * @param props.flow - The flow.
 * @param props.standing - The city that stands today.
 * @returns The foot.
 */
function Foot({
  flow,
  standing,
}: {
  readonly flow: ChangeCityHandle;
  readonly standing: AccountCity;
}): React.JSX.Element {
  const { found } = flow;
  if (flow.step === 'found' && found !== null) {
    return (
      <>
        <PrimaryButton label={useCityFromNowOn(found.location.label)} onPress={flow.take} />
        <QuietButton label={keepCity(standing.location.label)} onPress={flow.keep} />
      </>
    );
  }
  if (flow.step === 'town') return <TownFoot flow={flow} />;
  return <LiveFoot flow={flow} />;
}

/**
 * The flow, in the frame the rest of the You tab's screens use.
 *
 * @param props.flow - The flow.
 * @param props.standing - The city that stands today.
 * @param props.beds - How many spaces the gardener has.
 * @returns The screen the gardener is on.
 */
export function ChangeCityScreen({
  flow,
  standing,
  beds,
}: {
  readonly flow: ChangeCityHandle;
  readonly standing: AccountCity;
  readonly beds: number;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const today = deviceDateOf(useClock());
  const footPadding = useFootPadding(tokens.space.md);
  const giveBack = flow.step === 'found' && flow.found !== null;

  return (
    <View style={styles.page}>
      <ContentBlock style={styles.block}>
        <BackBar backLabel={BACK_TO_YOU} onBack={flow.back} title={PLACE_TITLE} />
        <ScrollView contentContainerStyle={giveBack ? styles.list : styles.stage}>
          <Stage beds={beds} flow={flow} standing={standing} today={today} />
        </ScrollView>
        <View style={[styles.foot, { paddingBottom: footPadding }]}>
          <Foot flow={flow} standing={standing} />
        </View>
      </ContentBlock>
    </View>
  );
}
