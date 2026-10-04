import type { Session } from '@supabase/supabase-js';
import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { TEMPERATURE_UNIT_VALUES, UNIT_SYSTEM_VALUES } from '@trellis/domain';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { FAILED_HEADING } from '../day/copy';
import { CITY } from '../garden/copy';
import { notificationsAreOn } from '../notify/permission-watch';
import { useNotificationPermission } from '../notify/use-permission';
import { settingValueLabel } from '../ui/settings';
import { textStyle, useThemed, useThemeHandle } from '../ui/theme';
import { THEME_CHOICE_VALUES } from '../ui/theme-choice';
import type { ThemeHandle } from '../ui/use-theme';
import { ContentBlock } from '../ui/block';
import { PickGroup, type PickRowProps } from '../ui/pick-row';
import { PickSheet } from '../ui/pick-sheet';
import { useTabBottomInset } from '../ui/screen-edges';
import { SETTINGS_LIST_INSET } from '../ui/settings-list-inset';
import { FailureCard } from '../message/statements';
import type { UnitPreferencesHandle } from '../account/use-unit-preferences';
import type { AccountCity } from '../you/city';
import {
  ACCOUNT,
  CLOSE_AND_KEEP_THE_MEASUREMENTS,
  CLOSE_AND_KEEP_THE_TEMPERATURE,
  CLOSE_AND_KEEP_THE_THEME,
  COULD_NOT_SAVE_UNITS,
  DISPLAY,
  GARDEN,
  MEASUREMENTS,
  MESSAGES,
  NOTIFICATIONS,
  NONE_DELIVERED,
  NO_EMAIL,
  TEMPERATURE,
  THEME,
  TIME_INVESTMENT,
  YOU_TITLE,
  couldNotSaveCity,
  couldNotSaveTimeInvestment,
  investmentPhrase,
} from '../you/copy';
import type { TimeInvestmentHandle } from '../you/use-time-investment';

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
  onOpenCity: () => void,
  onOpenTime: () => void,
): readonly PickRowProps[] {
  const place: PickRowProps = { label: CITY, caption: city.location.label, onOpen: onOpenCity };
  if (!time.ready) return [place];
  return [
    place,
    { label: TIME_INVESTMENT, caption: investmentPhrase(time.investment), onOpen: onOpenTime },
  ];
}

function notificationRows(
  notificationsOn: boolean,
  onOpenNotifications: () => void,
): readonly PickRowProps[] {
  return [
    {
      label: MESSAGES,
      onOpen: onOpenNotifications,
      ...(notificationsOn ? {} : { caption: NONE_DELIVERED }),
    },
  ];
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
      value: settingValueLabel(theme.choice),
      onOpen: () => {
        onOpenChoice('theme');
      },
    },
    {
      label: MEASUREMENTS,
      value: settingValueLabel(preferences.length),
      onOpen: () => {
        onOpenChoice('length');
      },
    },
    {
      label: TEMPERATURE,
      value: settingValueLabel(preferences.temperature),
      onOpen: () => {
        onOpenChoice('temperature');
      },
    },
  ];
}

function accountRows(session: Session, onOpenAccount: () => void): readonly PickRowProps[] {
  return [{ label: session.user.email ?? NO_EMAIL, onOpen: onOpenAccount }];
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

function NotificationsGroup({
  onOpenNotifications,
}: {
  readonly onOpenNotifications: () => void;
}): React.JSX.Element {
  const notificationsOn = notificationsAreOn(useNotificationPermission());
  return (
    <PickGroup
      label={NOTIFICATIONS}
      rows={notificationRows(notificationsOn, onOpenNotifications)}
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
          dismissLabel={CLOSE_AND_KEEP_THE_THEME}
          heading={THEME}
          labelOf={settingValueLabel}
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
          dismissLabel={CLOSE_AND_KEEP_THE_MEASUREMENTS}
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
          dismissLabel={CLOSE_AND_KEEP_THE_TEMPERATURE}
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
  session,
  city,
  citySaveFailed,
  units,
  time,
  onOpenCity,
  onOpenNotifications,
  onOpenTime,
  onOpenAccount,
}: {
  readonly session: Session;
  readonly city: AccountCity;
  readonly citySaveFailed: boolean;
  readonly units: UnitPreferencesHandle;
  readonly time: TimeInvestmentHandle;
  readonly onOpenCity: () => void;
  readonly onOpenNotifications: () => void;
  readonly onOpenTime: () => void;
  readonly onOpenAccount: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const tabInset = useTabBottomInset();

  return (
    <View style={[styles.page, { paddingBottom: tabInset }]}>
      <ContentBlock style={styles.block}>
        <View style={styles.bar}>
          <Text accessibilityRole="header" style={styles.title}>
            {YOU_TITLE}
          </Text>
        </View>
        <ScrollView contentContainerStyle={styles.list}>
          <SaveFailure sentence={couldNotSaveCity(city.location.label)} shown={citySaveFailed} />
          <SaveFailure
            sentence={couldNotSaveTimeInvestment(time.investment)}
            shown={time.saveFailed}
          />
          <PickGroup label={GARDEN} rows={gardenRows(city, time, onOpenCity, onOpenTime)} />
          <NotificationsGroup onOpenNotifications={onOpenNotifications} />
          <SaveFailure sentence={COULD_NOT_SAVE_UNITS} shown={units.saveFailed} />
          <DisplayGroup units={units} />
          <PickGroup label={ACCOUNT} rows={accountRows(session, onOpenAccount)} />
        </ScrollView>
      </ContentBlock>
    </View>
  );
}
