import type { NotificationChannel } from '@trellis/domain';

export interface Notification {
  readonly channel: NotificationChannel;
  readonly title: string;
  readonly body: string | null;
  readonly taskIds: readonly string[];
  readonly gardenSpaceId: string | null;
}
