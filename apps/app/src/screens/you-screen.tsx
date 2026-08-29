import type { Session } from '@supabase/supabase-js';
import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { nextBrightLight } from '../bright-light';
import { dateOfDayOfYear, dayAndMonth, deviceDateOf } from '../day/calendar';
import { FAILED_HEADING } from '../day/copy';
import type { Season } from '../day/season';
import { gardenOf } from '../garden/garden';
import { notificationsAreOn } from '../notify/permission-watch';
import { useNotificationPermission } from '../notify/use-permission';
import { TIME_BUDGET_ANSWER } from '../onboarding/copy';
import { settingValueLabel } from '../settings';
import { textStyle, useThemed, useThemeHandle } from '../theme';
import { nextThemeChoice } from '../theme-choice';
import type { ThemeHandle } from '../use-theme';
import { ContentBlock } from '../ui/block';
import { PickGroup, type PickRowProps } from '../ui/pick-row';
import { useTabBottomInset } from '../ui/screen-edges';
import { FailureCard } from '../ui/statements';
import { useClock } from '../use-clock';
import { useSeason } from '../use-season';
import { nextLengthSystem, nextTemperatureUnit } from '../unit-preferences';
import type { AccountCity } from '../you/city';
import type { UnitPreferencesHandle } from '../use-unit-preferences';
import {
  ACCOUNT,
  BRIGHT_LIGHT,
  BRIGHT_LIGHT_ANSWER,
  HOW_I_REACH_YOU,
  HOW_I_SHOW_IT,
  HOW_MANY_JOBS_A_WEEK,
  MEASUREMENTS,
  NO_ADDRESS,
  SEE_THE_GARDEN,
  TEMPERATURE,
  THEME,
  YOUR_ACCOUNT,
  YOUR_GARDEN,
  YOU_TITLE,
  couldNotSaveUnitsSentence,
  digestCaption,
  digestLine,
  spacesLine,
  zoneAndFrostLine,
  zoneLine,
} from '../you/copy';
import { opensDailyMessage } from '../you/message-entry';
import type { Reach } from '../you/reach';
import type { ReachHandle } from '../you/use-reach';
import type { TimeBudgetHandle } from '../you/use-time-budget';

