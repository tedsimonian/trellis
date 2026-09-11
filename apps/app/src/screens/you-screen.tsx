import type { Session } from '@supabase/supabase-js';
import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { FAILED_HEADING } from '../day/copy';
import { CITY } from '../garden/copy';
import { notificationsAreOn } from '../notify/permission-watch';
import { useNotificationPermission } from '../notify/use-permission';
import { TIME_BUDGET_VALUE } from '../onboarding/copy';
import { settingValueLabel } from '../settings';
import { textStyle, useThemed, useThemeHandle } from '../theme';
import { nextThemeChoice } from '../theme-choice';
import type { ThemeHandle } from '../use-theme';
import { ContentBlock } from '../ui/block';
import { PickGroup, type PickRowProps } from '../ui/pick-row';
import { useTabBottomInset } from '../ui/screen-edges';
import { SETTINGS_LIST_INSET } from '../ui/settings-list-inset';
import { FailureCard } from '../ui/statements';
import { TimeBudgetSheet } from '../ui/time-budget-picker';
import { nextLengthSystem, nextTemperatureUnit } from '../unit-preferences';
import type { UnitPreferencesHandle } from '../use-unit-preferences';
import type { AccountCity } from '../you/city';
import {
  ACCOUNT,
  DISPLAY,
  GARDEN,
  MEASUREMENTS,
  MESSAGES,
  NOTIFICATIONS,
  NOTIFICATIONS_NONE_DELIVERED,
  NO_EMAIL,
  TEMPERATURE,
  THEME,
  WEEKLY_TIME,
  YOU_TITLE,
  changesItTo,
  couldNotSaveCity,
  couldNotSaveTimeBudget,
  couldNotSaveUnitsSentence,
} from '../you/copy';
import type { TimeBudgetHandle } from '../you/use-time-budget';

