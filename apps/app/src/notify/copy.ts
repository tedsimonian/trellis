import type { NotificationChannel } from '@trellis/domain';

import { NOT_WAIT_UNTIL_THE_MORNING } from '../you/copy';

/**
 * What the phone's own notification list calls each of the three channels.
 *
 * **This is the only per-kind control the product has, and it is deliberately
 * not in the app.** `scenario-notifications.html` gives the frost interrupt a
 * channel of its own for one stated reason: "so it can be kept while the digest
 * is muted". Android is where that is enforced, in the list of categories under
 * this app's own name, and the design system draws no in-app switch for it
 * because the phone already draws one. That delegation only works if the rows a
 * gardener finds there read as words. They were the raw identifiers until
 * 22 August 2026, so the choice on offer was between `digest.quiet`,
 * `digest.active` and `frost.interrupt`.
 *
 * Android draws the description under the name. iOS has no channels at all, so
 * nothing here reaches an iPhone; there the importance travels with each
 * message.
 *
 * The voice is the product's own, and the card's seven copy rules reach here as
 * much as they reach a message: nothing counts, nothing carries an exclamation
 * mark, and nothing hedges a frost. What each one says is what the channel
 * actually does, because a gardener is about to decide whether to switch it off
 * and a name that oversells itself is how the frost warning gets muted with the
 * rest.
 *
 * **The two digest channels are named as a pair on purpose.** They are one
 * message on two kinds of day, and a gardener reading the list has to be able to
 * see that at a glance: muting the quiet one is asking not to be told when there
 * is nothing to do, and muting the other is asking not to be told anything.
 */

/** What one channel is called, and what it says about itself. */
export interface ChannelCopy {
  /** The row's own name, which is what a gardener is looking for. */
  readonly name: string;
  /** The line under it, which says what the channel actually does. */
  readonly description: string;
}

/**
 * The three channels in words, in the order the design system lists them.
 *
 * A `Record` over the vocabulary, so a fourth channel cannot reach a phone
 * carrying its own identifier as its name.
 */
export const CHANNEL_COPY: Readonly<Record<NotificationChannel, ChannelCopy>> = {
  'digest.quiet': {
    name: 'Quiet morning messages',
    description:
      'The morning message on a day the garden needs nothing. It arrives without a sound.',
  },
  'digest.active': {
    name: 'Morning messages with a job',
    description: 'The morning message on a day there is something to do. It makes a sound.',
  },
  'frost.interrupt': {
    name: 'Frost warnings',
    // The second sentence is the promise the daily message screen already makes,
    // in the same words: a gardener who reads it in the app and then reads it
    // here is reading one claim rather than two that have to agree.
    description: `A frost is coming and a job about it is still open. ${NOT_WAIT_UNTIL_THE_MORNING}`,
  },
};
