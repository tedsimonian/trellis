import { useState } from 'react';

import type { SignInOutcome } from '../account/google-auth';
import { CONTINUE_WITH_GOOGLE, COULD_NOT_SIGN_YOU_IN, SIGNING_YOU_IN } from '../sign-in/copy';
import { FailureCard } from '../message/statements';
import { GoogleButton } from '../ui/google-button';

export function SignInButton({
  onSignIn,
}: {
  readonly onSignIn: () => Promise<SignInOutcome>;
}): React.JSX.Element {
  const [signingIn, setSigningIn] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const handleSignIn = async (): Promise<void> => {
    setSigningIn(true);
    try {
      const outcome = await onSignIn();
      setProblem(outcome.kind === 'failed' ? outcome.message : null);
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <>
      {problem === null ? null : (
        <FailureCard
          heading={COULD_NOT_SIGN_YOU_IN}
          onGone={() => {
            setProblem(null);
          }}
          sentence={problem}
        />
      )}
      {/* Google's branding rules govern the whole button rather than its mark alone, and following them is required for app verification. */}
      <GoogleButton
        label={CONTINUE_WITH_GOOGLE}
        onPress={() => {
          void handleSignIn();
        }}
        working={signingIn}
        workingLabel={SIGNING_YOU_IN}
      />
    </>
  );
}
