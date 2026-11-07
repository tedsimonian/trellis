import { Inngest, eventType, staticSchema } from 'inngest';

import type { TicketAnnouncement } from './notify/announce-tickets.js';

export const pushSentEvent = eventType('trellis/push.sent', {
  schema: staticSchema<{ [Key in keyof TicketAnnouncement]: TicketAnnouncement[Key] }>(),
});

export const forecastChangedEvent = eventType('trellis/forecast.changed', {
  schema: staticSchema<{ garden_space_id: string }>(),
});

export const inngest = new Inngest({ id: 'trellis-engine', checkpointing: false });