/**
 * The You tab: the things a gardener changes about themselves or their garden,
 * as a list of names with their answers beside them.
 *
 * The design system's rule for the whole surface is values, not switches: every
 * row states its current answer in words, so the screen can be read and
 * understood without opening anything. That is why the theme row says `System`
 * rather than carrying a toggle labelled `Theme`, and why the daily message
 * says `On` rather than wearing one.
 *
 * **The captain played this tab on 5 September 2026 and asked for three things
 * of it: cleaner, fewer words, fewer presses.** What it was is what the four
 * cards drew: four sentence headings in the product's own first person, rows
 * whose names were the answers they stated, a sentence under most of them
 * explaining the row above, and three of the answers a gardener gives here
 * behind a screen of their own holding one control each. This is that tab
 * rebuilt as the settings list every other product draws.
 *
 * **Three screens went, and the presses they cost went with them.** The city
 * screen stated the city and offered one control that opened the question; the
 * weekly-time screen was step 4 with the counter off; the daily-message screen
 * was two answers and an hour. Each was a screen holding one question, which
 * `component-surfaces.html`'s own rows already stated the answer to, so the
 * gardener pressed once to read what the row had just told them and again to
 * answer. The city row now opens the question itself, the weekly band opens the
 * sheet that offers the bands, and the daily message and its hour went to the
 * Notifications view on 11 September 2026, which is the paragraph below.
 * Nothing that was reachable stopped being reachable and no confirmation was
 * taken off anything.
 *
 * **Notifications left this tab on 11 September 2026 and are a view of their
 * own**, reached by the one row `notificationRows` draws. The captain asked for
 * that on the same day, so that a kind of message added later is a row on that
 * view rather than another row here, and so that every kind is adjustable,
 * which the frost row on this tab was not. What that group draws now is one
 * row and, where the phone is refusing, the heading that says so.
 *
 * **Four groups, and one question decides which one a row is in: what does the
 * answer change?** `component-surfaces.html` states the four tests and they are
 * the order it draws them in: the first group changes what the product plans,
 * the second what leaves the server, the third only how a stored figure is
 * drawn, and the fourth is about the account rather than about the garden. The
 * headings are one word each since 6 September 2026; `you/copy.ts` says why.
 *
 * **Every row that carries a chevron opens something.** The chevron says a row
 * is a way through, and a mark promising a destination the app does not have is
 * the failure the design system's own rule for the counted line already names.
 * So `PickRow` draws the mark from which handler a row carries: `onOpen` for a
 * row with a screen or a sheet behind it, `onPress` for a row whose press is
 * itself the whole change.
 *
 * **The tab draws three failure cards, one per answer whose write can be
 * refused, and `you-screen.test.tsx` holds a case for each of the three.** Two
 * of them are the account's, and each stands for the whole of one write rather
 * than for one column: the two unit rows write a column each and share a card,
 * and the weekly band writes its own. The third is the city, which is a device
 * key rather than a column, so what can refuse it is device storage rather than
 * the account. The theme is the one answer on this tab with no card of its own,
 * and the notifications card went to the view that holds the answers it is
 * about.
 *
 * A change the account would not take puts its row back where the account still
 * has it, except on the two unit rows, where the press is kept and stays owed.
 * Either way the card says so above the group it is about, which is where
 * `component-surfaces.html` draws it: over the answers rather than under them,
 * because those answers are the retry it offers, and carrying no control of its
 * own.
 *
 * **Signing out is not on this screen.** It was, under the list, until
 * 2026-08-12. `component-sign-out.html` puts it on the Account screen the
 * account row opens, and gives the reason: it is the only thing in the product
 * that undoes everything at once, and a control with that reach does not belong
 * in a list a gardener scrolls past on the way to the theme. Deleting the
 * account is a row of that same screen and keeps every guard PR 359 gave it.
 */

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // The app bar. A title and nothing beside it, at the padding
    // `.appbar` in `ds-shared.css` states.
    bar: {
      paddingBottom: tokens.space.xs,
      paddingHorizontal: tokens.layout.screenGutter,
      paddingTop: tokens.space['2xs'],
    },
    // The one block the list is drawn in: the title and every row take the same
    // left edge and the same width. Uncapped, a row's name and its value stand
    // at opposite ends of the panel with a chevron a screen away from the
    // setting it belongs to.
    block: {
      flex: 1,
    },
    // The scroll's own content, inset by `SETTINGS_LIST_INSET`, which is the
    // card's own `0 12px 16px` read from the module that holds it.
    //
    // The gap is what separates one group from the next, and it is the card's
    // 16dp margin above a heading read as the spacing step it lands on.
    list: {
      gap: tokens.space.md,
      paddingBottom: tokens.space.md,
      paddingHorizontal: SETTINGS_LIST_INSET,
      paddingTop: tokens.space['2xs'],
    },
    // The gap a failure card leaves under itself, above the group it is about.
    saveFailed: {
      paddingBottom: tokens.space.sm,
    },
    page: {
      backgroundColor: color('bg.canvas', scheme),
      flex: 1,
    },
    // `displayMedium` is the step the token document states for a screen title
    // on a narrative surface, and the exact size `.appbar .title` is set at
    // across every card. It is the one serif on this screen: the list under it
    // is a list, and the type rule gives the serif to what narrates.
    title: {
      ...textStyle('displayMedium'),
      color: color('text.primary', scheme),
    },
  });
}

/** Both palettes, drawn once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/**
 * The rows about the garden, which are the rows whose answers change what the
 * product plans.
 *
 * **The city is the name and the place is the answer**, which is the correction
 * of 24 August 2026 said one step further. The row led with the zone until that
 * day, so a gardener who had moved could not find where to say so; it then led
 * with the city itself, over a sentence stating the zone and the frost date.
 * Both of those are the product's own working rather than the gardener's
 * answer, which is the captain's own reason for demoting the zone on 24 August
 * 2026, so the row states the city and nothing else. The zone is still drawn
 * where a gardener is choosing a place, which is `screens/onboarding/place.tsx`
 * and `screens/change-city-screen.tsx`. The chevron opens the question rather
 * than a screen that restates the row.
 *
 * The place stands in the caption rather than at the far end of the row,
 * because it is the one answer on this tab whose length nobody here decides: it
 * is whatever a geocoder called the place, and a caption wraps where a value
 * does not.
 *
 * **The second row waits and the one above it does not**, which is the one
 * place this screen draws part of a group. The city is on the device and the
 * weekly band is on the account, and holding the heading until the network
 * answered would leave the top of the tab empty for as long as that took, and
 * empty for good where it never answers.
 *
 * @param city - The city a new bed is planned against.
 * @param timeBudget - What the account says the gardener's week holds.
 * @param onOpenCity - Where the first row leads.
 * @param onOpenTime - What the second row opens.
 * @returns The rows, in the order the design system draws them.
 */
