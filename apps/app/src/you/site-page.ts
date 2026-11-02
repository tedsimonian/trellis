import { sitePageUrl, type SitePage } from '@trellis/domain';
import { Linking } from 'react-native';

import { ignoreFailure } from '../crash/log';
import { env } from '../device/env';

export function sitePagesAreReachable(): boolean {
  return env.EXPO_PUBLIC_ENGINE_URL !== undefined;
}

export function openSitePage(page: SitePage): void {
  const site = env.EXPO_PUBLIC_ENGINE_URL;
  if (site === undefined) return;
  Linking.openURL(sitePageUrl(site, page)).catch(ignoreFailure);
}
