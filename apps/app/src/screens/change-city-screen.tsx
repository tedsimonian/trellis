import type { CalendarDay } from '@trellis/domain';
import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { deviceDateOf } from '../model/calendar';
import { CITY } from '../garden/copy';
import { recordLine } from '../garden/give-back';
import { textStyle, useScheme, useThemed } from '../ui/theme';
import { BackBar } from '../ui/app-bar';
import { useHardwareBack } from '../ui/use-hardware-back';
import { Band } from '../ui/band';
import { ContentBlock } from '../ui/block';
import { PrimaryButton, QuietButton } from '../ui/controls';
import { LeafIcon } from '../ui/icons';
import { Card } from '../garden/onboarding';
import { useFootPadding } from '../ui/screen-edges';
import { useClock } from '../device/use-clock';
import type { AccountCity } from '../you/city';
import {
  A_LONGER_SEASON,
  BACK_TO_YOU,
  bedsKeepAndNewBedsUse,
  keepCity,
  takeCity,
  zoneLine,
} from '../you/copy';
import type { ChangeCityHandle } from '../you/use-change-city';

import { LiveFoot, LiveScreen, TownFoot, TownScreen } from './onboarding/place';

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    block: {
      flex: 1,
    },
    body: {
      gap: tokens.space.sm,
      paddingHorizontal: tokens.space.xs,
      paddingTop: tokens.space.md,
    },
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
    place: {
      ...textStyle('displayMedium'),
      color: color('text.primary', scheme),
      marginBottom: tokens.space.xs,
      marginTop: tokens.space.xs,
    },
    stage: {
      flexGrow: 1,
      justifyContent: 'center',
      paddingHorizontal: tokens.layout.screenGutter,
      paddingTop: tokens.space.lg,
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

function foundRecordLine(city: AccountCity, standing: AccountCity, today: CalendarDay): string {
  const { climate } = city;
  const longer =
    climate.growing_season_days > standing.climate.growing_season_days ? ` ${A_LONGER_SEASON}` : '';
  return `${recordLine(climate, today)}${longer}`;
}

function GiveBack({
  found,
  standing,
  beds,
  today,
}: {
  readonly found: AccountCity;
  readonly standing: AccountCity;
  readonly beds: number;
  readonly today: CalendarDay;
}): React.JSX.Element {
  const scheme = useScheme();
  const styles = useThemed(THEMES);
  return (
    <View style={styles.body}>
      <LeafIcon color={color('status.growth.base', scheme)} size={tokens.icon.size.xl} />
      <Text style={styles.place}>{found.location.label}</Text>
      <Card
        body={foundRecordLine(found, standing, today)}
        heading={zoneLine(found.climate.hardiness_zone)}
        rule="growth"
      />
      <Band
        hue="rest"
        mark="clock"
        sentence={bedsKeepAndNewBedsUse(beds, standing.location.label, found.location.label)}
      />
    </View>
  );
}

function Stage({
  flow,
  standing,
  beds,
  today,
}: {
  readonly flow: ChangeCityHandle;
  readonly standing: AccountCity;
  readonly beds: number;
  readonly today: CalendarDay;
}): React.JSX.Element {
  const { found } = flow;
  if (flow.step === 'found' && found !== null) {
    return <GiveBack beds={beds} found={found} standing={standing} today={today} />;
  }
  if (flow.step === 'town') return <TownScreen flow={flow} />;
  return <LiveScreen flow={flow} />;
}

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
        <PrimaryButton label={takeCity(found.location.label)} onPress={flow.take} />
        <QuietButton label={keepCity(standing.location.label)} onPress={flow.keep} />
      </>
    );
  }
  if (flow.step === 'town') return <TownFoot flow={flow} />;
  return <LiveFoot flow={flow} />;
}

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
  useHardwareBack(flow.back);

  return (
    <View style={styles.page}>
      <ContentBlock style={styles.block}>
        <BackBar backLabel={BACK_TO_YOU} onBack={flow.back} title={CITY} />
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
