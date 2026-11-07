import { engineDependencies } from '../dependencies.js';
import { inngest, pushSentEvent } from '../inngest.js';
import { tokensHashedTo } from '../notify/token-hash.js';
import { readPushTokens } from '../read/recipients.js';
import { forgetDeadTokens } from '../write/push-devices.js';

// Expo asks senders to wait about fifteen minutes before asking for receipts: https://docs.expo.dev/push-notifications/sending-notifications/
const RECEIPT_WAIT = '15m';

export const pushReceipts = inngest.createFunction(
  {
    id: 'push-receipts',
    name: 'Drop the tokens Expo reports as dead',
    triggers: [pushSentEvent],
  },
  async ({ event, step }) => {
    const { client, receipts } = engineDependencies();
    const { profile_id: profileId, tickets } = event.data;

    await step.sleep('wait-for-receipts', RECEIPT_WAIT);

    return step.run('read-receipts', async () => {
      const outcome = await receipts(tickets);
      const deadTokens =
        outcome.deadTokenHashes.length === 0
          ? []
          : tokensHashedTo(await readPushTokens(client, profileId), outcome.deadTokenHashes);
      await forgetDeadTokens(client, deadTokens);
      return {
        tickets: tickets.length,
        dead: deadTokens.length,
        failures: outcome.failures,
      };
    });
  },
);
