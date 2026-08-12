import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import type { Exposure, GreenhouseStructure } from '@trellis/domain';
import { StyleSheet, Text, View } from 'react-native';

import {
  BAND_JOINER,
  CHANGE_SOMETHING,
  DEEPER_THAN,
  GREENHOUSE_STRUCTURE_BODY,
  GREENHOUSE_STRUCTURE_LABEL,
  GREENHOUSE_STRUCTURE_QUESTION,
  HERE_IS_WHAT_I_HAVE,
  INDOORS,
  IN_A_GREENHOUSE,
  LONGER_THAN,
  OUTDOORS,
  START_WITH_ONE,
  THAT_IS_RIGHT,
  UNDER,
  WHERE_WILL_YOU_GROW,
  WIDER_THAN,
  questionCount,
  QUESTION_LABEL,
} from '../../onboarding/copy';
import { bandLabel, depthBands, lengthBands } from '../../onboarding/bands';
import {
  questionsFor,
  totalQuestions,
  type Question as Step3Question,
} from '../../onboarding/questions';
import { readBackRows } from '../../onboarding/read-back';
import type { OnboardingHandle } from '../../onboarding/use-onboarding';
import { textStyle, useScheme, useThemed } from '../../theme';
import { ChoiceButton, OutlineButton, PrimaryButton } from '../../ui/controls';
import { BedIcon, PotIcon, WindowIcon } from '../../ui/icons';
import { Question } from '../../ui/onboarding';
import type { UnitPreferences } from '@trellis/domain';

