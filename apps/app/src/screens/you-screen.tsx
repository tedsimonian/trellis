import type { Session } from '@supabase/supabase-js';
import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { dateOfDayOfYear, dayAndMonth, deviceDateOf } from '../day/calendar';
import type { Season } from '../day/season';
import { gardenOf } from '../garden/garden';
import { signOut } from '../google-auth';
import { settingValueLabel } from '../settings';
import { textStyle, useThemed, useThemeHandle } from '../theme';
import { nextThemeChoice } from '../theme-choice';
import type { ThemeHandle } from '../use-theme';
import { QuietButton } from '../ui/controls';
import { PickGroup, type PickRowProps } from '../ui/pick-row';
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
  MANAGE_SPACES,
  MEASUREMENTS,
  NO_ADDRESS,
  SIGNING_OUT,
  SIGN_OUT,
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
import { loadReach } from '../you/reach';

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
 * **Three rows carry no chevron, and their destinations are filed as their own
 * work.** The chevron says a row is a way through, and the surfaces the zone
 * row, the digest row and the account row would lead to are not built. A mark
 * promising a destination the app does not have is the failure the design
 * system's own rule for the counted line already names: a target that answers
 * nothing is worse than a line that simply states it. Each of the three carries
 * a comment saying so, and each gains its handler and its chevron with no other
 * change on the day its destination lands.
 */

/** What the account says about reaching the gardener. */
const REACH = loadReach();

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // The app bar. A title and nothing beside it, at the padding
    // `.appbar` in `ds-shared.css` states.
    bar: {
      paddingBottom: tokens.space.xs,
      paddingHorizontal: tokens.layout.screenGutter,
      paddingTop: tokens.space['2xs'],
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
    // What went wrong on the way out, in the same shape the sign-in screen
    // states its own failure in: the late ink, one step below the label, said
    // under the control that failed rather than over the whole screen.
    problem: {
      ...textStyle('bodyMedium'),
      color: color('status.late.ink', scheme),
      paddingHorizontal: tokens.space.sm,
      textAlign: 'center',
    },
    // The way out, held off the list above it so it never reads as another row.
    signOut: {
      gap: tokens.space['2xs'],
      paddingTop: tokens.space.md,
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
 * @param onOpenGarden - Where the second row leads.
 * @returns The two rows, in the order the design system draws them.
 */
function gardenRows(
  season: Season,
  today: string,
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
  const zone: PickRowProps =
    frostDate === null
      ? // No handler, and therefore no chevron: the surface that would state
        // where the garden is and let it be corrected is not built yet.
        { label: zoneLine(SEASON.climate.hardiness_zone) }
      : // The same, for the same reason.
        {
          label: zoneLine(SEASON.climate.hardiness_zone),
          caption: lastFrostLine(dayAndMonth(frostDate)),
        };

  return [
    zone,
    { label: spacesLine(GARDEN.spaces.length), caption: MANAGE_SPACES, onPress: onOpenGarden },
  ];
}

/**
 * The one row about how the product speaks.
 *
 * Both halves are read off the account rather than written down here, so the row
 * is true the day the delivery hour becomes something a gardener can move.
 */
const REACH_ROWS: readonly PickRowProps[] = [
  {
    label: digestLine(REACH),
    // No handler, and therefore no chevron: the surface that would let the
    // digest be switched off or moved to another hour is not built yet.
    caption: digestCaption(REACH),
  },
];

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
 * @param units - The unit settings and their setters.
 * @param theme - The palette setting and its setter.
 * @param session - The live session, whose address the account row states.
 * @returns The four rows, in the order the design system draws them.
 */
function appRows(
  units: UnitPreferencesHandle,
  theme: ThemeHandle,
  session: Session,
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
      label: ACCOUNT,
      // No handler, and therefore no chevron: the surface that would show the
      // account in full is not built yet. Signing out is below the list, which
      // is where the design system puts a way out.
      caption: session.user.email ?? NO_ADDRESS,
    },
  ];
}

/**
 * The way out, whether it is mid-flight, and whatever went wrong last time.
 *
 * The design system's quiet control, which it defines in one line as "the way
 * out: never the thing being asked for, and never hidden either". It is not a
 * row, and it must not be: a row is a way through, and a control that ends the
 * session behind the same shape a gardener has been tapping to change their
 * units is a trap. Full width, centred and underlined is what tells the two
 * apart at a glance, and it stands below the account it acts on.
 *
 * Its own component because the pending flag is nobody else's business. The
 * screen around it does not change while a sign-out runs, so holding the flag
 * here keeps that screen a layout rather than a state machine.
 *
 * A failure is said out loud rather than swallowed. Without it the control
 * greys, un-greys, and the gardener is still signed in with nothing said, which
 * is indistinguishable from a control that does nothing.
 */
function SignOutControl(): React.JSX.Element {
  const styles = useThemed(THEMES);
  const [signingOut, setSigningOut] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const handleSignOut = async (): Promise<void> => {
    setSigningOut(true);
    try {
      const outcome = await signOut();
      setProblem(outcome.kind === 'failed' ? outcome.message : null);
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <View style={styles.signOut}>
      <QuietButton
        disabled={signingOut}
        label={signingOut ? SIGNING_OUT : SIGN_OUT}
        onPress={() => {
          void handleSignOut();
        }}
      />
      {problem === null ? null : <Text style={styles.problem}>{problem}</Text>}
    </View>
  );
}

/**
 * The You tab.
 *
 * @param props.session - The live session.
 * @param props.units - The account's two unit settings, and their setters.
 * @param props.onOpenGarden - Where the row counting the spaces leads.
 */
export function YouScreen({
  session,
  units,
  onOpenGarden,
}: {
  readonly session: Session;
  readonly units: UnitPreferencesHandle;
  readonly onOpenGarden: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const theme = useThemeHandle();
  const clock = useClock();
  const today = deviceDateOf(clock);
  const season = useSeason();
  // The group is drawn whole or not at all: a row that appeared a moment after
  // the ones beside it would state a stored answer the gardener had already read
  // as something else. The account row is inside that group, so it waits with
  // them rather than moving up the list and back down again.
  const settingsAreKnown = units.ready && theme.ready;

  return (
    <View style={styles.page}>
      <View style={styles.bar}>
        <Text style={styles.title}>{YOU_TITLE}</Text>
      </View>
      <ScrollView contentContainerStyle={styles.list}>
        <PickGroup label={YOUR_GARDEN} rows={gardenRows(season, today, onOpenGarden)} />
        <PickGroup label={HOW_I_REACH_YOU} rows={REACH_ROWS} />
        {settingsAreKnown ? (
          <PickGroup label={THE_APP} rows={appRows(units, theme, session)} />
        ) : null}
        <SignOutControl />
      </ScrollView>
    </View>
  );
}
