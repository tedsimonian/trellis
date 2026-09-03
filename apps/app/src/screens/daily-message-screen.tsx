import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { FAILED_HEADING } from '../day/copy';
import { notificationsAreOn } from '../notify/permission-watch';
import { openNotificationSettings } from '../notify/settings-link';
import { useNotificationPermission } from '../notify/use-permission';
import { textStyle, useThemed } from '../theme';
import { BackControl } from '../ui/app-bar';
import { ContentBlock } from '../ui/block';
import { ChoiceButton, OutlineButton } from '../ui/controls';
import { HourPickerSheet } from '../ui/hour-picker';
import { Question } from '../ui/onboarding';
import { PickRow } from '../ui/pick-row';
import { useFootPadding } from '../ui/screen-edges';
import { FailureCard } from '../ui/statements';
import {
  BACK_TO_YOU,
  FROST_WARNINGS_ONLY,
  HOW_OFTEN_SHOULD_I_WRITE,
  NOTHING_I_WRITE_REACHES_YOU,
  NOTIFICATIONS_ARE_OFF_FOR_TRELLIS,
  OPEN_YOUR_PHONE_SETTINGS,
  THE_MESSAGE_THAT_ARRIVES,
  WHEN_IT_ARRIVES,
  couldNotSaveSentence,
  frostPromise,
  hourLabel,
  messagesPerDayLine,
} from '../you/copy';
import { CHOOSABLE_HOURS, MESSAGES_PER_DAY } from '../you/reach';
import type { ReachHandle } from '../you/use-reach';

