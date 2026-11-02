import { engineDependencies } from '../dependencies.js';
import { inngest } from '../inngest.js';
import { forgetDeadTokens } from '../write/push-devices.js';

// Expo asks senders to wait about fifteen minutes before asking for receipts: https://docs.expo.dev/push-notifications/sending-notifications/
const RECEIPT_WAIT = '15m';

export const pushReceipts = inngest.createFunction(
  { id: 'push-receipts', name: 'Drop the tokens Expo reports as dead' },
  { event: 'trellis/push.sent' },
  async ({ event, step }) => {
    const { client, receipts } = engineDependencies();
    const { tickets } = event.data;

    await step.sleep('wait-for-receipts', RECEIPT_WAIT);

    return step.run('read-receipts', async () => {
      const outcome = await receipts(tickets);
      await forgetDeadTokens(client, outcome.deadTokens);
      return {
        tickets: tickets.length,
        dead: outcome.deadTokens.length,
        failures: outcome.failures,
      };
    });
  },
);
