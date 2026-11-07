import { ScrollView, StyleSheet, type StyleProp, type ViewStyle, View } from 'react-native';

import { BackBar, ScrollTitle, TITLE_SCROLL_MILLISECONDS, useTitleCollapse } from './app-bar';

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
  },
  body: {
    flexGrow: 1,
  },
});

export function TitledScroll({
  title,
  subtitle,
  backLabel,
  onBack,
  trailing,
  contentStyle,
  keyboardShouldPersistTaps,
  testID,
  children,
}: {
  readonly title: string;
  readonly subtitle?: string | null | undefined;
  readonly backLabel: string;
  readonly onBack: () => void;
  readonly trailing?: React.ReactNode;
  readonly contentStyle: StyleProp<ViewStyle>;
  readonly keyboardShouldPersistTaps?: 'handled';
  readonly testID?: string;
  readonly children: React.ReactNode;
}): React.JSX.Element {
  const { collapsed, onScroll, onTitleLayout } = useTitleCollapse();
  return (
    <>
      <BackBar
        backLabel={backLabel}
        collapsed={collapsed}
        onBack={onBack}
        title={title}
        trailing={trailing}
      />
      <ScrollView
        contentContainerStyle={styles.content}
        {...(keyboardShouldPersistTaps === undefined ? {} : { keyboardShouldPersistTaps })}
        onScroll={onScroll}
        scrollEventThrottle={TITLE_SCROLL_MILLISECONDS}
        {...(testID === undefined ? {} : { testID })}
      >
        <ScrollTitle meta={subtitle} onLayout={onTitleLayout} title={title} />
        <View style={[styles.body, contentStyle]}>{children}</View>
      </ScrollView>
    </>
  );
}
