import { readClock } from '../clock.js';
import { engineDependencies } from '../dependencies.js';
import { forecastChangedEvent, inngest } from '../inngest.js';
import { runSpacePass } from '../pipeline/pass.js';

export const forecastChanged = inngest.createFunction(
  {
    id: 'forecast-changed',
    name: 'Revalidate one space against a moved forecast',
    triggers: [forecastChangedEvent],
  },
  async ({ event, step }) => {
    const at = await readClock(step);
    const { client, push, settings } = engineDependencies();
    const spaceId = event.data.garden_space_id;

    return step.run(`pass-${spaceId}`, async () => {
      const result = await runSpacePass({ client, push, settings, spaceId, at });
      if (result === null) return { spaceId, found: false };
      return {
        spaceId,
        found: true,
        released: result.released.length,
        cancelled: result.cancelled.length,
        interrupt: result.interrupt?.kind ?? null,
      };
    });
  },
);
