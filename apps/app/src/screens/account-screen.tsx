import { tokens } from '@trellis/design-tokens';
import { StyleSheet, View } from 'react-native';

import { DELETE_ACCOUNT_LABEL, deleteAccountUnder } from '../removal/copy';
import { Callout } from '../ui/callout';
import { PickGroup, PickRow, type PickRowProps } from '../ui/pick-row';
import { PushedScreen } from '../ui/pushed-screen';
import { WayOut, type EndTheSession } from './way-out';
import {
  ACCOUNT_TITLE,
  ANSWERS_STILL_ON_THIS_PHONE,
  EMAIL,
  NO_EMAIL,
  SIGNED_IN_WITH,
} from '../you/copy';
import { BACK } from '../ui/copy';

const styles = StyleSheet.create({
  sections: {
    gap: tokens.space.lg,
  },
  signOut: {
    gap: tokens.space.sm,
    paddingHorizontal: tokens.space.md,
  },
});

export interface AccountScreenProps {
  readonly email: string | null;
  readonly signedInWith: string;
  readonly onSignOut: EndTheSession;
  readonly answersStillOnThisPhone: boolean;
  readonly onDeleteAccount: () => void;
  readonly onBack: () => void;
}

function accountRows(email: string | null, signedInWith: string): readonly PickRowProps[] {
  return [
    { label: EMAIL, value: email ?? NO_EMAIL },
    { label: SIGNED_IN_WITH, value: signedInWith },
  ];
}

export function AccountScreen({
  email,
  signedInWith,
  onSignOut,
  answersStillOnThisPhone,
  onDeleteAccount,
  onBack,
}: AccountScreenProps): React.JSX.Element {
  return (
    <PushedScreen backLabel={BACK} body="settings" onBack={onBack} title={ACCOUNT_TITLE}>
      <View style={styles.sections}>
        <PickGroup rows={accountRows(email, signedInWith)} />
        <View style={styles.signOut}>
          {answersStillOnThisPhone ? (
            <Callout hue="due" mark="alert" sentence={ANSWERS_STILL_ON_THIS_PHONE} />
          ) : null}
          <WayOut answersStillOnThisPhone={answersStillOnThisPhone} onSignOut={onSignOut} />
        </View>
        <PickRow
          caption={deleteAccountUnder(signedInWith)}
          danger
          label={DELETE_ACCOUNT_LABEL}
          onOpen={onDeleteAccount}
        />
      </View>
    </PushedScreen>
  );
}
