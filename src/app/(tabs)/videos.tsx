import React, { useMemo } from 'react';
import { FlatList, Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { Eye, Play } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Avatar, EmptyState, Logo, SkeletonPosts } from '@/components/ui';
import { useAppState } from '@/state/AppState';
import { safePush } from '@/state/nav';
import { spacing, useTheme } from '@/theme';
import type { ShortVideo } from '@/api/types';

/** Vídeos (ordem do Ítalo 01/01): NÃO é feed de posts. Texto pequeno
 * "Explorar vídeos" em cima e prateleiras HORIZONTAIS de vídeos
 * (cartão 16:9 com poster, título pequeno e visualizações), depois
 * grade. Tocar abre nos Curtos naquele vídeo. */
export default function Videos() {
  const { theme } = useTheme();
  const { state, loading } = useAppState();
  const w = useWindowDimensions().width;
  const videos = useMemo(() => (state.shorts ?? []).filter(s => !!s?.id && !!s.videoUrl), [state.shorts]);
  const emAlta = useMemo(() => [...videos].sort((a, b) => (b.views ?? 0) - (a.views ?? 0)).slice(0, 20), [videos]);
  const recentes = videos.slice(0, 20);
  const grade = videos.slice(0, 60);
  const cardW = Math.min(280, w * 0.72);

  const open = (v: ShortVideo) => safePush(`/shorts?postId=${encodeURIComponent(v.id)}`);
  const card = (v: ShortVideo, width: number) => (
    <Pressable key={v.id} onPress={() => open(v)} accessibilityRole="button"
      accessibilityLabel={v.caption || 'Vídeo'}
      style={({ pressed }) => ({ width, opacity: pressed ? 0.75 : 1 })}>
      <View style={{ width, height: width * 9 / 16, borderRadius: 16, overflow: 'hidden',
        backgroundColor: theme.surfaceMuted, alignItems: 'center', justifyContent: 'center' }}>
        {v.posterUrl ? <Image source={{ uri: v.posterUrl }} contentFit="cover"
          style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} /> : null}
        <View style={{ width: 44, height: 44, borderRadius: 999, backgroundColor: 'rgba(0,0,0,0.55)',
          alignItems: 'center', justifyContent: 'center' }}>
          <Play size={20} color="#fff" fill="#fff" />
        </View>
        {!!v.views ? <View style={{ position: 'absolute', left: 8, bottom: 8, flexDirection: 'row',
          alignItems: 'center', gap: 4, backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: 999,
          paddingHorizontal: 8, height: 22 }}>
          <Eye size={12} color="#fff" />
          <Text style={{ color: '#fff', fontSize: 11, fontWeight: '700' }}>{v.views}</Text>
        </View> : null}
      </View>
      <Text numberOfLines={2} style={{ color: theme.text, fontSize: 13.5, fontWeight: '600',
        lineHeight: 18, paddingTop: 8 }}>{v.caption || 'Vídeo'}</Text>
      {!v.categoryFeed && v.author?.username
        ? <Text numberOfLines={1} style={{ color: theme.muted, fontSize: 12, paddingTop: 2 }}>
            @{v.author.username}</Text> : null}
    </Pressable>
  );
  const shelf = (title: string, items: ShortVideo[]) => items.length ? (
    <View style={{ gap: 12 }}>
      <Text style={{ color: theme.text, fontSize: 15, fontWeight: '800', paddingHorizontal: spacing.lg }}>{title}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: spacing.lg, gap: 14 }}>
        {items.map(v => card(v, cardW))}
      </ScrollView>
    </View>
  ) : null;

  return <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: theme.bg }}>
    <View style={{ height: 58, flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.md }}>
      <Avatar user={state.me} size={32} onPress={() => safePush('/menu')} />
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, alignItems: 'center' }}>
        <Logo size={40} />
      </View>
    </View>
    {loading && !videos.length ? <SkeletonPosts />
    : !videos.length ? <EmptyState title="Nenhum vídeo ainda" body="Os vídeos aparecem aqui." />
    : <FlatList data={grade} keyExtractor={v => v.id} numColumns={2}
        columnWrapperStyle={{ gap: 14, paddingHorizontal: spacing.lg }}
        contentContainerStyle={{ paddingBottom: 168, gap: 20 }}
        ListHeaderComponent={<View style={{ gap: 26, paddingBottom: 6 }}>
          <Text style={{ color: theme.muted, fontSize: 13, fontWeight: '700',
            paddingHorizontal: spacing.lg }}>Explorar vídeos</Text>
          {shelf('Em alta', emAlta)}
          {shelf('Recentes', recentes)}
          <Text style={{ color: theme.text, fontSize: 15, fontWeight: '800',
            paddingHorizontal: spacing.lg }}>Todos os vídeos</Text>
        </View>}
        renderItem={({ item }) => card(item, (w - spacing.lg * 2 - 14) / 2)} />}
  </SafeAreaView>;
}