/**
 * Step two and step three: where the gardener will grow, and what the space is.
 *
 * Step three is one screen driven by `questions.ts` rather than sixteen screens,
 * because which questions it asks depends on two earlier answers. Everything the
 * screen knows about a question comes off that table: its title, its line, and
 * whether it is answered from a list or from a band.
 */

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    answers: {
      gap: tokens.space.xs,
      marginTop: tokens.space.md,
    },
    kicker: {
      ...textStyle('label'),
      color: color('text.muted', scheme),
    },
    // The read-back's own rows: a name on the left and the figure on the right,
    // which is how the card draws every one of them.
    row: {
      alignItems: 'baseline',
      flexDirection: 'row',
      gap: tokens.space.sm,
      justifyContent: 'space-between',
      paddingVertical: tokens.space['2xs'],
    },
    rowName: {
      ...textStyle('bodyMedium'),
      color: color('text.muted', scheme),
    },
    rows: {
      marginTop: tokens.space.md,
    },
    rowValue: {
      ...textStyle('bodyLarge'),
      color: color('text.primary', scheme),
      flexShrink: 1,
      textAlign: 'right',
    },
    // The two lengths, under the phrase they belong to. A container has none:
    // the card asks only for its depth, so there is nothing to state here.
    size: {
      ...textStyle('bodyLarge'),
      color: color('text.secondary', scheme),
      marginTop: tokens.space['2xs'],
    },
    // The phrase the whole read-back is about, which is also the space's name.
    subject: {
      ...textStyle('displayMedium'),
      color: color('text.primary', scheme),
      marginTop: tokens.space.xs,
    },
    verdict: {
      ...textStyle('bodyMedium'),
      color: color('text.secondary', scheme),
      marginTop: tokens.space.md,
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/**
 * How big the glyph on a step-two choice is.
 *
 * The prototype draws 26, which is between two steps of the icon scale rather
 * than a size the scale has no answer for, so the scale wins and this is `lg`.
 * Every other icon in the app is sized from a step; this was the one raw number.
 * The design lint cannot catch it, because its size rule reads style properties
 * such as `padding` and `minHeight` and an icon takes its size as a prop.
 */
const GROW_ICON_SIZE = tokens.icon.size.lg;

/** The three places a gardener can grow, with the glyph the prototype gives each. */
const GROW_CHOICES = [
  { value: 'outdoor', label: OUTDOORS, glyph: BedIcon },
  { value: 'greenhouse', label: IN_A_GREENHOUSE, glyph: WindowIcon },
  { value: 'indoor', label: INDOORS, glyph: PotIcon },
] as const;

/**
 * Step 2: where will you grow.
 *
 * @param props.flow - The flow.
 */
export function GrowScreen({ flow }: { readonly flow: OnboardingHandle }): React.JSX.Element {
  const styles = useThemed(THEMES);
  const scheme = useScheme();
  return (
    <>
      <Question body={START_WITH_ONE} title={WHERE_WILL_YOU_GROW} />
      <View style={styles.answers}>
        {GROW_CHOICES.map(({ value, label, glyph: Glyph }) => (
          <ChoiceButton
            icon={<Glyph color={color('text.primary', scheme)} size={GROW_ICON_SIZE} />}
            key={value}
            label={label}
            onPress={() => {
              flow.choose({ exposure: value satisfies Exposure });
            }}
            selected={flow.state.answers.exposure === value}
          />
        ))}
      </View>
    </>
  );
}

/**
 * Step 2, under glass: what kind of greenhouse it is.
 *
 * The one profile field onboarding asks for. See `onboarding/copy.ts` for why
 * it is here rather than as a fifth question at step 3, and `onboarding/space.ts`
 * for what the other four are set to and why each claims nothing.
 *
 * @param props.flow - The flow.
 */
export function GreenhouseScreen({ flow }: { readonly flow: OnboardingHandle }): React.JSX.Element {
  const styles = useThemed(THEMES);
  const structures = Object.entries(GREENHOUSE_STRUCTURE_LABEL);
  return (
    <>
      <Question body={GREENHOUSE_STRUCTURE_BODY} title={GREENHOUSE_STRUCTURE_QUESTION} />
      <View style={styles.answers}>
        {structures.map(([value, label]) => (
          <ChoiceButton
            key={value}
            label={label}
            onPress={() => {
              flow.choose({ greenhouseStructure: value as GreenhouseStructure });
            }}
            selected={flow.state.answers.greenhouseStructure === value}
          />
        ))}
      </View>
    </>
  );
}

/** What an open end of a band is called, per dimension. */
const OPEN_HIGH = { length: LONGER_THAN, width: WIDER_THAN, depth: DEEPER_THAN } as const;

/** The answers a band question offers, in the gardener's own units. */
function bandChoices(
  question: Step3Question,
  units: UnitPreferences,
): readonly { readonly value: string; readonly label: string }[] {
  if (question.answered.kind !== 'band') return question.answered.options;
  const { dimension } = question.answered;
  const table = dimension === 'depth' ? depthBands(units.length) : lengthBands(units.length);
  return table.map((band) => ({
    value: band.id,
    label: bandLabel(band, units, UNDER, OPEN_HIGH[dimension], BAND_JOINER),
  }));
}

/**
 * Step 3: one of the questions about the space.
 *
 * @param props.flow - The flow.
 * @param props.units - The gardener's own units, which pick the band table.
 */
export function QuestionScreen({
  flow,
  units,
}: {
  readonly flow: OnboardingHandle;
  readonly units: UnitPreferences;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const { answers, cursor } = flow.state;
  if (answers.exposure === null) return <></>;
  const questions = questionsFor(answers.exposure, answers.containerKind);
  const question = questions[cursor.question];
  if (question === undefined) return <></>;
  const answered = answers[question.id];
  return (
    <>
      <Text style={styles.kicker}>
        {`${questionCount(question.question, totalQuestions(answers.exposure))} · ${QUESTION_LABEL[question.question - 1] ?? ''}`}
      </Text>
      <Question body={question.body} title={question.title} />
      <View style={styles.answers}>
        {bandChoices(question, units).map((option) => (
          <ChoiceButton
            key={option.value}
            label={option.label}
            onPress={() => {
              flow.choose({ [question.id]: valueOf(question, option.value) });
            }}
            selected={String(answered) === option.value}
          />
        ))}
      </View>
    </>
  );
}

/**
 * What an answer is stored as.
 *
 * How many is the one answer that is a number, because it is the container's
 * own `quantity`. Everything else is stored as the identity it was offered
 * under, which is a band id or an enumeration value.
 *
 * @param question - The question being answered.
 * @param value - The identity of the option pressed.
 * @returns The answer.
 */
function valueOf(question: Step3Question, value: string): string | number {
  return question.id === 'count' ? Number(value) : value;
}

/**
 * The read-back both step-3 routes end on.
 *
 * "A number the product will plan with is never held back from the person whose
 * garden it is." Every row is a figure this app computed, and the one under
 * them is read off whichever curated record roots deepest.
 *
 * @param props.flow - The flow.
 * @param props.units - The gardener's own units.
 */
export function ReadBackScreen({
  flow,
  units,
}: {
  readonly flow: OnboardingHandle;
  readonly units: UnitPreferences;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const { answers } = flow.state;
  const read = readBackRows(answers, units, flow.catalogue);
  if (read === null) return <></>;
  return (
    <>
      <Text style={styles.kicker}>{HERE_IS_WHAT_I_HAVE}</Text>
      <Text style={styles.subject}>{read.subject}</Text>
      {read.size === null ? null : <Text style={styles.size}>{read.size}</Text>}
      <View style={styles.rows}>
        {read.rows.map((row) => (
          <View key={row.name} style={styles.row}>
            <Text style={styles.rowName}>{row.name}</Text>
            <Text style={styles.rowValue}>{row.value}</Text>
          </View>
        ))}
      </View>
      <Text style={styles.verdict}>{read.depthLine}</Text>
    </>
  );
}

/** The two controls under the read-back: agree, or go back and change one. */
export function ReadBackFoot({ flow }: { readonly flow: OnboardingHandle }): React.JSX.Element {
  return (
    <>
      <PrimaryButton label={THAT_IS_RIGHT} onPress={flow.next} />
      <OutlineButton label={CHANGE_SOMETHING} onPress={flow.back} />
    </>
  );
}
