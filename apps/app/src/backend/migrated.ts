import type { SessionStore } from './contract';
import { ignoreFailure } from '../model/log';

export function migratedStorage(options: {
  readonly from: SessionStore;
  readonly to: SessionStore;
}): SessionStore {
  const { from, to } = options;

  const moves = new Map<string, Promise<void>>();

  async function move(key: string): Promise<void> {
    try {
      const carried = await from.getItem(key);
      if (carried === null) return;

      if ((await to.getItem(key)) === null) {
        await to.setItem(key, carried);
      }
      await from.removeItem(key);
    } catch {
      return;
    }
  }

  async function moved(key: string): Promise<void> {
    const already = moves.get(key);
    if (already !== undefined) {
      await already;
      return;
    }

    const running = move(key);
    moves.set(key, running);
    await running;
  }

  return {
    getItem: async (key) => {
      await moved(key);
      return await to.getItem(key);
    },
    setItem: async (key, value) => {
      await moved(key);
      await to.setItem(key, value);
    },
    removeItem: async (key) => {
      await moved(key);
      await to.removeItem(key);
      await from.removeItem(key).catch(ignoreFailure);
    },
  };
}
