/**
 * What a row on the You screen says.
 *
 * `component-surfaces.html` states the rule the whole screen is built on: values,
 * not switches. Every row states its current answer in words, so a gardener can
 * read the screen and know what the app will do without opening anything.
 *
 * One helper, shared by every row, because each setting's answers are already a
 * closed vocabulary somewhere else: the enumeration catalogue for the two unit
 * settings, and `theme-choice` for the theme. A second list of words here could
 * disagree with either of them.
 */

/**
 * A vocabulary value as a settings row states it.
 *
 * The design system draws the measurements row as `Metric` and the theme row as
 * `System`, which in both cases is the vocabulary's own value with a capital
 * letter. The day a value needs a word that is not its own name, the design
 * system names it and this becomes a lookup.
 *
 * @param value - A value from a settings vocabulary.
 * @returns That value as the row states it.
 */
export function settingValueLabel(value: string): string {
  return `${value.slice(0, 1).toUpperCase()}${value.slice(1)}`;
}
