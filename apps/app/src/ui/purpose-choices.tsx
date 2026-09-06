import { color, tokens } from '@trellis/design-tokens';
import type { SpacePurpose } from '@trellis/domain';
import { StyleSheet, View } from 'react-native';

import { PURPOSE_ANSWERS } from '../garden/purpose';
import { useScheme } from '../theme';
import { CHOICE_GLYPH_SIZE, ChoiceButton } from './controls';
import { LeafIcon, PotIcon, QuestionIcon, SeedIcon, type IconProps } from './icons';

/**
 * What a bed is for, as the four answers the gardener chooses between.
 *
 * One component and not two, because two surfaces ask this question and
 * `garden-plot.html` requires them to ask it identically: the answers are "the
 * four setting up draws, in the same order, with the same glyphs at the same
 * 24dp, because a gardener changing an answer should meet the question they
 * answered". A second copy of the four would be a second question.
 *
 * The words and the order come from `garden/purpose.ts`, which is the pure half
 * and holds no glyph, since a React component is not a thing a decision module
 * can carry. This file is the drawing and nothing else.
 */

/**
 * The glyph each answer opens with.
 *
 * A `Record` over the enumeration rather than a list beside the answers, so a
 * value added to `data/enums/space_purpose.yaml` without a glyph fails to
 * typecheck rather than drawing an answer with a gap where its mark should be.
 */
const PURPOSE_GLYPHS: Readonly<Record<SpacePurpose, (props: IconProps) => React.JSX.Element>> = {
  food: SeedIcon,
  flowers: LeafIcon,
  both: PotIcon,
  trying_it: QuestionIcon,
};

const styles = StyleSheet.create({
  // The four as one block. `margin-bottom:8px` on each of the first three,
  // which is one gap of the xs step between them.
  answers: {
    alignSelf: 'stretch',
    gap: tokens.space.xs,
  },
});

/**
 * The four answers, with whichever one stands marked.
 *
 * @param props.chosen - The answer that stands, or null where none does. It was
 *        null on step 5 until the gardener answered, and it is never null on the
 *        space, which is only reached from a row stating an answer.
 * @param props.onChoose - What choosing one does.
 */
export function PurposeChoices({
  chosen,
  onChoose,
}: {
  readonly chosen: SpacePurpose | null;
  readonly onChoose: (purpose: SpacePurpose) => void;
}): React.JSX.Element {
  const scheme = useScheme();
  return (
    <View style={styles.answers}>
      {PURPOSE_ANSWERS.map(({ value, label }) => {
        const Glyph = PURPOSE_GLYPHS[value];
        return (
          <ChoiceButton
            icon={<Glyph color={color('text.primary', scheme)} size={CHOICE_GLYPH_SIZE} />}
            key={value}
            label={label}
            // Leading, as `scenario-onboarding.html` draws step 5 and as
            // `garden-plot.html` draws the same four on the space.
            leading
            onPress={() => {
              onChoose(value);
            }}
            selected={chosen === value}
          />
        );
      })}
    </View>
  );
}
