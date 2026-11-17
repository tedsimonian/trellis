import type { CalendarDay } from '@trellis/domain';
import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text, View } from 'react-native';

import { deviceDateOf } from '../model/calendar';
import { CITY } from '../garden/copy';
import { climateRecordLines, type ClimateRecordLines } from '../garden/climate-record-lines';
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
import { PickGroup } from '../ui/pick-row';
import { COULD_NOT_LOAD_SENSORS, TRY_AGAIN } from '../sensors/copy';
import type { AccountCity } from '../you/city';
import {
  COMING_WITH_ME,
  COULD_NOT_MOVE_SPACES,
  FROST_DATES_MOVED,
  keepPlace,
  LEAVING_BEHIND,
  MOVE,
  MOVE_BODY,
  MOVE_SENSORS_BODY,
  MOVE_SENSORS_HEADING,
  MOVE_YOUR_GARDEN,
  moveGardenQuestion,
  MOVING_YOUR_SPACES,
  nowIn,
  seasonDifference,
} from '../you/copy';
import type { ChangeCityHandle } from '../you/use-change-city';

import { PlaceSearch } from './onboarding/place';
import { CHECK_YOUR_CONNECTION } from '../account/copy';
import { BACK } from '../ui/copy';

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    block: {
      flex: 1,
    },
    body: {
      gap: tokens.space.sm,
      paddingTop: tokens.space.md,
    },
    current: {
      marginBottom: tokens.space.lg,
    },
    foot: {
      gap: tokens.space.xs,
      paddingHorizontal: tokens.layout.screenGutter,
      paddingTop: tokens.space.sm,
    },
    now: {
      ...textStyle('titleMedium'),
      color: color('text.primary', scheme),
      marginBottom: tokens.space.sm,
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
  const difference = days - standing.climate.growing_season_days;
  if (difference === 0) return '';
  return ` ${seasonDifference(difference, standing.location.label)}`;
}

function cityRecordLines(
  city: AccountCity,
  today: CalendarDay,
  comparison: string,
): ClimateRecordLines {
  const lines = climateRecordLines(city.climate, today, comparison);
  if (city.climateWarning === null) return lines;
  return { ...lines, body: [lines.body, FROST_DATES_MOVED].filter(Boolean).join(' ') };
}

function MoveQuestion({
  cityChange,
  found,
  standing,
  today,
}: {
  readonly cityChange: ChangeCityHandle;
  readonly found: AccountCity;
  readonly standing: AccountCity;
  readonly today: CalendarDay;
}): React.JSX.Element {
  const scheme = useScheme();
  const styles = useThemed(THEMES);
  const { phase } = cityChange.state;
  return (
    <View style={styles.body}>
      <LeafIcon color={color('status.growth.base', scheme)} size={tokens.icon.size.xl} />
      <Card
        asHeader
        body={MOVE_BODY}
        heading={moveGardenQuestion(found.location.label)}
        rule="growth"
      />
      <Card
        {...cityRecordLines(
          found,
          today,
          seasonComparison(found.climate.growing_season_days, standing),
        )}
        rule="growth"
      />
      {cityChange.sensors.length === 0 ? null : (
        <Card body={MOVE_SENSORS_BODY} heading={MOVE_SENSORS_HEADING} rule="growth">
          <PickGroup
            rows={cityChange.sensors.map((sensor) => {
              const on = cityChange.coming.has(sensor.id);
              return {
                label: sensor.label,
                caption: on ? COMING_WITH_ME : LEAVING_BEHIND,
                on,
                disabled: phase.kind === 'working',
                onPress: () => {
                  cityChange.toggleSensor(sensor.id);
                },
              };
            })}
          />
        </Card>
      )}
      {cityChange.sensorsFailed ? (
        <FailureCard heading={COULD_NOT_LOAD_SENSORS} sentence={CHECK_YOUR_CONNECTION}>
          <QuietButton label={TRY_AGAIN} onPress={cityChange.readSensorsAgain} />
        </FailureCard>
      ) : null}
      {phase.kind === 'failed' ? (
        <FailureCard heading={COULD_NOT_MOVE_SPACES} sentence={phase.message} />
      ) : null}
    </View>
  );
}

function MoveFoot({
  cityChange,
  standing,
}: {
  readonly cityChange: ChangeCityHandle;
  readonly standing: AccountCity;
}): React.JSX.Element {
  const working = cityChange.state.phase.kind === 'working';
  return (
    <>
      <PrimaryButton
        disabled={!cityChange.sensorsRead}
        label={working ? MOVING_YOUR_SPACES : MOVE}
        onPress={cityChange.moveGarden}
        working={working}
      />
      <QuietButton
        disabled={working}
        label={keepPlace(standing.location.label)}
        onPress={cityChange.keep}
      />
    </>
  );
}

export function ChangeCityScreen({
  cityChange,
  standing,
}: {
  readonly cityChange: ChangeCityHandle;
  readonly standing: AccountCity;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const today = deviceDateOf(useClock());
  const footPadding = useFootPadding(tokens.space.md);
  const { found } = cityChange;
  useHardwareBack(cityChange.back);

  return (
    <View style={styles.page}>
      <ContentBlock style={styles.block}>
        <TitledScroll
          backLabel={BACK}
          contentStyle={styles.stage}
          keyboardShouldPersistTaps="handled"
          onBack={cityChange.back}
          title={CITY}
        >
          {found === null ? (
            <>
              <Text style={styles.now}>{nowIn(standing.location.label)}</Text>
              <View style={styles.current}>
                <Card {...cityRecordLines(standing, today, '')} rule="growth" />
              </View>
              <PlaceSearch placeSearch={cityChange} title={MOVE_YOUR_GARDEN} />
            </>
          ) : (
            <MoveQuestion cityChange={cityChange} found={found} standing={standing} today={today} />
          )}
        </TitledScroll>
        {found === null ? null : (
          <View style={[styles.foot, { paddingBottom: footPadding }]}>
            <MoveFoot cityChange={cityChange} standing={standing} />
          </View>
        )}
      </ContentBlock>
    </View>
  );
}
