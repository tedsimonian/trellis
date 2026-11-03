const GOOGLE = 'Google';
const APPLE = 'Apple';

export function signInProviderName(provider: unknown): string {
  return provider === 'apple' ? APPLE : GOOGLE;
}
