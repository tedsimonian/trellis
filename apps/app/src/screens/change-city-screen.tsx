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
import { FailureCard } from '../message/statements';
import { Card } from '../garden/onboarding';
import { useFootPadding } from '../ui/screen-edges';
import { useClock } from '../device/use-clock';
import type { AccountCity } from '../you/city';
import {
  A_LONGER_SEASON,
  BACK_TO_YOU,
  spacesKeepAndNewSpacesUse,
  COULD_NOT_MOVE_SPACES,
  keepCity,
  keepThem,
  moveSpacesBody,
  moveSpacesQuestion,
  MOVING_YOUR_SPACES,
  moveThem,
  takeCity,
  zoneLine,
} from '../you/copy';
import type { ChangeCityStep } from '../you/change-city';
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
  today,
}: {
  readonly found: AccountCity;
  readonly standing: AccountCity;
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
    </View>
  );
}

function MoveQuestion({
  flow,
  found,
  standing,
  beds,
}: {
  readonly flow: ChangeCityHandle;
  readonly found: AccountCity;
  readonly standing: AccountCity;
  readonly beds: number;
}): React.JSX.Element {
  const scheme = useScheme();
  const styles = useThemed(THEMES);
  const { phase } = flow.state;
  return (
    <View style={styles.body}>
      <LeafIcon color={color('status.growth.base', scheme)} size={tokens.icon.size.xl} />
      <Text style={styles.place}>{found.location.label}</Text>
      <Card
        body={moveSpacesBody(beds)}
        heading={moveSpacesQuestion(beds, found.location.label)}
        rule="growth"
      />
      <Band
        hue="rest"
        mark="clock"
        sentence={spacesKeepAndNewSpacesUse(beds, standing.location.label, found.location.label)}
      />
      {phase.kind === 'failed' ? (
        <FailureCard heading={COULD_NOT_MOVE_SPACES} sentence={phase.message} />
      ) : null}
    </View>
  );
}

interface StepProps {
  readonly flow: ChangeCityHandle;
  readonly standing: AccountCity;
  readonly beds: number;
  readonly today: CalendarDay;
}

type Step = (props: StepProps) => React.JSX.Element | null;

const STAGES: Readonly<Record<ChangeCityStep, Step>> = {
  live: ({ flow }) => <LiveScreen flow={flow} />,
  town: ({ flow }) => <TownScreen flow={flow} />,
  found: ({ flow, standing, today }) =>
    flow.found === null ? null : <GiveBack found={flow.found} standing={standing} today={today} />,
  move: ({ flow, standing, beds }) =>
    flow.found === null ? null : (
      <MoveQuestion beds={beds} flow={flow} found={flow.found} standing={standing} />
    ),
};

function MoveFoot({ flow, standing, beds }: StepProps): React.JSX.Element | null {
  const { found } = flow;
  if (found === null) return null;
  const working = flow.state.phase.kind === 'working';
  return (
    <>
      <PrimaryButton
        label={working ? MOVING_YOUR_SPACES : moveThem(beds, found.location.label)}
        onPress={flow.moveBeds}
        working={working}
      />
      <QuietButton
        disabled={working}
        label={keepThem(beds, standing.location.label)}
        onPress={flow.keepBeds}
      />
    </>
  );
}

function FoundFoot({ flow, standing }: StepProps): React.JSX.Element | null {
  const { found } = flow;
  if (found === null) return null;
  return (
    <>
      <PrimaryButton label={takeCity(found.location.label)} onPress={flow.take} />
      <QuietButton label={keepCity(standing.location.label)} onPress={flow.keep} />
    </>
  );
}

const FEET: Readonly<Record<ChangeCityStep, Step>> = {
  live: ({ flow }) => <LiveFoot flow={flow} />,
  town: ({ flow }) => <TownFoot flow={flow} />,
  found: FoundFoot,
  move: MoveFoot,
};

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
  const giveBack = flow.step === 'found' || flow.step === 'move';
  const Stage = STAGES[flow.step];
  const Foot = FEET[flow.step];
  useHardwareBack(flow.back);

  return (
    <View style={styles.page}>
      <ContentBlock style={styles.block}>
        <BackBar backLabel={BACK_TO_YOU} onBack={flow.back} title={CITY} />
        <ScrollView contentContainerStyle={giveBack ? styles.list : styles.stage}>
          <Stage beds={beds} flow={flow} standing={standing} today={today} />
        </ScrollView>
        <View style={[styles.foot, { paddingBottom: footPadding }]}>
          <Foot beds={beds} flow={flow} standing={standing} today={today} />
        </View>
      </ContentBlock>
    </View>
  );
}
