import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Bell, Eye, Play } from 'lucide-react-native';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PostCard } from '@/components/PostCard';
import { SpaceSheet } from '@/components/SpaceSheet';
import { postInFeed, type FeedCat } from '@/components/FeedPickerSheet';
import { Avatar, EmptyState, LoadingLogo, Logo, SkeletonPosts, mixColor } from '@/components/ui';
import { usePullRefresh } from '@/state/pullRefresh';
import { useVisiblePosts } from '@/state/useVisiblePosts';
import { useAppState } from '@/state/AppState';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { chromeHidden, reportFeedScroll, resetChrome } from '@/state/scrollChrome';
import { safePush } from '@/state/nav';
import { spacing, useTheme } from '@/theme';
import { emptyInterests, interleaveFeed, isCategoryPost, loadInterests, type Interests } from '@/state/interests';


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
  const vis = useVisiblePosts();
  const winW = useWindowDimensions().width;
  // "Explorar mais vídeos" SÓ no feed (ordem 02/01): prateleira
  // horizontal com vídeos aleatórios; botão Vídeos abre Curtos direto.
  const [shelfSeed] = useState(() => Math.floor(Math.random() * 100000));
  const shelfVideos = useMemo(() => {
    const vids = (state.shorts ?? []).filter(v => !!v?.id && !!v.videoUrl);
    // aleatório por abertura do app, estável entre renders
    const keyed = vids.map((v, i) => ({ v, k: (shelfSeed * 2654435761 + i * 40503) % 100000 }));
    return keyed.sort((a, b) => a.k - b.k).slice(0, 12).map(x => x.v);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.shorts?.length, shelfSeed]);
  const [spaceId, setSpaceId] = useState<string | null>(null);
  const listRef = useRef<FlatList>(null);
  // Pull-refresh: logo fixa na topbar, sem descer/spin/deslocar —
  // só a cor muda de leve conforme o puxão (usePullRefresh).
  const pullRefresh = usePullRefresh(() => refresh());
  const topAnim = useAnimatedStyle(() => ({
    marginTop: -chromeHidden.value * 104, opacity: 1 - chromeHidden.value,
  }));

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


  const scrollTop = () => {
    resetChrome();
    listRef.current?.scrollToOffset({ offset: 0, animated: true });
  };

  const followIds = state.me ? (state.followEdges[state.me.id] ?? []) : [];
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
    ? [...new Map(posts.filter(p => !snapshotIds.includes(p.id))
        .map(p => [p.author?.id ?? p.id, p.author])).values()].slice(0, 3) : [];

  const emptyTitle = cat === 'feed' ? 'Nada por aqui ainda'
    : cat === 'seguindo' ? 'Você ainda não segue ninguém por aqui'
    : 'Nada por aqui ainda';
  const emptyBody = cat === 'feed' ? 'Quando houver posts, eles aparecem aqui.'
    : cat === 'seguindo' ? 'Posts de quem você segue aparecem aqui.'
    : 'Quando houver posts, eles aparecem aqui.';

  return <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: theme.bg }}>
    <Animated.View style={topAnim}>
    <View style={{ height: 58, flexDirection: 'row', alignItems: 'center',
      paddingHorizontal: spacing.md }}>
      <Avatar user={state.me} size={32} onPress={() => safePush('/menu')} />
      {/* logo no centro de verdade, maior, sem espremer avatar/sino */}
      <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, top: 0,
        height: 58, alignItems: 'center', justifyContent: 'center' }}>
        <Pressable onPress={scrollTop} hitSlop={8}
          accessibilityRole="button" accessibilityLabel="Scorp · Voltar ao topo"
          style={({ pressed }) => ({ width: 64, height: 58, alignItems: 'center',
            justifyContent: 'center', opacity: pressed ? 0.75 : 1 })}>
          {loading ? <LoadingLogo size={44} />
            : <Logo size={44} color={mixColor(theme.logo, theme.muted, pullRefresh.pull * 0.6)} />}
        </Pressable>
      </View>
      <View style={{ flex: 1 }} />
      <Pressable onPress={() => safePush('/notificacoes')} hitSlop={10}
        accessibilityRole="button" accessibilityLabel="Notificações"
        style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}>
        <Bell size={25} color={theme.text} />
      </Pressable>
    </View>
    {/* Abas roláveis do vídeo (B 1:10): Para você / Seguindo /
        Política / Notícias / Esportes + extras escolhidas, última
        cortada e "+" abre o seletor da logo. Tab Indicator: mesma linha/cor, largura inteira da aba, 1px. */}
    {/* Para você / Seguindo: um de cada lado, metade/metade igual ao site */}
    <View style={{ flexDirection: 'row', borderBottomWidth: 1,
      borderBottomColor: theme.border }}>
      {([['feed','Para você'],['seguindo','Seguindo']] as const).map(([id,label]) => {
        const on = cat === id;
        return <Pressable key={id} accessibilityRole="tab"
          accessibilityState={{ selected: on }} accessibilityLabel={label}
          onPress={() => { setCat(id); setSnapshotIds(null); setAtTop(true); requestAnimationFrame(scrollTop); }}
          style={({ pressed }) => ({ flex: 1, alignItems: 'center', paddingTop: 14,
            opacity: pressed ? 0.6 : 1 })}>
          <View style={{ alignItems: 'center', alignSelf: 'stretch' }}>
            <Text style={{ color: on ? theme.text : theme.muted,
              fontSize: 15, fontWeight: on ? '800' : '500' }}>{label}</Text>
            <View style={{ marginTop: 15, width: '100%', height: 1,
              backgroundColor: on ? theme.text : 'transparent' }} />
          </View>
        </Pressable>; })}
    </View>
    </Animated.View>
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
    {fromCache ? <Text style={{ color: theme.faint, textAlign: 'center', padding: 8, fontSize: 12 }}>Mostrando a última leitura salva — a Scorp não respondeu agora.</Text> : null}
    {(loading || error) && posts.length === 0 ? <><SkeletonPosts />
      {error && !loading ? <Pressable onPress={() => refresh()} style={{ padding: 16 }}><Text style={{ color: theme.muted, textAlign: 'center', fontSize: 13 }}>Não foi possível atualizar agora. Toque para tentar de novo.</Text></Pressable> : null}</>
      : <FlatList ref={listRef} data={shownPosts} keyExtractor={p => p.id} contentContainerStyle={{ paddingBottom: 168 }}
        windowSize={3} initialNumToRender={4} maxToRenderPerBatch={4} removeClippedSubviews updateCellsBatchingPeriod={50}
        scrollEventThrottle={16}
        {...pullRefresh.listProps}
        onScroll={e => { const y = e.nativeEvent.contentOffset.y;
          pullRefresh.onScrollY(y);
          reportFeedScroll(y); setAtTop(y < 80); }}
        onScrollEndDrag={pullRefresh.onScrollEndDrag}
        onViewableItemsChanged={vis.onViewableItemsChanged} viewabilityConfig={vis.viewabilityConfig}
        ListHeaderComponent={cat === 'feed' && shelfVideos.length ? <View style={{ gap: 10, paddingTop: 14, paddingBottom: 18 }}>
          <Text style={{ color: theme.muted, fontSize: 13, fontWeight: '700',
            paddingHorizontal: spacing.lg }}>Explorar mais vídeos</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: spacing.lg, gap: 12 }}>
            {shelfVideos.map(v => <Pressable key={v.id}
              onPress={() => safePush(`/shorts?postId=${encodeURIComponent(v.id)}`)}
              accessibilityRole="button" accessibilityLabel={v.caption || 'Vídeo'}
              style={({ pressed }) => ({ width: Math.min(240, winW * 0.62),
                opacity: pressed ? 0.75 : 1 })}>
              <View style={{ width: '100%', aspectRatio: 16 / 9, borderRadius: 14,
                overflow: 'hidden', backgroundColor: theme.surfaceMuted,
                alignItems: 'center', justifyContent: 'center' }}>
                {v.posterUrl ? <Image source={{ uri: v.posterUrl }} contentFit="cover"
                  style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} /> : null}
                <View style={{ width: 38, height: 38, borderRadius: 999,
                  backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center',
                  justifyContent: 'center' }}>
                  <Play size={17} color="#fff" fill="#fff" />
                </View>
                {!!v.views ? <View style={{ position: 'absolute', left: 8, bottom: 8,
                  flexDirection: 'row', alignItems: 'center', gap: 4,
                  backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: 999,
                  paddingHorizontal: 8, height: 22 }}>
                  <Eye size={12} color="#fff" />
                  <Text style={{ color: '#fff', fontSize: 11, fontWeight: '700' }}>{v.views}</Text>
                </View> : null}
              </View>
              <Text numberOfLines={2} style={{ color: theme.text, fontSize: 13,
                fontWeight: '600', lineHeight: 17, paddingTop: 7 }}>
                {v.caption || 'Vídeo'}</Text>
            </Pressable>)}
          </ScrollView>
        </View> : undefined}
        renderItem={({ item }) => <PostCard post={item} feed previewActive={vis.visible.has(item.id)} />}
        ListEmptyComponent={<EmptyState title={emptyTitle} body={emptyBody} />} />}
    {newCount > 0 && !atTop ? <View pointerEvents="box-none"
      style={{ position: 'absolute', top: 136, left: 0, right: 0, alignItems: 'center', zIndex: 20 }}>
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
    <SpaceSheet spaceId={spaceId} initialMode="full" onClose={() => setSpaceId(null)} />
  </SafeAreaView>;
}
