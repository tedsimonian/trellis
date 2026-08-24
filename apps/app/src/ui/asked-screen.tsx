import { tokens } from '@trellis/design-tokens';
import { color, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text, View } from 'react-native';

import { textStyle, useThemed } from '../theme';
import { ChoiceButton } from './controls';
import { Question } from './onboarding';
import { PushedScreen } from './pushed-screen';

/**
 * One question with a closed set of answers, on a screen of its own.
 *
 * `garden-paused-space.html` is the drawing, in the shape the daily message
 * already uses: the question at the top in `actionTitle`, the line under it
 * saying what an answer changes, an optional second line of evidence, the
 * answers as choice controls with the standing one marked, and the promise
 * under them.
 *
 * **One drawing rather than one per question**, for the reason
 * `ui/purpose-choices.tsx` is one drawing of what a bed is for: two copies of a
 * closed question is how two surfaces come to disagree about the same shape,
 * and this one had already been written twice by the time the second surface
 * needed it. What each screen decides for itself is what it asks and what the
 * answers are; nothing about how it is drawn is a caller's to set.
 *
 * **Nothing here is confirmed**, and the card names the reason:
 * `component-confirm-destructive.html` has four callers and all four are acts
 * that cannot be undone. A screen that asks *are you sure* about something
 * reversible teaches a gardener to press through the ones that are not.
 */

/**
 * One answer on offer, and whether it is the one that stands.
 *
 * Generic in the key so a caller whose answers are a closed vocabulary keeps it:
 * the press comes back as the caller's own type rather than as a string a
 * handler has to assert its way back out of.
 */
export interface AskedChoice<Key extends string> {
  /** What tells this answer from the others, which is also its React key. */
  readonly key: Key;
  /** The words on the control. */
  readonly label: string;
  /**
   * Whether this is the answer that stands.
   *
   * Absent rather than false where nothing has been answered, so a screen the
   * product raised draws plain controls: marking one of them would be putting
   * words in the gardener's mouth. `false` is a different claim, which is that
   * this answer is one of a set and is not the one that stands.
   */
  readonly selected?: boolean;
}

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // The controls, at the gap the card draws between two answers.
    answers: {
      gap: tokens.space.xs,
      paddingTop: tokens.space.md,
    },
    // The evidence line and the promise under the answers. Both are the quiet
    // ink at `bodyMedium`, which is what the card draws for the words that
    // stand around a question rather than ask it.
    quiet: {
      ...textStyle('bodyMedium'),
      color: color('text.muted', scheme),
      paddingTop: tokens.space.md,
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/**
 * The screen a question with a closed set of answers is asked on.
 *
 * @param props.title - What the bar carries, which is what the question is about.
 * @param props.backLabel - What a screen reader says in place of the chevron.
 * @param props.question - The question itself.
 * @param props.body - The line under it, saying what an answer changes.
 * @param props.reason - A second line of evidence, or null where there is none.
 * @param props.choices - The answers on offer.
 * @param props.promise - The line under the answers.
 * @param props.onAnswer - What a press does, by the answer's own key.
 * @param props.onBack - The way back.
 */
export function AskedScreen<Key extends string>({
  title,
  backLabel,
  question,
  body,
  reason,
  choices,
  promise,
  onAnswer,
  onBack,
}: {
  readonly title: string;
  readonly backLabel: string;
  readonly question: string;
  readonly body: string;
  readonly reason: string | null;
  readonly choices: readonly AskedChoice<Key>[];
  readonly promise: string;
  readonly onAnswer: (key: Key) => void;
  readonly onBack: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <PushedScreen backLabel={backLabel} listed onBack={onBack} title={title}>
      <View>
        <Question body={body} title={question} />
        {reason === null ? null : <Text style={styles.quiet}>{reason}</Text>}
        <View style={styles.answers}>
          {choices.map((choice) => (
            <ChoiceButton
              key={choice.key}
              label={choice.label}
              leading
              onPress={() => {
                onAnswer(choice.key);
              }}
              {...(choice.selected === undefined ? {} : { selected: choice.selected })}
            />
          ))}
        </View>
        <Text style={styles.quiet}>{promise}</Text>
      </View>
    </PushedScreen>
  );
}
