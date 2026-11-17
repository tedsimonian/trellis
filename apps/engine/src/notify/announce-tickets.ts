import type { PushSender } from './push.js';
import { hashPushToken } from './token-hash.js';

export interface AnnouncedTicket {
  readonly id: string;
  readonly token_hash: string;
}

export interface TicketAnnouncement {
  readonly profile_id: string;
  readonly tickets: readonly AnnouncedTicket[];
}

type TicketAnnouncer = (announcement: TicketAnnouncement) => Promise<void>;

/**
 * Wraps a sender so it announces each sent ticket for a later receipt check. A failed announcement
 * is reported as a failure of the send and never thrown, because the message is already out and a
 * retried step would send it twice.
 */
export function announcingTickets(push: PushSender, announce: TicketAnnouncer): PushSender {
  return async (message, tokens, profileId) => {
    const pushed = await push(message, tokens, profileId);
    if (pushed.tickets.length === 0) return pushed;
    try {
      await announce({
        profile_id: profileId,
        tickets: pushed.tickets.map((ticket) => ({
          id: ticket.id,
          token_hash: hashPushToken(ticket.token),
        })),
      });
      return pushed;
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      return { ...pushed, failures: [...pushed.failures, `receipts not scheduled: ${reason}`] };
    }
  };
}
