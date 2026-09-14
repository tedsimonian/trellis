import { EventSchemas, Inngest } from 'inngest';

interface EngineEvents {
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
