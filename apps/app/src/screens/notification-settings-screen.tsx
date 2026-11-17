import {
  NOTIFICATION_KINDS,
  NOTIFICATION_KIND_VALUES,
  type NotificationKind,
} from '@trellis/domain';
import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { CANCEL, FAILED_HEADING } from '../day/copy';
import { turnOnNotifications } from '../notify/turn-on';
import { useNotificationPermission } from '../notify/use-permission';
import { notificationsAreOn } from '../notify/permission-watch';
import { useThemed } from '../ui/theme';
import { TitledScroll } from '../ui/titled-scroll';
import { Callout } from '../ui/callout';
import { ContentBlock } from '../ui/block';
import { OutlineButton } from '../ui/controls';
import { PickGroup, type PickRowProps } from '../ui/pick-row';
import { PickSheet } from '../ui/pick-sheet';
import { useFootPadding } from '../ui/screen-edges';
import { SETTINGS_LIST_INSET } from '../ui/settings-list-inset';
import { FailureCard } from '../message/statements';
import {
  COULD_NOT_SAVE_NOTIFICATIONS,
  DELIVERY_TIME,
  NOTIFICATION_KIND_CAPTION,
  NOTIFICATION_KIND_LABEL,
  NOTIFICATIONS,
  NOTIFICATIONS_OFF_FOR_TRELLIS,
  TURN_ON,
  WHEN_IT_ARRIVES,
  hourBoundLine,
  hourLabel,
} from '../you/copy';
import {
  CHOOSABLE_HOURS,
  wants,
  type NotificationPreferences,
} from '../you/notification-preferences';
import type { NotificationPreferencesHandle } from '../you/use-notification-preferences';
import { BACK } from '../ui/copy';

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    block: {
      flex: 1,
    },
    list: {
      gap: tokens.space.md,
      paddingHorizontal: SETTINGS_LIST_INSET,
      paddingTop: tokens.space.xs,
    },
    page: {
      backgroundColor: color('bg.canvas', scheme),
      flex: 1,
    },
    permission: {
      gap: tokens.space.xs,
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

interface NotificationWaysOut {
  readonly onFlip: (kind: NotificationKind, enabled: boolean) => void;
  readonly onOpenHour: () => void;
}

function kindRow(
  preferences: NotificationPreferences,
  kind: NotificationKind,
  waysOut: NotificationWaysOut,
  disabled: boolean,
): PickRowProps {
  const on = wants(preferences, kind);
  return {
    label: NOTIFICATION_KIND_LABEL[kind],
    caption: NOTIFICATION_KIND_CAPTION[kind],
    on,
    disabled,
    onPress: () => {
      waysOut.onFlip(kind, !on);
    },
  };
}

function hourRow(
  preferences: NotificationPreferences,
  waysOut: NotificationWaysOut,
  disabled: boolean,
): PickRowProps {
  return {
    label: DELIVERY_TIME,
    value: hourLabel(preferences.hourLocal),
    disabled,
    onOpen: waysOut.onOpenHour,
  };
}

function viewRows(
  preferences: NotificationPreferences,
  notificationsOn: boolean,
  waysOut: NotificationWaysOut,
) {
  const disabled = !notificationsOn;
  const rows: PickRowProps[] = [];
  for (const kind of NOTIFICATION_KIND_VALUES) {
    rows.push(kindRow(preferences, kind, waysOut, disabled));
    if (NOTIFICATION_KINDS[kind].deliveredAtTheChosenHour && wants(preferences, kind)) {
      rows.push(hourRow(preferences, waysOut, disabled));
    }
  }
  return rows;
}

function PermissionCallout(): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View style={styles.permission}>
      <Callout hue="due" mark="alert" sentence={NOTIFICATIONS_OFF_FOR_TRELLIS} />
      <OutlineButton
        label={TURN_ON}
        onPress={() => {
          void turnOnNotifications();
        }}
      />
    </View>
  );
}

export function NotificationSettingsScreen({
  notifications,
  onBack,
}: {
  readonly notifications: NotificationPreferencesHandle;
  readonly onBack: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const [picking, setPicking] = useState(false);
  const notificationsOn = notificationsAreOn(useNotificationPermission());
  const footPadding = useFootPadding(tokens.space.md);
  const waysOut: NotificationWaysOut = {
    onFlip: (kind, enabled) => {
      notifications.setNotification(kind, enabled);
    },
    onOpenHour: () => {
      setPicking(true);
    },
  };
  return (
    <View style={styles.page}>
      <ContentBlock style={styles.block}>
        <TitledScroll
          backLabel={BACK}
          contentStyle={[styles.list, { paddingBottom: footPadding }]}
          onBack={onBack}
          title={NOTIFICATIONS}
        >
          {notifications.saveFailed ? (
            <FailureCard heading={FAILED_HEADING} sentence={COULD_NOT_SAVE_NOTIFICATIONS} />
          ) : null}
          {notificationsOn ? null : <PermissionCallout />}
          {notifications.ready ? (
            <PickGroup rows={viewRows(notifications.preferences, notificationsOn, waysOut)} />
          ) : null}
        </TitledScroll>
      </ContentBlock>
      {picking ? (
        <PickSheet
          boundary={hourBoundLine(CHOOSABLE_HOURS)}
          chosen={notifications.preferences.hourLocal}
          dismissLabel={CANCEL}
          heading={WHEN_IT_ARRIVES}
          labelOf={hourLabel}
          onDismiss={() => {
            setPicking(false);
          }}
          onPick={(hour) => {
            notifications.setHour(hour);
            setPicking(false);
          }}
          options={CHOOSABLE_HOURS}
        />
      ) : null}
    </View>
  );
}