function gardenRows(
  city: AccountCity,
  timeBudget: TimeBudgetHandle,
  onOpenCity: () => void,
  onOpenTime: () => void,
): readonly PickRowProps[] {
  const place: PickRowProps = { label: CITY, caption: city.location.label, onOpen: onOpenCity };
  if (!timeBudget.ready) return [place];
  return [
    place,
    { label: WEEKLY_TIME, value: TIME_BUDGET_VALUE[timeBudget.budget], onOpen: onOpenTime },
  ];
}

/**
 * The one row about what leaves the server.
 *
 * **Notifications have a view of their own from 11 September 2026, and this row
 * is how a gardener reaches it.** The captain played the tab that day and asked
 * for the answers to become comprehensive, in a view of their own, with a row
 * on this tab that opens it, because there will be more of them later and the
 * tab has to hold that without growing a row per kind. So every answer about
 * being reached is on `screens/notification-settings-screen.tsx` and this group
 * holds one row.
 *
 * **The row is named `Messages` rather than for the group over it**, which is
 * the argument `accountRows` already makes about a row called `Account` under a
 * heading that says the same word. And it states no value, for the same reason
 * the account row states none: what it opens is a list of answers rather than
 * one answer, so there is nothing here that could be stated without picking one
 * of them to speak for the rest.
 *
 * @param onOpenNotifications - Where the row leads.
 * @returns The one row.
 */
function notificationRows(onOpenNotifications: () => void): readonly PickRowProps[] {
  return [{ label: MESSAGES, onOpen: onOpenNotifications }];
}

/**
 * The rows whose answers change only how a stored figure is drawn.
 *
 * Theme, then the two units, which is the order `component-surfaces.html` draws
 * them in. That order is also the test the group is named for, read outward: the
 * first decides which palette a figure is drawn in and the last two decide which
 * scale it is written in, and not one of the three changes a stored value or a
 * planned job. A gardener who reads feet and a gardener who reads centimetres
 * are handed the same work on the same days.
 *
 * The theme row is a row and not a prominence on purpose: the product already
 * switches palette by the light around the phone, so the row exists for the
 * gardener who wants to say something about that, rather than as a feature to be
 * found. There was a `Bright light` row under it until 3 September 2026, which
 * let a gardener hold their own palette in daylight; the captain removed it
 * because nobody could tell what it was for. The rule it gated is gone with it
 * and the ambient rule underneath is untouched, so a dark palette still gives
 * way to the sun.
 *
 * Two unit rows and not one, per design system amendment A6: length and
 * temperature are chosen independently, because a bed in feet and a night in
 * Celsius is one gardener's normal reading and a single Measurements row cannot
 * say it. The system's shipped copy draws the one row; this is the amendment
 * applied to it, and the card edit is routed back rather than made here.
 *
 * Each of the three states its answer on the right and moves to the next value
 * on a press. With two values that is the whole choice, and the row still reads
 * as a value rather than as a switch, which is what the card requires.
 *
 * @param units - The unit settings and their setters.
 * @param theme - The palette settings and their setters.
 * @returns The three rows, in the order the design system draws them.
 */
