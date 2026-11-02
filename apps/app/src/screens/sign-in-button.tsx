import { useState } from 'react';

import { useAppleSignInOffered } from '../account/apple-auth';
import type { IdTokenProvider } from '../account/id-token-sign-in';
import type { SignIn } from '../account/sign-in-with';
import { CONTINUE_WITH_GOOGLE, COULD_NOT_SIGN_YOU_IN, SIGNING_YOU_IN } from '../sign-in/copy';
import { FailureCard } from '../message/statements';
import { AppleButton } from '../ui/apple-button';
import { GoogleButton } from '../ui/google-button';

export function SignInButton({
  onSignIn,
  problem,
  onProblemGone,
}: {
  readonly onSignIn: SignIn;
  readonly problem: string | null;
  readonly onProblemGone: () => void;
}): React.JSX.Element {
  const [signingIn, setSigningIn] = useState(false);

  const offersApple = useAppleSignInOffered();

  const handleSignIn = async (provider: IdTokenProvider): Promise<void> => {
    setSigningIn(true);
    try {
      await onSignIn(provider);
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <>
      {problem === null ? null : (
        <FailureCard heading={COULD_NOT_SIGN_YOU_IN} onGone={onProblemGone} sentence={problem} />
      )}
      {offersApple ? (
        <AppleButton
          onPress={() => {
            void handleSignIn('apple');
          }}
          working={signingIn}
        />
      ) : null}
      {/* Google's branding rules govern the whole button rather than its mark alone, and following them is required for app verification. */}
      <GoogleButton
        label={CONTINUE_WITH_GOOGLE}
        onPress={() => {
          void handleSignIn('google');
        }}
        working={signingIn}
        workingLabel={SIGNING_YOU_IN}
      />
    </>
  );
}
