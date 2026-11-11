import type { RefObject } from 'react';
import { ScrollView, StyleSheet, type StyleProp, type ViewStyle, View } from 'react-native';

import { BackBar, ScrollTitle, useTitleCollapse } from './app-bar';
import { ScrollRefContext, useScrollRefs } from './reveal-in-scroll';
import { ScrollEdge, useScrollEdges } from './scroll-edge';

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
  foot = null,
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
  readonly foot?: React.ReactNode;
  readonly children: React.ReactNode;
}): React.JSX.Element {
  const { collapsed, onScroll, onTitleLayout } = useTitleCollapse();
  const edges = useScrollEdges();
  const scrollRefs = useScrollRefs();
  return (
    <>
      <BackBar
        backLabel={backLabel}
        collapsed={collapsed}
        onBack={onBack}
        title={title}
        trailing={trailing}
      />
      <ScrollEdge shown={edges.above} />
      <ScrollView
        {...edges.scrollProps}
        ref={scrollRefs.scroll}
        innerViewRef={scrollRefs.content as RefObject<View>}
        contentContainerStyle={styles.content}
        {...(keyboardShouldPersistTaps === undefined ? {} : { keyboardShouldPersistTaps })}
        onScroll={(event) => {
          edges.scrollProps.onScroll(event);
          onScroll(event);
        }}
        {...(testID === undefined ? {} : { testID })}
      >
        <ScrollTitle meta={subtitle} onLayout={onTitleLayout} title={title} />
        <ScrollRefContext.Provider value={scrollRefs}>
          <View style={[styles.body, contentStyle]}>{children}</View>
        </ScrollRefContext.Provider>
      </ScrollView>
      {foot === null ? null : (
        <>
          <ScrollEdge shown={edges.below} />
          {foot}
        </>
      )}
    </>
  );
}
