import type { NotificationChannel } from '@trellis/domain';

import { NOT_WAIT_UNTIL_THE_MORNING } from '../you/copy';

// Android draws a channel's description under its name in the phone's own notification list.
export interface ChannelCopy {
  readonly name: string;
  readonly description: string;
}

export const CHANNEL_COPY: Readonly<Record<NotificationChannel, ChannelCopy>> = {
  'digest.quiet': {
    name: 'Quiet morning messages',
    description:
      'The morning message on a day the garden needs nothing. It arrives without a sound.',
  },
  'digest.active': {
    name: 'Morning messages with a job',
    description: 'The morning message on a day there is something to do. It makes a sound.',
  },
  'frost.interrupt': {
    name: 'Frost warnings',
    description: `A frost is coming and a job about it is still open. ${NOT_WAIT_UNTIL_THE_MORNING}`,
  },
};
