import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { nameCounter, BACK_FROM_NAME, CALL_IT_THAT, NOTHING_TO_CALL_IT_YET } from '../garden/copy';
import { nameGiven, NAME_MAX_CHARS, type NameRow } from '../garden/naming';
import { textStyle, useThemed } from '../theme';
import { PrimaryButton } from '../ui/controls';
import { PushedScreen } from '../ui/pushed-screen';
import { TextField } from '../ui/text-field';

/**
 * What a gardener calls one thing in their garden, changed on that thing.
 *
 * One screen for a space and for a container, because the design system's naming
 * card draws one: the question is the same sentence with the noun swapped, the
 * field is the same field, and the control says the same words. `garden/naming.ts`
 * decides which noun and this draws it, which is the split every other surface
 * keeps. A second screen would be a second place for the same question to drift.
 *
 * **The question is at the top and not in the middle**, which is the one thing
 * this screen does differently from the purpose screen beside it in the same
 * block. The card says why: "a keyboard takes the bottom half the moment the
 * field is touched, and a question centred in the whole screen is a question
 * centred behind a keyboard". So it takes the pushed frame's listed shape, which
 * starts at the top and pins one control under it.
 *
 * **Pressing the control is the whole of the act, so pressing it ends the
 * screen**, which is what the purpose screen does for the same reason: the
 * gardener arrives from a row that states what stands, changes it, and there is
 * nothing further to do here.
 *
 * **Two of the card's six field states are deliberately not drawn.** *Working*
 * and *It did not happen* both belong to a screen that waits on the account, and
 * nothing in this product does: a change to a garden is written to the device
 * and the outbox in `garden/edits.ts` carries it to the account afterwards, so
 * there is no moment between the press and the answer standing, and nothing that
 * can fail in front of the gardener. That is the same write model the purpose
 * row and the counted field already use, and building this one surface
 * synchronously would be two answers to one question. What would light them is a
 * write the gardener waits on; the card's own strings are ready for the day
 * there is one.
 *
 * **The keyboard is answered by the frame rather than by this screen.** This
 * file recorded from the day it was built that no `KeyboardAvoidingView` was
 * needed "because on Android the window itself resizes", and that premise was
 * measured false on 5 September 2026 while the removal screen's own typing step
 * was being built: React Native 0.86.2 turns edge to edge on unconditionally on
 * this app's target, and an edge-to-edge window is never resized for the
 * keyboard however `adjustResize` is set. So the keyboard really did cover the
 * control pinned under this field, on both platforms, and that is corrected on
 * 12 September 2026: `PushedScreen` draws its page in `ui/keyboard-clear.tsx`,
 * which is the measured lift the typing step already spent, lifted out of it
 * rather than written a second time. Nothing on this screen asks for it, which
 * is the point of putting it in the frame.
 * `docs/design-requests/2026-08-24-taking-something-out.md` holds the
 * measurement under "Two cards that are now wrong", and the design-system claim
 * it names there is still the design system's to correct.
 */

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // The question, at the step the design system gives the one thing being
    // asked for. The same step and the same gap the purpose screen's question
    // takes, because the two screens are one block's two answers.
    ask: {
      ...textStyle('actionTitle'),
      color: color('text.primary', scheme),
      marginBottom: tokens.space.md,
    },
    // The line under the shut control saying why it is shut, which the controls
    // card asks for by name. The same two values the flow's own note takes,
    // without its top margin: the foot this sits in already carries the gap.
    shut: {
      ...textStyle('bodyMedium'),
      color: color('text.muted', scheme),
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/**
 * The screen a naming row opens.
 *
 * @param props.row - The thing being named: what it is called, what to ask, and
 *        what a screen reader hears.
 * @param props.onName - What pressing the control does, which is to record the
 *        name and leave.
 * @param props.onBack - The way back to the space, with nothing changed.
 */
export function NamingScreen({
  row,
  onName,
  onBack,
}: {
  readonly row: NameRow;
  readonly onName: (name: string) => void;
  readonly onBack: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  // The name it already has, which is what the field opens on: this screen
  // changes a name rather than asking for one, so an empty field would make the
  // gardener retype a word they can already see.
  const [typed, setTyped] = useState(row.label);
  const given = nameGiven(typed);
  const call = (): void => {
    if (given !== null) onName(given);
  };
  return (
    <PushedScreen
      backLabel={BACK_FROM_NAME}
      foot={
        <>
          <PrimaryButton disabled={given === null} label={CALL_IT_THAT} onPress={call} />
          {given === null ? <Text style={styles.shut}>{NOTHING_TO_CALL_IT_YET}</Text> : null}
        </>
      }
      listed
      onBack={onBack}
      title={row.label}
    >
      <View>
        <Text style={styles.ask}>{row.question}</Text>
        <TextField
          cap={NAME_MAX_CHARS}
          counted={nameCounter(typed.length, NAME_MAX_CHARS)}
          label={row.question}
          labelled={false}
          onChange={setTyped}
          onSubmit={call}
          returnKeyType="done"
          value={typed}
        />
      </View>
    </PushedScreen>
  );
}
