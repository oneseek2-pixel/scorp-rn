import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, ScrollView, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Bell, Gift, Plus } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PostCard } from '@/components/PostCard';
import { SpaceSheet } from '@/components/SpaceSheet';
import { spaceListenerCount } from '@/components/SpaceCard';
import {
  EXTRA_TABS, FeedPickerSheet, feedLabel, postInFeed,
  type ExtraTabId, type FeedCat,
} from '@/components/FeedPickerSheet';
import { Avatar, EmptyState, LoadingLogo, Logo, SkeletonPosts, mixColor } from '@/components/ui';
import { InviteModal } from '@/components/InviteModal';
import { usePullRefresh } from '@/state/pullRefresh';
import { useVisiblePosts } from '@/state/useVisiblePosts';
import { useAppState } from '@/state/AppState';
import { reportFeedScroll, resetChrome } from '@/state/scrollChrome';
import { safePush, safePushAfterClose } from '@/state/nav';
import { spacing, useTheme } from '@/theme';
import { emptyInterests, interleaveFeed, isCategoryPost, loadInterests, type Interests } from '@/state/interests';

const EXTRA_KEY = 'scorp.extraTabs';

/**
 * Home igual ao site atual (SW v242, dono1837): topbar limpa de 58px,
 * avatar à esquerda, logo MAIOR (40px) no centro de verdade, sino à
 * direita — SEM abas de feed na topbar. Carregando/pull-refresh: sem
 * spin, a logo do topo só muda de cor. Pressionar a logo abre o modal
 * "Seu feed" (Feed/Política/Notícias/Esportes + abas extras,
 * Adicionar abas, Voltar ao topo); a troca filtra o feed de verdade,
 * pela mesma classificação por texto do site. Um modal por vez.
 */
