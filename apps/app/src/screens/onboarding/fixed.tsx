import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text, View } from 'react-native';

import { whatIsFixed } from '../../onboarding/what-is-fixed';
import type { OnboardingHandle } from '../../onboarding/use-onboarding';
import { textStyle, useThemed } from '../../theme';
import { PrimaryButton } from '../../ui/controls';
import { Question } from '../../ui/onboarding';

/**
 * The screen at the head of both flows, which says what stays as it is set.
 *
 * `scenario-what-is-fixed.html` draws it. It asks nothing, so it is not a step
 * and it draws no counter: the flow still promises seven and still asks seven.
 *
 * Two lists, and the short one is first. The fixed three are named one to a line
 * with their reason beside them, because each has to be understood on its own;
 * the changeable five run together in one sentence, because none of them needs a
 * reason and a second list of five lines would make the screen read as a page of
 * terms. The asymmetry is the point.
 *
 * Every word is `onboarding/copy.ts`'s and every decision is
 * `onboarding/what-is-fixed.ts`'s. This draws.
 */

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // The heading over each of the two lists. The card's own `t-labelSmall` in
    // muted ink, standing `space.lg` under whatever precedes it, which is the
    // 20dp both of its own headings draw.
    groupHeading: {
      ...textStyle('labelSmall'),
      color: color('text.muted', scheme),
      marginBottom: tokens.space.xs,
      marginTop: tokens.space.lg,
    },
    // One of the three, which is a name in full ink and a reason beside it. One
    // paragraph rather than two, because the card draws them on one line and
    // wraps as one sentence.
    line: {
      ...textStyle('bodyMedium'),
      color: color('text.primary', scheme),
      marginBottom: tokens.space['2xs'],
    },
    // The half of that line that gives the reason, which is the design system's
    // own secondary ink inside a run of primary.
    why: {
      color: color('text.secondary', scheme),
    },
    // The changeable five, which are one sentence in secondary ink because none
    // of them is being explained.
    changeable: {
      ...textStyle('bodyMedium'),
      color: color('text.secondary', scheme),
    },
    // The way out, in full ink and `space.lg` under the list, because it is the
    // point of the screen rather than a footnote to it.
    wayOut: {
      ...textStyle('bodyMedium'),
      color: color('text.primary', scheme),
      marginTop: tokens.space.lg,
    },
  });
}

/** Both palettes, built once at module load rather than per render. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') };

/**
 * The screen itself.
 *
 * @param props.flow - The flow, which decides the control and the city line.
 * @returns The stage.
 */
export function FixedScreen({ flow }: { readonly flow: OnboardingHandle }): React.JSX.Element {
  const styles = useThemed(THEMES);
  const said = whatIsFixed(flow.state.kind);
  return (
    <>
      <Question body={said.body} title={said.title} />
      <Text style={styles.groupHeading}>{said.fixedHeading}</Text>
      {said.fixed.map((answer) => (
        <Text key={answer.name} style={styles.line}>
          {answer.name} <Text style={styles.why}>{answer.why}</Text>
        </Text>
      ))}
      {said.carried === null ? null : <Text style={styles.changeable}>{said.carried}</Text>}
      <Text style={styles.groupHeading}>{said.changeableHeading}</Text>
      <Text style={styles.changeable}>{said.changeable}</Text>
      <Text style={styles.wayOut}>{said.wayOut}</Text>
    </>
  );
}

/**
 * The control under it, which names the next question rather than this screen.
 *
 * A primary control says what will happen, and what happens is the first
 * question. *Got it*, *I understand* and *Continue* were all refused: each asks
 * the gardener to acknowledge something, which turns a plain statement into a
 * consent form, and none of them says where the press leads.
 *
 * @param props.flow - The flow.
 * @returns The foot.
 */
export function FixedFoot({ flow }: { readonly flow: OnboardingHandle }): React.JSX.Element {
  return (
    <View>
      <PrimaryButton label={whatIsFixed(flow.state.kind).control} onPress={flow.next} />
    </View>
  );
}
