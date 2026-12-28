import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Bell } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PostCard } from '@/components/PostCard';
import { SpaceSheet } from '@/components/SpaceSheet';
import {
  EXTRA_TABS, FeedPickerSheet, feedLabel, postInFeed,
  type ExtraTabId, type FeedCat,
} from '@/components/FeedPickerSheet';
import { Avatar, EmptyState, Logo, SkeletonPosts } from '@/components/ui';
import { useAppState } from '@/state/AppState';
import { reportFeedScroll, resetChrome } from '@/state/scrollChrome';
import { safePushAfterClose } from '@/state/nav';
import { spacing, useTheme } from '@/theme';

const EXTRA_KEY = 'scorp.extraTabs';

/**
 * Home igual ao site atual (SW v242, dono1837): topbar limpa de 58px,
 * avatar à esquerda, logo MAIOR (40px) no centro de verdade, sino à
 * direita — SEM abas de feed na topbar. Pressionar a logo abre o modal
 * "Seu feed" (Feed/Política/Notícias/Esportes + abas extras,
 * Adicionar abas, Voltar ao topo); a troca filtra o feed de verdade,
 * pela mesma classificação por texto do site. Um modal por vez.
 */
export default function Home() {
  const { theme } = useTheme();
  const { state, loading, error, fromCache, refresh } = useAppState();
  const [cat, setCat] = useState<FeedCat>('feed');
  const [picker, setPicker] = useState(false);
  const [extraTabs, setExtraTabs] = useState<ExtraTabId[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [spaceId, setSpaceId] = useState<string | null>(null);
  const listRef = useRef<FlatList>(null);

  useFocusEffect(React.useCallback(() => { resetChrome(); }, []));

  useEffect(() => {
    AsyncStorage.getItem(EXTRA_KEY).then(v => {
      try {
        const ids = JSON.parse(v ?? '[]');
        if (Array.isArray(ids)) {
          // migração do site: aba "videos" virou "curtos"
          const clean = [...new Set(ids.map((x: string) => x === 'videos' ? 'curtos' : x))]
            .filter((x): x is ExtraTabId => EXTRA_TABS.some(t => t.id === x));
          setExtraTabs(clean);
        }
      } catch {}
    }).catch(() => {});
  }, []);

  const toggleExtra = (id: ExtraTabId) => {
    const next = extraTabs.includes(id)
      ? extraTabs.filter(x => x !== id) : [...extraTabs, id];
    setExtraTabs(next);
    AsyncStorage.setItem(EXTRA_KEY, JSON.stringify(next)).catch(() => {});
    // tirou a aba que estava ativa: volta pro Feed, nunca fica preso
    if (id === cat && !next.includes(id)) setCat('feed');
  };

  const scrollTop = () => {
    resetChrome();
    listRef.current?.scrollToOffset({ offset: 0, animated: true });
  };

  const followIds = state.me ? (state.followEdges[state.me.id] ?? []) : [];
  const liveSpaces = state.spaces.filter(s => s.status === 'live' && !!s.hostId &&
    (s.hostId === state.me?.id || followIds.includes(s.hostId)));
  const posts = useMemo(() => {
    const base = cat === 'seguindo' ? state.followingPosts : state.posts;
    return base.filter(p => postInFeed(p, cat));
  }, [cat, state.posts, state.followingPosts]);

  const emptyTitle = cat === 'feed' ? 'Nada por aqui ainda'
    : cat === 'seguindo' ? 'Você ainda não segue ninguém por aqui'
    : `Nada de ${feedLabel(cat)} no feed agora`;
  const emptyBody = cat === 'feed' ? 'Quando houver posts, eles aparecem aqui.'
    : cat === 'seguindo' ? 'Posts de quem você segue aparecem aqui.'
    : 'Posts são classificados pelo texto; sem categoria, caem em Feed.';

  return <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: theme.bg }}>
    <View style={{ height: 58, flexDirection: 'row', alignItems: 'center',
      paddingHorizontal: spacing.md }}>
      <Avatar user={state.me} size={34} onPress={() => router.push('/menu' as any)} />
      {/* logo no centro de verdade, maior, sem espremer avatar/sino */}
      <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, top: 0,
        height: 58, alignItems: 'center', justifyContent: 'center' }}>
        <Pressable onPress={() => setPicker(true)} hitSlop={8}
          accessibilityRole="button" accessibilityLabel="Scorp · Escolher feed"
          style={({ pressed }) => ({ width: 64, height: 58, alignItems: 'center',
            justifyContent: 'center', transform: [{ scale: pressed ? 0.94 : 1 }] })}>
          <Logo size={40} />
        </Pressable>
      </View>
      <View style={{ flex: 1 }} />
      <Pressable onPress={() => router.push('/notificacoes' as any)} hitSlop={10}
        accessibilityRole="button" accessibilityLabel="Notificações"
        style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}>
        <Bell size={25} color={theme.text} />
      </Pressable>
    </View>
    {liveSpaces.length ? <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }}
      contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingVertical: 12, gap: 8 }}>
      {liveSpaces.slice(0, 5).map(s => {
        const host = state.users.find(u => u.id === s.hostId);
        return (
          <Pressable key={s.id} onPress={() => setSpaceId(s.id)}
            style={{ flexDirection: 'row', gap: 8, alignItems: 'center', backgroundColor: theme.surface,
              borderRadius: 999, paddingHorizontal: 12, height: 36, maxWidth: 260 }}>
            <Avatar user={host} size={24} />
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: '#E5484D' }} />
            <Text numberOfLines={1} style={{ color: theme.text, fontWeight: '700', fontSize: 13.5, flexShrink: 1 }}>{s.title}</Text>
            <Text style={{ color: theme.muted, fontSize: 12.5 }}>{s.participantIds.length} ouvindo</Text>
          </Pressable>);
      })}
    </ScrollView> : null}
    {notice ? <Pressable onPress={() => setNotice(null)} style={{ backgroundColor: theme.surface, padding: 12 }}>
      <Text style={{ color: theme.text, textAlign: 'center' }}>{notice}</Text></Pressable> : null}
    {fromCache ? <Text style={{ color: theme.faint, textAlign: 'center', padding: 8, fontSize: 12 }}>Mostrando a última leitura salva — a Scorp não respondeu agora.</Text> : null}
    {(loading || error) && posts.length === 0 ? <><SkeletonPosts />
      {error && !loading ? <Pressable onPress={() => refresh()} style={{ padding: 16 }}><Text style={{ color: theme.muted, textAlign: 'center', fontSize: 13 }}>Não foi possível atualizar agora. Toque para tentar de novo.</Text></Pressable> : null}</>
      : <FlatList ref={listRef} data={posts} keyExtractor={p => p.id} contentContainerStyle={{ paddingBottom: 110 }}
        windowSize={5} initialNumToRender={6} maxToRenderPerBatch={6} removeClippedSubviews
        scrollEventThrottle={16}
        onScroll={e => reportFeedScroll(e.nativeEvent.contentOffset.y)}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={() => refresh()} tintColor={theme.muted} />}
        renderItem={({ item }) => <PostCard post={item} onActionError={setNotice} feed />}
        ListEmptyComponent={<EmptyState title={emptyTitle} body={emptyBody} />} />}
    {picker ? <FeedPickerSheet visible active={cat} extraTabs={extraTabs}
      onClose={() => setPicker(false)}
      onPick={c => { setPicker(false); setCat(c); requestAnimationFrame(scrollTop); }}
      onToggleExtra={toggleExtra}
      onOpenRoute={route => { setPicker(false); safePushAfterClose(route); }}
      onTop={() => { setPicker(false); scrollTop(); }} /> : null}
    <SpaceSheet spaceId={spaceId} onClose={() => setSpaceId(null)} />
  </SafeAreaView>;
}
