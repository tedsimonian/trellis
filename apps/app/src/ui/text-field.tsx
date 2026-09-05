import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { textStyle, useScheme, useThemed } from '../theme';

/**
 * The one free-text field this product has, and what it does while somebody is
 * using it.
 *
 * `component-inputs.html` names both places it appears -- "the name of a garden
 * space, and the name of a city if location is entered by hand" -- and draws
 * them identically: a 56dp field with a 2dp outline in `action.outline`,
 * `radius.md`, 16 of inset, and no floating label, because a label that moves is
 * unreadable in glare. The naming card is what added the rest, and it is
 * explicit that the field itself is that card's field "unchanged": what was
 * never drawn until then is the counter, the ring, and what the field looks like
 * when it is empty and when it is full.
 *
 * **The inset is the one figure of that card this file no longer follows**, on
 * the captain's playtest of 5 September 2026. See `field` below for the whole of
 * why, and `docs/design-requests/2026-09-05-a-field-that-reads-as-unboxed.md`
 * for the sentence the card states and the answer the system is being asked for.
 *
 * **The counter runs from the first character rather than near the end**, on the
 * card's own argument that "a counter that arrives late is a surprise". It is
 * the same fraction the setup step counter draws, in `labelSmall` in the muted
 * ink, right aligned.
 *
 * **A full field says so with the counter and with nothing else.** No line
 * appears, no colour changes and nothing is marked: the name is valid, so a
 * warning here would report a fault where there is none. The field simply takes
 * no more, through React Native's own `maxLength`, so the field stops rather
 * than the screen refusing what was typed.
 *
 * **The ring is an outline and the field's own boundary does not thicken.** A
 * heavier outline means selected in this system and focus is not selection: a
 * gardener on a hardware keyboard needs to see where they are, and a gardener
 * who tapped the field already has the caret. It is drawn here rather than
 * through `ui/pressable.tsx` because a field is not a `Pressable`, and it reads
 * the same three `focus.*` figures that component does, for the reason stated
 * there: an outline is not a border and keeps a scale of its own.
 *
 * Unlike a control's ring, this one draws on a tap as well. A text field takes
 * input focus in touch mode by definition, so there is no `:focus-visible` to
 * separate out and nothing here tries to invent one.
 */

