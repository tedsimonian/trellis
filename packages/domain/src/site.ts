export interface Operator {
  readonly name: string;
  readonly supportEmail: string;
}

export const OPERATOR_NOT_SET = 'not set';

export const OPERATOR: Operator = {
  name: 'Trellis Example Operator',
  supportEmail: 'support@example.com',
};

export const SITE_PAGES = {
  privacy: '/privacy',
  help: '/help',
  deleteAccount: '/delete-account',
  licences: '/licences',
} as const;

export type SitePage = keyof typeof SITE_PAGES;

const TRAILING_SLASHES = /\/+$/u;

export function sitePageUrl(site: string, page: SitePage): string {
  return `${site.replace(TRAILING_SLASHES, '')}${SITE_PAGES[page]}`;
}
