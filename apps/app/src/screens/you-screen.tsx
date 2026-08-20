import type { Session } from '@supabase/supabase-js';
import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { dateOfDayOfYear, dayAndMonth, deviceDateOf } from '../day/calendar';
import type { Season } from '../day/season';
import { gardenOf } from '../garden/garden';
import { NOTICES_CAPTION, NOTICES_TITLE } from '../notices/copy';
import { notificationsAreOn } from '../notify/permission-watch';
import { useNotificationPermission } from '../notify/use-permission';
import { settingValueLabel } from '../settings';
import { textStyle, useThemed, useThemeHandle } from '../theme';
import { nextThemeChoice } from '../theme-choice';
import type { ThemeHandle } from '../use-theme';
import { ContentBlock } from '../ui/block';
import { PickGroup, type PickRowProps } from '../ui/pick-row';
import { useTabBottomInset } from '../ui/screen-edges';
import { useClock } from '../use-clock';
import { useSeason } from '../use-season';
import {
  nextLengthSystem,
  nextTemperatureUnit,
  type UnitPreferencesHandle,
} from '../use-unit-preferences';
import {
  ACCOUNT,
  HOW_I_REACH_YOU,
  MEASUREMENTS,
  NO_ADDRESS,
  SEE_THE_GARDEN,
  TEMPERATURE,
  THEME,
  THE_APP,
  YOUR_GARDEN,
  YOU_TITLE,
  digestCaption,
  digestLine,
  lastFrostLine,
  spacesLine,
  zoneLine,
} from '../you/copy';
import { opensDailyMessage } from '../you/message-entry';
import type { Reach } from '../you/reach';
import type { ReachHandle } from '../you/use-reach';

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
 * Three groups, in the order `component-surfaces.html` draws them. The account
 * is the last row of the third rather than a group of its own, which is how both
 * the card and the prototype draw it.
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
 * The two rows about the place the garden is in.
 *
 * Both figures are read rather than chosen. The zone and the frost band come off
 * the climate cell the season was planned against, and the count of spaces off
 * the garden itself, so a gardener in another place reads their own numbers.
 *
 * The frost band is stated as a day of the year, because a percentile taken over
 * thirty years belongs to no single one of them. It is placed back into the year
 * being lived through, which is why this needs the clock: the same band falls a
 * day earlier in a leap year.
 *
 * @param season - The gardener's own season, which carries their climate cell.
 * @param today - The date the phone thinks it is, in `YYYY-MM-DD` form.
 * @param onOpenPlace - Where the first row leads.
 * @param onOpenGarden - Where the second row leads.
 * @returns The two rows, in the order the design system draws them.
 */
