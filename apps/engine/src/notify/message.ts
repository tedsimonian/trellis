import type { NotificationChannel } from '@trellis/domain';

/**
 * One notification, decided and worded, before anything has been sent.
 *
 * Every rule that decides whether a gardener is spoken to and what is said
 * produces one of these, and nothing that produces one talks to a database or
 * to a push service. That is what lets the whole of the notification budget,
 * the urgency gate, the channel choice and every sentence be held by ordinary
 * tests with no network and no handset.
 */
export interface Notification {
  /**
   * Which of the three channels it goes on.
   *
   * Not a loudness the sender chose. `NOTIFICATION_CHANNELS` in
   * `@trellis/domain` says what each one does on a phone, and the phone creates
   * the matching Android channel at first launch.
   */
  readonly channel: NotificationChannel;
  /** The fact, which is the half that survives on a watch. */
  readonly title: string;
  /** The reason, or null where the pair would not fit in one notification. */
  readonly body: string | null;
  /**
   * The tasks this message claims, exactly once each, for ever.
   *
   * Empty for a digest, which is capped by the day rather than by the task: a
   * job that is still the nearest thing tomorrow morning has to be named again,
   * and claiming it today would silence tomorrow's whole message. The interrupt
   * claims, because "exactly once per task per threshold" is about a threshold
   * being crossed and a frost is the only threshold this product has.
   */
  readonly taskIds: readonly string[];
  /**
   * Where tapping it lands.
   *
   * A space's task list, never an individual task, per plan section 2.4. Null
   * where the message is about the garden rather than about one bed, which is
   * every quiet day.
   */
  readonly gardenSpaceId: string | null;
}
