import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { useEffect } from 'react';
import {
  BackHandler,
  KeyboardAvoidingView,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { ALREADY_GONE, BACK_TO_YOUR_GARDEN, NOTHING_TO_TAKE_OUT } from '../removal/copy';
import { typedNameLines } from '../removal/typed-label';
import type { TypedName } from '../removal/typed-name';
import type { RemovalHandle } from '../removal/use-removal';
import { textStyle, useScheme, useThemed } from '../theme';
import { ContentBlock } from '../ui/block';
import { ChoiceButton } from '../ui/controls';
import { FiguresTable } from '../ui/figures-table';
import { useFootPadding, useHeadPadding } from '../ui/screen-edges';
import { FailureCard, RuledCard, RuledSentence } from '../ui/statements';
import { TextField } from '../ui/text-field';

/**
 * The screen that stands between a gardener and something going.
 *
 * `component-confirm-destructive.html` in full, and it is one surface with four
 * callers rather than four screens: deleting an account, deleting a garden
 * space, taking out a container and taking out a plant are the same moment with
 * different words in three slots. The captain settled on 24 August 2026 that
 * every destructive option in the application gets one.
 *
 * **The frame never changes.** The ask, the ruled block saying what goes with
 * it, the act, the way back. What a caller fills in is the thing being named,
 * the counted rows, the closing sentence and the two labels, and every one of
 * those is decided in `removal/ask.ts`. Nothing on this screen is a caller's to
 * set, including the order of the two answers and the hue of the block between
 * them.
 *
 * **It is the action moment's frame with the fill taken off.** A full-screen
 * route over whatever raised it, with no tab bar and no rail, and both controls
 * are choice controls: `component-action-moment.html` states that there is no
 * screen anywhere in Trellis with two filled buttons on it, and that two things
 * genuinely equal are choice controls with outlines and no fill. So nothing
 * about the drawing suggests which one the product would rather was pressed.
 * What separates them is that one names an act and the other names a state, and
 * that the block above has already said what the act costs.
 *
 * **No bar, no back control, no status line and no countdown.** The two controls
 * are the return, and a chevron doing exactly what the lower control does is the
 * kind of extra door this product does not fit. The phone's own back gesture
 * answers it the same way *Keep it* does, always, which is why the hardware back
 * handler is taken here rather than left to the navigator.
 *
 * **The account is asked to type the act back, and the other three are not.**
 * The card says in as many words that this screen carries no typed name, and the
 * captain asked for one on 3 September 2026, so the captain wins and the card is
 * staged rather than followed. It is the account alone because that is the one
 * caller that really deletes anything; `removal/typed-name.ts` carries the whole
 * of that reasoning and the rule the field is read by. The field is the one
 * `component-inputs.html` already publishes and the act stays the choice control
 * it already was, drawn shut until the words match, because the token set names
 * no destructive colour and inventing one here would be inventing a role.
 *
 * **That field is a step of its own now**, on the captain's playtest of
 * 5 September 2026: "The delete my account input is hard to read when the
 * keyboard is up, as the keyboard overlays on top of it. Instead let it be a
 * modal that pops up when they click delete my account." `TypingStep` below is
 * that step and holds the whole of why it is shaped the way it is.
 *
 * **The act sits above the way back**, and the two reasons agree: every foot in
 * this product reads top down as the thing the screen is for and then the way
 * out of it, and the lower control is the one a thumb reaches without looking,
 * so a blind press lands on the answer that changes nothing.
 *
 * There is no shadow on this route, and `elevation.moment` is deliberately not
 * spent: the token describes a surface floating over the one it interrupts, and
 * this one is opaque and full bleed, so it has no edge for a shadow to fall off.
 * The presentation is what makes it the moment.
 */

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // The whole screen is one column, which is the card's own `.scroll` with
    // `display:flex; flex-direction:column`. It scrolls, so a long ask on a
    // short phone is reachable rather than cut off, and the foot travels with
    // it exactly as the card draws it inside the same scroll region.
    block: {
      flex: 1,
    },
    // The card's `flex:0 0 auto; padding-bottom:16px`, with whatever the phone
    // reserved under it: the tab bar is not drawn over this route, so nothing
    // else is paying that inset. See `useFootPadding`.
    foot: {
      gap: tokens.touch.gap,
      paddingHorizontal: tokens.layout.screenGutter,
    },
    // The card ruled in the due hue is `space.md` under whatever it follows,
    // which is the drawing's own `margin-top:16px`: the ask on the
    // confirmation, and the field on the step that takes the typed name.
    goes: {
      marginTop: tokens.space.md,
    },
    // The typing step's own question and the field under it, at the top of the
    // step rather than centred in it. `component-naming.html` is where that
    // comes from and says why: "a keyboard takes the bottom half the moment the
    // field is touched, and a question centred in the whole screen is a question
    // centred behind a keyboard."
    head: {
      paddingHorizontal: tokens.layout.screenGutter,
      paddingVertical: tokens.space.lg,
    },
    // The ask and the block under it, centred in whatever the foot leaves. The
    // card's `flex:1 1 auto; justify-content:center; padding:24px 0`. It stays
    // centred because no field stands on this screen any more, so there is
    // nothing here a keyboard can ever cover.
    middle: {
      flex: 1,
      justifyContent: 'center',
      paddingHorizontal: tokens.layout.screenGutter,
      paddingVertical: tokens.space.lg,
    },
    page: {
      backgroundColor: color('bg.canvas', scheme),
      flex: 1,
    },
    // The one thing being asked for, which is what `actionTitle` is for: its own
    // stated use is "the action moment. The one thing being asked for."
    question: {
      ...textStyle('actionTitle'),
      color: color('text.primary', scheme),
    },
    // The scroll's own content, which grows to fill the route and then past it.
    // `flexGrow` rather than `flex`, because a content container that flexes
    // caps its own height at the viewport and a long ask on a 360dp phone would
    // then have nowhere to go.
    scroll: {
      flexGrow: 1,
    },
    // The field sits `space.md` under the question, which is the gap the naming
    // card draws between the question and the field it takes.
    typed: {
      marginTop: tokens.space.md,
    },
    // The card that says the thing is already gone, centred on the canvas rather
    // than pinned to a foot, for the reason `GardenOutOfReachScreen` centres its
    // own: there is one thing on the screen and nothing above it to be the
    // subject.
    vanished: {
      flex: 1,
      justifyContent: 'center',
      paddingHorizontal: tokens.layout.screenGutter,
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/** What the surface is called on the rendered tree. */
const REMOVAL_SCREEN_ID = 'removal-screen';

/**
 * What the step that takes the typed name is called on the rendered tree.
 *
 * It names the modal itself rather than the column inside it, so what a test
 * reads is the surface's own way out as well as everything drawn on it.
 */
export const TYPING_STEP_ID = 'removal-typing-step';

/**
 * What the column inside that step is called on the rendered tree.
 *
 * Named apart from the step itself because it is the half a keyboard acts on:
 * the modal is the surface and this is the column whose foot is lifted clear.
 */
export const TYPING_STEP_COLUMN_ID = 'removal-typing-step-column';

/**
 * How the step lifts its own foot clear of the keyboard.
 *
 * `padding` rather than `height` or `position`: the step is a column with a
 * pinned foot, and the honest description of what the keyboard costs it is room
 * under that foot. `height` would shrink the whole column including the question
 * at the top of it, and `position` moves the column off its own frame.
 */
const KEYBOARD_BEHAVIOUR = 'padding' as const;

/**
 * What the keyboard's own go key does, which is put the keyboard away.
 *
 * The field takes it because `TextField` asks every caller what its go key runs,
 * and here the honest answer is nothing: the gardener types the words and then
 * presses the control under them, which is what the captain asked for, and a
 * return key that ran the act would put the most destructive thing in the
 * product one keystroke from a gardener who was still reading. React Native
 * blurs a single-line field on submit by itself, so the keyboard goes.
 */
function dismissesTheKeyboard(): void {
  // Deliberately nothing.
}

/**
 * Answers the phone's own back gesture the way the lower control does.
 *
 * The card asks for it by name rather than leaving it to the navigator, and the
 * reason is the one thing the navigator cannot know: while the write is in the
 * air the way back is genuinely shut, so a gesture that popped the route would
 * be answering a question that has already been sent.
 *
 * @param keep - What the lower control does, which already refuses mid-act.
 */
function useHardwareBack(keep: () => void): void {
  useEffect(() => {
    const watch = BackHandler.addEventListener('hardwareBackPress', () => {
      keep();
      return true;
    });
    return () => {
      watch.remove();
    };
  }, [keep]);
}

/**
 * The step that takes the typed name, raised by the act control under the ask.
 *
 * **It is a real modal and not a sheet, and the difference is how it is left.**
 * `component-naming.html` refuses a sheet for a screen carrying a field in as
 * many words: "a sheet in this system is dismissed by its scrim, and a scrim
 * over a half-typed name is not a way out, it is a way to lose it." That
 * reasoning holds here word for word and the stakes are higher, because this
 * field is the guard on the one act in the product that cannot be undone. So
 * `SheetSurface` is not used, and this draws no scrim at all: the step is opaque
 * and full bleed, which is the action moment's own frame raised one step deeper,
 * and there is therefore nothing behind it to tap by mistake.
 *
 * **It leaves by one labelled control, and the phone's own back gesture closes
 * the step alone.** The way back is *Keep my account* and still leaves the
 * whole flow. `onRequestClose` is `stopTyping`, which puts the step away and
 * gives the ask back with the words still in the field: the same sentence that
 * refuses a sheet here refuses answering the gesture with the way out, because
 * an edge swipe is at least as easy to make by accident as a scrim tap and
 * would lose a half-typed name by the other door. It refuses mid-act exactly as
 * the way back does, because by then the act has been sent. There is one pair
 * of answers in this whole confirmation rather than two: the step carries the
 * ask, the block that says what the act costs, the act and the way back, so the
 * frame the card draws is whole on the surface the press is made on.
 *
 * **What the act costs is carried onto the step, and it stands under the
 * field.** The irreversible press is made here rather than on the screen behind
 * it, so what is lost has to be readable here: the same `RuledCard` in the
 * `status.due` hue over the same `ask.rows` and the same closing sentence, so
 * every counted thing the confirmation names is named again, no count is
 * dropped and no word is reworded.
 *
 * **It sits under the field rather than over it, and that is what keeps the
 * whole of it clear of the keyboard.** The question and the field stay at the
 * top of the step, where a keyboard can never reach them, so a block of any
 * height costs them nothing and the answer to the captain's finding is the same
 * one it always was. The block is still read before the act, because the act is
 * pinned under it.
 *
 * **The question is at the top and the controls are pinned under it**, which is
 * the naming card's own shape and the whole answer to the captain's finding: a
 * keyboard takes the bottom half of the glass, so a field centred in the screen
 * is a field behind a keyboard.
 *
 * **The keyboard is answered on both platforms rather than on one.**
 * `component-naming.html` and the screen drawing it both recorded that no
 * `KeyboardAvoidingView` is needed "because on Android the window itself
 * resizes", and that premise does not hold: `updateEdgeToEdgeFeatureFlag`
 * in React Native 0.86.2 turns edge-to-edge on unconditionally where the device
 * is Android 16 or later, this app targets Android 16, and a window that is
 * edge-to-edge is not resized for the keyboard however `adjustResize` is set.
 * `ReactModalHostView` sets `SOFT_INPUT_ADJUST_RESIZE` on this step's own dialog
 * window and then enables edge-to-edge on it as well, so the step is in the same
 * position as the activity. So the component is here, and where a window really
 * does resize it costs nothing: `_relativeKeyboardHeight` is
 * `Math.max(frame.y + frame.height - keyboardY, 0)`, and a frame that has
 * already been shortened by the resize answers nought.
 *
 * @param props.removal - The screen's own state, from `useRemoval`.
 * @param props.typedName - What this caller asks to be typed.
 * @returns The step.
 */
function TypingStep({
  removal,
  typedName,
}: {
  readonly removal: RemovalHandle;
  readonly typedName: TypedName;
}): React.JSX.Element | null {
  const styles = useThemed(THEMES);
  const scheme = useScheme();
  const headPadding = useHeadPadding();
  const footPadding = useFootPadding(tokens.space.md);
  const { ask } = removal;
  if (ask === null) return null;
  return (
    <Modal
      animationType="slide"
      // The ground the step slides in on. React Native's own modal container is
      // `white` whatever palette is drawn, and it is what shows for the length
      // of that slide, so the dark palette would open on a white card and settle
      // into the canvas. This is the same canvas the column over it paints.
      backdropColor={color('bg.canvas', scheme)}
      onRequestClose={removal.stopTyping}
      testID={TYPING_STEP_ID}
      visible
    >
      <KeyboardAvoidingView
        behavior={KEYBOARD_BEHAVIOUR}
        style={[styles.page, { paddingTop: headPadding }]}
        testID={TYPING_STEP_COLUMN_ID}
      >
        <ContentBlock style={styles.block}>
          <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
            <View style={styles.head}>
              <Text style={styles.question}>{ask.ask}</Text>
              {/* No cap and no counter: a cap would take the trailing space a
                  keyboard leaves after a completed word, which is exactly the
                  keystroke `typedNameMatches` forgives. The keyboard's own key
                  says Done and does nothing but put the keyboard away, because
                  the captain asked for the words and then a press on the
                  confirming control, and a return key that deleted the account
                  would be a second door onto the most destructive act there is.

                  The label is marked out rather than said twice: the phrase
                  stands on a line of its own directly over the field, inked
                  `text.primary` under an instruction in `text.secondary`, which
                  is the system's own ink-not-weight hierarchy with the half ink
                  cannot carry in the dark palette carried by position instead.
                  The whole sentence is still the field's name for a screen
                  reader. See `removal/typed-label.ts`. */}
              <View style={styles.typed}>
                <TextField
                  label={typedName.label}
                  labelLines={typedNameLines(typedName)}
                  onChange={removal.type}
                  onSubmit={dismissesTheKeyboard}
                  returnKeyType="done"
                  value={removal.typed}
                />
              </View>
              {/* The block that says what goes with it, in the confirmation's
                  own drawing: the `status.due` rule, the shared figures table
                  over the rows this caller counted, and the closing sentence
                  that says there is no way to undo it. Nothing here is written
                  twice and nothing is shortened, so the counts on the step and
                  the counts behind it cannot come apart. */}
              <View style={styles.goes}>
                <RuledCard heading={ask.heading} hue="due">
                  <FiguresTable columns="nameLed" rows={ask.rows} />
                  <RuledSentence>{ask.closing}</RuledSentence>
                </RuledCard>
              </View>
            </View>
          </ScrollView>
          <View style={[styles.foot, { paddingBottom: footPadding }]}>
            {/* Above the controls and never under them, because the upper
                control is the retry the message offers. */}
            {removal.failed ? (
              <FailureCard heading={ask.failure.heading} sentence={ask.failure.sentence} />
            ) : null}
            {/* Shut until the words match, which is `component-controls.html`'s
                own drawing of a control the gardener could open: `bg.sunken`
                under `text.disabled`, and the reason it is shut is the label on
                the field above it. It stays this control rather than becoming a
                destructive one because the palette names no such role. */}
            <ChoiceButton
              disabled={!removal.armed}
              label={removal.working ? ask.working : ask.act}
              onPress={removal.act}
              working={removal.working}
            />
            {/* Drawn shut while the write is in the air rather than left live.
                It is the one control in the product where a press mid-act would
                be answering a question that has already been sent. */}
            <ChoiceButton disabled={removal.working} label={ask.wayBack} onPress={removal.keep} />
          </View>
        </ContentBlock>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/**
 * The confirmation.
 *
 * @param props.removal - The screen's own state, from `useRemoval`.
 * @returns The screen.
 */
export function RemovalScreen({ removal }: { readonly removal: RemovalHandle }): React.JSX.Element {
  const styles = useThemed(THEMES);
  const headPadding = useHeadPadding();
  // The card's own 16dp under the last control, over whatever the phone
  // reserved: this route covers the tab bar, so the bar is not paying it.
  const footPadding = useFootPadding(tokens.space.md);
  useHardwareBack(removal.keep);
  const { ask } = removal;

  // Device storage has not answered, so nothing is known. The canvas is the
  // whole frame, which is what `timeline-task-detail.html` settled for the same
  // moment: a card about a garden nobody has read would be a claim.
  if (removal.reading) {
    return <View style={[styles.page, { paddingTop: headPadding }]} testID={REMOVAL_SCREEN_ID} />;
  }

  if (ask === null) {
    return (
      <View style={[styles.page, { paddingTop: headPadding }]} testID={REMOVAL_SCREEN_ID}>
        <ContentBlock style={styles.vanished}>
          <RuledCard heading={ALREADY_GONE} hue="rest">
            <RuledSentence>{NOTHING_TO_TAKE_OUT}</RuledSentence>
            <ChoiceButton label={BACK_TO_YOUR_GARDEN} onPress={removal.keep} />
          </RuledCard>
        </ContentBlock>
      </View>
    );
  }

  // The step is raised over this screen rather than beside it, so the two act
  // controls are never both on the glass. This one is drawn all the same, since
  // the step slides up over it and an empty canvas behind that slide would be a
  // screen going away rather than one being interrupted.
  return (
    <View style={[styles.page, { paddingTop: headPadding }]} testID={REMOVAL_SCREEN_ID}>
      <ContentBlock style={styles.block}>
        <ScrollView contentContainerStyle={styles.scroll}>
          <View style={styles.middle}>
            <Text style={styles.question}>{ask.ask}</Text>
            {/* The block that says what it costs. The hue is `status.due`,
                which is the one this system already spends on the thing that has
                to be read before it is acted on; the rust rule is a failure, and
                nothing here has failed. The rows are the shared figures table,
                so nothing on this screen draws a table of its own. The step that
                takes the typed name draws this same block, because the press
                that cannot be undone is made there. */}
            <View style={styles.goes}>
              <RuledCard heading={ask.heading} hue="due">
                <FiguresTable columns="nameLed" rows={ask.rows} />
                <RuledSentence>{ask.closing}</RuledSentence>
              </RuledCard>
            </View>
          </View>
          {/* The foot goes with the step rather than standing under it. There
              is one pair of answers in this confirmation and the step carries
              them while it is up, so the act and the way back are never on the
              glass twice and never in the tree a screen reader walks twice. The
              step covers this screen from the foot upward as it slides, so
              nothing a gardener can see goes with them. */}
          {removal.typing ? null : (
            <View style={[styles.foot, { paddingBottom: footPadding }]}>
              {/* Above the controls and never under them, because the upper
                  control is the retry the message offers. Two facts and no code:
                  what I could not do, and what is still true. It is drawn here on
                  the three callers that act from this screen, and inside the step
                  on the one that acts from there. */}
              {removal.failed ? (
                <FailureCard heading={ask.failure.heading} sentence={ask.failure.sentence} />
              ) : null}
              {/* One control and one handler. Whether the press acts or raises
                  the step that takes the typed name is `begin`'s to answer,
                  because it is a fact about the caller rather than about the
                  drawing. */}
              <ChoiceButton
                label={removal.working ? ask.working : ask.act}
                onPress={removal.begin}
                working={removal.working}
              />
              {/* Drawn shut while the write is in the air rather than left live.
                  It is the one control in the product where a press mid-act
                  would be answering a question that has already been sent. */}
              <ChoiceButton disabled={removal.working} label={ask.wayBack} onPress={removal.keep} />
            </View>
          )}
        </ScrollView>
      </ContentBlock>
      {removal.typing && ask.typedName !== null ? (
        <TypingStep removal={removal} typedName={ask.typedName} />
      ) : null}
    </View>
  );
}
