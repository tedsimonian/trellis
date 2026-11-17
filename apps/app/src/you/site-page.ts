import { sitePageUrl, type SitePage } from '@trellis/domain';

import { env } from '../device/env';
import { openLink } from '../device/open-link';

export function sitePagesAreReachable(): boolean {
  return env.EXPO_PUBLIC_ENGINE_URL !== undefined;
}

export function openSitePage(page: SitePage): void {
  const site = env.EXPO_PUBLIC_ENGINE_URL;
  if (site === undefined) return;
  openLink(sitePageUrl(site, page));
}
