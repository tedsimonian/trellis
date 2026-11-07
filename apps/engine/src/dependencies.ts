import { loadEnv, type TrellisEnv } from '@trellis/config';

import { loadEngineEnv, type EngineEnv } from './env.js';
import { inngest, pushSentEvent } from './inngest.js';
import { announcingTickets } from './notify/announce-tickets.js';
import { createPushSender, type PushSender } from './notify/push.js';
import { createReceiptReader, type ReceiptReader } from './notify/receipts.js';
import { createEngineClient, type EngineClient } from './supabase.js';

export interface EngineDependencies {
  readonly env: EngineEnv;
  readonly client: EngineClient;
  readonly push: PushSender;
  readonly receipts: ReceiptReader;
  readonly settings: TrellisEnv;
}

export function engineDependencies(env: EngineEnv = loadEngineEnv()): EngineDependencies {
  return {
    env,
    client: createEngineClient(env),
    push: announcingTickets(createPushSender(env.EXPO_ACCESS_TOKEN), async (announcement) => {
      await inngest.send(pushSentEvent.create(announcement));
    }),
    receipts: createReceiptReader(env.EXPO_ACCESS_TOKEN),
    settings: loadEnv(),
  };
}
