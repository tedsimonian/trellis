import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { useEffect } from 'react';
import { BackHandler, ScrollView, StyleSheet, Text, View } from 'react-native';

import { ALREADY_GONE, BACK_TO_YOUR_GARDEN, NOTHING_TO_TAKE_OUT } from '../removal/copy';
import type { RemovalHandle } from '../removal/use-removal';
import { textStyle, useThemed } from '../theme';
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
    // The card ruled in the due hue is `space.md` under the ask, which is the
    // drawing's own `margin-top:16px`.
    goes: {
      marginTop: tokens.space.md,
    },
    // The ask and the block under it, centred in whatever the foot leaves. The
    // card's `flex:1 1 auto; justify-content:center; padding:24px 0`.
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
                so nothing on this screen draws a table of its own. */}
            <View style={styles.goes}>
              <RuledCard heading={ask.heading} hue="due">
                <FiguresTable columns="nameLed" rows={ask.rows} />
                <RuledSentence>{ask.closing}</RuledSentence>
              </RuledCard>
            </View>
          </View>
          <View style={[styles.foot, { paddingBottom: footPadding }]}>
            {/* The second lock, on the one caller that asks for one. It is
                above everything else in the foot because it is what has to be
                answered before either control means anything, and it is the
                field the design system already publishes rather than a new one.

                No cap and no counter: a cap would take the trailing space a
                keyboard leaves after a completed word, which is exactly the
                keystroke `typedNameMatches` forgives. The keyboard's own key
                says Done and does nothing but put the keyboard away, because
                the captain asked for the words and then a press on the
                confirming control, and a return key that deleted the account
                would be a second door onto the most destructive act there is. */}
            {ask.typedName === null ? null : (
              <TextField
                label={ask.typedName.label}
                onChange={removal.type}
                onSubmit={dismissesTheKeyboard}
                returnKeyType="done"
                value={removal.typed}
              />
            )}
            {/* Above the controls and never under them, because the upper
                control is the retry the message offers. Two facts and no code:
                what I could not do, and what is still true. One card, because
                the one way this act stops in front of the gardener is with
                nothing written; a deletion that took the account and could not
                take the sign-in with it has already replaced this screen and
                says so on the one it lands on. */}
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
        </ScrollView>
      </ContentBlock>
    </View>
  );
}