/**
 * The You tab: a scrolling list of the things a gardener changes about
 * themselves or their garden.
 *
 * It exists so that nothing else has to carry a settings entry point, and it is
 * the only screen in the product with no drawing on it. The design system's rule
 * for the whole surface is values, not switches: every row states its current
 * answer in words, so the screen can be read and understood without opening
 * anything. That is why the theme row says `System` rather than carrying a
 * toggle labelled `Theme`.
 *
 * **Four groups, and one question decides which one a row is in: what does the
 * answer change?** `component-surfaces.html` states the four tests, and they are
 * the order it draws them in: under `Your garden` the answer changes what the
 * product plans, under `How I reach you` it changes what leaves the server,
 * under `How I show it` it changes only how a stored figure is drawn and never
 * what is stored or planned, and under `Your account` it is about the account
 * rather than about the garden.
 *
 * There were three until 22 August 2026 and the third was called `The app`. It
 * grouped by neither subject nor consequence, so no question asked of a new
 * setting would have kept it out, and the notices had already landed in it: a
 * licence document filed between a display preference and an identity. The
 * notices left the list with the group, and are read on the Account screen under
 * the build that carries them.
 *
 * **Every row that carries a chevron opens something.** The chevron says a row
 * is a way through, and a mark promising a destination the app does not have is
 * the failure the design system's own rule for the counted line already names: a
 * target that answers nothing is worse than a line that simply states it. So the
 * mark follows the handler rather than the shape, which is what `PickRow` draws
 * from. `you/message-entry.ts` is what decides that for the daily-message row,
 * and `screens-daily-message.html` is why it now says yes: the mark and the
 * destination are one change rather than two.
 *
 * **The two unit rows are an account setting, so they can fail.** They write to
 * `profiles.length_unit_system` and `profiles.temperature_unit`, because the
 * server renders every notification from them, and a change that did not land
 * puts both rows back where the account still has them and says so on the
 * failure card over the group. `component-surfaces.html` states the rule and
 * draws the sentence: the card sits above the answers rather than under them,
 * because those answers are the retry it offers, and it carries no control of
 * its own. The theme row beside them is a handset fact and cannot fail this way.
 *
 * **Signing out is not on this screen.** It was, under the list, until
 * 2026-08-12. `component-sign-out.html` puts it on the Account screen the
 * account row opens, and gives the reason: it is the only thing in the product
 * that undoes everything at once, and a control with that reach does not belong
 * in a list a gardener scrolls past on the way to the theme.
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
    // The scroll's own content. The card pads it `0 12px 16px`, so the rows sit
    // closer to the edge than the screen gutter puts anything else: a full-width
    // list is what makes each row a target rather than a card.
    //
    // The gap is what separates one group from the next, and it is the card's
    // 16dp margin above a heading read as the spacing step it lands on.
    list: {
      gap: tokens.space.md,
      paddingBottom: tokens.space.md,
      paddingHorizontal: tokens.space.sm,
      paddingTop: tokens.space['2xs'],
    },
    // The gap the failure card leaves under itself, above the rows it is about.
    // The same step `daily-message-screen.tsx` leaves under its own, because it
    // is the same card doing the same job over the same kind of answer.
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
 * **The first row leads with the city, which is what the gardener said.** The
 * captain settled it on 24 August 2026 and `component-surfaces.html` draws it:
 * the zone is something the product worked out, so leading with it left a
 * gardener who had moved with no row that reads as the place they live. The
 * zone and the frost band are the sentence under it.
 *
 * Both of those are read rather than chosen. They come off the cell the city
 * plans against, and the count of spaces off the garden itself, so a gardener in
 * another place reads their own numbers.
 *
 * The frost band is stated as a day of the year, because a percentile taken over
 * thirty years belongs to no single one of them. It is placed back into the year
 * being lived through, which is why this needs the clock: the same band falls a
 * day earlier in a leap year.
 *
 * **The third row waits and the two above it do not**, which is the one place
 * this screen draws part of a group. The zone and the count of spaces are read
 * off a season already on the device, and they are the only thing on this tab a
 * gardener with no signal can be told at all; the weekly time budget is on the
 * account, because the engine plans against the account. Holding the heading
 * until the network answered would leave the top of the screen empty for as long
 * as that took, and leave it empty for good where it never answers. What the
 * whole-or-nothing rule below is actually about is a heading standing over
 * nothing, and a row that contradicts one already read: this row is neither,
 * because it is the third of three and it states a fact nothing else on the
 * screen restates.
 *
 * @param city - The city a new bed is planned against, which carries the cell
 *        the first row states.
 * @param season - The gardener's own season, which carries their spaces.
 * @param today - The date the phone thinks it is, in `YYYY-MM-DD` form.
 * @param timeBudget - What the account says the gardener's week holds.
 * @param onOpenPlace - Where the first row leads.
 * @param onOpenGarden - Where the second row leads.
 * @param onOpenTime - Where the third row leads.
 * @returns The rows, in the order the design system draws them.
 */
function gardenRows(
  city: AccountCity,
  season: Season,
  today: string,
  timeBudget: TimeBudgetHandle,
  onOpenPlace: () => void,
  onOpenGarden: () => void,
  onOpenTime: () => void,
): readonly PickRowProps[] {
  const GARDEN = gardenOf(season);
  const { climate } = city;
  const frostDate = dateOfDayOfYear(today, climate.last_spring_frost.p50_day_of_year);
  // The zone is always known and the frost date is a second fact beside it, so a
  // date that cannot be named leaves the caption stating the zone rather than
  // leaving the row out. There is no path to it from a climate cell the schema
  // accepted; it is here because the alternative is a caption that says "around"
  // and then nothing.
  //
  // Both shapes carry the chevron, because the surface it promises exists: the
  // city screen, which states where a new bed would be planned, which map named
  // the zone, the whole of both frost bands rather than the one median this row
  // has room for, and the way to change the city.
  const place: readonly PickRowProps[] = [
    {
      label: city.location.label,
      caption:
        frostDate === null
          ? zoneLine(climate.hardiness_zone)
          : zoneAndFrostLine(climate.hardiness_zone, dayAndMonth(frostDate)),
      onPress: onOpenPlace,
    },
    { label: spacesLine(GARDEN.spaces.length), caption: SEE_THE_GARDEN, onPress: onOpenGarden },
  ];

  if (!timeBudget.ready) return place;

  return [
    ...place,
    {
      // The band in the words step 6 offered it in, which is the row's own
      // heading rather than a value on the right: it is a sentence about the
      // gardener and not a vocabulary value, and the card draws it that way.
      label: TIME_BUDGET_ANSWER[timeBudget.budget],
      caption: HOW_MANY_JOBS_A_WEEK,
      onPress: onOpenTime,
    },
  ];
}

