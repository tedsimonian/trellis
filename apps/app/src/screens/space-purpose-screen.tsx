import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import type { SpacePurpose } from '@trellis/domain';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { BACK_FROM_PURPOSE } from '../garden/copy';
import { PURPOSE_CHANGES_WHAT_IS_NEXT, WHAT_IS_THIS_BED_FOR } from '../onboarding/copy';
import { textStyle, useThemed } from '../theme';
import { BackBar } from '../ui/app-bar';
import { Note } from '../ui/onboarding';
import { PurposeChoices } from '../ui/purpose-choices';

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
 * **Two of step 5's three sentences are dropped, and nothing replaces them.**
 * *This is the one thing I cannot work out from anywhere else* is a reason for
 * asking a stranger rather than a reason for changing an answer, and *Change it
 * whenever you like* goes "because this surface **is** the change, and telling a
 * gardener they may change something while they are changing it is the product
 * not listening". The third, *Your bed suits food and flowers equally well*, is
 * a claim the agent earned about one bed it had just been told about and cannot
 * make about every bed, so it stays where it was earned. Writing something new
 * into the gap would be a second wording of a settled question.
 *
 * **Choosing is the whole of the act, so choosing ends the screen.** The
 * gardener arrives from a row that already states what stands, presses the
 * answer they want instead, and there is nothing further to do here; step 5
 * moves on from the same press. Leaving them to find the way back after they
 * have finished would be the screen outstaying the job it came to do.
 */

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // The question, at the step the design system gives the one thing being
    // asked for. `Question` in `ui/onboarding.tsx` is not reused: it carries
    // step 5's own top margin, and the card draws this heading at `margin:0 0
    // 16px` inside a block that is centred in what is left of the screen, so a
    // top margin would push the whole block off that centre.
    ask: {
      ...textStyle('actionTitle'),
      color: color('text.primary', scheme),
      marginBottom: tokens.space.md,
    },
    // The block between the bar and the foot, centred in whatever the bar left.
    // `flex:1;justify-content:center;padding:24px 0` on the card, and it grows
    // rather than fills so that a long answer scrolls instead of being clipped.
    body: {
      flexGrow: 1,
      justifyContent: 'center',
      paddingHorizontal: tokens.layout.screenGutter,
      paddingVertical: tokens.space.lg,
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
    <View style={styles.page}>
      <BackBar backLabel={BACK_FROM_PURPOSE} onBack={onBack} title={spaceName} />
      <ScrollView contentContainerStyle={styles.body}>
        <View>
          <Text style={styles.ask}>{WHAT_IS_THIS_BED_FOR}</Text>
          <PurposeChoices chosen={chosen} onChoose={onChoose} />
          <Note>{PURPOSE_CHANGES_WHAT_IS_NEXT}</Note>
        </View>
      </ScrollView>
    </View>
  );
}
