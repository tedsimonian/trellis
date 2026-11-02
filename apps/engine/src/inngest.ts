import { EventSchemas, Inngest } from 'inngest';

import type { TicketAnnouncement } from './notify/announce-tickets.js';

interface EngineEvents {
  'trellis/push.sent': {
    data: TicketAnnouncement;
  };
  'trellis/forecast.changed': {
    data: {
      garden_space_id: string;
    };
  };
}

export const inngest = new Inngest({
  id: 'trellis-engine',
  schemas: new EventSchemas().fromRecord<{ [Name in keyof EngineEvents]: EngineEvents[Name] }>(),
});
