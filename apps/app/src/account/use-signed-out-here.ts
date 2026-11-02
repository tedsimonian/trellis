import { useEffect, useState } from 'react';

import { wasSignedOutHere } from './signed-out-here';

export function useSignedOutHere(): boolean | null {
  const [signedOutHere, setSignedOutHere] = useState<boolean | null>(null);
  useEffect(() => {
    void wasSignedOutHere().then(setSignedOutHere);
  }, []);
  return signedOutHere;
}
