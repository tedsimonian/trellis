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
import { useThemed } from '../theme';
import { BackBar } from '../ui/app-bar';
import { ContentBlock } from '../ui/block';
import { HourPickerSheet } from '../ui/hour-picker';
import { PickGroup, type PickRowProps } from '../ui/pick-row';
import { useFootPadding } from '../ui/screen-edges';
import { SETTINGS_LIST_INSET } from '../ui/settings-list-inset';
import { FailureCard } from '../ui/statements';
import {
  BACK_TO_YOU,
  COULD_NOT_SAVE_NOTIFICATIONS,
  DELIVERY_TIME,
  MESSAGES,
  NONE_DELIVERED,
  NOTIFICATION_KIND_LABEL,
  OFF,
  ON,
  PHONE_NOTIFICATIONS,
  changesItTo,
  hourLabel,
} from '../you/copy';
import { CHOOSABLE_HOURS, wants, type Reach } from '../you/reach';
import type { ReachHandle } from '../you/use-reach';

/**
 * The Notifications view: every kind of message the product sends, and the
 * gardener's answer to each one.
 *
 * **The captain played the product on 11 September 2026 and asked for two
 * things.** The first is that notifications become comprehensive and get a view
 * of their own, with a row on the You tab that opens it, because there will be
 * more options later and the shape has to hold them. The second is the defect
 * underneath that: "frost warnings cannot be changed, we should allow the user
 * to change that. Every notification should be adjustable."
 *
 * **So the screen is a list over a catalogue rather than a set of rows laid out
 * by hand.** `NOTIFICATION_KIND_VALUES` is what it walks, `NOTIFICATION_KINDS`
 * in `@trellis/domain` says what each kind's opening position is and whether
 * the chosen hour governs it, and `NOTIFICATION_KIND_LABEL` in `you/copy.ts`
 * says what a gardener calls it. All three are total over the enumeration, so a
 * kind added to `data/enums/notification_kind.yaml` is a typecheck failure
 * until somebody has said those three things, and then it is a row here with no
 * screen touched. A kind cannot be left off by omission, which is what "every
 * notification is adjustable" needs to stay true as the product grows.
 *
 * **The frost row is a row like any other now.** It read `Always on` and
 * carried no handler until this screen existed, because `0016` gated the two
 * digest channels on `profiles.daily_digest_enabled` and gated the interrupt on
 * nothing at all. `notification_preferences` from `0051` is the answer, and it
 * holds one row per kind, so the two are the same question asked twice rather
 * than one answer and one fact.
 *
 * **The hour is drawn under the kind it governs**, and which kind that is comes
 * off `deliveredAtTheChosenHour` rather than out of a condition written here.
 * `profiles.digest_hour_local` is one hour for the account and it governs the
 * digest alone, because a frost warning fires on the night the frost falls.
 * Nothing about delivery or scheduling is invented by any of this: the view is
 * what a gardener can turn on and off, and how they reach it.
 *
 * **What the phone is doing is said on the heading, and the way out of it is
 * the first row.** Where the phone is refusing everything, the group is headed
 * `NONE_DELIVERED` and opens on `Phone notifications`, which opens the phone's
 * own list. Every row under it keeps the answer the account holds and keeps its
 * press, because those answers are the gardener's own and are true as answers:
 * what would be false is reading them as live, and a heading is what a group is
 * read under. That is `you/copy.ts`'s own reasoning for the heading on the tab,
 * said again where the rows are.
 *
 * **The failure card and the hours came here with the rows they are about.**
 * Both were on the You tab until this screen existed, and neither has anything
 * left to say there: the card is about a write of these answers, and the sheet
 * is opened by a row of this list.
 */

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // The one block the screen is drawn in: the bar and every row under it take
    // the same left edge and the same width, which is what the Account screen
    // does with the same list.
    block: {
      flex: 1,
    },
    // The scroll's own content, inset by `SETTINGS_LIST_INSET`, which is the
    // card's own `0 12px 16px` read from the module that holds it. The gap is
    // what separates the failure card from the group under it.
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

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/** What a row of this list can do. */
interface NotificationActs {
  /** Turns one kind over. */
  readonly onFlip: (kind: NotificationKind, enabled: boolean) => void;
  /** Opens the hours. */
  readonly onOpenHour: () => void;
}

