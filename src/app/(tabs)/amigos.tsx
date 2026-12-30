import React from 'react';
import { FlatList, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PostCard } from '@/components/PostCard';
import { LoadingLogo, Logo, SkeletonPosts, mixColor } from '@/components/ui';
import { usePullRefresh } from '@/state/pullRefresh';
import { useVisiblePosts } from '@/state/useVisiblePosts';
import { useAppState } from '@/state/AppState';
import { spacing, useTheme } from '@/theme';

/** Amigos (27/12): posts de quem sigo/amigos proximos; vazio = so "Sem posts".
 * Pull-refresh sem spin: a logo ao lado do título muda de cor. */
export default function Amigos() {
  const { theme } = useTheme();
  const { state, loading, refresh } = useAppState();
  const vis=useVisiblePosts();
  const pullRefresh=usePullRefresh(()=>refresh());
  const posts = state.followingPosts.filter(p => p.author.id !== state.me?.id);
  return <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: theme.bg }}>
    <View style={{ height: 56, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: spacing.lg }}>
      <Text style={{ color: theme.text, fontSize: 20, fontWeight: '800' }}>Amigos</Text>
      {loading ? <LoadingLogo size={26} />
        : <Logo size={26} color={mixColor(theme.logo, theme.muted, pullRefresh.pull * 0.6)} />}
    </View>
    {loading && !posts.length ? <SkeletonPosts /> :
      <FlatList data={posts} keyExtractor={p => p.id}
        windowSize={5} initialNumToRender={6} maxToRenderPerBatch={6}
        onViewableItemsChanged={vis.onViewableItemsChanged} viewabilityConfig={vis.viewabilityConfig}
        renderItem={({ item }) => <PostCard post={item} feed previewActive={vis.visible.has(item.id)}/>}
        {...pullRefresh.listProps}
        scrollEventThrottle={16}
        onScroll={e=>pullRefresh.onScrollY(e.nativeEvent.contentOffset.y)}
        onScrollEndDrag={pullRefresh.onScrollEndDrag}
        ListEmptyComponent={<Text style={{ color: theme.muted, textAlign: 'center', marginTop: 64, fontSize: 15 }}>Sem posts</Text>}
        contentContainerStyle={{ paddingBottom: 168 }} />}
  </SafeAreaView>;
}
