import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { ScrollView, StyleSheet, View } from 'react-native';

import { WEATHER_DATA, WEATHER_SOURCE, WEATHER_SOURCE_TERMS } from './attribution-copy';
import { VERSION, versionLine } from './build-copy';
import type { BuildIdentity } from '../device/build-identity';
import { DELETE_ACCOUNT_ROW } from '../removal/copy';
import { useThemed } from '../ui/theme';
import { BackBar } from '../ui/app-bar';
import { Band } from '../ui/band';
import { ContentBlock } from '../ui/block';
import { PickGroup, PickRow, type PickRowProps } from '../ui/pick-row';
import { useFootPadding } from '../ui/screen-edges';
import { SETTINGS_LIST_INSET } from '../ui/settings-list-inset';
import { WayOut, type EndTheSession } from './way-out';
import {
  ACCOUNT_TITLE,
  ANSWERS_STILL_ON_THIS_PHONE,
  APP,
  BACK_TO_YOU,
  EMAIL,
  NO_ADDRESS,
  SIGNED_IN_WITH,
} from '../you/copy';

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    foot: {
      gap: tokens.space.sm,
      paddingHorizontal: tokens.layout.screenGutter,
    },
    list: {
      gap: tokens.space.md,
      paddingBottom: tokens.space.md,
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
  readonly build: BuildIdentity;
  readonly email: string | null;
  readonly signedInWith: string;
  readonly onSignOut: EndTheSession;
  readonly answersStillOnThisPhone: boolean;
  readonly onDeleteAccount: () => void;
  readonly onBack: () => void;
}

function accountRows(email: string | null, signedInWith: string): readonly PickRowProps[] {
  return [
    { label: EMAIL, caption: email ?? NO_ADDRESS },
    { label: SIGNED_IN_WITH, value: signedInWith },
  ];
}

function appRows(build: BuildIdentity): readonly PickRowProps[] {
  return [
    { label: VERSION, value: versionLine(build.version) },
    { label: WEATHER_DATA, value: WEATHER_SOURCE, caption: WEATHER_SOURCE_TERMS },
  ];
}

export function AccountScreen({
  build,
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
        <BackBar backLabel={BACK_TO_YOU} onBack={onBack} title={ACCOUNT_TITLE} />
        <ScrollView contentContainerStyle={styles.list}>
          <PickGroup rows={accountRows(email, signedInWith)} />
          <PickGroup label={APP} rows={appRows(build)} />
          <PickRow
            caption={DELETE_ACCOUNT_ROW.under}
            label={DELETE_ACCOUNT_ROW.label}
            onOpen={onDeleteAccount}
          />
        </ScrollView>
        <View style={[styles.foot, { paddingBottom: footPadding }]}>
          {answersStillOnThisPhone ? (
            <Band hue="due" mark="alert" sentence={ANSWERS_STILL_ON_THIS_PHONE} />
          ) : null}
          <WayOut onSignOut={onSignOut} />
        </View>
      </ContentBlock>
    </View>
  );
}
