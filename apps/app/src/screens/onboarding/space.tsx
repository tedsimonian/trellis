import { color, tokens } from '@trellis/design-tokens';
import type { Exposure, GreenhouseStructure, UnitPreferences } from '@trellis/domain';
import { StyleSheet, View } from 'react-native';

import {
  GREENHOUSE_STRUCTURE_BODY,
  GREENHOUSE_STRUCTURE_LABEL,
  GREENHOUSE_STRUCTURE_QUESTION,
  INDOORS,
  IN_A_GREENHOUSE,
  NEXT,
  OUTDOORS,
  START_WITH_ONE,
  WHERE_IT_GROWS,
} from '../../onboarding/copy';
import {
  COUNT_OPENS_AT,
  countWithin,
  onboardingQuestionsFor,
  type SettingUpQuestion,
} from '../../onboarding/questions';
import type { OnboardingHandle } from '../../onboarding/use-onboarding';
import { useScheme } from '../../theme';
import { CHOICE_GLYPH_SIZE, ChoiceButton, PrimaryButton } from '../../ui/controls';
import { BandAnswers } from '../../ui/band-answers';
import { CountAnswer } from '../../ui/count-answer';
import { BedIcon, PotIcon, WindowIcon } from '../../ui/icons';
import { Question } from '../../ui/onboarding';

/**
 * Steps two and three: where the gardener will grow, and what they grow in.
 *
 * Step three is one screen driven by `questions.ts` rather than a screen per
 * question, because which questions it asks depends on two earlier answers.
 * Everything the screen knows about a question comes off that table: its title,
 * its line, and whether it is answered from a list or from a band.
 *
 * **It asks about the container and its size and nothing else** since the
 * captain's playtest of 5 September 2026; `onboardingQuestionsFor` is where each
 * of the others is accounted for. The read-back that closed this step went the
 * same day, and `docs/design-requests/2026-09-05-onboarding-cut-to-the-bone.md`
 * stages it: it was a screen of figures the gardener had just given, standing
 * between them and their plants.
 */

const styles = StyleSheet.create({
  answers: {
    gap: tokens.space.xs,
    marginTop: tokens.space.md,
  },
});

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
        title={WHERE_IT_GROWS}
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
  const { answers, cursor } = flow.state;
  if (answers.exposure === null) return <></>;
  const question = onboardingQuestionsFor(answers.exposure, answers.containerKind)[cursor.question];
  if (question === undefined) return <></>;
  return (
    <>
      <Question body={question.body} title={question.title} />
      <QuestionAnswers flow={flow} question={question} units={units} />
    </>
  );
}

/**
 * The answers to one question, which are a list on all but one and a counting
 * panel on that one.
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
  readonly question: SettingUpQuestion;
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
      // A choice is its own way forward on every question this step asks, so
      // there is nothing to record and nothing to open: the press is the answer
      // and the answer is the way on.
      onAnswer={(value) => {
        flow.choose({ [question.id]: valueOf(question, value) });
      }}
      question={question}
      standing={String(answers[question.id] ?? '')}
      units={units}
    />
  );
}

/**
 * The one control under step 3, and it is drawn on one of its questions.
 *
 * A choice is its own way forward, so every other one needs nothing here. The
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
function valueOf(question: SettingUpQuestion, value: string): string | number {
  return question.id === 'count' ? Number(value) : value;
}
