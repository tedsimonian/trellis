import { loadEnv, type TrellisEnv } from '@trellis/config';

import { loadEngineEnv, type EngineEnv } from './env.js';
import { createPushSender, type PushSender } from './notify/push.js';
import { createEngineClient, type EngineClient } from './supabase.js';

export interface EngineDependencies {
  readonly env: EngineEnv;
  readonly client: EngineClient;
  readonly push: PushSender;
  readonly settings: TrellisEnv;
}

export function engineDependencies(env: EngineEnv = loadEngineEnv()): EngineDependencies {
  return {
    env,
    client: createEngineClient(env),
    push: createPushSender(env.EXPO_ACCESS_TOKEN),
    settings: loadEnv(),
  };
}
