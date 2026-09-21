import {
  NOTIFICATION_KINDS,
  NOTIFICATION_KIND_VALUES,
  type NotificationKind,
} from '@trellis/domain';
import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { FAILED_HEADING } from '../day/copy';
import { openNotificationSettings } from '../notify/settings-link';
import { useNotificationPermission } from '../notify/use-permission';
import { notificationsAreOn } from '../notify/permission-watch';
import { useThemed } from '../ui/theme';
import { BackBar } from '../ui/app-bar';
import { ContentBlock } from '../ui/block';
import { PickGroup, type PickRowProps } from '../ui/pick-row';
import { PickSheet } from '../ui/pick-sheet';
import { useFootPadding } from '../ui/screen-edges';
import { SETTINGS_LIST_INSET } from '../ui/settings-list-inset';
import { FailureCard } from '../message/statements';
import {
  BACK_TO_YOU,
  CLOSE_AND_KEEP_THE_HOUR,
  COULD_NOT_SAVE_NOTIFICATIONS,
  DELIVERY_TIME,
  MESSAGES,
  NONE_DELIVERED,
  NOTIFICATION_KIND_LABEL,
  OFF,
  ON,
  PHONE_NOTIFICATIONS,
  WHEN_IT_ARRIVES,
  changesItTo,
  hourBoundLine,
  hourLabel,
} from '../you/copy';
import { CHOOSABLE_HOURS, wants, type Reach } from '../you/reach';
import type { ReachHandle } from '../you/use-reach';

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
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

interface NotificationActs {
  readonly onFlip: (kind: NotificationKind, enabled: boolean) => void;
  readonly onOpenHour: () => void;
}

function kindRow(
  reach: Reach,
  kind: NotificationKind,
  onFlip: NotificationActs['onFlip'],
): PickRowProps {
  const on = wants(reach, kind);
  return {
    label: NOTIFICATION_KIND_LABEL[kind],
    value: on ? ON : OFF,
    hint: changesItTo(on ? OFF : ON),
    onPress: () => {
      onFlip(kind, !on);
    },
  };
}

function statesTheHour(reach: Reach, kind: NotificationKind, stated: boolean): boolean {
  return !stated && NOTIFICATION_KINDS[kind].deliveredAtTheChosenHour && wants(reach, kind);
}

function kindRows(reach: Reach, acts: NotificationActs): readonly PickRowProps[] {
  const rows: PickRowProps[] = [];
  let hourStated = false;
  for (const kind of NOTIFICATION_KIND_VALUES) {
    rows.push(kindRow(reach, kind, acts.onFlip));
    if (statesTheHour(reach, kind, hourStated)) {
      hourStated = true;
      rows.push({
        label: DELIVERY_TIME,
        value: hourLabel(reach.hourLocal),
        onOpen: acts.onOpenHour,
      });
    }
  }
  return rows;
}

function viewRows(
  reach: Reach,
  notificationsOn: boolean,
  acts: NotificationActs,
): readonly PickRowProps[] {
  const kinds = kindRows(reach, acts);
  if (notificationsOn) return kinds;
  return [
    {
      label: PHONE_NOTIFICATIONS,
      value: OFF,
      onOpen: () => {
        void openNotificationSettings();
      },
    },
    ...kinds,
  ];
}

function KindsGroup({
  notificationsOn,
  rows,
}: {
  readonly notificationsOn: boolean;
  readonly rows: readonly PickRowProps[];
}): React.JSX.Element {
  if (notificationsOn) return <PickGroup rows={rows} />;
  return <PickGroup label={NONE_DELIVERED} rows={rows} />;
}

export function NotificationSettingsScreen({
  reach,
  onBack,
}: {
  readonly reach: ReachHandle;
  readonly onBack: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const [picking, setPicking] = useState(false);
  const notificationsOn = notificationsAreOn(useNotificationPermission());
  const footPadding = useFootPadding(tokens.space.md);
  const acts: NotificationActs = {
    onFlip: (kind, enabled) => {
      reach.setNotification(kind, enabled);
    },
    onOpenHour: () => {
      setPicking(true);
    },
  };
  return (
    <View style={styles.page}>
      <ContentBlock style={styles.block}>
        <BackBar backLabel={BACK_TO_YOU} onBack={onBack} title={MESSAGES} />
        <ScrollView contentContainerStyle={[styles.list, { paddingBottom: footPadding }]}>
          {reach.saveFailed ? (
            <FailureCard heading={FAILED_HEADING} sentence={COULD_NOT_SAVE_NOTIFICATIONS} />
          ) : null}
          {reach.ready ? (
            <KindsGroup
              notificationsOn={notificationsOn}
              rows={viewRows(reach.reach, notificationsOn, acts)}
            />
          ) : null}
        </ScrollView>
      </ContentBlock>
      {picking ? (
        <PickSheet
          boundary={hourBoundLine(CHOOSABLE_HOURS)}
          chosen={reach.reach.hourLocal}
          dismissLabel={CLOSE_AND_KEEP_THE_HOUR}
          heading={WHEN_IT_ARRIVES}
          labelOf={hourLabel}
          onDismiss={() => {
            setPicking(false);
          }}
          onPick={(hour) => {
            reach.setHour(hour);
            setPicking(false);
          }}
          options={CHOOSABLE_HOURS}
        />
      ) : null}
    </View>
  );
}
