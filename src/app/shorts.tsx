import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, FlatList, KeyboardAvoidingView, Modal, Platform, Pressable,
  ScrollView, Share, Text, TextInput, View, useWindowDimensions,
} from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { safeBack, safePushAfterClose } from '@/state/nav';
import {
  Bookmark, ChevronLeft, Heart, Link2, MessageCircle, Play, Repeat2,
  Share as ShareIcon, User, Volume2, VolumeX,
} from 'lucide-react-native';
import { useVideoPlayer, VideoView } from 'expo-video';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming,
} from 'react-native-reanimated';
import { Avatar, EmptyState, GlassSheetSurface, Seals, useModalMounted } from '@/components/ui';
import { bookmarkPost, createPost, likePost, postShareUrl, repostPost, toggleFollow } from '@/api/client';
import { playableVideoUri } from '@/api/videoSource';
import { useAppState } from '@/state/AppState';
import type { ShortVideo } from '@/api/types';
import { spacing, useTheme } from '@/theme';

/**
 * Só vídeos curtos, igual ao site: fullscreen de verdade sem borda
 * (cover), deslizar passa de um para outro, dois toques = coração
 * pulsando e encaixando no ponto do toque (sem círculo), um toque
 * pausa/toca. Autor/legenda embaixo à esquerda e botões de ação DO
 * LADO, em coluna vertical à direita sobre o vídeo (não embaixo),
 * sem cobrir a legenda. Comentários abrem em folha de vidro
 * transparente (leve desfoque, sem contorno, cor do tema), um modal
 * por vez, fechando por toque fora / voltar.
 * Só o vídeo ativo (e o vizinho) tem player — player em todos
 * derrubava o app. Nenhum handler derruba o app: dado faltando,
 * rota e compartilhamento são protegidos e ação repetida no mesmo
 * botão não dispara duas vezes.
 */
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
const safePush = (href: string) => { try { router.push(href as any); } catch {} };
const safeShare = (message: string) => {
  try { Share.share({ message }).catch(() => {}); } catch {}
};
function withAlpha(color: string, alpha: number): string {
  const m = /^#([0-9a-f]{6})$/i.exec(color.trim());
  if (!m) return color;
  const n = parseInt(m[1], 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

/** Folha de vidro transparente: desfoque leve, sem contorno/linha. */
function GlassSheet({ visible, onClose, children }: {
  visible: boolean; onClose: () => void; children: React.ReactNode;
}) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const y = useSharedValue(240);
  useEffect(() => {
    if (visible) { y.value = 240; y.value = withSpring(0, { damping: 26, stiffness: 260, mass: 0.9 }); setTimeout(()=>{try{y.value=0;}catch{}},220); }
  }, [visible, y]);
  const anim = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  const close = () => { try { onClose(); } catch {} };
  const mounted = useModalMounted(visible); if (!mounted) return null;
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close} statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
            backgroundColor: theme.overlay }}
          onPress={close} accessibilityLabel="Fechar" />
        <Animated.View style={[{ maxHeight: '80%', marginHorizontal: 12,
          marginBottom: insets.bottom + 12, borderRadius: 24, overflow: 'hidden' }, anim]}>
          <GlassSheetSurface
            style={{ backgroundColor: withAlpha(theme.modal, theme.dark ? 0.96 : 0.97),
              paddingTop: 12 }}>
            <View style={{ alignSelf: 'center', width: 42, height: 5, borderRadius: 3,
              backgroundColor: theme.dark ? 'rgba(255,255,255,0.35)' : 'rgba(0,0,0,0.22)',
              marginBottom: 8 }} />
            <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: spacing.xl, paddingBottom: spacing.xl }}>
              {children}
            </ScrollView>
          </GlassSheetSurface>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function ShortPlayer({ url, active, playingRef }: {
  url: string; active: boolean;
  playingRef: React.MutableRefObject<{ toggle: () => void; setMuted: (m: boolean) => void } | null>;
}) {
  const [src, setSrc] = useState<string | null>(
    typeof url === 'string' && url && !url.startsWith('data:') ? url : null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    if (typeof url !== 'string' || !url) return;
    playableVideoUri(url)
      .then((u) => {
        if (!alive) return;
        // data: cru no player nativo pode derrubar o app: sem arquivo
        // materializado, mostra indisponível em vez de tentar tocar.
        if (typeof u === 'string' && u && !u.startsWith('data:')) setSrc(u);
        else setFailed(true);
      })
      .catch(() => { if (alive) setFailed(true); });
    return () => { alive = false; };
  }, [url]);
  if (failed || typeof url !== 'string' || !url) {
    return (
      <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: '#8B8F98' }}>Vídeo indisponível</Text>
      </View>
    );
  }
  if (!src) {
    return (
      <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color="#fff" size="large" />
      </View>
    );
  }
  return <ShortPlayerReady src={src} active={active} playingRef={playingRef} />;
}