/**
 * The screen behind the daily-message row: whether the product speaks each day,
 * and when.
 *
 * `screens-daily-message.html` draws it in full, in four phone drawings and
 * three row states, and this is that card. **One question, and a follow-up that
 * belongs to one of its answers**: the question is singular and sits at the top
 * in `actionTitle`, the hour is a detail of *One message a day* rather than a
 * second question, and so the hours are drawn only while that answer stands.
 * The app bar carries the way back and nothing else, because the question is the
 * heading and "a title above it would say the same thing at a smaller size".
 *
 * **The two answers are the choice control and never a switch.** The card's rule
 * is *values, not switches, holds all the way down*: a gardener presses the
 * answer they want to be true, in the same words the row will state afterwards.
 * "A toggle would state one of the two answers and leave the gardener to work
 * out the other, and the other is the one that matters: the frost warning."
 *
 * **The hour is one row that opens a sheet**, on the captain's playtest of
 * 3 September 2026: the fourteen hours were drawn in place under the answers,
 * which made the list the tallest thing on a screen whose question is asked
 * above it, and the captain asked for a dropdown instead. So the row states the
 * hour that stands and `ui/hour-picker.tsx` is what it opens. The list inside
 * that sheet is the card's own, unchanged: it is a list rather than fourteen
 * controls, because "a choice control is for answers a gardener weighs against
 * each other. A list is for targets a gardener finds... nobody compares nine in
 * the morning against ten", and the bound is still said rather than hidden.
 *
 * **One press is the whole act and there is no Save**, and nothing is announced
 * afterwards: the change shows on the row that opened this screen, which the
 * card calls a truer receipt than a banner. Both answers are stored on the
 * account rather than on the device, because the server is what sends; see
 * `you/reach.ts`.
 *
 * **The screen is top aligned in both of its states.** The card says why: with
 * frost warnings only there is no hour list, and centring would lift the two
 * answers a couple of hundred points up the screen the moment one of them was
 * pressed, "which moves a control out from under the thumb that just pressed
 * it".
 */

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // The two answers, 8dp apart, which is the gap the design system draws
    // between two choice controls and what step 6 already puts between its own.
    answers: {
      alignSelf: 'stretch',
      gap: tokens.space.xs,
    },
    // The bar over a screen pushed over a tab, carrying the way back alone. The
    // same geometry `BackBar` draws, without the title: `.appbar` is `padding:
    // 4px var(--gutter) 8px`, which is the 2xs step over the gutter over the xs
    // step. `task-detail-screen.tsx` draws the same bar for the same reason.
    bar: {
      alignItems: 'center',
      flexDirection: 'row',
      paddingBottom: tokens.space.xs,
      paddingHorizontal: tokens.layout.screenGutter,
      paddingTop: tokens.space['2xs'],
    },
    // The one block the screen is drawn in: the bar and everything under it take
    // the same left edge and the same width.
    block: {
      flex: 1,
    },
    // The card and the way out of it are one block, so the control takes the sm
    // step above it; the answers are another, so it takes the lg step below.
    // The card states that outright: "Three full-width 56dp boxes in a stack
    // would otherwise read as three answers to the question at the top, and the
    // largest gap on the screen is what says where the block ends."
    escape: {
      alignSelf: 'stretch',
      paddingBottom: tokens.space.lg,
      paddingTop: tokens.space.sm,
    },
    // The row that opens the hours. The 16 over it is the gap the card left over
    // the heading this row replaces, so the block below the promise stands off
    // it by the same step it always did.
    hourRow: {
      alignSelf: 'stretch',
      paddingTop: tokens.space.md,
    },
    // What sits above the answers, which is the question, and either card the
    // screen has to put up. The 16 under it is the gap the card draws between
    // the question's own sentence and whatever comes next.
    head: {
      paddingBottom: tokens.space.md,
    },
    page: {
      backgroundColor: color('bg.canvas', scheme),
      flex: 1,
    },
    // The card a phone that will let nothing through puts up: the plain raised
    // card `component-surfaces.html` publishes, and deliberately not the ruled
    // late one two states along. "One is the product's problem to fix and the
    // other is the gardener's decision to keep."
    refused: {
      alignSelf: 'stretch',
      backgroundColor: color('bg.raised', scheme),
      borderColor: color('border.hairline', scheme),
      borderRadius: tokens.radius.md,
      borderWidth: tokens.border.hairline,
      gap: tokens.space['2xs'],
      paddingBottom: tokens.space.md,
      paddingHorizontal: tokens.space.md,
      paddingTop: tokens.space.sm,
    },
    refusedHeading: {
      ...textStyle('titleMedium'),
      color: color('text.primary', scheme),
    },
    refusedSentence: {
      ...textStyle('bodyMedium'),
      color: color('text.secondary', scheme),
    },
    // The promise under the answers, which is what makes the smaller answer
    // safe. `text.secondary` and never `text.muted`: the card measures the quiet
    // ink on the canvas at 5.33 in light and 4.98 in dark, and a 15dp sentence
    // is body, whose floor is 7.
    promise: {
      ...textStyle('bodyMedium'),
      color: color('text.secondary', scheme),
      paddingTop: tokens.space.md,
    },
    // The whole scroll, gutter to gutter. The 16 at the foot is added to
    // whatever the phone reserved, because the tab bar is not drawn over this
    // screen. See `useFootPadding`.
    scroll: {
      paddingHorizontal: tokens.layout.screenGutter,
    },
    // The gap the failure card leaves under itself, above the answers it is
    // about. It goes above them and never under, because the control it is about
    // is the one the gardener is looking at next.
    saveFailed: {
      paddingBottom: tokens.space.sm,
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/**
 * What the screen says when the phone will let nothing through.
 *
 * A refusal is an answer rather than a fault, so no status hue, no ruled edge
 * and no alert glyph: it is the plain card and the outlined control, which is
 * what the design system gives to leaving the product rather than leaving a
 * screen. Nothing under it is disabled, because the answers still store and the
 * hour chosen here is the hour the message arrives at on the day notifications
 * come back on.
 *
 * @param props.onOpenSettings - The way through, which is the phone's own settings.
 * @returns The card and the control under it.
 */
function RefusedNotice({
  onOpenSettings,
}: {
  readonly onOpenSettings: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <>
      <View style={styles.refused}>
        <Text style={styles.refusedHeading}>{NOTIFICATIONS_ARE_OFF_FOR_TRELLIS}</Text>
        <Text style={styles.refusedSentence}>{NOTHING_I_WRITE_REACHES_YOU}</Text>
      </View>
      <View style={styles.escape}>
        <OutlineButton label={OPEN_YOUR_PHONE_SETTINGS} onPress={onOpenSettings} />
      </View>
    </>
  );
}

/**
 * The question, whatever the screen has to say before the answers, and the
 * answers themselves.
 *
 * The hour is not here, because it is a detail of one of these answers rather
 * than a third one: the screen draws it under the promise, and only while the
 * answer it belongs to stands.
 *
 * @param props.reach - The stored answer and the ways to change it.
 * @param props.notificationsOn - Whether the phone will let anything through.
 * @param props.onOpenSettings - The way through where it will not.
 * @returns Everything above the hours.
 */
function Answers({
  reach,
  notificationsOn,
  onOpenSettings,
}: {
  readonly reach: ReachHandle;
  readonly notificationsOn: boolean;
  readonly onOpenSettings: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const { enabled } = reach.reach;
  return (
    <>
      <View style={styles.head}>
        <Question body={THE_MESSAGE_THAT_ARRIVES} title={HOW_OFTEN_SHOULD_I_WRITE} />
      </View>
      {/* The refused card goes first and the late card second, directly over the
          answers: the refusal was already true when the screen opened and the
          failure is about the press just made. */}
      {notificationsOn ? null : <RefusedNotice onOpenSettings={onOpenSettings} />}
      {reach.saveFailed ? (
        <View style={styles.saveFailed}>
          {/* No control of its own. The answers under it are the retry it
              offers, and a second copy inside the message would be two offers of
              one thing. The mark below has not moved, because nothing is marked
              until it is stored. */}
          <FailureCard heading={FAILED_HEADING} sentence={couldNotSaveSentence(reach.reach)} />
        </View>
      ) : null}
      <View style={styles.answers}>
        <ChoiceButton
          label={messagesPerDayLine(MESSAGES_PER_DAY)}
          leading
          onPress={() => {
            reach.setEnabled(true);
          }}
          selected={enabled}
        />
        <ChoiceButton
          label={FROST_WARNINGS_ONLY}
          leading
          onPress={() => {
            reach.setEnabled(false);
          }}
          selected={!enabled}
        />
      </View>
      <Text style={styles.promise}>{frostPromise(notificationsOn)}</Text>
    </>
  );
}

/**
 * The screen the daily-message row opens.
 *
 * The hour is one row rather than a list, and it is drawn only while the daily
 * message is on, because with frost warnings only there is no hour to state.
 * The row carries the hour that stands as its own name and the question as the
 * sentence under it, which is the shape every answered row on the You tab takes,
 * and it draws the chevron `PickRow` gives a row that opens something.
 *
 * @param props.reach - The stored answer and the ways to change it.
 * @param props.onBack - The way back to the You tab.
 * @returns The screen.
 */
export function DailyMessageScreen({
  reach,
  onBack,
}: {
  readonly reach: ReachHandle;
  readonly onBack: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const footPadding = useFootPadding(tokens.space.md);
  const [pickingHour, setPickingHour] = useState(false);
  // Read again every time the app comes back to the front rather than once on
  // mount, which the card asks for by name: leaving for the phone's own settings
  // and coming back is the whole of what the refused state asks the gardener to
  // do. See `notify/permission-watch.ts`.
  const notificationsOn = notificationsAreOn(useNotificationPermission());
  const { enabled, hourLocal } = reach.reach;

  return (
    <View style={styles.page}>
      <ContentBlock style={styles.block}>
        <View style={styles.bar}>
          <BackControl label={BACK_TO_YOU} onPress={onBack} />
        </View>
        <ScrollView contentContainerStyle={[styles.scroll, { paddingBottom: footPadding }]}>
          <Answers
            notificationsOn={notificationsOn}
            onOpenSettings={() => {
              void openNotificationSettings();
            }}
            reach={reach}
          />
          {enabled ? (
            <View style={styles.hourRow}>
              <PickRow
                caption={WHEN_IT_ARRIVES}
                label={hourLabel(hourLocal)}
                onPress={() => {
                  setPickingHour(true);
                }}
              />
            </View>
          ) : null}
        </ScrollView>
      </ContentBlock>
      {pickingHour ? (
        <HourPickerSheet
          hour={hourLocal}
          hours={CHOOSABLE_HOURS}
          onDismiss={() => {
            setPickingHour(false);
          }}
          onPick={(hour) => {
            reach.setHour(hour);
            setPickingHour(false);
          }}
        />
      ) : null}
    </View>
  );
}