function displayRows(units: UnitPreferencesHandle, theme: ThemeHandle): readonly PickRowProps[] {
  const { preferences } = units;
  return [
    {
      label: THEME,
      value: settingValueLabel(theme.choice),
      hint: changesItTo(settingValueLabel(nextThemeChoice(theme.choice))),
      onPress: () => {
        theme.setChoice(nextThemeChoice(theme.choice));
      },
    },
    {
      label: MEASUREMENTS,
      value: settingValueLabel(preferences.length),
      hint: changesItTo(settingValueLabel(nextLengthSystem(preferences.length))),
      onPress: () => {
        units.setLength(nextLengthSystem(preferences.length));
      },
    },
    {
      label: TEMPERATURE,
      value: settingValueLabel(preferences.temperature),
      hint: changesItTo(settingValueLabel(nextTemperatureUnit(preferences.temperature))),
      onPress: () => {
        units.setTemperature(nextTemperatureUnit(preferences.temperature));
      },
    },
  ];
}

/**
 * The one row whose answer is about the account rather than about the garden.
 *
 * **The address is the row's own name**, which is what every other product's
 * account row does and what takes a word off this one: the heading over it
 * already says `Account`, so a row called the same thing said it twice and left
 * the address to a sentence underneath. It waits on no read at all, because the
 * address is on the session that mounted this tree.
 *
 * **A session naming no address leaves the row called `NO_EMAIL`**, which is a
 * name in the two words every other name on this tab is written in rather than
 * the Account screen's own `NO_ADDRESS`: that one is a caption under a name and
 * this slot is the name itself. It is not `Account` either, for the reason the
 * paragraph above gives.
 *
 * @param session - The live session, whose address names the row.
 * @param onOpenAccount - Where the row leads.
 * @returns The one row.
 */
function accountRows(session: Session, onOpenAccount: () => void): readonly PickRowProps[] {
  // A chevron, because the surface it promises exists: the Account screen,
  // which states the account in full, names the version drawing it, and holds
  // both the control that ends the session and the row that ends the account.
  return [{ label: session.user.email ?? NO_EMAIL, onOpen: onOpenAccount }];
}

/**
 * What a group says when the account would not take a change.
 *
 * Above the rows and never under them, and with no control of its own, which is
 * where `component-surfaces.html` draws it: the rows under it are the retry it
 * offers, so a control inside the message would be a second offer of one thing.
 *
 * @param props.sentence - What it says.
 * @param props.shown - Whether the account has refused anything.
 * @returns The card, or nothing.
 */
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

/**
 * The `Notifications` group.
 *
 * **The heading is where a refusing phone is said, and it is the only thing the
 * phone moves here.** The row under it opens the view whatever the phone is
 * doing, because the gardener's own answers are theirs to read and change
 * either way; what a refusing phone changes is that none of them arrives, which
 * is true of everything behind that row at once and is therefore said over it.
 * That is the same grain `screens-daily-message.html`'s own warning had, said
 * about a group of one row rather than a group of three.
 *
 * It waits on no read, unlike the group it replaces: the row states no answer,
 * so there is nothing here that a stored answer could contradict while the
 * account is being read, and the view behind it is where that read is waited
 * on.
 *
 * @param props.onOpenNotifications - What the row opens.
 * @returns The group.
 */
function NotificationsGroup({
  onOpenNotifications,
}: {
  readonly onOpenNotifications: () => void;
}): React.JSX.Element {
  // Whether anything the product sends would actually arrive. Followed rather
  // than read once, so the heading states what the phone says now: see
  // `notify/permission-watch.ts`.
  const notificationsOn = notificationsAreOn(useNotificationPermission());
  return (
    <PickGroup
      label={notificationsOn ? NOTIFICATIONS : NOTIFICATIONS_NONE_DELIVERED}
      rows={notificationRows(onOpenNotifications)}
    />
  );
}

/**
 * The `Display` group, drawn whole or not at all.
 *
 * Three answers held on the handset that settle together, so the group waits on
 * both reads for the reason `NotificationsGroup` waits on its one.
 *
 * @param props.units - The account's two unit settings, and their setters.
 * @returns The group, or nothing while either answer is still being read.
 */
