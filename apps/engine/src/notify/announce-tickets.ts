import type { PushSender, PushTicket } from './push.js';

type TicketAnnouncer = (tickets: readonly PushTicket[]) => Promise<void>;

// A failed announcement is reported as a failure of the send, because the message is already out and a retry would send it twice.
export function announcingTickets(push: PushSender, announce: TicketAnnouncer): PushSender {
  return async (message, tokens) => {
    const pushed = await push(message, tokens);
    if (pushed.tickets.length === 0) return pushed;
    try {
      await announce(pushed.tickets);
      return pushed;
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      return { ...pushed, failures: [...pushed.failures, `receipts not scheduled: ${reason}`] };
    }
  };
}
