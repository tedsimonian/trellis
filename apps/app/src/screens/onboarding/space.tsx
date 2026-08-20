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
import { CONTAINER_ROOM_NOTE, roomHeading } from '../../entitlement/copy';
import { bandLabel, depthBands, lengthBands } from '../../onboarding/bands';
import {
  offeredWithin,
  questionsFor,
  totalQuestions,
  type Question as Step3Question,
} from '../../onboarding/questions';
import { readBackRows } from '../../onboarding/read-back';
import type { OnboardingHandle } from '../../onboarding/use-onboarding';
import { textStyle, useScheme, useThemed } from '../../theme';
import { CHOICE_GLYPH_SIZE, ChoiceButton, OutlineButton, PrimaryButton } from '../../ui/controls';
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
    // The note about what the plan has room for, held off the question above it
    // by the same step the answers are held off whatever precedes them.
    capped: {
      marginTop: tokens.space.md,
    },
    kicker: {
      ...textStyle('label'),
      color: color('text.muted', scheme),
    },
    // The read-back's own rows: two columns, both flush to their own left edge,
    // which is what the card draws. It is `table.data`, and a browser lays that
    // out by giving each column a share of the row in proportion to how wide its
    // own longest cell is. Measured on the card, those two are near enough equal
    // ("Two raised beds" against "1.5 m by 0.6 m"), so the two columns take one
    // share each and the answers all start at the same place.
    //
    // Until 2026-08-20 this row was `space-between` with the answer set
    // `textAlign: 'right'`, under a comment claiming the card put the figure on
    // the right. It does not: every answer on it is left aligned on one shared
    // column, and flushing each one to the card's edge is what took that column
    // away.
    row: {
      alignItems: 'baseline',
      flexDirection: 'row',
      gap: tokens.space.sm,
      paddingVertical: tokens.space['2xs'],
    },
    rowName: {
      ...textStyle('bodyMedium'),
      color: color('text.secondary', scheme),
      flexBasis: 0,
      flexGrow: 1,
    },
    rows: {
      marginTop: tokens.space.xs,
    },
    // The answer's own column. The measurements in it are marked out of the
    // words around them the way this product already marks a figure in a table:
    // the ink comes up and the step stays where it is. See `ui/figures-table.tsx`,
    // which draws the same `table.data` on the task detail view.
    rowValue: {
      ...textStyle('bodyMedium'),
      color: color('text.secondary', scheme),
      flexBasis: 0,
      flexGrow: 1,
    },
    rowValueMeasured: {
      color: color('text.primary', scheme),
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
  const room = flow.room.containers;
  const choices = bandChoices(question, units);
  return (
    <>
      <Text style={styles.kicker}>
        {`${questionCount(question.question, totalQuestions(answers.exposure))} · ${QUESTION_LABEL[question.question - 1] ?? ''}`}
      </Text>
      <Question above="label" body={question.body} title={question.title} />
      <ContainerRoom choices={choices} question={question} room={room} />
      <View style={styles.answers}>
        {offeredWithin(question, choices, room).map((option) => (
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
 * What the agent says over a question the plan has narrowed.
 *
 * Above the answers and never under them, which is the placement rule the
 * failure card sets: the answers are what the note is about, and a reason
 * printed after them is a reason read too late. It is drawn only where the plan
 * actually took an answer away, so a question no ceiling touched carries
 * nothing extra.
 *
 * @param props.question - The question being drawn.
 * @param props.choices - What it would offer with no ceiling on it.
 * @param props.room - How many containers the plan has room for, or null.
 */
function ContainerRoom({
  question,
  choices,
  room,
}: {
  readonly question: Step3Question;
  readonly choices: readonly { readonly value: string; readonly label: string }[];
  readonly room: number | null;
}): React.JSX.Element | null {
  const styles = useThemed(THEMES);
  if (room === null || offeredWithin(question, choices, room).length === choices.length) {
    return null;
  }
  return (
    <View style={styles.capped}>
      <Card body={CONTAINER_ROOM_NOTE} heading={roomHeading('containers', room)} />
    </View>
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
    <Card heading={HERE_IS_WHAT_I_HAVE} rule="growth">
      <View style={styles.rows}>
        {read.rows.map((row) => (
          <View key={row.name} style={styles.row}>
            <Text style={styles.rowName}>{row.name}</Text>
            {/*
              One `Text` with the runs nested inside it, so an answer that runs
              past its column wraps as one phrase rather than breaking between a
              figure and the word holding it.
            */}
            <Text style={styles.rowValue}>
              {row.answer.map((run, index) => (
                // The place in the answer, because a square bed says the same
                // figure twice and the text alone would not tell them apart.
                <Text
                  key={`${row.name}:${String(index)}`}
                  style={run.measured ? styles.rowValueMeasured : undefined}
                >
                  {run.text}
                </Text>
              ))}
            </Text>
          </View>
        ))}
      </View>
      <Text style={styles.verdict}>{read.depthLine}</Text>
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
