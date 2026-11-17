import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, View } from 'react-native';

import { DELETE_ACCOUNT_LABEL, deleteAccountUnder } from '../removal/copy';
import { useThemed } from '../ui/theme';
import { TitledScroll } from '../ui/titled-scroll';
import { Callout } from '../ui/callout';
import { ContentBlock } from '../ui/block';
import { PickGroup, PickRow, type PickRowProps } from '../ui/pick-row';
import { useFootPadding } from '../ui/screen-edges';
import { SETTINGS_LIST_INSET } from '../ui/settings-list-inset';
import { WayOut, type EndTheSession } from './way-out';
import {
  ACCOUNT_TITLE,
  ANSWERS_STILL_ON_THIS_PHONE,
  EMAIL,
  NO_EMAIL,
  SIGNED_IN_WITH,
} from '../you/copy';
import { BACK } from '../ui/copy';

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    signOut: {
      gap: tokens.space.sm,
      paddingHorizontal: tokens.space.md,
    },
    list: {
      gap: tokens.space.lg,
      paddingHorizontal: SETTINGS_LIST_INSET,
      paddingTop: tokens.space.xs,
    },
    block: {
      flex: 1,
    },
    page: {
      backgroundColor: color('bg.canvas', scheme),
      flex: 1,
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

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
  const styles = useThemed(THEMES);

  const footPadding = useFootPadding(tokens.space.md);

  return (
    <View style={styles.page}>
      <ContentBlock style={styles.block}>
        <TitledScroll
          backLabel={BACK}
          contentStyle={[styles.list, { paddingBottom: footPadding }]}
          onBack={onBack}
          title={ACCOUNT_TITLE}
        >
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
        </TitledScroll>
      </ContentBlock>
    </View>
  );
}