/**
 * The one row about how the product speaks.
 *
 * Both halves are read off the account rather than written down here, so the row
 * states what the server will actually do: the same two columns the sweep reads
 * when it decides who to send to, through `you/use-reach.ts`, which is the one
 * place the app reads or writes either. Switching the message off changes both
 * halves of the row, because the promise underneath it is what is left.
 *
 * **Three states, and the third is about the phone rather than the account.**
 * `screens-daily-message.html` draws it: where nothing will be delivered the row
 * leads with that, because "a row headed *One message a day* over a phone that
 * will not deliver one is the row telling a gardener something that is not
 * true". The chevron stays in that state, "because the screen behind it is where
 * the way through is".
 *
 * The chevron follows the handler, and the handler is `opensDailyMessage()`,
 * which the card also settles: "restoring the chevron on this row and opening
 * this screen are one change rather than two". See `you/message-entry.ts`.
 *
 * **Nothing is stated until the account has answered**, and the group goes with
 * the row. Drawing the row from the account default would tell a gardener who
 * had switched the daily message off that it was still on for as long as the
 * read took, and drawing the heading over nothing is the other half of the same
 * mistake: `you/copy.ts` says in as many words that "a row that simply goes
 * empty reads as a screen that failed to load", and a read that never lands
 * leaves that heading standing for good. So the caller draws this group only
 * once there is an answer, which is what "The app" below it already does, and
 * this function takes the settled answer rather than the handle so that it
 * cannot be asked for a row before there is one.
 *
 * @param reach - What the account says, once it has said it.
 * @param notificationsOn - Whether the phone will let anything through.
 * @param onOpenMessage - Where the row leads, once it leads anywhere.
 * @returns The one row.
 */
function reachRows(
  reach: Reach,
  notificationsOn: boolean,
  onOpenMessage: () => void,
): readonly PickRowProps[] {
  const row: PickRowProps = {
    label: digestLine(reach, notificationsOn),
    caption: digestCaption(reach, notificationsOn),
  };
  // The handler is added rather than passed as undefined, because `PickRow`
  // draws the chevron from whether it has one at all: a row carrying an absent
  // handler is a statement rather than a way through.
  return [opensDailyMessage() ? { ...row, onPress: onOpenMessage } : row];
}

/**
 * The rows whose answers change only how a stored figure is drawn.
 *
 * Theme, the bright-light rule under it, then the two units, which is the order
 * `component-surfaces.html` draws them in. That order is also the test the group
 * is named for, read outward: the first two decide which palette a figure is
 * drawn in and the last two decide which scale it is written in, and not one of
 * the four changes a stored value or a planned job. A gardener who reads feet
 * and a gardener who reads centimetres are handed the same work on the same
 * days.
 *
 * The theme row is a row and not a prominence on purpose: the product already
 * switches palette by the light around the phone, so the row exists for the
 * gardener who wants to say something about that, rather than as a feature to be
 * found. The bright-light row is the other half of that sentence, and
 * `foundations-dark-theme.html` owns it: the switch is a model of a panel rather
 * than a measurement of one gardener's eyes, and "a rule nobody can turn off is
 * a product deciding it knows better than the person holding the phone".
 *
 * Two unit rows and not one, per design system amendment A6: length and
 * temperature are chosen independently, because a bed in feet and a night in
 * Celsius is one gardener's normal reading and a single Measurements row cannot
 * say it. The system's shipped copy draws the one row; this is the amendment
 * applied to it, and the card edit is routed back rather than made here.
 *
 * Each of the four states its answer on the right and moves to the next value on
 * a press. With two values that is the whole choice, and the row still reads as
 * a value rather than as a switch, which is what the card requires. The day the
 * design system draws a chooser for a row with more than two answers, this opens
 * it instead.
 *
 * @param units - The unit settings and their setters.
 * @param theme - The palette settings and their setters.
 * @returns The four rows, in the order the design system draws them.
 */