function DisplayGroup({
  units,
}: {
  readonly units: UnitPreferencesHandle;
}): React.JSX.Element | null {
  const theme = useThemeHandle();
  if (!units.ready || !theme.ready) {
    return null;
  }
  return <PickGroup label={DISPLAY} rows={displayRows(units, theme)} />;
}

/**
 * The bands, over the whole tab, where the weekly row opened them.
 *
 * It is `ui/time-budget-picker.tsx` unchanged, which is step 4's own list, and
 * there is one sheet here rather than two from 11 September 2026: the hours
 * went to the Notifications view with the row that opens them. Picking is the
 * whole change and closes the sheet, because nothing here is confirmed.
 *
 * @param props.picking - Whether the bands are up.
 * @param props.timeBudget - What the account says the gardener's week holds.
 * @param props.onClose - What closing it does.
 * @returns The sheet, or nothing.
 */
function TimeBudgetPicking({
  picking,
  timeBudget,
  onClose,
}: {
  readonly picking: boolean;
  readonly timeBudget: TimeBudgetHandle;
  readonly onClose: () => void;
}): React.JSX.Element | null {
  if (!picking) return null;
  return (
    <TimeBudgetSheet
      budget={timeBudget.budget}
      onDismiss={onClose}
      onPick={(band) => {
        timeBudget.setBudget(band);
        onClose();
      }}
    />
  );
}

/**
 * The You tab.
 *
 * @param props.session - The live session.
 * @param props.city - The city a new bed is planned against.
 * @param props.citySaveFailed - Whether the last change of city was not kept.
 * @param props.units - The account's two unit settings, and their setters.
 * @param props.timeBudget - What the account says the gardener's week holds.
 * @param props.onOpenCity - Where the city row leads.
 * @param props.onOpenNotifications - Where the messages row leads.
 * @param props.onOpenAccount - Where the account row leads.
 */
export function YouScreen({
  session,
  city,
  citySaveFailed,
  units,
  timeBudget,
  onOpenCity,
  onOpenNotifications,
  onOpenAccount,
}: {
  readonly session: Session;
  readonly city: AccountCity;
  readonly citySaveFailed: boolean;
  readonly units: UnitPreferencesHandle;
  readonly timeBudget: TimeBudgetHandle;
  readonly onOpenCity: () => void;
  readonly onOpenNotifications: () => void;
  readonly onOpenAccount: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const tabInset = useTabBottomInset();
  const [picking, setPicking] = useState(false);
  const close = (): void => {
    setPicking(false);
  };
  // A heading is never drawn over nothing, so `DisplayGroup` decides for itself
  // whether it can be drawn at all, and says what it is waiting on.
  //
  // The other three need no gate. `Account` states the session that mounted
  // this tree, `Notifications` states no answer at all, and `Garden` opens on a
  // city already on the device; the one row of it that is on the account joins
  // the one that is not, which `gardenRows` gives its reason for.

  return (
    <View style={[styles.page, { paddingBottom: tabInset }]}>
      <ContentBlock style={styles.block}>
        <View style={styles.bar}>
          <Text style={styles.title}>{YOU_TITLE}</Text>
        </View>
        <ScrollView contentContainerStyle={styles.list}>
          <SaveFailure sentence={couldNotSaveCity(city.location.label)} shown={citySaveFailed} />
          <SaveFailure
            sentence={couldNotSaveTimeBudget(timeBudget.budget)}
            shown={timeBudget.saveFailed}
          />
          <PickGroup
            label={GARDEN}
            rows={gardenRows(city, timeBudget, onOpenCity, () => {
              setPicking(true);
            })}
          />
          <NotificationsGroup onOpenNotifications={onOpenNotifications} />
          <SaveFailure
            sentence={couldNotSaveUnitsSentence(units.preferences)}
            shown={units.saveFailed}
          />
          <DisplayGroup units={units} />
          <PickGroup label={ACCOUNT} rows={accountRows(session, onOpenAccount)} />
        </ScrollView>
      </ContentBlock>
      <TimeBudgetPicking onClose={close} picking={picking} timeBudget={timeBudget} />
    </View>
  );
}
