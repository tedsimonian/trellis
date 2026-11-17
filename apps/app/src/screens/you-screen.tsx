import type { Session } from '@supabase/supabase-js';
import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { TEMPERATURE_UNIT_VALUES, UNIT_SYSTEM_VALUES } from '@trellis/domain';
import { useState } from 'react';
import { Linking, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useUsageSharing, type UsageSharingHandle } from '../analytics/use-usage-sharing';
import { CANCEL, FAILED_HEADING } from '../day/copy';
import type { BuildIdentity } from '../device/build-identity';
import { CITY } from '../garden/copy';
import { WEATHER_DATA, WEATHER_LICENSE_URL, WEATHER_SOURCE_CAPTION } from './attribution-copy';
import { VERSION, versionLine } from './build-copy';
import { notificationsAreOn } from '../notify/permission-watch';
import { useNotificationPermission } from '../notify/use-permission';
import { settingValueLabel } from '../ui/settings';
import { textStyle, useThemed, useThemeHandle } from '../ui/theme';
import { THEME_CHOICE_VALUES } from '../ui/theme-choice';
import type { ThemeHandle } from '../ui/use-theme';
import { ContentBlock } from '../ui/block';
import { PickGroup, type PickRowProps } from '../ui/pick-row';
import { PickSheet } from '../ui/pick-sheet';
import { ScrollEdge, useScrollEdges } from '../ui/scroll-edge';
import { useTabBottomInset } from '../ui/screen-edges';
import { SETTINGS_LIST_INSET } from '../ui/settings-list-inset';
import { FailureCard } from '../message/statements';
import { SENSORS } from '../sensors/copy';
import { sensorsCaptionOf } from '../sensors/sensor';
import { useSensors } from '../sensors/use-sensors';
import { useClock } from '../device/use-clock';
import type { UnitPreferencesHandle } from '../account/use-unit-preferences';
import type { AccountCity } from '../you/city';
import {
  ABOUT,
  ACCOUNT,
  COULD_NOT_SAVE_UNITS,
  DISPLAY,
  FROST_DATES_MOVED,
  GARDEN,
  HELP_AND_FEEDBACK,
  MEASUREMENTS,
  NOTIFICATIONS,
  NOTIFICATIONS_BLOCKED,
  notificationsSummary,
  NO_EMAIL,
  OPEN_SOURCE_LICENCES,
  PRIVACY_POLICY,
  SHARE_USAGE_DATA,
  SHARE_USAGE_DATA_CAPTION,
  TEMPERATURE,
  THEME,
  THEME_CHOICE_LABEL,
  TIME_INVESTMENT,
  UNIT_SYSTEM_CAPTION,
  YOU_TITLE,
  couldNotSaveTimeInvestment,
  investmentPhrase,
} from '../you/copy';
import { wants } from '../you/notification-preferences';
import { openSitePage, sitePagesAreReachable } from '../you/site-page';
import type { NotificationPreferencesHandle } from '../you/use-notification-preferences';
import type { TimeInvestmentHandle } from '../you/use-time-investment';
import { ignoreFailure } from '../crash/log';

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    bar: {
      paddingBottom: tokens.space.xs,
      paddingHorizontal: tokens.layout.screenGutter,
      paddingTop: tokens.space['2xs'],
    },
    block: {
      flex: 1,
    },
    list: {
      gap: tokens.space.md,
      paddingBottom: tokens.space.md,
      paddingHorizontal: SETTINGS_LIST_INSET,
      paddingTop: tokens.space['2xs'],
    },
    saveFailed: {
      paddingBottom: tokens.space.sm,
    },
    page: {
      backgroundColor: color('bg.canvas', scheme),
      flex: 1,
    },
    title: {
      ...textStyle('displayMedium'),
      color: color('text.primary', scheme),
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

function gardenRows(
  city: AccountCity,
  time: TimeInvestmentHandle,
  notifications: PickRowProps,
  sensors: PickRowProps,
  onOpenCity: () => void,
  onOpenTime: () => void,
): readonly PickRowProps[] {
  const caption =
    city.climateWarning === null
      ? city.location.label
      : `${city.location.label}\n${FROST_DATES_MOVED}`;
  const place: PickRowProps = { label: CITY, caption, onOpen: onOpenCity };
  if (!time.ready) return [place, notifications, sensors];
  return [
    place,
    { label: TIME_INVESTMENT, caption: investmentPhrase(time.investment), onOpen: onOpenTime },
    notifications,
    sensors,
  ];
}

function notificationsRow(
  caption: string | undefined,
  onOpenNotifications: () => void,
): PickRowProps {
  return {
    label: NOTIFICATIONS,
    onOpen: onOpenNotifications,
    ...(caption === undefined ? {} : { caption }),
  };
}

function sensorsRow(caption: string | undefined, onOpenSensors: () => void): PickRowProps {
  return {
    label: SENSORS,
    onOpen: onOpenSensors,
    ...(caption === undefined ? {} : { caption }),
  };
}

type DisplayChoice = 'theme' | 'length' | 'temperature';

function displayRows(
  units: UnitPreferencesHandle,
  theme: ThemeHandle,
  onOpenChoice: (choice: DisplayChoice) => void,
): readonly PickRowProps[] {
  const { preferences } = units;
  return [
    {
      label: THEME,
      caption: THEME_CHOICE_LABEL[theme.choice],
      onOpen: () => {
        onOpenChoice('theme');
      },
    },
    {
      label: MEASUREMENTS,
      caption: settingValueLabel(preferences.length),
      onOpen: () => {
        onOpenChoice('length');
      },
    },
    {
      label: TEMPERATURE,
      caption: settingValueLabel(preferences.temperature),
      onOpen: () => {
        onOpenChoice('temperature');
      },
    },
  ];
}

function accountRows(session: Session, onOpenAccount: () => void): readonly PickRowProps[] {
  return [{ label: ACCOUNT, caption: session.user.email ?? NO_EMAIL, onOpen: onOpenAccount }];
}

function openWeatherLicense(): void {
  Linking.openURL(WEATHER_LICENSE_URL).catch(ignoreFailure);
}

function sitePageRows(): readonly PickRowProps[] {
  if (!sitePagesAreReachable()) return [];
  return [
    {
      label: PRIVACY_POLICY,
      onOpen: () => {
        openSitePage('privacy');
      },
    },
    {
      label: HELP_AND_FEEDBACK,
      onOpen: () => {
        openSitePage('help');
      },
    },
    {
      label: OPEN_SOURCE_LICENCES,
      onOpen: () => {
        openSitePage('licences');
      },
    },
  ];
}

function sharingRows(sharing: UsageSharingHandle): readonly PickRowProps[] {
  if (!sharing.ready) return [];
  return [
    {
      label: SHARE_USAGE_DATA,
      caption: SHARE_USAGE_DATA_CAPTION,
      on: sharing.on,
      onPress: () => {
        sharing.setOn(!sharing.on);
      },
    },
  ];
}

/**
 * Lists the rows under About. The weather row credits Open-Meteo, because its CC BY 4.0 licence asks for the credit wherever the data is shown.
 */
function aboutRows(build: BuildIdentity, sharing: UsageSharingHandle): readonly PickRowProps[] {
  return [
    { label: VERSION, value: versionLine(build.version) },
    { label: WEATHER_DATA, caption: WEATHER_SOURCE_CAPTION, onOpen: openWeatherLicense },
    ...sitePageRows(),
    ...sharingRows(sharing),
  ];
}

function AboutGroup({ build }: { readonly build: BuildIdentity }): React.JSX.Element {
  return <PickGroup label={ABOUT} rows={aboutRows(build, useUsageSharing())} />;
}

function SaveFailure({
  sentence,
  shown,
}: {
  readonly sentence: string;
  readonly shown: boolean;
}): React.JSX.Element | null {
  const styles = useThemed(THEMES);
  if (!shown) {
    return null;
  }
  return (
    <View style={styles.saveFailed}>
      <FailureCard heading={FAILED_HEADING} sentence={sentence} />
    </View>
  );
}

function notificationsCaption(
  notifications: NotificationPreferencesHandle,
  notificationsOn: boolean,
): string | undefined {
  if (!notificationsOn) return NOTIFICATIONS_BLOCKED;
  if (!notifications.ready) return undefined;
  return notificationsSummary(
    wants(notifications.preferences, 'daily_message') ? notifications.preferences.hourLocal : null,
    wants(notifications.preferences, 'frost_warning'),
  );
}

function GardenGroup({
  city,
  time,
  notificationPreferences,
  onOpenCity,
  onOpenNotifications,
  onOpenSensors,
  onOpenTime,
}: {
  readonly city: AccountCity;
  readonly time: TimeInvestmentHandle;
  readonly notificationPreferences: NotificationPreferencesHandle;
  readonly onOpenCity: () => void;
  readonly onOpenNotifications: () => void;
  readonly onOpenSensors: () => void;
  readonly onOpenTime: () => void;
}): React.JSX.Element {
  const notificationsOn = notificationsAreOn(useNotificationPermission());
  const notifications = notificationsRow(
    notificationsCaption(notificationPreferences, notificationsOn),
    onOpenNotifications,
  );
  const sensors = sensorsRow(sensorsCaptionOf(useSensors(), useClock()), onOpenSensors);
  return (
    <PickGroup
      label={GARDEN}
      rows={gardenRows(city, time, notifications, sensors, onOpenCity, onOpenTime)}
    />
  );
}

function DisplayGroup({
  units,
}: {
  readonly units: UnitPreferencesHandle;
}): React.JSX.Element | null {
  const theme = useThemeHandle();
  const [choosing, setChoosing] = useState<DisplayChoice | null>(null);
  if (!units.ready || !theme.ready) {
    return null;
  }
  const close = (): void => {
    setChoosing(null);
  };
  return (
    <>
      <PickGroup label={DISPLAY} rows={displayRows(units, theme, setChoosing)} />
      {choosing === 'theme' ? (
        <PickSheet
          chosen={theme.choice}
          dismissLabel={CANCEL}
          heading={THEME}
          labelOf={(choice) => THEME_CHOICE_LABEL[choice]}
          onDismiss={close}
          onPick={(choice) => {
            theme.setChoice(choice);
            close();
          }}
          options={THEME_CHOICE_VALUES}
        />
      ) : null}
      {choosing === 'length' ? (
        <PickSheet
          chosen={units.preferences.length}
          dismissLabel={CANCEL}
          captionOf={(system) => UNIT_SYSTEM_CAPTION[system]}
          heading={MEASUREMENTS}
          labelOf={settingValueLabel}
          onDismiss={close}
          onPick={(system) => {
            units.setLength(system);
            close();
          }}
          options={UNIT_SYSTEM_VALUES}
        />
      ) : null}
      {choosing === 'temperature' ? (
        <PickSheet
          chosen={units.preferences.temperature}
          dismissLabel={CANCEL}
          heading={TEMPERATURE}
          labelOf={settingValueLabel}
          onDismiss={close}
          onPick={(unit) => {
            units.setTemperature(unit);
            close();
          }}
          options={TEMPERATURE_UNIT_VALUES}
        />
      ) : null}
    </>
  );
}

export function YouScreen({
  build,
  session,
  city,
  units,
  time,
  onOpenCity,
  onOpenNotifications,
  onOpenSensors,
  onOpenTime,
  onOpenAccount,
  notifications,
}: {
  readonly build: BuildIdentity;
  readonly session: Session;
  readonly city: AccountCity;
  readonly units: UnitPreferencesHandle;
  readonly time: TimeInvestmentHandle;
  readonly onOpenCity: () => void;
  readonly onOpenNotifications: () => void;
  readonly onOpenSensors: () => void;
  readonly onOpenTime: () => void;
  readonly onOpenAccount: () => void;
  readonly notifications: NotificationPreferencesHandle;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const tabInset = useTabBottomInset();
  const edges = useScrollEdges();

  return (
    <View style={[styles.page, { paddingBottom: tabInset }]}>
      <ContentBlock style={styles.block}>
        <View style={styles.bar}>
          <Text accessibilityRole="header" style={styles.title}>
            {YOU_TITLE}
          </Text>
        </View>
        <ScrollEdge shown={edges.above} />
        <ScrollView {...edges.scrollProps} contentContainerStyle={styles.list}>
          <SaveFailure
            sentence={couldNotSaveTimeInvestment(time.investment)}
            shown={time.saveFailed}
          />
          <GardenGroup
            city={city}
            onOpenCity={onOpenCity}
            onOpenNotifications={onOpenNotifications}
            onOpenSensors={onOpenSensors}
            onOpenTime={onOpenTime}
            notificationPreferences={notifications}
            time={time}
          />
          <SaveFailure sentence={COULD_NOT_SAVE_UNITS} shown={units.saveFailed} />
          <DisplayGroup units={units} />
          <PickGroup rows={accountRows(session, onOpenAccount)} />
          <AboutGroup build={build} />
        </ScrollView>
      </ContentBlock>
    </View>
  );
}
