import React, { useCallback, useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Image } from 'expo-image';
import { Search, Settings, X } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { clearRecentSearches, fetchAds, isEmptyPost, isTestAccount, saveRecentSearch, toggleFollow, type ScorpAd } from '@/api/client';
import { AdCard, HOUSE_AD } from '@/components/AdCard';
import { PostCard } from '@/components/PostCard';
import { Avatar, ConfirmSheet, Seals, SkeletonPosts } from '@/components/ui';
import { useAppState } from '@/state/AppState';
import { radius, spacing, useTheme } from '@/theme';
import { safePush } from '@/state/nav';
import { useVisiblePosts } from '@/state/useVisiblePosts';
import { showToast } from '@/components/Toast';
import { clearSearchInterests, recordSearchInterest } from '@/state/interests';

/**
 * Pesquisa/Explorar IGUAL AO SITE (ordem do Ítalo 02/01 — tirar o
 * antigo): abas Explorar · Assuntos · No mundo. Tocar na busca abre
 * só Recentes + Pesquisas possíveis (perfis/assuntos afinando ao
 * digitar); buscar mostra contas e posts. Assuntos = só assuntos em
 * alta. Anúncio logo abaixo das abas, acima dos assuntos (Premium
 * sem anúncio). No mundo = banner + bandeiras + posts do país, sem
 * números. Sem categorias velhas, sem busca avançada, sem Curtos aqui.
 */
const ABAS = [['explorar', 'Explorar'], ['assuntos', 'Assuntos'], ['mundo', 'No mundo']] as const;
type Aba = typeof ABAS[number][0];
const PAISES = [['brasil', '🇧🇷 Brasil'], ['china', '🇨🇳 China'], ['russia', '🇷🇺 Rússia'],
  ['argentina', '🇦🇷 Argentina'], ['mexico', '🇲🇽 México'], ['colombia', '🇨🇴 Colômbia'],
  ['chile', '🇨🇱 Chile'], ['peru', '🇵🇪 Peru'], ['uruguai', '🇺🇾 Uruguai'],
  ['paraguai', '🇵🇾 Paraguai']] as const;
const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