function ShortPlayerReady({ src, active, playingRef }: {
  src: string; active: boolean;
  playingRef: React.MutableRefObject<{ toggle: () => void; setMuted: (m: boolean) => void } | null>;
}) {
  const player = useVideoPlayer(src, (p) => {
    try { p.loop = true; if (active) p.play(); } catch {}
  });
  useEffect(() => {
    try { if (active) player.play(); else player.pause(); } catch {}
  }, [active, player]);
  useEffect(() => {
    playingRef.current = {
      toggle: () => { try { if (player.playing) player.pause(); else player.play(); } catch {} },
      setMuted: (m: boolean) => { try { player.muted = m; } catch {} },
    };
    return () => { playingRef.current = null; };
  }, [player, playingRef]);
  return (
    <VideoView player={player}
      style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
      contentFit="cover" nativeControls={false} surfaceType="textureView" />
  );
}

function ShortItem({ item, height, active, near, onComments, onShare }: {
  item: ShortVideo; height: number; active: boolean; near: boolean;
  onComments: (item: ShortVideo) => void; onShare: (item: ShortVideo) => void;
}) {
  const { state, refresh, signedIn } = useAppState();
  const insets = useSafeAreaInsets();
  const { heartColor } = useTheme();
  const likeColor = state.me?.premium && heartColor ? heartColor : '#FFFFFF'; // curtido branco; colorido so Premium
  const author = item?.author ?? null;
  const authorId = author?.id ?? '';
  const username = author?.username ?? '';
  const [liked, setLiked] = useState(!!item?.liked);
  const [likes, setLikes] = useState(num(item?.likes));
  const [reposted, setReposted] = useState(!!item?.reposted);
  const [reposts, setReposts] = useState(num(item?.reposts));
  const [saved, setSaved] = useState(!!item?.bookmarked);
  const [muted, setMuted] = useState(false);
  const [paused, setPaused] = useState(false);
  const [followOverride, setFollowOverride] = useState<{ userId: string; value: boolean } | null>(null);
  const followingDerived = !!state.me && !!authorId
    && (state.followEdges?.[state.me.id] ?? []).includes(authorId);
  const following = followOverride && authorId && followOverride.userId === authorId
    ? followOverride.value : followingDerived;
  const playerRef = useRef<{ toggle: () => void; setMuted: (m: boolean) => void } | null>(null);
  const lastTap = useRef(0);
  const tapTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const busyRef = useRef<Set<string>>(new Set());
  const [heartAt, setHeartAt] = useState<{ x: number; y: number } | null>(null);
  const heartScale = useSharedValue(0);
  const heartOpacity = useSharedValue(0);
  const heartAnim = useAnimatedStyle(() => ({
    opacity: heartOpacity.value,
    transform: [{ scale: heartScale.value }],
  }));

  // eslint-disable-next-line react-hooks/set-state-in-effect -- volta a tocar ao ficar ativo
  useEffect(() => { if (active) setPaused(false); }, [active]);
  useEffect(() => () => { if (tapTimer.current) clearTimeout(tapTimer.current); }, []);
  useEffect(() => { try { playerRef.current?.setMuted(muted); } catch {} }, [muted]);

  /** Uma ação por vez por botão: toque duplo não alterna duas vezes. */
  const once = async (key: string, fn: () => Promise<void>) => {
    if (busyRef.current.has(key)) return;
    busyRef.current.add(key);
    try { await fn(); } catch {} finally { busyRef.current.delete(key); }
  };

  const doLike = (onlyLike = false) => once('like', async () => {
    if (!item?.id || (onlyLike && liked)) return;
    const next = !liked;
    setLiked(next); setLikes((v) => Math.max(0, v + (next ? 1 : -1)));
    try { await likePost(item.id); }
    catch { setLiked(!next); setLikes((v) => Math.max(0, v + (next ? -1 : 1))); }
  });

  const burstHeart = (x: number, y: number) => {
    setHeartAt({ x, y });
    // eslint-disable-next-line react-hooks/immutability -- shared value do reanimated
    heartScale.value = 0.4;
    // eslint-disable-next-line react-hooks/immutability -- shared value do reanimated
    heartOpacity.value = 1;
    // pulsa aproximando e encaixa no lugar, depois some (sem círculo)
    heartScale.value = withSequence(
      withSpring(1.25, { damping: 9, stiffness: 320 }),
      withSpring(1, { damping: 14, stiffness: 300 }),
      withTiming(1, { duration: 260 }),
    );
    heartOpacity.value = withSequence(
      withTiming(1, { duration: 420 }),
      withTiming(0, { duration: 280 }),
    );
  };

  const onTapVideo = (e: any) => {
    const now = Date.now();
    const x = num(e?.nativeEvent?.locationX);
    const y = num(e?.nativeEvent?.locationY);
    if (now - lastTap.current < 300) {
      lastTap.current = 0;
      if (tapTimer.current) { clearTimeout(tapTimer.current); tapTimer.current = null; }
      burstHeart(x, y);
      doLike(true);
      return;
    }
    lastTap.current = now;
    if (tapTimer.current) clearTimeout(tapTimer.current);
    tapTimer.current = setTimeout(() => {
      tapTimer.current = null;
      try { playerRef.current?.toggle(); } catch {}
      setPaused((p) => !p);
    }, 300);
  };

  const isMe = !!state.me && !!authorId && authorId === state.me.id;
  const openProfile = () => { if (username) safePush(`/perfil/${encodeURIComponent(username)}`); };
  // Botão da lateral: círculo transparente sobre o vídeo, rótulo embaixo.
  const btn = (icon: React.ReactNode, label: string, onPress: () => void, a11y: string) => (
    <Pressable onPress={() => { try { onPress(); } catch {} }} hitSlop={6} accessibilityLabel={a11y}
      style={({ pressed }) => ({ alignItems: 'center', gap: 2, width: 56, opacity: pressed ? 0.6 : 1 })}>
      <View style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}>
        {icon}
      </View>
      <Text numberOfLines={1} style={{ color: '#fff', fontSize: 11.5, fontWeight: '700',
        textShadowColor: 'rgba(0,0,0,0.65)', textShadowOffset: { width: 0, height: 1 },
        textShadowRadius: 3 }}>{label}</Text>
    </Pressable>
  );

  return (
    <View style={{ height, backgroundColor: '#000', overflow: 'hidden' }}>
      {item?.posterUrl
        ? <Image source={{ uri: item.posterUrl }} contentFit="cover"
            style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
        : null}
      {item?.videoUrl && near
        ? <ShortPlayer url={item.videoUrl} active={active} playingRef={playerRef} />
        : null}
      {!item?.videoUrl
        ? <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: '#8B8F98' }}>Vídeo indisponível</Text>
          </View>
        : null}
      <Pressable onPress={onTapVideo}
        accessibilityLabel={paused ? 'Tocar vídeo' : 'Pausar vídeo'}
        style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
        {paused && active
          ? <View style={{ backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: 999, padding: 16 }}>
              <Play size={34} color="#fff" fill="#fff" />
            </View>
          : null}
      </Pressable>
      {heartAt
        ? <Animated.View pointerEvents="none"
            style={[{
              position: 'absolute', left: heartAt.x - 44, top: heartAt.y - 44,
              width: 88, height: 88, alignItems: 'center', justifyContent: 'center',
            }, heartAnim]}>
            <Heart size={84} color={likeColor} fill={likeColor} strokeWidth={1.4} />
          </Animated.View>
        : null}
      {/* Autor + legenda embaixo à esquerda, sem passar por baixo da lateral */}
      <View pointerEvents="box-none" style={{
        position: 'absolute', left: 0, right: 84, bottom: 0,
        paddingLeft: spacing.lg, paddingRight: spacing.sm,
        paddingBottom: insets.bottom + 20, gap: 10,
      }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Avatar user={author} size={40} onPress={username ? openProfile : undefined} />
          <Pressable onPress={openProfile} disabled={!username}
            style={{ flex: 1, minWidth: 0 }}>
            <View style={{ flexDirection: 'row', gap: 4, alignItems: 'center' }}>
              <Text numberOfLines={1} style={{ color: '#fff', fontWeight: '700', fontSize: 15, flexShrink: 1,
                textShadowColor: 'rgba(0,0,0,0.65)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3 }}>
                {author?.name ?? 'Scorp'}
              </Text>
              {author ? <Seals user={author} /> : null}
            </View>
            {username
              ? <Text numberOfLines={1} style={{ color: 'rgba(255,255,255,0.85)', fontSize: 13,
                  textShadowColor: 'rgba(0,0,0,0.65)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3 }}>
                  @{username}
                </Text>
              : null}
          </Pressable>
          {!isMe && authorId
            ? <Pressable
                onPress={() => once('follow', async () => {
                  if (!signedIn) { safePush('/login'); return; }
                  const next = !following; setFollowOverride({ userId: authorId, value: next });
                  try {
                    await toggleFollow(authorId);
                    try { refresh(true).catch(() => {}); } catch {}
                  } catch { setFollowOverride({ userId: authorId, value: !next }); }
                })}
                style={{
                  backgroundColor: following ? 'rgba(255,255,255,0.22)' : '#FFFFFF',
                  borderRadius: 999, height: 32, paddingHorizontal: 16, justifyContent: 'center',
                }}>
                <Text style={{ color: following ? '#fff' : '#000', fontWeight: '700', fontSize: 13.5 }}>
                  {following ? 'Seguindo' : 'Seguir'}
                </Text>
              </Pressable>
            : null}
        </View>
        {item?.caption
          ? <Text style={{ color: '#fff', fontSize: 15, lineHeight: 20,
              textShadowColor: 'rgba(0,0,0,0.65)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3 }}
              numberOfLines={3}>{item.caption}</Text>
          : null}
      </View>
      {/* Ações DO LADO: coluna vertical à direita sobre o vídeo, igual ao site */}
      {/* Acoes numa pill de vidro escuro (sem BlurView no Android:
          translucido solido legivel sobre qualquer video). */}
      <View pointerEvents="box-none" style={{
        position: 'absolute', right: 12, bottom: insets.bottom + 16,
        alignItems: 'center', gap: 12, backgroundColor: 'rgba(0,0,0,0.45)',
        borderRadius: 999, paddingVertical: 14, paddingHorizontal: 4,
      }}>
        {btn(<MessageCircle size={24} color="#fff" />, String(num(item?.comments) || ''),
          () => { if (item?.id) onComments(item); }, 'Comentários')}
        {btn(<Repeat2 size={25} color={reposted ? '#1FA37A' : '#fff'} />, String(reposts || ''),
          // eslint-disable-next-line react-hooks/refs -- handler de toque, não render
          () => once('repost', async () => {
            if (!item?.id) return;
            const next = !reposted; setReposted(next);
            setReposts((v) => Math.max(0, v + (next ? 1 : -1)));
            try { await repostPost(item.id); }
            catch { setReposted(!next); setReposts((v) => Math.max(0, v + (next ? -1 : 1))); }
          }), 'Repostar')}
        {btn(<Heart size={24} color={liked ? likeColor : '#fff'} fill={liked ? likeColor : 'transparent'} />,
          String(likes || ''),
          // eslint-disable-next-line react-hooks/refs -- handler de toque, não render
          () => doLike(), liked ? 'Descurtir' : 'Curtir')}
        {btn(<Bookmark size={23} color="#fff" fill={saved ? '#fff' : 'transparent'} />,
          saved ? 'Salvo' : 'Salvar',
          // eslint-disable-next-line react-hooks/refs -- handler de toque, não render
          () => once('save', async () => {
            if (!item?.id) return;
            const next = !saved; setSaved(next);
            try { await bookmarkPost(item.id); } catch { setSaved(!next); }
          }), 'Salvar')}
        {btn(muted ? <VolumeX size={23} color="#fff" /> : <Volume2 size={23} color="#fff" />,
          muted ? 'Sem som' : 'Som', () => setMuted(!muted),
          muted ? 'Ativar som' : 'Silenciar')}
        {btn(<ShareIcon size={23} color="#fff" />, 'Compartilhar',
          () => { if (item?.id) onShare(item); }, 'Compartilhar')}
      </View>
    </View>
  );
}

export default function Shorts() {
  const { state, error, loading, refresh, signedIn } = useAppState();
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ postId?: string }>();
  const safeRefresh = React.useCallback((silent = true) => {
    try { refresh(silent).catch(() => {}); } catch {}
  }, [refresh]);
  useFocusEffect(React.useCallback(() => { safeRefresh(true); }, [safeRefresh]));
  const [boxH, setBoxH] = useState(0);
  const [index, setIndex] = useState(0);
  const [commentsFor, setCommentsFor] = useState<ShortVideo | null>(null);
  const [shareFor, setShareFor] = useState<ShortVideo | null>(null);
  const winH = useWindowDimensions().height;
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const listRef = useRef<FlatList<ShortVideo>>(null);
  const jumped = useRef(false);

  const shorts = (state.shorts ?? []).filter((s) => !!s?.id);
  const found = params?.postId ? shorts.findIndex((s) => s.id === params.postId) : -1;
  const initialIndex = found > 0 ? found : 0;
  useEffect(() => {
    if (!jumped.current && boxH > 0 && shorts.length && initialIndex > 0) {
      jumped.current = true;
      setIndex(initialIndex);
      requestAnimationFrame(() => {
        try { listRef.current?.scrollToIndex({ index: initialIndex, animated: false }); } catch {}
      });
    }
  }, [boxH, shorts.length, initialIndex]);

  // callback estável exigido pelo FlatList
  const onView = React.useCallback(({ viewableItems }: { viewableItems: any[] }) => {
    const i = viewableItems?.[0]?.index;
    if (typeof i === 'number' && Number.isFinite(i) && i >= 0) setIndex(i);
  }, []);

  const replies = commentsFor
    ? (state.allPosts ?? []).filter((p) => !!p?.id && p.replyToId === commentsFor.id)
        .sort((a, b) => (Date.parse(a.createdAt ?? '') || 0) - (Date.parse(b.createdAt ?? '') || 0))
    : [];

  const sendReply = async () => {
    if (busy || !commentsFor?.id || !reply.trim()) return;
    if (!signedIn) { setCommentsFor(null); safePushAfterClose('/login'); return; }
    setBusy(true); setNotice(null);
    try {
      await createPost(reply.trim(), { replyToId: commentsFor.id });
      setReply('');
      safeRefresh(true);
    } catch (e: any) {
      setNotice(typeof e?.message === 'string' ? e.message : 'Não foi possível responder agora.');
    } finally { setBusy(false); }
  };

  const effH = boxH > 0 ? boxH : winH;
  return (
    <View style={{ flex: 1, backgroundColor: shorts.length ? '#000' : theme.bg }}
      onLayout={(e) => {
        const h = e?.nativeEvent?.layout?.height;
        if (typeof h === 'number' && Number.isFinite(h) && h > 0) setBoxH(h);
      }}>
      {shorts.length === 0
        ? <View style={{ flex: 1, justifyContent: 'center' }}>
            <EmptyState
              title={loading ? 'Carregando vídeos…' : 'Nenhum vídeo curto agora'}
              body={error
                ? 'Não foi possível atualizar agora. Toque em tentar de novo.'
                : 'Publique um post com vídeo e ele passa aqui em tela cheia, deslizando para cima.'} />
            <View style={{ alignItems: 'center', gap: 12 }}>
              <Pressable onPress={() => safePush('/compor')}
                style={{ backgroundColor: '#EFF3F4', borderRadius: 999, height: 42, paddingHorizontal: 24, justifyContent: 'center' }}>
                <Text style={{ color: '#000', fontWeight: '700' }}>Publicar vídeo</Text>
              </Pressable>
              {error
                ? <Pressable onPress={() => safeRefresh(false)}>
                    <Text style={{ color: '#8B8F98' }}>Tentar de novo</Text>
                  </Pressable>
                : null}
            </View>
          </View>
        : <FlatList ref={listRef} data={shorts} keyExtractor={(s, i) => s.id ?? String(i)}
              pagingEnabled showsVerticalScrollIndicator={false}
              snapToInterval={effH} decelerationRate="fast"
              getItemLayout={(_, i) => ({ length: effH, offset: effH * i, index: i })}
              initialScrollIndex={Math.min(initialIndex, shorts.length - 1)}
              windowSize={3} initialNumToRender={2} maxToRenderPerBatch={2}
              onViewableItemsChanged={onView}
              viewabilityConfig={{ itemVisiblePercentThreshold: 70 }}
              onScrollToIndexFailed={() => {}}
              renderItem={({ item, index: i }) => (
                <ShortItem item={item} height={boxH} active={i === index}
                  near={Math.abs(i - index) <= 1} onComments={setCommentsFor}
                  onShare={(it) => { setCommentsFor(null); setShareFor(it); }} />
              )} />}
      <Pressable onPress={() => { try { safeBack(); } catch {} }} hitSlop={10} accessibilityLabel="Voltar"
        style={{ position: 'absolute', top: insets.top + 10, left: 16,
          backgroundColor: shorts.length ? 'rgba(0,0,0,0.45)' : theme.surfaceMuted,
          borderRadius: 999, padding: 8 }}>
        <ChevronLeft size={24} color={shorts.length ? '#fff' : theme.text} />
      </Pressable>
      <Text style={{ position: 'absolute', top: insets.top + 18, left: 64,
        color: shorts.length ? '#fff' : theme.text, fontWeight: '700', fontSize: 17 }}>
        Vídeos curtos
      </Text>

      {/* Comentários por cima do vídeo, vidro transparente, um modal só */}
      <GlassSheet visible={!!commentsFor} onClose={() => { setCommentsFor(null); setNotice(null); }}>
        <View style={{ gap: 12 }}>
          <Text style={{ color: theme.text, fontWeight: '700', fontSize: 17 }}>
            Respostas{replies.length ? ` · ${replies.length}` : ''}
          </Text>
          {replies.length === 0
            ? <Text style={{ color: theme.muted, lineHeight: 20 }}>
                Sem respostas ainda. Seja a primeira pessoa a responder.
              </Text>
            : replies.map((r) => (
                <View key={r.id} style={{ flexDirection: 'row', gap: 12 }}>
                  <Avatar user={r.author ?? null} size={40}
                    onPress={r.author?.username
                      ? () => { setCommentsFor(null);
                          safePushAfterClose(`/perfil/${encodeURIComponent(r.author.username)}`); }
                      : undefined} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <View style={{ flexDirection: 'row', gap: 5, alignItems: 'center' }}>
                      <Text numberOfLines={1} style={{ color: theme.text, fontWeight: '700', fontSize: 15, flexShrink: 1 }}>
                        {r.author?.name ?? 'Scorp'}
                      </Text>
                      {r.author ? <Seals user={r.author} /> : null}
                      {r.author?.username
                        ? <Text numberOfLines={1} style={{ color: theme.muted, fontSize: 13, flexShrink: 1 }}>
                            @{r.author.username}
                          </Text>
                        : null}
                    </View>
                    <Text style={{ color: theme.text, fontSize: 15, lineHeight: 20 }}>{r.text ?? ''}</Text>
                  </View>
                </View>
              ))}
          {notice ? <Text style={{ color: theme.muted, lineHeight: 19 }}>{notice}</Text> : null}
          <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
            <Avatar user={state.me ?? null} size={40} />
            <TextInput value={reply} onChangeText={setReply} placeholder="Responder…"
              placeholderTextColor={theme.faint} maxLength={280}
              style={{
                flex: 1, backgroundColor: withAlpha(theme.input, theme.dark ? 0.55 : 0.7), color: theme.text, borderRadius: 999,
                paddingHorizontal: 16, paddingVertical: 11, fontSize: 15,
              }} />
            <Pressable onPress={() => { sendReply().catch(() => {}); }}
              disabled={busy || !reply.trim()}
              accessibilityLabel="Enviar resposta"
              style={{
                backgroundColor: theme.publish, borderRadius: 999, paddingVertical: 11,
                paddingHorizontal: 18, opacity: !reply.trim() ? 0.45 : 1,
              }}>
              {busy
                ? <ActivityIndicator color={theme.publishText} />
                : <Text style={{ color: theme.publishText, fontWeight: '700' }}>Enviar</Text>}
            </Pressable>
          </View>
          {commentsFor?.id
            ? <Pressable
                onPress={() => { const id = commentsFor.id; setCommentsFor(null);
                  safePushAfterClose(`/post/${encodeURIComponent(id)}`); }}
                style={{ alignSelf: 'flex-start', paddingVertical: 4 }}>
                <Text style={{ color: theme.muted, fontWeight: '600', fontSize: 13.5 }}>Abrir post completo</Text>
              </Pressable>
            : null}
        </View>
      </GlassSheet>

      {/* Menu compartilhar preto: folha escura sempre, opcoes reais. */}
      <Modal visible={!!shareFor} transparent animationType="fade"
        onRequestClose={() => setShareFor(null)} statusBarTranslucent>
        <View style={{ flex: 1, justifyContent: 'flex-end' }}>
          <Pressable style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
              backgroundColor: 'rgba(0,0,0,0.55)' }}
            onPress={() => setShareFor(null)} accessibilityLabel="Fechar" />
          <View style={{ backgroundColor: '#101114', borderTopLeftRadius: 24,
            borderTopRightRadius: 24, paddingHorizontal: 24, paddingTop: 14,
            paddingBottom: insets.bottom + 24, gap: 4 }}>
            <View style={{ alignSelf: 'center', width: 42, height: 5, borderRadius: 3,
              backgroundColor: 'rgba(255,255,255,0.35)', marginBottom: 12 }} />
            <Text style={{ color: '#A3A3A3', fontWeight: '700', fontSize: 13, paddingBottom: 8 }}>
              Compartilhar vídeo</Text>
            {[
              { Icon: ShareIcon, label: 'Enviar para…', fn: () => { if (shareFor?.id) safeShare(postShareUrl(shareFor.id)); } },
              { Icon: Link2, label: 'Copiar link do vídeo', fn: () => { if (shareFor?.id) safeShare(postShareUrl(shareFor.id)); } },
              { Icon: MessageCircle, label: 'Ver respostas', fn: () => { const it = shareFor; setShareFor(null); if (it) setTimeout(() => setCommentsFor(it), 180); } },
              { Icon: User, label: shareFor?.author?.username ? `Ver perfil de @${shareFor.author.username}` : 'Ver perfil',
                fn: () => { const u = shareFor?.author?.username; setShareFor(null);
                  if (u) safePushAfterClose(`/perfil/${encodeURIComponent(u)}`); } },
            ].map(({ Icon, label, fn }) => (
              <Pressable key={label} accessibilityRole="button" accessibilityLabel={label}
                onPress={() => { if (label !== 'Ver respostas' && !label.startsWith('Ver perfil')) setShareFor(null); fn(); }}
                style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 16,
                  paddingVertical: 14, opacity: pressed ? 0.6 : 1 })}>
                <Icon size={22} color="#FFFFFF" />
                <Text style={{ color: '#FFFFFF', fontWeight: '600', fontSize: 16 }}>{label}</Text>
              </Pressable>))}
          </View>
        </View>
      </Modal>
    </View>
  );
}
