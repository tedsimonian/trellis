import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { FAILED_HEADING, FAILED_SENTENCE, TRY_AGAIN } from '../day/copy';
import { textStyle, useThemed } from '../theme';
import { BackBar } from '../ui/app-bar';
import { ContentBlock } from '../ui/block';
import { useFootPadding } from '../ui/screen-edges';
import { ChoiceButton } from '../ui/controls';
import { FailureCard } from '../ui/statements';
import {
  BACK_TO_YOU,
  FROST_WARNINGS_ONLY,
  HOW_I_REACH_YOU,
  WHEN_IT_ARRIVES,
  hourLabel,
  messagesPerDayLine,
} from '../you/copy';
import { CHOOSABLE_HOURS, MESSAGES_PER_DAY } from '../you/reach';
import type { ReachHandle } from '../you/use-reach';

/**
 * The screen behind the daily-message row: whether the product speaks each day,
 * and when.
 *
 * **No design card draws this screen, and it is held off the app until one
 * does.** `component-surfaces.html` draws the row as a statement and
 * `scenario-notifications.html` writes the three channels without ever writing a
 * control that turns one off. `you/message-entry.ts` is the one constant that
 * decides whether the row opens it, and it is false;
 * `docs/design-requests/2026-08-13-notifications.md` is the request that would
 * settle it. Everything drawn here is the system's own vocabulary applied to a
 * question it has not been asked, rather than a component invented for it.
 *
 * **The two answers are the single-choice control, not a switch.** The tab's own
 * rule is values, not switches, and the account screen's card works through all
 * five controls and gives this one its job: "choice comes in a row of answers
 * that are equal to each other". A daily message and frost warnings alone are
 * equal answers to one question, so each is stated in full and the one that
 * stands is marked. A toggle would state one of them and leave the gardener to
 * work out the other.
 *
 * **The hours are the same control, over the hours quiet hours leave open.**
 * `NOTIFICATION_POLICY` closes 21:00 to 07:00, so the list is fourteen rather
 * than twenty-four, and it is read from the same constant the sweep sends
 * against: a screen offering an hour the server would then refuse to speak on
 * would be a control that does not behave. There is no wheel and no platform
 * picker, for the reasons `ui/day-picker.tsx` already sets out: a bounded list of
 * real targets is usable with wet hands and a wheel is not.
 *
 * **The hours are drawn only while the daily message is on.** With it off there
 * is no hour, and offering one would be the screen asking about something that
 * will not happen.
 */

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // One block of answers. The same 8dp `PurposeChoices` puts between the four
    // answers of step 5, which is the gap the design system draws between two
    // single-choice controls.
    answers: {
      alignSelf: 'stretch',
      gap: tokens.space.xs,
    },
    // Between the failure card, the state and the hours. The 16dp the You tab
    // puts between one group and the next, because these are the same thing:
    // groups of a list, under a bar, on the same tab.
    // The 16 at the foot is added to whatever the phone reserved, because the
    // tab bar is not drawn over this screen. See `useFootPadding`.
    body: {
      gap: tokens.space.md,
      paddingHorizontal: tokens.layout.screenGutter,
      paddingTop: tokens.space.xs,
    },
    // The heading over the hours: the label step, which is uppercase by
    // definition, in the quiet ink, at the gap `PickGroup` leaves under a group
    // heading on the You tab.
    //
    // Flush with the answers rather than inset the 4dp `PickGroup` insets its
    // own. That inset puts a heading a little left of the names it labels, and a
    // single-choice control centres its label, so there is no name here for it
    // to sit left of and the inset only pushes the heading off the block.
    groupLabel: {
      ...textStyle('label'),
      color: color('text.muted', scheme),
      paddingBottom: tokens.space['2xs'],
    },
    // The one block the screen is drawn in: the bar and everything under it take
    // the same left edge and the same width.
    block: {
      flex: 1,
    },
    page: {
      backgroundColor: color('bg.canvas', scheme),
      flex: 1,
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/**
 * The hours the daily message may arrive on, with the one that stands marked.
 *
 * Its own component so the screen below reads as the two questions it asks
 * rather than as one question and a loop.
 *
 * @param props.chosen - The hour that stands.
 * @param props.onChoose - What choosing another one does.
 * @returns The heading and the fourteen answers.
 */
function HourChoices({
  chosen,
  onChoose,
}: {
  readonly chosen: number;
  readonly onChoose: (hour: number) => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View>
      <Text style={styles.groupLabel}>{WHEN_IT_ARRIVES}</Text>
      <View style={styles.answers}>
        {CHOOSABLE_HOURS.map((hour) => (
          // No glyph. The design system puts none on a choice that names a
          // quantity, so a chosen hour takes the tick in the glyph's own place.
          <ChoiceButton
            key={String(hour)}
            label={hourLabel(hour)}
            onPress={() => {
              onChoose(hour);
            }}
            selected={hour === chosen}
          />
        ))}
      </View>
    </View>
  );
}

/**
 * The screen the daily-message row opens.
 *
 * The failure card sits above both answers, because the control that failed is
 * whichever one was last pressed and the message has to be read before the
 * gardener presses anything again. It offers one action, which sends the same
 * answer a second time; the answer itself stays on the screen, marked, because
 * nothing has been lost.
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
  const { enabled, hourLocal } = reach.reach;

  return (
    <View style={styles.page}>
      <ContentBlock style={styles.block}>
        <BackBar backLabel={BACK_TO_YOU} onBack={onBack} title={HOW_I_REACH_YOU} />
        <ScrollView contentContainerStyle={[styles.body, { paddingBottom: footPadding }]}>
          {reach.saveFailed ? (
            <FailureCard heading={FAILED_HEADING} sentence={FAILED_SENTENCE}>
              <ChoiceButton label={TRY_AGAIN} onPress={reach.retry} />
            </FailureCard>
          ) : null}
          <View style={styles.answers}>
            <ChoiceButton
              label={messagesPerDayLine(MESSAGES_PER_DAY)}
              onPress={() => {
                reach.setEnabled(true);
              }}
              selected={enabled}
            />
            <ChoiceButton
              label={FROST_WARNINGS_ONLY}
              onPress={() => {
                reach.setEnabled(false);
              }}
              selected={!enabled}
            />
          </View>
          {enabled ? <HourChoices chosen={hourLocal} onChoose={reach.setHour} /> : null}
        </ScrollView>
      </ContentBlock>
    </View>
  );
}