function appearanceRows(units: UnitPreferencesHandle, theme: ThemeHandle): readonly PickRowProps[] {
  const { preferences } = units;
  return [
    {
      label: THEME,
      value: settingValueLabel(theme.choice),
      hint: `Changes it to ${settingValueLabel(nextThemeChoice(theme.choice))}`,
      onPress: () => {
        theme.setChoice(nextThemeChoice(theme.choice));
      },
    },
    {
      label: BRIGHT_LIGHT,
      // Its own table rather than `settingValueLabel`, which every other row
      // here uses: these two answers are sentences about what the app will do
      // and not a vocabulary's values with a capital letter.
      value: BRIGHT_LIGHT_ANSWER[theme.brightLight],
      hint: `Changes it to ${BRIGHT_LIGHT_ANSWER[nextBrightLight(theme.brightLight)]}`,
      onPress: () => {
        theme.setBrightLight(nextBrightLight(theme.brightLight));
      },
    },
    {
      label: MEASUREMENTS,
      value: settingValueLabel(preferences.length),
      hint: `Changes it to ${settingValueLabel(nextLengthSystem(preferences.length))}`,
      onPress: () => {
        units.setLength(nextLengthSystem(preferences.length));
      },
    },
    {
      label: TEMPERATURE,
      value: settingValueLabel(preferences.temperature),
      hint: `Changes it to ${settingValueLabel(nextTemperatureUnit(preferences.temperature))}`,
      onPress: () => {
        units.setTemperature(nextTemperatureUnit(preferences.temperature));
      },
    },
  ];
}

/**
 * The one row whose answer is about the account rather than about the garden.
 *
 * It waits on no read at all, which is why it is drawn from the first frame
 * while the two groups above it come and go: the address is on the session that
 * mounted this tree, so there is never a moment where this group has nothing to
 * say.
 *
 * **The notices are not here and are not anywhere on this list.** They were a
 * row under `The app` until 22 August 2026, and a licence document is not a
 * setting: there is no answer to change, so the four-group question has no
 * answer for it. It is read on the Account screen instead, under the build that
 * carries it, which is the one place in the product that already states what
 * this copy is made of.
 *
 * @param session - The live session, whose address the row states.
 * @param onOpenAccount - Where the row leads.
 * @returns The one row.
 */
function accountRows(session: Session, onOpenAccount: () => void): readonly PickRowProps[] {
  return [
    {
      label: ACCOUNT,
      caption: session.user.email ?? NO_ADDRESS,
      // A chevron, because the surface it promises exists: the Account screen,
      // which states the account in full, lists what the build carries, and
      // holds the one control that ends the session.
      onPress: onOpenAccount,
    },
  ];
}

/**
 * The `How I reach you` group, drawn whole or not at all.
 *
 * A heading is never drawn over nothing, and this group's one row is the
 * account's own answer, so it waits on that read rather than being drawn from a
 * default: drawing the default would tell a gardener something they had already
 * changed, for as long as the read took.
 *
 * @param props.reach - What the account says about being reached.
 * @param props.onOpenMessage - Where the row stating the daily message leads.
 * @returns The group, or nothing while the account has not answered.
 */
function ReachGroup({
  reach,
  onOpenMessage,
}: {
  readonly reach: ReachHandle;
  readonly onOpenMessage: () => void;
}): React.JSX.Element | null {
  // Whether anything the product sends would actually arrive. Followed rather
  // than read once, so the row states what the phone says now: see
  // `notify/permission-watch.ts`.
  const notificationsOn = notificationsAreOn(useNotificationPermission());
  if (!reach.ready) {
    return null;
  }
  return (
    <PickGroup
      label={HOW_I_REACH_YOU}
      rows={reachRows(reach.reach, notificationsOn, onOpenMessage)}
    />
  );
}

