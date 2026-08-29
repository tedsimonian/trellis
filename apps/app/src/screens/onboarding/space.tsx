import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import type { Exposure, GreenhouseStructure } from '@trellis/domain';
import { StyleSheet, Text, View } from 'react-native';

import {
  CHANGE_SOMETHING,
  GREENHOUSE_STRUCTURE_BODY,
  GREENHOUSE_STRUCTURE_LABEL,
  GREENHOUSE_STRUCTURE_QUESTION,
  HERE_IS_WHAT_I_HAVE,
  INDOORS,
  IN_A_GREENHOUSE,
  NEXT,
  OUTDOORS,
  START_WITH_ONE,
  THAT_IS_RIGHT,
  WHERE_WILL_YOU_GROW,
  questionCount,
  QUESTION_LABEL,
} from '../../onboarding/copy';
import { opensTheGrowingList } from '../../garden/already-growing';
import { dayStartOf, deviceDateOf } from '../../day/calendar';
import {
  askedNumber,
  COUNT_OPENS_AT,
  countWithin,
  questionsFor,
  totalQuestions,
  type Question as Step3Question,
} from '../../onboarding/questions';
import { readBackFrom } from '../../onboarding/facts';
import type { OnboardingHandle } from '../../onboarding/use-onboarding';
import { textStyle, useScheme, useThemed } from '../../theme';
import { useClock } from '../../use-clock';
import { CHOICE_GLYPH_SIZE, ChoiceButton, OutlineButton, PrimaryButton } from '../../ui/controls';
import { BandAnswers } from '../../ui/band-answers';
import { CountAnswer } from '../../ui/count-answer';
import { FiguresTable } from '../../ui/figures-table';
import { BedIcon, PotIcon, WindowIcon } from '../../ui/icons';
import { Card, Question } from '../../ui/onboarding';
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
    // The line under the rows. `.caption` in the system, which the card puts 12
    // under the last row of figures.
    verdict: {
      ...textStyle('bodyMedium'),
      color: color('text.secondary', scheme),
      marginTop: tokens.space.sm,
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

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
      {/*
        The line under the question is setting up's alone. "You can add more
        later. Start with one." is a reassurance offered to somebody who has no
        garden yet, and a gardener adding a second space is doing the later, so
        it is dropped rather than reworded. That is the same omission, for the
        same reason, that the returning sign-in variant makes with its second
        line: a sentence that is not true on this surface is taken off rather
        than replaced with one the design system has not written.
      */}
      <Question
        body={flow.state.kind === 'first-garden' ? START_WITH_ONE : null}
        title={WHERE_WILL_YOU_GROW}
      />
      <View style={styles.answers}>
        {GROW_CHOICES.map(({ value, label, glyph: Glyph }) => (
          <ChoiceButton
            icon={<Glyph color={color('text.primary', scheme)} size={CHOICE_GLYPH_SIZE} />}
            key={value}
            label={label}
            onPress={() => {
              flow.choose({ exposure: value satisfies Exposure });
            }}
            // Leading, as `scenario-onboarding.html` draws step 2.
            leading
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
  return (
    <>
      <Text style={styles.kicker}>
        {`${questionCount(askedNumber(questions, question.question), totalQuestions(answers.exposure))} · ${QUESTION_LABEL[question.question - 1] ?? ''}`}
      </Text>
      <Question above="label" body={question.body} title={question.title} />
      <QuestionAnswers flow={flow} question={question} units={units} />
    </>
  );
}

/**
 * The answers to one question, which are a list on four of the five and a
 * counting panel on the other.
 *
 * The panel is the count's, and it is the one answer on this screen that does
 * not move the flow on: a press records how many there are and the gardener
 * presses on when the number is right. Every other question is answered by
 * choosing, and choosing is the whole act, which is why those carry no Next.
 * See `QuestionFoot`.
 *
 * @param props.flow - The flow.
 * @param props.question - The question being drawn.
 * @param props.units - The gardener's own units, which pick the band table.
 */
function QuestionAnswers({
  flow,
  question,
  units,
}: {
  readonly flow: OnboardingHandle;
  readonly question: Step3Question;
  readonly units: UnitPreferences;
}): React.JSX.Element {
  const { answers } = flow.state;
  if (question.answered.kind === 'count') {
    return (
      <CountAnswer
        count={answers.count}
        kind={answers.containerKind}
        onCount={(count) => {
          flow.answer({ count });
        }}
        room={flow.room.containers}
      />
    );
  }
  return (
    <BandAnswers
      onAnswer={(value) => {
        // A choice is its own way forward everywhere on this screen but one:
        // saying something is already growing opens the list of what, which is
        // drawn over this question rather than being a step of its own. So that
        // one answer records and opens, and the control at the foot of the list
        // is what moves the flow on. `opensTheGrowingList` is the one rule, read
        // by adding a container to an existing bed as well.
        const stored = valueOf(question, value);
        if (opensTheGrowingList(question.id, String(stored))) {
          flow.answer({ [question.id]: stored });
          flow.openGrowing(true);
          return;
        }
        flow.choose({ [question.id]: stored });
      }}
      question={question}
      standing={String(answers[question.id] ?? '')}
      units={units}
    />
  );
}

/**
 * The one control under step 3, and it is drawn on one of the five questions.
 *
 * A choice is its own way forward, so four of the five need nothing here. The
 * count is answered by a panel that records without moving, so it is the one
 * that does. Returning nothing rather than a disabled control is deliberate:
 * the frame draws no foot at all where a route has none, and a control that is
 * always shut is furniture.
 *
 * **The press is what records the count, whether or not the panel was touched.**
 * The panel opens on a number and that number is on the screen, so a gardener
 * with one bed reads *1 container* and presses on; recording only what the two
 * targets moved would leave that gardener's answer unsaid, and the whole flow
 * then has no bed to describe. It records what the panel is showing, which is
 * `countWithin` over the same two figures the panel draws it from, so the
 * answer and the number are one reading rather than two.
 *
 * @param props.flow - The flow.
 */
export function QuestionFoot({ flow }: { readonly flow: OnboardingHandle }): React.JSX.Element {
  const { count } = flow.state.answers;
  return (
    <PrimaryButton
      label={NEXT}
      onPress={() => {
        flow.choose({ count: countWithin(count ?? COUNT_OPENS_AT, flow.room.containers) });
      }}
    />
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
 * garden it is." Every row is a figure this app computed, and the one under them
 * is read off whichever of the crops this space would really be offered roots
 * deepest.
 *
 * It reads the clock for the same reason step 7 does: which crops are on offer
 * is a fact about the day as well as about the space, so a screen that read it
 * for itself is how two surfaces come to disagree about which crops the year has
 * run down past.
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
  const read = readBackFrom(answers, units, flow.catalogue, dayStartOf(deviceDateOf(useClock())));
  if (read === null) return <></>;
  return (
    <Card heading={HERE_IS_WHAT_I_HAVE} rule="growth">
      {/* The card puts the table flush under its heading and lets the first
          cell's own top padding be the whole gap, so nothing holds the rows off
          it here. Equal shares because the card's two widest cells are near
          enough equal; see `COLUMNS` in `ui/figures-table.tsx`. */}
      <FiguresTable columns="even" rows={read.rows} />
      {/* Only where there is a verdict to give. The comparison is against the
          crops this space would really be offered, and a space that is offered
          none has no deepest crop to measure against, so the line is empty
          rather than wrong. An empty `Text` is not nothing: it keeps its own
          line height and the step above it, so it would draw a gap under the
          table that reads as a sentence that failed to load. */}
      {read.depthLine === '' ? null : <Text style={styles.verdict}>{read.depthLine}</Text>}
    </Card>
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