/** How wide the counter's own line runs, which is the field's full width. */
const COUNTER_ALIGN = 'right' as const;

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // The counter under the field, right aligned, at the type floor. The same
    // step and the same ink the setup step counter takes.
    counter: {
      ...textStyle('labelSmall'),
      color: color('text.muted', scheme),
      marginTop: tokens.space['2xs'],
      textAlign: COUNTER_ALIGN,
    },
    // The field itself. 56dp so it matches the choice control it stands in place
    // of, and outlined at the same weight, because a field and a choice are both
    // the gardener answering.
    //
    // The inset is one step wider than the card's own. `component-inputs.html`
    // publishes 16, which is what this drew until 5 September 2026, and the
    // captain played it that day and read the words as standing hard against the
    // field's left edge. The measurement agrees with the card and with the
    // captain at once: 16 inside a 2dp boundary really is 15.5 clear of the
    // words above and below, so the words are centred down the field, and the
    // field is 329dp wide on the captain's own narrow panel, where 16 across a
    // box that wide reads as no inset at all. A boxed answer whose words start
    // 16dp inside its glass, four short of the 20dp gutter the unboxed prose
    // above it starts at, does not read as boxed. So the field takes the next
    // step of the space scale rather than a figure invented between two, and
    // the departure is staged in
    // `docs/design-requests/2026-09-05-a-field-that-reads-as-unboxed.md`.
    field: {
      ...textStyle('bodyLarge'),
      alignSelf: 'stretch',
      backgroundColor: color('bg.raised', scheme),
      borderColor: color('action.outline', scheme),
      borderRadius: tokens.radius.md,
      borderWidth: tokens.border.meaningful,
      color: color('text.primary', scheme),
      minHeight: tokens.touch.control,
      paddingHorizontal: tokens.space.lg,
    },
    // The ring, outside the field's own boundary rather than thickening it. The
    // halo first and the ink ring outside it, which is what keeps the ring
    // visible against a raised surface as well as against the canvas.
    focused: {
      boxShadow: [
        {
          blurRadius: 0,
          color: color('focus.halo', scheme),
          offsetX: 0,
          offsetY: 0,
          spreadDistance: tokens.focus.haloWidth,
        },
      ],
      outlineColor: color('focus.ring', scheme),
      outlineOffset: tokens.focus.ringOffset,
      outlineStyle: 'solid',
      outlineWidth: tokens.focus.ringWidth,
    },
    // The label above the field. `component-inputs.html` draws it in sentence
    // case, semibold, in the secondary ink, 8 above the field, and it had been
    // drawn at the `label` step, which is upper case by definition and whose
    // usage names dates, kickers and status words rather than a control.
    //
    // It then took `titleMedium` on the reading that that step's usage said
    // "control labels". Version 3.3.0 narrowed the sentence to "the primary and
    // choice controls' labels", and a field label is neither, so the broad
    // reading is gone. The card draws this label at 14 over the field's own 17,
    // and the scale has no 14, so it takes `titleSmall`: the nearest whole step
    // at the semibold weight the card draws, and the only one that keeps the
    // label under the words the gardener types.
    label: {
      ...textStyle('titleSmall'),
      color: color('text.secondary', scheme),
      marginBottom: tokens.space.xs,
    },
    // One line of that label marked out from the rest of it. The mark is ink and
    // never weight, which is the captain's decision of 24 August 2026 about the
    // figures table said about a sentence rather than about a row: the words
    // around it stay `text.secondary` and the line itself takes `text.primary`,
    // and `titleSmall` carries both, so the weight and the size are one
    // throughout. The line the marked words stand on is the other half of it and
    // is the half that does not vary by palette; see `removal/typed-label.ts`.
    marked: {
      color: color('text.primary', scheme),
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/**
 * A free-text field.
 *
 * @param props.label - What it is asking for, which is always its name for a
 *        screen reader and is drawn above it unless the screen has already
 *        asked the same question in its own heading.
 * @param props.labelled - Whether to draw the label as well as announce it.
 * @param props.labelLines - The label drawn one line per part, where one of them
 *        has to be marked out from the rest. The lines are the label and the
 *        label is what a screen reader is given, so a reader hears one sentence
 *        and the break is seen and never heard. Absent on every field that asks
 *        for something in its own words.
 * @param props.value - What has been typed.
 * @param props.onChange - What typing does.
 * @param props.onSubmit - What the keyboard's own go key does.
 * @param props.returnKeyType - What that key says, which is the act it runs.
 * @param props.cap - The longest answer the field takes, drawn as a counter
 *        under it. Absent where the answer has no length the product can hold it
 *        to, which is the town: a place name is somebody else's word.
 * @param props.counted - The counter's own words, given rather than built, so
 *        the sentence stays in the copy file the gates read.
 */
export function TextField({
  label,
  labelled = true,
  labelLines = null,
  value,
  onChange,
  onSubmit,
  returnKeyType = 'search',
  cap = null,
  counted = null,
}: {
  readonly label: string;
  readonly labelled?: boolean;
  // Structurally the shape `removal/typed-label.ts` returns, declared here
  // rather than imported, because a pure rule module may not reach a drawing.
  readonly labelLines?: readonly { readonly text: string; readonly marked: boolean }[] | null;
  readonly value: string;
  readonly onChange: (next: string) => void;
  readonly onSubmit: () => void;
  readonly returnKeyType?: 'search' | 'done';
  readonly cap?: number | null;
  readonly counted?: string | null;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const scheme = useScheme();
  const [focused, setFocused] = useState(false);
  return (
    <View>
      {/* One `Text` whichever way the label is drawn, so a screen reader walking
          the tree meets one label rather than a line of it at a time, and the
          break between the lines is a line break inside that one node. */}
      {labelled ? (
        <Text style={styles.label}>
          {labelLines === null
            ? label
            : labelLines.map((line, index) => (
                <Text key={line.text} style={line.marked ? styles.marked : null}>
                  {index === 0 ? '' : '\n'}
                  {line.text}
                </Text>
              ))}
        </Text>
      ) : null}
      <TextInput
        accessibilityLabel={label}
        autoCapitalize="words"
        autoCorrect={false}
        maxLength={cap ?? undefined}
        onBlur={() => {
          setFocused(false);
        }}
        onChangeText={onChange}
        onFocus={() => {
          setFocused(true);
        }}
        onSubmitEditing={onSubmit}
        placeholderTextColor={color('text.muted', scheme)}
        returnKeyType={returnKeyType}
        style={[styles.field, focused && styles.focused]}
        value={value}
      />
      {counted === null ? null : <Text style={styles.counter}>{counted}</Text>}
    </View>
  );
}
