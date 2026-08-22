import { describe, expect, it } from 'vitest';

import type { Notification } from './message.js';
import { pushPayload } from './push.js';

/**
 * The payload, which is where a decided message becomes a message on a wire.
 *
 * Every field here is read off the channel table in `@trellis/domain` rather
 * than chosen, because the phone creates its Android channels from that same
 * table: a quiet digest sent on a channel the phone made loud is a silent
 * warning nothing would report.
 */

const TOKEN = 'ExponentPushToken[a-real-looking-one]';

function message(overrides: Partial<Notification> = {}): Notification {
  return {
    channel: 'digest.active',
    title: 'Thin the radishes',
    body: 'Ten minutes when you have them.',
    taskIds: [],
    gardenSpaceId: 'space-1',
    ...overrides,
  };
}

describe('pushPayload', () => {
  it('names the channel, so Android reads the importance off the phone own', () => {
    expect(pushPayload(message(), TOKEN).channelId).toBe('digest.active');
  });

  it('carries the space it leads to, and never a task', () => {
    expect(pushPayload(message(), TOKEN).data).toEqual({
      channel: 'digest.active',
      garden_space_id: 'space-1',
    });
  });

  it('sends the quiet digest with no sound at all', () => {
    const payload = pushPayload(message({ channel: 'digest.quiet' }), TOKEN);
    expect(payload.sound).toBeNull();
    expect(payload.interruptionLevel).toBe('passive');
    expect(payload.priority).toBe('default');
  });

  it('sends the interrupt at the priority that wakes a handset', () => {
    const payload = pushPayload(message({ channel: 'frost.interrupt' }), TOKEN);
    expect(payload.priority).toBe('high');
    expect(payload.interruptionLevel).toBe('time-sensitive');
    expect(payload.sound).toBe('default');
  });

  it('sends no body at all rather than an empty one', () => {
    expect(pushPayload(message({ body: null }), TOKEN)).not.toHaveProperty('body');
  });
});
