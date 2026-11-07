import type { CalendarDay } from '@trellis/domain';
import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text, View } from 'react-native';

import { deviceDateOf } from '../model/calendar';
import { CITY } from '../garden/copy';
import { recordLines, type RecordLines } from '../garden/record-lines';
import { textStyle, useScheme, useThemed } from '../ui/theme';
import { TitledScroll } from '../ui/titled-scroll';
import { useHardwareBack } from '../ui/use-hardware-back';
import { ContentBlock } from '../ui/block';
import { PrimaryButton, QuietButton } from '../ui/controls';
import { LeafIcon } from '../ui/icons';
import { FailureCard } from '../message/statements';
import { Card } from '../garden/setup/onboarding-frame';
import { useFootPadding } from '../ui/screen-edges';
import { useClock } from '../device/use-clock';
import type { AccountCity } from '../you/city';
import {
  A_LONGER_SEASON,
  A_SHORTER_SEASON,
  BACK_TO_YOU,
  COULD_NOT_MOVE_SPACES,
  FROST_DATES_MOVED,
  keepPlace,
  MOVE,
  MOVE_BODY,
  moveGardenQuestion,
  MOVING_YOUR_SPACES,
  nowIn,
} from '../you/copy';
import type { ChangeCityHandle } from '../you/use-change-city';

import { PlaceSearch } from './onboarding/place';

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    block: {
      flex: 1,
    },
    body: {
      gap: tokens.space.sm,
      paddingTop: tokens.space.md,
    },
    foot: {
      gap: tokens.space.xs,
      paddingHorizontal: tokens.layout.screenGutter,
      paddingTop: tokens.space.sm,
    },
    now: {
      ...textStyle('titleMedium'),
      color: color('text.primary', scheme),
      marginBottom: tokens.space.md,
    },
    page: {
      backgroundColor: color('bg.canvas', scheme),
      flex: 1,
    },
    stage: {
      flexGrow: 1,
      paddingHorizontal: tokens.layout.screenGutter,
      paddingTop: tokens.space.lg,
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

function seasonComparison(days: number, standing: AccountCity): string {
  const current = standing.climate.growing_season_days;
  if (days > current) return ` ${A_LONGER_SEASON}`;
  if (days < current) return ` ${A_SHORTER_SEASON}`;
  return '';
}

function foundRecordLines(
  city: AccountCity,
  standing: AccountCity,
  today: CalendarDay,
): RecordLines {
  const { climate } = city;
  const lines = recordLines(
    climate,
    today,
    seasonComparison(climate.growing_season_days, standing),
  );
  if (city.climateWarning === null) return lines;
  return { ...lines, body: [lines.body, FROST_DATES_MOVED].filter(Boolean).join(' ') };
}

function MoveQuestion({
  flow,
  found,
  standing,
  today,
}: {
  readonly flow: ChangeCityHandle;
  readonly found: AccountCity;
  readonly standing: AccountCity;
  readonly today: CalendarDay;
}): React.JSX.Element {
  const scheme = useScheme();
  const styles = useThemed(THEMES);
  const { phase } = flow.state;
  return (
    <View style={styles.body}>
      <LeafIcon color={color('status.growth.base', scheme)} size={tokens.icon.size.xl} />
      <Card
        asHeader
        body={MOVE_BODY}
        heading={moveGardenQuestion(found.location.label)}
        rule="growth"
      />
      <Card {...foundRecordLines(found, standing, today)} rule="growth" />
      {phase.kind === 'failed' ? (
        <FailureCard heading={COULD_NOT_MOVE_SPACES} sentence={phase.message} />
      ) : null}
    </View>
  );
}

function MoveFoot({
  flow,
  standing,
}: {
  readonly flow: ChangeCityHandle;
  readonly standing: AccountCity;
}): React.JSX.Element {
  const working = flow.state.phase.kind === 'working';
  return (
    <>
      <PrimaryButton
        label={working ? MOVING_YOUR_SPACES : MOVE}
        onPress={flow.moveBeds}
        working={working}
      />
      <QuietButton
        disabled={working}
        label={keepPlace(standing.location.label)}
        onPress={flow.keep}
      />
    </>
  );
}

export function ChangeCityScreen({
  flow,
  standing,
}: {
  readonly flow: ChangeCityHandle;
  readonly standing: AccountCity;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const today = deviceDateOf(useClock());
  const footPadding = useFootPadding(tokens.space.md);
  const { found } = flow;
  useHardwareBack(flow.back);

  return (
    <View style={styles.page}>
      <ContentBlock style={styles.block}>
        <TitledScroll
          backLabel={BACK_TO_YOU}
          contentStyle={styles.stage}
          keyboardShouldPersistTaps="handled"
          onBack={flow.back}
          title={CITY}
        >
          {found === null ? (
            <>
              <Text style={styles.now}>{nowIn(standing.location.label)}</Text>
              <PlaceSearch flow={flow} />
            </>
          ) : (
            <MoveQuestion flow={flow} found={found} standing={standing} today={today} />
          )}
        </TitledScroll>
        {found === null ? null : (
          <View style={[styles.foot, { paddingBottom: footPadding }]}>
            <MoveFoot flow={flow} standing={standing} />
          </View>
        )}
      </ContentBlock>
    </View>
  );
}