/**
 * One kind of message, as the row a gardener presses.
 *
 * The press is itself the whole change, because two answers is the whole
 * vocabulary, so the row draws no chevron and carries the hint that says where
 * a press takes it. That is the same shape the three `Display` rows take.
 *
 * @param reach - What the account says about being reached.
 * @param kind - Which kind the row is about.
 * @param onFlip - What turning it over does.
 * @returns The row.
 */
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

/**
 * Whether the hour belongs under this kind.
 *
 * Three things have to hold and each closes a different door. The catalogue has
 * to say the chosen hour governs this kind, or the row would claim to decide
 * when something arrives that it has nothing to do with. The kind has to be on,
 * because an hour for a message nobody is getting is an answer about nothing.
 * And nothing may have stated it already, because `digest_hour_local` is one
 * hour for the whole account: two kinds that both read it are two rows stating
 * and writing the same value, and a list cannot carry one name twice.
 *
 * @param reach - What the account says about being reached.
 * @param kind - Which kind the row above is about.
 * @param stated - Whether the hour has already been drawn.
 * @returns True where the hour row follows this kind.
 */
function statesTheHour(reach: Reach, kind: NotificationKind, stated: boolean): boolean {
  return !stated && NOTIFICATION_KINDS[kind].deliveredAtTheChosenHour && wants(reach, kind);
}

/**
 * Every kind of message, in the catalogue's own order, with the hour under the
 * one it is about.
 *
 * The order is `data/enums/notification_kind.yaml`'s, which is ordered, so the
 * list a gardener reads and the vocabulary the database holds are one order
 * rather than two.
 *
 * @param reach - What the account says about being reached.
 * @param acts - What the rows do.
 * @returns The rows, in the order they are drawn.
 */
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

/**
 * Every row of the view, which is the kinds and the one row that is not one.
 *
 * `Phone notifications` opens the phone's own list and is drawn only where the
 * phone is refusing, because it is a way through rather than an answer of this
 * product's. It is first, because a phone that delivers nothing overrides every
 * answer under it.
 *
 * @param reach - What the account says about being reached.
 * @param notificationsOn - Whether the phone will let anything through.
 * @param acts - What the rows do.
 * @returns The rows, in the order they are drawn.
 */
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

/**
 * The list, headed only where the phone is refusing everything.
 *
 * Two drawings rather than one with an absent label, because a group's heading
 * is optional and this repository compiles with exact optional property types:
 * a `label` handed `undefined` is a different thing from a group that was never
 * given one, and the second is what a group under a bar that already says the
 * word is.
 *
 * @param props.notificationsOn - Whether the phone will let anything through.
 * @param props.rows - The rows to draw.
 * @returns The group.
 */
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

/**
 * The Notifications view.
 *
 * The rows are the account's own answers, so the list waits on that read rather
 * than drawing a default: drawing the default would tell a gardener something
 * they had already changed, for as long as the read took. The bar is drawn
 * either way, because the way back may not depend on a network.
 *
 * @param props.reach - What the account says about being reached, and its
 *        setters.
 * @param props.onBack - The way back to the You tab.
 * @returns The screen.
 */
export function NotificationSettingsScreen({
  reach,
  onBack,
}: {
  readonly reach: ReachHandle;
  readonly onBack: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const [picking, setPicking] = useState(false);
  // Whether anything the product sends would actually arrive. Followed rather
  // than read once, so the heading states what the phone says now: leaving for
  // the phone's own settings and coming back is the whole of what the refusing
  // state asks for. See `notify/permission-watch.ts`.
  const notificationsOn = notificationsAreOn(useNotificationPermission());
  // The same 16dp the Account screen keeps under its own last row, measured
  // from whatever the phone reserved rather than from the edge of the glass.
  // The tab bar is not drawn over a pushed screen, so nothing else is paying
  // that inset for this one.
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
        <HourPickerSheet
          hour={reach.reach.hourLocal}
          hours={CHOOSABLE_HOURS}
          onDismiss={() => {
            setPicking(false);
          }}
          onPick={(hour) => {
            reach.setHour(hour);
            setPicking(false);
          }}
        />
      ) : null}
    </View>
  );
}
