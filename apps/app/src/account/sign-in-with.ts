import { signInWithApple } from './apple-auth';
import { signInWithGoogle } from './google-auth';
import type { IdTokenProvider, SignInOutcome } from './id-token-sign-in';

export type SignIn = (provider: IdTokenProvider) => Promise<SignInOutcome>;

export const signIn: SignIn = (provider) =>
  provider === 'apple' ? signInWithApple() : signInWithGoogle();
