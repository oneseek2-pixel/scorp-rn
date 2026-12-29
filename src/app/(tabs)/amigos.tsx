import React, { useState } from 'react';
import { FlatList, RefreshControl, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PostCard } from '@/components/PostCard';
import { LoadingLogo, SkeletonPosts } from '@/components/ui';
import { Notice } from '@/components/common';
import { useAppState } from '@/state/AppState';
import { spacing, useTheme } from '@/theme';

/** Amigos (27/12): posts de quem sigo/amigos proximos; vazio = so "Sem posts".
 * Pull-refresh sem spin: a logo ao lado do título muda de cor. */
export default function Amigos() {
  const { theme } = useTheme();
  const { state, loading, refresh } = useAppState();
  const [notice,setNotice]=useState<string|null>(null);
  const posts = state.followingPosts.filter(p => p.author.id !== state.me?.id);
  return <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: theme.bg }}>
    <View style={{ height: 56, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: spacing.lg }}>
      <Text style={{ color: theme.text, fontSize: 20, fontWeight: '800' }}>Amigos</Text>
      {loading ? <LoadingLogo size={24} /> : null}
    </View>
    <Notice text={notice} onClose={()=>setNotice(null)}/>
    {loading && !posts.length ? <SkeletonPosts /> :
      <FlatList data={posts} keyExtractor={p => p.id}
        windowSize={5} initialNumToRender={6} maxToRenderPerBatch={6}
        renderItem={({ item }) => <PostCard post={item} feed onActionError={setNotice}/>}
        refreshControl={<RefreshControl refreshing={false} onRefresh={refresh}
          tintColor="transparent" colors={['transparent']} progressBackgroundColor="transparent" />}
        ListEmptyComponent={<Text style={{ color: theme.muted, textAlign: 'center', marginTop: 64, fontSize: 15 }}>Sem posts</Text>}
        contentContainerStyle={{ paddingBottom: 168 }} />}
  </SafeAreaView>;
}
