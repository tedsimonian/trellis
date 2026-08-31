import type { Notice } from './notice';

/**
 * The design system's band, as hue and mark rather than as drawing.
 *
 * `scenario-add-space.html` settles the component and states the rule this
 * module exists for: "A band drawn as a coloured rectangle with no boundary and
 * no mark is not this component: it loses the one thing that tells two bands in
 * the same hue apart at arm's length in the sun, which is the mark."
 *
 * Most of the bands on the quiet strip share the resting hue, so the hue cannot
 * be the signal on its own. The glyph names what the band is about, which is the
 * same reading `component-status-line.html` uses: a cloud for weather nobody
 * could reach, a clock for work that is now at a different time, a leaf for a
 * garden that carried on without anybody, and the alert for a band that leaves
 * the resting hue because it is asking to be read.
 *
 * The rule the card states is that no two bands share both a hue and a mark, and
 * it is that pair rather than either half: the weather nobody has ever been able
 * to check takes the cloud offline takes and the hue staleness takes, and is
 * neither of them.
 *
 * The pair lives here, apart from the drawing, for the reason
 * `garden/mark-appearance.ts` gives: a table of three states can be proved
 * distinct and a component cannot, and the one thing worth asserting about this
 * band is that no two of its states render the same once the colour is taken off.
 */

/** The states of the quiet strip that are drawn as a band rather than as a ruled card. */
export type QuietNotice = Exclude<Notice, { kind: 'failed' } | { kind: 'refused' }>;

/**
 * Which of the status hues a band is drawn in.
 *
 * Two, and never a third until the system draws one. Resting is the hue for a
 * band that states something and asks for nothing; due is the hue for a band that
 * asks to be read, because a frost warning silently resting on an old forecast is
 * the worst failure in the product. The shared stylesheet also gives the band a
 * `cold` hue, which no surface in this app has needed yet, so it arrives with the
 * surface that needs it rather than being written on speculation.
 */
export type BandHue = 'due' | 'rest';

/**
 * Which glyph stands beside the words, named rather than drawn.
 *
 * A name rather than a component, so the whole vocabulary can be stated in a pure
 * module and the drawing half holds one table turning each name into a glyph.
 */
export type BandMark = 'alert' | 'clock' | 'cloud' | 'leaf' | 'question';

/** What a band is drawn as: the hue it takes, and the mark that identifies it. */
export interface BandAppearance {
  readonly hue: BandHue;
  readonly mark: BandMark;
}

/**
 * What each of the quiet strip's seven bands is drawn as.
 *
 * `scenario-add-space.html`'s own table, transcribed: the plan moved is rest and
 * a clock, offline is rest and a cloud, the stale forecast is due and the alert,
 * and the weather that has never been checked is due and the cloud. That last
 * one is the card's own pairing, published on 30 August 2026, and it is what the
 * no-two-bands-alike rule permits: it shares a hue with staleness and a mark with
 * being offline, and both halves with neither.
 *
 * The absence is `scenario-coming-back.html`'s own drawing, which is the leaf on
 * the resting hue in all three of its shapes, including the one naming a plant
 * that died. That card argues the hue outright: nothing on the band can be acted
 * on, the frost has been, and the diary has already recorded it, so the cold hue
 * would be a warning about weather that has passed and the late hue would tell a
 * gardener they are in trouble for having been away.
 */
/**
 * The band over a bed at rest, on the bed's own screen.
 *
 * The resting hue and the leaf, which is exactly what `garden-paused-space.html`
 * draws. It is stated here rather than beside the sentence because this file is
 * where the vocabulary is, and it is stated above the table because the offer to
 * rest a bed reads it: a band saying a bed is resting and a band asking whether
 * one should be are one drawing, and two entries would be two places for the
 * same pair to be wrong.
 *
 * The same pair `away` takes, and for the same reading in both cases: the band
 * states something about the garden that nobody is in trouble over, so a hue
 * that asks to be read would be the product raising its voice.
 */
export const RESTING_BAND: BandAppearance = { hue: 'rest', mark: 'leaf' };

export const BAND_APPEARANCE = {
  away: { hue: 'rest', mark: 'leaf' },
  // Asking to rest a bed and asking to pick one back up are one conversation
  // about one bed at rest, so they are one drawing. The mark names what a band
  // is about rather than what it does, which is why `question` stays unspent:
  // this band is about the garden, and the offer above it already asks a
  // question under the leaf.
  comingBack: RESTING_BAND,
  offer: RESTING_BAND,
  // The cloud, because the band is about weather, and the due hue, because it is
  // the reason nothing on the day is read off a forecast and so is asking to be
  // read. Staleness is the only other band in that hue and it carries the alert.
  neverKnown: { hue: 'due', mark: 'cloud' },
  offline: { hue: 'rest', mark: 'cloud' },
  replanned: { hue: 'rest', mark: 'clock' },
  stale: { hue: 'due', mark: 'alert' },
} as const satisfies Readonly<Record<QuietNotice['kind'], BandAppearance>>;

/**
 * The hue and the mark for one band of the quiet strip.
 *
 * @param notice - Whichever of the seven states the strip is saying.
 * @returns Its hue and its mark.
 */
export function bandAppearance(notice: QuietNotice): BandAppearance {
  return BAND_APPEARANCE[notice.kind];
}