export default function Home() {
  const { theme, receiveCategoryContent, receiveCategoryContentSet, setReceiveCategoryContent } = useTheme();
  const { state, loading, error, fromCache, refresh } = useAppState();
  const [cat, setCat] = useState<FeedCat>('feed');
  const [picker, setPicker] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [extraTabs, setExtraTabs] = useState<ExtraTabId[]>([]);
  const vis = useVisiblePosts();
  const [spaceId, setSpaceId] = useState<string | null>(null);
  const listRef = useRef<FlatList>(null);
  // Pull-refresh: logo fixa na topbar, sem descer/spin/deslocar —
  // só a cor muda de leve conforme o puxão (usePullRefresh).
  const pullRefresh = usePullRefresh(() => refresh());

  const [interests, setInterests] = useState<Interests>(emptyInterests());
  useFocusEffect(React.useCallback(() => {
    resetChrome();
    // interesses locais relidos ao voltar (curtir/abrir treina o feed)
    loadInterests().then(setInterests).catch(() => {});
  }, []));
  // Preferencia vinda do servidor (outro aparelho/cadastro) so vale
  // se este aparelho ainda nao fez a escolha; local manda depois.
  const serverReceive = state.userPreferences?.receiveCategoryContent
    ?? state.me?.receiveCategoryContent;
  useEffect(() => {
    if (!receiveCategoryContentSet && typeof serverReceive === 'boolean')
      setReceiveCategoryContent(serverReceive);
  }, [receiveCategoryContentSet, serverReceive, setReceiveCategoryContent]);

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
  const liveStudio = state.liveStudio ?? {};
  const posts = useMemo(() => {
    const base = cat === 'seguindo' ? state.followingPosts : state.posts;
    const prova=/^(prova\d|prova_|provaapk|qa\d|qa_|testeapp|teste\d|teste_)/i;
    const visible = base.filter(p => postInFeed(p, cat) &&
      // Seguindo e so quem a pessoa segue: categoria nunca entra.
      // Categorias desativadas: categoryFeed some do feed inteiro.
      (!isCategoryPost(p) || (cat !== 'seguindo' && receiveCategoryContent)) &&
      (p.author?.id===state.me?.id || isCategoryPost(p) ||
        !prova.test((p.author?.username??'').replace(/^@/,''))));
    // Algoritmo local: categoria ordenada por interesse e intercalada
    // no maximo 1 a cada 3 posts reais (aba Seguindo fica cronologica).
    return cat === 'seguindo' ? visible : interleaveFeed(visible, interests, { loggedOut: !state.me, meId: state.me?.id ?? '' });
  }, [cat, state.posts, state.followingPosts, state.me?.id, receiveCategoryContent, interests]);

  // "Mostrar N posts": post novo que chega com o feed rolado nao empurra
  // a leitura nem recarrega a lista — fica atras da pill ate tocar.
  // No topo, entra direto. Objetos exibidos sao sempre os frescos do
  // servidor (like/contador atualizam), so a lista de ids congela.
  const [snapshotIds, setSnapshotIds] = useState<string[] | null>(null);
  const [atTop, setAtTop] = useState(true);
  const newCount = snapshotIds && snapshotIds.length
    ? posts.filter(p => !snapshotIds.includes(p.id)).length : 0;
  const shownPosts = snapshotIds && snapshotIds.length
    ? posts.filter(p => snapshotIds.includes(p.id)) : posts;
  // Ajuste durante o render (padrao React): primeira carga e chegada
  // no topo atualizam o snapshot sem efeito nem render extra visivel.
  if (posts.length && (!snapshotIds || !snapshotIds.length || (atTop && newCount > 0))) {
    setSnapshotIds(posts.map(p => p.id));
  }
  const showNew = () => { setSnapshotIds(posts.map(p => p.id)); scrollTop(); };
  const newAuthors = snapshotIds && snapshotIds.length
    ? [...new Map(posts.filter(p => !snapshotIds.includes(p.id) && !isCategoryPost(p))
        .map(p => [p.author?.id ?? p.id, p.author])).values()].slice(0, 3) : [];

  const emptyTitle = cat === 'feed' ? 'Nada por aqui ainda'
    : cat === 'seguindo' ? 'Você ainda não segue ninguém por aqui'
    : `Nada de ${feedLabel(cat)} no feed agora`;
  const emptyBody = cat === 'feed' ? 'Quando houver posts, eles aparecem aqui.'
    : cat === 'seguindo' ? 'Posts de quem você segue aparecem aqui.'
    : 'Posts são classificados pelo texto; sem categoria, caem em Feed.';

  return <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: theme.bg }}>
    <View style={{ height: 58, flexDirection: 'row', alignItems: 'center',
      paddingHorizontal: spacing.md }}>
      <Avatar user={state.me} size={32} onPress={() => safePush('/menu')} />
      {/* logo no centro de verdade, maior, sem espremer avatar/sino */}
      <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, top: 0,
        height: 58, alignItems: 'center', justifyContent: 'center' }}>
        <Pressable onPress={() => setPicker(true)} hitSlop={8}
          accessibilityRole="button" accessibilityLabel="Scorp · Escolher feed"
          style={({ pressed }) => ({ width: 64, height: 58, alignItems: 'center',
            justifyContent: 'center', opacity: pressed ? 0.75 : 1 })}>
          {loading ? <LoadingLogo size={44} />
            : <Logo size={44} color={mixColor(theme.logo, theme.muted, pullRefresh.pull * 0.6)} />}
        </Pressable>
      </View>
      <View style={{ flex: 1 }} />
      {/* Convidar no lugar do selo (dono 29/12): ganhar Premium de
          graça com código mútuo de 6 dígitos; abre o modal pontilhado. */}
      <Pressable onPress={() => setInviteOpen(true)} hitSlop={6}
        accessibilityRole="button" accessibilityLabel="Convidar e ganhar Premium de graça"
        style={({ pressed }) => ({ height: 32, paddingHorizontal: 13, borderRadius: 999,
          backgroundColor: theme.publish, flexDirection: 'row', gap: 6,
          alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.75 : 1 })}>
        <Gift size={16} color={theme.publishText} />
        <Text style={{ color: theme.publishText, fontWeight: '800', fontSize: 14 }}>Convidar</Text>
      </Pressable>
      <Pressable onPress={() => safePush('/notificacoes')} hitSlop={10}
        accessibilityRole="button" accessibilityLabel="Notificações"
        style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}>
        <Bell size={25} color={theme.text} />
      </Pressable>
    </View>
    {/* Abas roláveis do vídeo (B 1:10): Para você / Seguindo /
        Política / Notícias / Esportes + extras escolhidas, última
        cortada e "+" abre o seletor da logo. Tab Indicator: mesma linha/cor, largura inteira da aba, 1px. */}
    <ScrollView horizontal showsHorizontalScrollIndicator={false}
      style={{ flexGrow: 0, borderBottomWidth: 1, borderBottomColor: theme.border }}
      contentContainerStyle={{ paddingHorizontal: 8 }}>
      {([['feed','Para você'],['seguindo','Seguindo'],['politica','Política'],
         ['noticias','Notícias'],['esportes','Esportes']] as const).map(([id,label]) => {
        const on = cat === id;
        return <Pressable key={id} accessibilityRole="tab"
          accessibilityState={{ selected: on }} accessibilityLabel={label}
          onPress={() => { setCat(id); setSnapshotIds(null); setAtTop(true); requestAnimationFrame(scrollTop); }}
          style={({ pressed }) => ({ alignItems: 'center', paddingTop: 14, paddingHorizontal: 16,
            opacity: pressed ? 0.6 : 1 })}>
          <View style={{ alignItems: 'center', alignSelf: 'stretch' }}>
            <Text style={{ color: on ? theme.text : theme.muted,
              fontSize: 15, fontWeight: on ? '800' : '500' }}>{label}</Text>
            <View style={{ marginTop: 15, width: '100%', height: 1,
              backgroundColor: on ? theme.text : 'transparent' }} />
          </View>
        </Pressable>; })}
      {EXTRA_TABS.filter(t => extraTabs.includes(t.id) && t.route).map(t => (
        <Pressable key={t.id} accessibilityRole="tab" accessibilityLabel={t.label}
          onPress={() => safePush(t.route!)}
          style={({ pressed }) => ({ alignItems: 'center', paddingTop: 14, paddingHorizontal: 16,
            opacity: pressed ? 0.6 : 1 })}>
          <View style={{ alignItems: 'center' }}>
            <Text style={{ color: theme.muted, fontSize: 15, fontWeight: '500' }}>{t.label}</Text>
            <View style={{ marginTop: 15, width: '100%', height: 1,
              backgroundColor: 'transparent' }} />
          </View>
        </Pressable>))}
      <Pressable accessibilityRole="button" accessibilityLabel="Adicionar abas"
        onPress={() => setPicker(true)}
        style={({ pressed }) => ({ alignItems: 'center', justifyContent: 'center',
          paddingHorizontal: 14, opacity: pressed ? 0.6 : 1 })}>
        <Plus size={20} color={theme.muted} />
      </Pressable>
    </ScrollView>
    {liveStudio.isLive ? <Pressable onPress={() => safePush('/ao-vivo')}
        accessibilityRole="button" accessibilityLabel="Abrir live"
        style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginHorizontal: spacing.lg,
          marginTop: 8, backgroundColor: '#1E2024', borderRadius: 18,
          paddingHorizontal: 16, paddingVertical: 14 }}>
        <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: '#E5484D' }} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={{ color: '#E5484D', fontWeight: '800', fontSize: 12.5 }}>AO VIVO AGORA</Text>
          <Text numberOfLines={1} style={{ color: '#FFFFFF', fontWeight: '600', fontSize: 15 }}>
            {liveStudio.title || 'Live na Scorp'}</Text>
        </View>
        <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 13.5 }}>Entrar</Text>
      </Pressable> : null}
    {liveSpaces.slice(0, 3).map(s => {
        const host = state.users.find(u => u.id === s.hostId);
        return (
          <Pressable key={s.id} onPress={() => setSpaceId(s.id)}
            accessibilityRole="button"
            accessibilityLabel={`${host?.username ? `@${host.username}` : 'Alguém'} está ao vivo: ${s.title}`}
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12,
              marginHorizontal: spacing.lg, marginTop: 8, backgroundColor: '#E5484D',
              borderRadius: 18, paddingHorizontal: 16, paddingVertical: 13, opacity: pressed ? 0.85 : 1 })}>
            <Avatar user={host} size={36} />
            <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
              <Text numberOfLines={1} style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 14.5 }}>
                {host?.username ? `@${host.username} está ao vivo` : 'Space ao vivo'}</Text>
              <Text numberOfLines={1} style={{ color: 'rgba(255,255,255,0.85)', fontSize: 13.5 }}>{s.title}</Text>
            </View>
            <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 13 }}>
              {spaceListenerCount(s)} ouvindo</Text>
          </Pressable>);
      })}
    {fromCache ? <Text style={{ color: theme.faint, textAlign: 'center', padding: 8, fontSize: 12 }}>Mostrando a última leitura salva — a Scorp não respondeu agora.</Text> : null}
    {(loading || error) && posts.length === 0 ? <><SkeletonPosts />
      {error && !loading ? <Pressable onPress={() => refresh()} style={{ padding: 16 }}><Text style={{ color: theme.muted, textAlign: 'center', fontSize: 13 }}>Não foi possível atualizar agora. Toque para tentar de novo.</Text></Pressable> : null}</>
      : <FlatList ref={listRef} data={shownPosts} keyExtractor={p => p.id} contentContainerStyle={{ paddingBottom: 168 }}
        windowSize={5} initialNumToRender={6} maxToRenderPerBatch={6}
        scrollEventThrottle={16}
        {...pullRefresh.listProps}
        onScroll={e => { const y = e.nativeEvent.contentOffset.y;
          pullRefresh.onScrollY(y);
          reportFeedScroll(y); setAtTop(y < 80); }}
        onScrollEndDrag={pullRefresh.onScrollEndDrag}
        onViewableItemsChanged={vis.onViewableItemsChanged} viewabilityConfig={vis.viewabilityConfig}
        renderItem={({ item }) => <PostCard post={item} feed previewActive={vis.visible.has(item.id)} />}
        ListEmptyComponent={<EmptyState title={emptyTitle} body={emptyBody} />} />}
    {newCount > 0 && !atTop ? <View pointerEvents="box-none"
      style={{ position: 'absolute', top: 118, left: 0, right: 0, alignItems: 'center', zIndex: 20 }}>
      <Pressable onPress={showNew} accessibilityRole="button"
        accessibilityLabel={`Mostrar ${newCount} ${newCount === 1 ? 'post novo' : 'posts novos'}`}
        style={({ pressed }) => ({ backgroundColor: theme.dark ? 'rgba(30,32,36,0.92)' : 'rgba(15,20,25,0.92)',
          borderRadius: 999, height: 32, paddingHorizontal: 12,
          flexDirection: 'row', alignItems: 'center', gap: 8,
          opacity: pressed ? 0.8 : 1,
          elevation: 6, shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 8,
          shadowOffset: { width: 0, height: 3 } })}>
        {newAuthors.length ? <View style={{ flexDirection: 'row' }}>
          {newAuthors.map((u, i) => <View key={u?.id ?? i}
            style={{ marginLeft: i ? -7 : 0, borderWidth: 1.5,
              borderColor: theme.dark ? '#1E2024' : '#0F1419', borderRadius: 999 }}>
            <Avatar user={u ?? null} size={20} /></View>)}
        </View> : null}
        <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 13 }}>
          Mostrar {newCount} {newCount === 1 ? 'post' : 'posts'}</Text>
      </Pressable>
    </View> : null}
    <FeedPickerSheet visible={picker} active={cat} extraTabs={extraTabs}
      onClose={() => setPicker(false)}
      onPick={c => { setPicker(false); setCat(c); setSnapshotIds(null); setAtTop(true); requestAnimationFrame(scrollTop); }}
      onToggleExtra={toggleExtra}
      onOpenRoute={route => { setPicker(false); safePushAfterClose(route); }}
      onTop={() => { setPicker(false); scrollTop(); }} />
    <SpaceSheet spaceId={spaceId} initialMode="full" onClose={() => setSpaceId(null)} />
    <InviteModal visible={inviteOpen} onClose={() => setInviteOpen(false)} />
  </SafeAreaView>;
}
