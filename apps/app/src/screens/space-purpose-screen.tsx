import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import type { SpacePurpose } from '@trellis/domain';
import { StyleSheet, Text, View } from 'react-native';

import { BACK_FROM_PURPOSE, PURPOSE_CHANGES_WHAT_IS_SUGGESTED } from '../garden/copy';
import { WHAT_IS_THIS_BED_FOR } from '../onboarding/copy';
import { textStyle, useThemed } from '../theme';
import { Note } from '../ui/onboarding';
import { PurposeChoices } from '../ui/purpose-choices';
import { PushedScreen } from '../ui/pushed-screen';

/**
 * What one bed is for, changed on that bed.
 *
 * `garden-plot.html` draws this screen as "step 5 with the step counter taken
 * off and the answer that stands marked", and everything about it follows from
 * that one sentence. The question keeps the word *this*, because here it is
 * asked in a garden that may hold seven beds rather than about the only bed
 * there is, and the space's own name stands in the bar beside the way back for
 * the same reason. Nothing else is added to the drawing.
 *
 * **Step 5 said four sentences under the question and this screen says none of
 * them.** *This is the one thing I cannot work out from anywhere else* is a
 * reason for asking a stranger rather than a reason for changing an answer, and
 * *Change it whenever you like* goes "because this surface **is** the change,
 * and telling a gardener they may change something while they are changing it
 * is the product not listening". *Your bed suits food and flowers equally well*
 * is a claim the agent earned about one bed it had just been told about and
 * cannot make about every bed, so it went with the step that earned it. The
 * fourth, *It changes what I put in front of you next*, is the one this screen
 * did draw, and it goes because the promise the word *next* carried stopped
 * being true: it promised a change to the step the gardener was about to walk
 * into, and setting up does not ask this question at all from 5 September 2026,
 * so there is no next step for it to name. What the answer changes is unmoved:
 * `shortlistForSpace` in `garden/add-planting.ts` reads it every time the
 * gardener adds a plant to this bed, and that is what the sentence under the
 * answers says now: the note names the consequence that really survives, which
 * is the Garden tab's own add-a-plant list. That is a different claim rather
 * than a second wording of the deleted one, because the deleted one was about
 * the next step of setting up and this one is about which plants are suggested
 * when a plant is added to this bed.
 *
 * **Choosing is the whole of the act, so choosing ends the screen.** The
 * gardener arrives from a row that already states what stands, presses the
 * answer they want instead, and there is nothing further to do here; step 5
 * moved on from the same press. Leaving them to find the way back after they
 * have finished would be the screen outstaying the job it came to do.
 */

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // The question, at the step the design system gives the one thing being
    // asked for. `Question` in `ui/onboarding.tsx` is not reused: it carries
    // setting up's own top margin, and the card draws this heading at `margin:0 0
    // 16px` inside a block that is centred in what is left of the screen, so a
    // top margin would push the whole block off that centre.
    ask: {
      ...textStyle('actionTitle'),
      color: color('text.primary', scheme),
      marginBottom: tokens.space.md,
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/**
 * The screen the purpose row opens.
 *
 * @param props.spaceName - What the space is called, which the bar carries
 *        because the question says *this bed* in a garden that may hold several.
 * @param props.chosen - The answer that stands.
 * @param props.onChoose - What choosing a different one does, which is to
 *        record it and leave.
 * @param props.onBack - The way back to the space, unchanged.
 */
export function SpacePurposeScreen({
  spaceName,
  chosen,
  onChoose,
  onBack,
}: {
  readonly spaceName: string;
  readonly chosen: SpacePurpose;
  readonly onChoose: (purpose: SpacePurpose) => void;
  readonly onBack: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <PushedScreen backLabel={BACK_FROM_PURPOSE} onBack={onBack} title={spaceName}>
      <View>
        <Text style={styles.ask}>{WHAT_IS_THIS_BED_FOR}</Text>
        <PurposeChoices chosen={chosen} onChoose={onChoose} />
        <Note>{PURPOSE_CHANGES_WHAT_IS_SUGGESTED}</Note>
      </View>
    </PushedScreen>
  );
}