export default function Buscar() {
  const { theme } = useTheme();
  const { state, loading, error, refresh } = useAppState();
  const [aba, setAba] = useState<Aba>('explorar');
  const [q, setQ] = useState('');
  const [buscando, setBuscando] = useState(false); // pagina de pesquisa (recentes/possiveis)
  const [submitted, setSubmitted] = useState('');
  const [pais, setPais] = useState<string>('brasil');
  const [followOverride, setFollowOverride] = useState<Record<string, boolean>>({});
  const [unfollow, setUnfollow] = useState<{ id: string; username: string } | null>(null);
  const [ad, setAd] = useState<ScorpAd>(HOUSE_AD);
  const vis = useVisiblePosts();
  useFocusEffect(useCallback(() => {
    let alive = true;
    fetchAds('search').then(r => { if (alive && r.ads.length) setAd(r.ads[0]); }).catch(() => {});
    return () => { alive = false; };
  }, []));

  const bare = norm(q.trim()).replace(/^[@#]/, '');
  const subBare = norm(submitted.trim()).replace(/^[@#]/, '');

  const trendCounts = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of state.allPosts) if (!isTestAccount(p.author))
      for (const tag of p.text.matchAll(/#[\p{L}0-9_]+/gu))
        m.set(tag[0], (m.get(tag[0]) ?? 0) + 1);
    return m;
  }, [state.allPosts]);
  const assuntos = useMemo(() => {
    const all = new Map<string, number>(trendCounts);
    for (const tr of state.trends) if (!all.has(tr)) all.set(tr, 0);
    return [...all.entries()].sort((a, b) => b[1] - a[1]).slice(0, 20);
  }, [trendCounts, state.trends]);

  const perfisPossiveis = useMemo(() => state.users
    .filter(u => u.id !== state.me?.id && !isTestAccount(u)
      && (!bare || norm(u.name).includes(bare) || norm(u.username).includes(bare)))
    .slice(0, bare ? 8 : 5), [state.users, state.me?.id, bare]);
  const assuntosPossiveis = useMemo(() => assuntos
    .filter(([tag]) => !bare || norm(tag.replace(/^#/, '')).includes(bare))
    .slice(0, bare ? 8 : 5), [assuntos, bare]);

  const explorarPosts = useMemo(() => [...state.allPosts]
    .filter(p => !p.replyToId && !p.shortsOnly && !isEmptyPost(p)
      && (p.author.id === state.me?.id || !isTestAccount(p.author)))
    .sort((a, b) => (b.likes + b.comments + b.reposts) - (a.likes + a.comments + a.reposts))
    .slice(0, 60), [state.allPosts, state.me?.id]);

  const mundoPosts = useMemo(() => state.allPosts.filter(p => !p.replyToId && !p.shortsOnly
    && ((p.category ?? '').toLowerCase() === pais
      || p.author.username.toLowerCase() === 'scorp' + pais)), [state.allPosts, pais]);

  const resultUsers = useMemo(() => !subBare ? [] : state.users
    .filter(u => !isTestAccount(u)
      && (norm(u.name).includes(subBare) || norm(u.username).includes(subBare)
        || norm(u.bio ?? '').includes(subBare))).slice(0, 10),
    [state.users, subBare]);
  const resultPosts = useMemo(() => !subBare ? [] : state.allPosts
    .filter(p => !p.shortsOnly && !isEmptyPost(p)
      && (p.author.id === state.me?.id || !isTestAccount(p.author))
      && (norm(p.text).includes(subBare) || norm(p.author.username).includes(subBare)
        || norm(p.author.name).includes(subBare)))
    .sort((a, b) => ((b.likes * 3 + b.comments * 4 + b.reposts * 3)
      - (a.likes * 3 + a.comments * 4 + a.reposts * 3))),
    [state.allPosts, state.me?.id, subBare]);

  const submit = (term: string) => {
    const t = term.trim();
    if (!t) return;
    setQ(t); setSubmitted(t); setBuscando(false);
    recordSearchInterest(t); // algoritmo: pesquisa na Scorp vira sinal
    saveRecentSearch(t).then(() => refresh(true)).catch(() => {});
  };
  const fecharBusca = () => { setBuscando(false); setQ(''); setSubmitted(''); };

  const userRow = (u: typeof state.users[number]) => {
    const following = followOverride[u.id]
      ?? (state.followEdges[state.me?.id ?? ''] ?? []).includes(u.id);
    return <Pressable key={u.id || u.username} onPress={() => safePush(`/perfil/${u.username}`)}
      style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12,
        paddingHorizontal: spacing.lg, paddingVertical: 12 }}>
      <Avatar user={u} size={40} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <View style={{ flexDirection: 'row', gap: 4, alignItems: 'center' }}>
          <Text numberOfLines={1} style={{ color: theme.text, fontWeight: '700', fontSize: 15, flexShrink: 1 }}>{u.name}</Text>
          <Seals user={u} />
        </View>
        <Text numberOfLines={1} style={{ color: theme.muted, fontSize: 15 }}>@{u.username}</Text>
        {u.bio ? <Text numberOfLines={1} style={{ color: theme.text, fontSize: 15, lineHeight: 20 }}>{u.bio}</Text> : null}
      </View>
      {state.me && u.id !== state.me.id ? <Pressable
        accessibilityLabel={following ? `Deixar de seguir @${u.username}` : `Seguir @${u.username}`}
        onPress={async () => {
          if (following) { setUnfollow({ id: u.id, username: u.username }); return; }
          setFollowOverride(o => ({ ...o, [u.id]: true }));
          try {
            const done = await toggleFollow(u.id);
            setFollowOverride(o => ({ ...o, [u.id]: done })); refresh(true);
          } catch (e: any) {
            setFollowOverride(o => ({ ...o, [u.id]: false }));
            showToast(e?.message ?? 'Não foi possível seguir agora.');
          }
        }}
        style={{ flexShrink: 0, backgroundColor: following ? 'transparent' : theme.publish,
          borderRadius: 999, borderWidth: following ? 1 : 0,
          borderColor: theme.dark ? '#536471' : theme.border,
          paddingHorizontal: 16, height: 32, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: following ? theme.text : theme.publishText, fontWeight: '700', fontSize: 14 }}>
          {following ? 'Seguindo' : 'Seguir'}</Text>
      </Pressable> : null}
    </Pressable>;
  };

  const assuntoRow = ([tag, count]: [string, number]) => (
    <Pressable key={tag} onPress={() => submit(tag)}
      accessibilityRole="button" accessibilityLabel={`Buscar ${tag}`}
      style={({ pressed }) => ({ paddingHorizontal: spacing.lg, paddingVertical: 11,
        opacity: pressed ? 0.6 : 1 })}>
      <Text style={{ color: theme.text, fontWeight: '700', fontSize: 15.5 }}>
        {tag.startsWith('#') ? tag : `#${tag}`}</Text>
      <Text style={{ color: theme.muted, fontSize: 13 }}>
        {count ? `${count} ${count === 1 ? 'post' : 'posts'}` : 'Assunto do momento'}</Text>
    </Pressable>
  );

  const header = <View>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12,
      paddingHorizontal: spacing.lg, paddingTop: 12, paddingBottom: 4 }}>
      <Avatar user={state.me} size={32} onPress={() => safePush('/menu')} />
      <View style={{ flex: 1, height: 40, flexDirection: 'row', alignItems: 'center', gap: 8,
        backgroundColor: theme.input, borderRadius: radius.pill, paddingHorizontal: 16 }}>
        <Search size={18} color={theme.muted} />
        <TextInput value={q} onChangeText={v => { setQ(v); setBuscando(true); }}
          onFocus={() => setBuscando(true)}
          placeholder="Buscar" placeholderTextColor={theme.faint}
          returnKeyType="search" onSubmitEditing={() => submit(q)}
          style={{ flex: 1, color: theme.text, paddingVertical: 10, fontSize: 16 }} />
        {q ? <Pressable onPress={fecharBusca} hitSlop={8} accessibilityLabel="Limpar busca">
          <X size={17} color={theme.muted} /></Pressable> : null}
      </View>
      <Pressable onPress={() => safePush('/configuracoes')} hitSlop={8} accessibilityLabel="Configurações">
        <Settings size={24} color={theme.text} /></Pressable>
    </View>
    {!buscando && !submitted ? <>
      <View style={{ flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: theme.border }}>
        {ABAS.map(([id, label]) => {
          const on = aba === id;
          return <Pressable key={id} accessibilityRole="tab" accessibilityLabel={label}
            accessibilityState={{ selected: on }} onPress={() => setAba(id)}
            style={({ pressed }) => ({ flex: 1, alignItems: 'center', paddingTop: 14,
              opacity: pressed ? 0.6 : 1 })}>
            <View style={{ alignItems: 'center', alignSelf: 'stretch' }}>
              <Text style={{ color: on ? theme.text : theme.muted, fontSize: 15,
                fontWeight: on ? '800' : '500' }}>{label}</Text>
              <View style={{ marginTop: 15, width: '100%', height: 1,
                backgroundColor: on ? theme.text : 'transparent' }} />
            </View>
          </Pressable>;
        })}
      </View>
      {/* Anúncio logo abaixo das abas, acima dos assuntos (site) */}
      {aba !== 'mundo' && !state.me?.premium
        ? <View style={{ paddingHorizontal: spacing.lg, paddingTop: 12 }}><AdCard ad={ad} /></View>
        : null}
    </> : null}
  </View>;

  let body: React.ReactNode;
  if ((loading || error) && !state.allPosts.length) {
    body = <><SkeletonPosts />
      {error && !loading ? <Pressable onPress={() => refresh()} style={{ padding: 16 }}>
        <Text style={{ color: theme.muted, textAlign: 'center', fontSize: 13 }}>
          Não foi possível atualizar agora. Toque para tentar de novo.</Text></Pressable> : null}</>;
  } else if (buscando) {
    // Página de pesquisa do site: só Recentes + Pesquisas possíveis.
    body = <ScrollView keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ paddingBottom: 168 }}>
      {q.trim() ? <Pressable onPress={() => submit(q)} accessibilityRole="button"
        accessibilityLabel={`Buscar por ${q.trim()}`}
        style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12,
          paddingHorizontal: spacing.lg, paddingVertical: 14, opacity: pressed ? 0.6 : 1 })}>
        <Search size={19} color={theme.muted} />
        <Text style={{ color: theme.text, fontSize: 15.5 }}>Buscar por “{q.trim()}”</Text>
      </Pressable> : null}
      {!q.trim() && state.recentSearches.length ? <View style={{ paddingTop: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
          paddingHorizontal: spacing.lg, paddingBottom: 4 }}>
          <Text style={{ color: theme.text, fontWeight: '800', fontSize: 17 }}>Recentes</Text>
          <Pressable hitSlop={8} accessibilityRole="button" accessibilityLabel="Limpar buscas recentes"
            onPress={async () => {
              try { clearSearchInterests(); await clearRecentSearches(); refresh(true); }
              catch (e: any) { showToast(e?.message ?? 'Não foi possível limpar agora.'); }
            }}>
            <Text style={{ color: theme.muted, fontWeight: '700', fontSize: 13 }}>Limpar</Text>
          </Pressable>
        </View>
        {state.recentSearches.map(r => <Pressable key={r} onPress={() => submit(r)}
          style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12,
            paddingHorizontal: spacing.lg, paddingVertical: 12, opacity: pressed ? 0.6 : 1 })}>
          <Search size={17} color={theme.muted} />
          <Text style={{ color: theme.text, fontSize: 15.5 }}>{r}</Text>
        </Pressable>)}
      </View> : null}
      {perfisPossiveis.length ? <View style={{ paddingTop: 10 }}>
        <Text style={{ color: theme.text, fontWeight: '800', fontSize: 17,
          paddingHorizontal: spacing.lg, paddingBottom: 4 }}>
          {q.trim() ? 'Perfis possíveis' : 'Pesquisas possíveis'}</Text>
        {perfisPossiveis.map(userRow)}
      </View> : null}
      {assuntosPossiveis.length ? <View style={{ paddingTop: 10 }}>
        <Text style={{ color: theme.text, fontWeight: '800', fontSize: 17,
          paddingHorizontal: spacing.lg, paddingBottom: 4 }}>Assuntos possíveis</Text>
        {assuntosPossiveis.map(assuntoRow)}
      </View> : null}
      {q.trim() && !perfisPossiveis.length && !assuntosPossiveis.length
        ? <Text style={{ color: theme.muted, paddingHorizontal: spacing.lg, paddingTop: 20, lineHeight: 20 }}>
            Nada possível para “{q.trim()}”. Toque em Buscar por “{q.trim()}”.</Text>
        : null}
    </ScrollView>;
  } else if (submitted) {
    body = <FlatList data={resultPosts} keyExtractor={p => p.id}
      contentContainerStyle={{ paddingBottom: 168 }}
      windowSize={5} initialNumToRender={6} maxToRenderPerBatch={6}
      onViewableItemsChanged={vis.onViewableItemsChanged}
      viewabilityConfig={vis.viewabilityConfig}
      ListHeaderComponent={<View>
        {resultUsers.length ? <View style={{ paddingTop: 8 }}>
          <Text style={{ color: theme.text, fontWeight: '800', fontSize: 18,
            paddingHorizontal: spacing.lg, paddingBottom: 4 }}>Contas</Text>
          {resultUsers.map(userRow)}
        </View> : null}
        {resultPosts.length ? <Text style={{ color: theme.text, fontWeight: '800', fontSize: 18,
          paddingHorizontal: spacing.lg, paddingTop: 14, paddingBottom: 4 }}>Posts</Text> : null}
      </View>}
      renderItem={({ item }) => <PostCard post={item} hideCategoryAuthor
        previewActive={vis.visible.has(item.id)} />}
      ListEmptyComponent={resultUsers.length ? <View />
        : <Text style={{ color: theme.muted, paddingHorizontal: spacing.lg,
            paddingTop: 20, lineHeight: 20 }}>
            Nada encontrado para “{submitted}”. Tente outro nome, @ ou assunto.</Text>} />;
  } else if (aba === 'assuntos') {
    body = <ScrollView contentContainerStyle={{ paddingBottom: 168, paddingTop: 8 }}>
      {assuntos.length ? assuntos.map(assuntoRow)
        : <Text style={{ color: theme.muted, paddingHorizontal: spacing.lg,
            paddingTop: 16, lineHeight: 20 }}>Nenhum assunto em alta agora.</Text>}
    </ScrollView>;
  } else if (aba === 'mundo') {
    body = <FlatList data={mundoPosts} keyExtractor={p => p.id}
      contentContainerStyle={{ paddingBottom: 168 }}
      windowSize={5} initialNumToRender={6} maxToRenderPerBatch={6}
      onViewableItemsChanged={vis.onViewableItemsChanged}
      viewabilityConfig={vis.viewabilityConfig}
      ListHeaderComponent={<View>
        <Image source={require('../../../assets/mundo-banner.jpg')} contentFit="cover"
          style={{ width: '100%', aspectRatio: 16 / 9 }} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ padding: 12, gap: 8 }}>
          {PAISES.map(([id, label]) => <Pressable key={id} onPress={() => setPais(id)}
            accessibilityLabel={label} accessibilityState={{ selected: pais === id }}
            style={{ paddingHorizontal: 14, height: 36, borderRadius: 999,
              justifyContent: 'center',
              backgroundColor: pais === id ? theme.text : theme.surface }}>
            <Text style={{ color: pais === id ? theme.bg : theme.text, fontWeight: '700' }}>{label}</Text>
          </Pressable>)}
        </ScrollView>
      </View>}
      renderItem={({ item }) => <PostCard post={item} feed
        previewActive={vis.visible.has(item.id)} />}
      ListEmptyComponent={<Text style={{ color: theme.muted, textAlign: 'center', padding: 24 }}>
        Sem posts deste país agora. Os vídeos dele estão nos Curtos.</Text>} />;
  } else {
    body = <FlatList data={explorarPosts} keyExtractor={p => p.id}
      contentContainerStyle={{ paddingBottom: 168 }}
      windowSize={5} initialNumToRender={6} maxToRenderPerBatch={6}
      onViewableItemsChanged={vis.onViewableItemsChanged}
      viewabilityConfig={vis.viewabilityConfig}
      ListHeaderComponent={assuntos.length ? <View style={{ paddingTop: 10, paddingBottom: 6 }}>
        <Text style={{ color: theme.text, fontWeight: '800', fontSize: 18,
          paddingHorizontal: spacing.lg, paddingBottom: 4 }}>Assuntos do momento</Text>
        {assuntos.slice(0, 5).map(assuntoRow)}
        <Text style={{ color: theme.text, fontWeight: '800', fontSize: 18,
          paddingHorizontal: spacing.lg, paddingTop: 14 }}>Posts em alta</Text>
      </View> : undefined}
      renderItem={({ item }) => <PostCard post={item} hideCategoryAuthor
        previewActive={vis.visible.has(item.id)} />}
      ListEmptyComponent={<Text style={{ color: theme.muted, paddingHorizontal: spacing.lg,
        paddingTop: 20, lineHeight: 20 }}>Nenhum post em alta agora.</Text>} />;
  }

  return <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: theme.bg }}>
    {header}
    {body}
    <ConfirmSheet visible={!!unfollow} danger
      title={unfollow ? `Deixar de seguir @${unfollow.username}?` : ''}
      body="Os posts dessa conta saem do seu feed Seguindo."
      confirmLabel="Deixar de seguir"
      onConfirm={async () => {
        const t = unfollow; setUnfollow(null); if (!t) return;
        setFollowOverride(o => ({ ...o, [t.id]: false }));
        try { await toggleFollow(t.id); refresh(true); }
        catch (e: any) {
          setFollowOverride(o => ({ ...o, [t.id]: true }));
          showToast(e?.message ?? 'Não foi possível agora.');
        }
      }}
      onClose={() => setUnfollow(null)} />
  </SafeAreaView>;
}