/**
 * What the two unit rows say when the account would not take a change.
 *
 * Above the two rows and never under them, and with no control of its own,
 * which is where the card draws it. It offers no retry because it needs none:
 * the press is kept on this phone and offered to the account again when signal
 * comes back, so the rows read what the gardener pressed and the sentence says
 * where that answer has got to.
 *
 * It is drawn for one failure and not for every one. A write the account never
 * heard says nothing about the units, so it draws nothing at all; this is the
 * account itself refusing, said once and standing while that press is still
 * owed. See `use-unit-preferences.ts`.
 *
 * @param props.units - The account's two unit settings, and their setters.
 * @returns The card, or nothing while the account has refused nothing.
 */
function UnitsSaveFailure({
  units,
}: {
  readonly units: UnitPreferencesHandle;
}): React.JSX.Element | null {
  const styles = useThemed(THEMES);
  if (!units.saveFailed) {
    return null;
  }
  return (
    <View style={styles.saveFailed}>
      <FailureCard
        heading={FAILED_HEADING}
        sentence={couldNotSaveUnitsSentence(units.preferences)}
      />
    </View>
  );
}

/**
 * The `How I show it` group, drawn whole or not at all.
 *
 * Four device-held answers that settle together, so the group waits on both
 * reads for the reason `ReachGroup` waits on its one.
 *
 * @param props.units - The account's two unit settings, and their setters.
 * @returns The group, or nothing while either answer is still being read.
 */
function AppearanceGroup({
  units,
}: {
  readonly units: UnitPreferencesHandle;
}): React.JSX.Element | null {
  const theme = useThemeHandle();
  if (!units.ready || !theme.ready) {
    return null;
  }
  return <PickGroup label={HOW_I_SHOW_IT} rows={appearanceRows(units, theme)} />;
}

/**
 * The You tab.
 *
 * @param props.session - The live session.
 * @param props.units - The account's two unit settings, and their setters.
 * @param props.reach - What the account says about being reached.
 * @param props.timeBudget - What the account says the gardener's week holds.
 * @param props.onOpenPlace - Where the row stating the zone leads.
 * @param props.onOpenGarden - Where the row counting the spaces leads.
 * @param props.onOpenTime - Where the row stating the weekly time budget leads.
 * @param props.onOpenMessage - Where the row stating the daily message leads.
 * @param props.onOpenAccount - Where the account row leads.
 */
export function YouScreen({
  session,
  city,
  units,
  reach,
  timeBudget,
  onOpenPlace,
  onOpenGarden,
  onOpenTime,
  onOpenMessage,
  onOpenAccount,
}: {
  readonly session: Session;
  readonly city: AccountCity;
  readonly units: UnitPreferencesHandle;
  readonly reach: ReachHandle;
  readonly timeBudget: TimeBudgetHandle;
  readonly onOpenPlace: () => void;
  readonly onOpenGarden: () => void;
  readonly onOpenTime: () => void;
  readonly onOpenMessage: () => void;
  readonly onOpenAccount: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const tabInset = useTabBottomInset();
  const clock = useClock();
  const today = deviceDateOf(clock);
  const season = useSeason();
  // A heading is never drawn over nothing, so two of the four groups decide for
  // themselves whether they can be drawn at all; `ReachGroup` and
  // `AppearanceGroup` each say what they are waiting on.
  //
  // The other two need no gate. `Your account` states the session that mounted
  // this tree, and `Your garden` states a season already on the device; the one
  // row of it that is on the account joins the two that are not, which
  // `gardenRows` gives its reason for.

  return (
    <View style={[styles.page, { paddingBottom: tabInset }]}>
      <ContentBlock style={styles.block}>
        <View style={styles.bar}>
          <Text style={styles.title}>{YOU_TITLE}</Text>
        </View>
        <ScrollView contentContainerStyle={styles.list}>
          <PickGroup
            label={YOUR_GARDEN}
            rows={gardenRows(
              city,
              season,
              today,
              timeBudget,
              onOpenPlace,
              onOpenGarden,
              onOpenTime,
            )}
          />
          <ReachGroup onOpenMessage={onOpenMessage} reach={reach} />
          <UnitsSaveFailure units={units} />
          <AppearanceGroup units={units} />
          <PickGroup label={YOUR_ACCOUNT} rows={accountRows(session, onOpenAccount)} />
        </ScrollView>
      </ContentBlock>
    </View>
  );
}
