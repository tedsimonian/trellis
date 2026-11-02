import type { NotificationChannel } from '@trellis/domain';

// Android draws a channel's description under its name in the phone's own notification list.
export interface ChannelCopy {
  readonly name: string;
  readonly description: string;
}

export const CHANNEL_COPY: Readonly<Record<NotificationChannel, ChannelCopy>> = {
  'digest.quiet': {
    name: 'Daily message (quiet)',
    description: "Your daily message when there's nothing to do. No sound.",
  },
  'digest.active': {
    name: 'Daily message',
    description: "Your daily message when there's something to do. It makes a sound.",
  },
  'frost.interrupt': {
    name: 'Frost warnings',
    description: "Frost is coming and your plants aren't covered yet. This one makes a sound.",
  },
};