function gardenRows(
  season: Season,
  today: string,
  onOpenPlace: () => void,
  onOpenGarden: () => void,
): readonly PickRowProps[] {
  const SEASON = season;
  const GARDEN = gardenOf(season);
  const frostDate = dateOfDayOfYear(today, SEASON.climate.last_spring_frost.p50_day_of_year);
  // The zone is always known and the frost date is a second fact under it, so a
  // date that cannot be named leaves the row stating the zone rather than
  // leaving the row out. There is no path to it from a climate cell the schema
  // accepted; it is here because the alternative is a row that says "around"
  // and then nothing.
  //
  // Both shapes carry the chevron, because the surface it promises exists: the
  // place screen, which states where the garden is, which map named the zone,
  // and the whole of both frost bands rather than the one median this row has
  // room for. It was a statement with no mark until that screen was built.
  const zone: PickRowProps =
    frostDate === null
      ? { label: zoneLine(SEASON.climate.hardiness_zone), onPress: onOpenPlace }
      : {
          label: zoneLine(SEASON.climate.hardiness_zone),
          caption: lastFrostLine(dayAndMonth(frostDate)),
          onPress: onOpenPlace,
        };

  return [
    zone,
    { label: spacesLine(GARDEN.spaces.length), caption: SEE_THE_GARDEN, onPress: onOpenGarden },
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
 * The settings that are about the app rather than about the garden, and the
 * account underneath them.
 *
 * Theme first, then the units, then the account, which is the order
 * `component-surfaces.html` draws them in. The theme row is a row and not a
 * prominence on purpose: the product already switches palette by the light
 * around the phone, so the row exists for the gardener who wants to say
 * something about that, rather than as a feature to be found.
 *
 * Two unit rows and not one, per design system amendment A6: length and
 * temperature are chosen independently, because a bed in feet and a night in
 * Celsius is one gardener's normal reading and a single Measurements row cannot
 * say it. The system's shipped copy draws the one row; this is the amendment
 * applied to it, and the card edit is routed back rather than made here.
 *
 * Each of the three states its answer on the right and moves to the next value
 * on a press. With two values that is the whole choice, and the row still reads
 * as a value rather than as a switch, which is what the card requires. The day
 * the design system draws a chooser for a row with more than two answers, this
 * opens it instead.
 *
 * **The notices row is an addition to the card rather than a row it draws.**
 * `docs/licensing.md` makes a screen listing what the app carries a gate on any
 * public release, and a screen nobody can reach closes nothing. It sits above
 * the account for the same reason the account sits last: the account is the one
 * row on this tab that is about the gardener rather than about the app, so it
 * stays at the bottom of the group and the new row goes over it. The card edit
 * is routed back to the design system rather than made here, which is the same
 * course the two unit rows already took.
 *
 * @param units - The unit settings and their setters.
 * @param theme - The palette setting and its setter.
 * @param session - The live session, whose address the account row states.
 * @param onOpenNotices - Where the notices row leads.
 * @param onOpenAccount - Where the account row leads.
 * @returns The five rows, in the order the design system draws them.
 */
function appRows(
  units: UnitPreferencesHandle,
  theme: ThemeHandle,
  session: Session,
  onOpenNotices: () => void,
  onOpenAccount: () => void,
): readonly PickRowProps[] {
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
    {
      label: NOTICES_TITLE,
      caption: NOTICES_CAPTION,
      // A chevron, because the surface it promises exists: the notices screen,
      // which states every font, picture, service and package the app carries
      // and the terms each one is carried under.
      onPress: onOpenNotices,
    },
    {
      label: ACCOUNT,
      caption: session.user.email ?? NO_ADDRESS,
      // A chevron, because the surface it promises exists: the Account screen,
      // which states the account in full and holds the one control that ends
      // the session. `component-surfaces.html` drew this row with a chevron
      // before that screen was built, and this is the row catching up.
      onPress: onOpenAccount,
    },
  ];
}

/**
 * The You tab.
 *
 * @param props.session - The live session.
 * @param props.units - The account's two unit settings, and their setters.
 * @param props.reach - What the account says about being reached.
 * @param props.onOpenPlace - Where the row stating the zone leads.
 * @param props.onOpenGarden - Where the row counting the spaces leads.
 * @param props.onOpenMessage - Where the row stating the daily message leads.
 * @param props.onOpenNotices - Where the notices row leads.
 * @param props.onOpenAccount - Where the account row leads.
 */
export function YouScreen({
  session,
  units,
  reach,
  onOpenPlace,
  onOpenGarden,
  onOpenMessage,
  onOpenNotices,
  onOpenAccount,
}: {
  readonly session: Session;
  readonly units: UnitPreferencesHandle;
  readonly reach: ReachHandle;
  readonly onOpenPlace: () => void;
  readonly onOpenGarden: () => void;
  readonly onOpenMessage: () => void;
  readonly onOpenNotices: () => void;
  readonly onOpenAccount: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const tabInset = useTabBottomInset();
  const theme = useThemeHandle();
  const clock = useClock();
  const today = deviceDateOf(clock);
  const season = useSeason();
  // Whether anything the product sends would actually arrive. Followed rather
  // than read once, so the row states what the phone says now: see
  // `notify/permission-watch.ts`.
  const notificationsOn = notificationsAreOn(useNotificationPermission());
  // Both of the last two groups are drawn whole or not at all, each waiting on
  // its own read: a row that appeared a moment after the ones beside it would
  // state a stored answer the gardener had already read as something else, and a
  // heading with nothing under it reads as a screen that failed to load. The
  // account row is inside "The app", so it waits with them rather than moving up
  // the list and back down again.
  const settingsAreKnown = units.ready && theme.ready;

  return (
    <View style={[styles.page, { paddingBottom: tabInset }]}>
      <ContentBlock style={styles.block}>
        <View style={styles.bar}>
          <Text style={styles.title}>{YOU_TITLE}</Text>
        </View>
        <ScrollView contentContainerStyle={styles.list}>
          <PickGroup
            label={YOUR_GARDEN}
            rows={gardenRows(season, today, onOpenPlace, onOpenGarden)}
          />
          {reach.ready ? (
            <PickGroup
              label={HOW_I_REACH_YOU}
              rows={reachRows(reach.reach, notificationsOn, onOpenMessage)}
            />
          ) : null}
          {settingsAreKnown ? (
            <PickGroup
              label={THE_APP}
              rows={appRows(units, theme, session, onOpenNotices, onOpenAccount)}
            />
          ) : null}
        </ScrollView>
      </ContentBlock>
    </View>
  );
}
