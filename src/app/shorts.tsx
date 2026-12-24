import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, FlatList, Pressable, Share, Text, TextInput, View,
} from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { safeBack } from '@/state/nav';
import {
  Bookmark, ChevronLeft, Heart, MessageCircle, Play, Repeat2,
  Share as ShareIcon, Volume2, VolumeX,
} from 'lucide-react-native';
import { useVideoPlayer, VideoView } from 'expo-video';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming,
} from 'react-native-reanimated';
import { Avatar, EmptyState, Seals, Sheet } from '@/components/ui';
import { bookmarkPost, createPost, likePost, postShareUrl, repostPost, toggleFollow } from '@/api/client';
import { playableVideoUri } from '@/api/videoSource';
import { useAppState } from '@/state/AppState';
import type { ShortVideo } from '@/api/types';
import { spacing, useTheme } from '@/theme';

/**
 * Só vídeos curtos, igual ao site: fullscreen de verdade sem borda
 * (cover), deslizar passa de um para outro, dois toques = coração
 * pulsando e encaixando no ponto do toque (sem círculo), um toque
 * pausa/toca. Botões embaixo clicáveis; comentários abrem em sheet
 * cinza por cima do vídeo, sem sair da tela.
 * Só o vídeo ativo (e o vizinho) tem player — player em todos
 * derrubava o app.
 */
function ShortPlayer({ url, active, playingRef }: {
  url: string; active: boolean;
  playingRef: React.MutableRefObject<{ toggle: () => void; setMuted: (m: boolean) => void } | null>;
}) {
  const [src, setSrc] = useState<string | null>(url.startsWith('data:') ? null : url);
  useEffect(() => {
    let alive = true;
    playableVideoUri(url).then((u) => { if (alive) setSrc(u); }).catch(() => { if (alive) setSrc(url); });
    return () => { alive = false; };
  }, [url]);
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
  const player = useVideoPlayer(src, (p) => { p.loop = true; if (active) p.play(); });
  useEffect(() => {
    try { active ? player.play() : player.pause(); } catch {}
  }, [active, player]);
  useEffect(() => {
    playingRef.current = {
      toggle: () => { try { player.playing ? player.pause() : player.play(); } catch {} },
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

function ShortItem({ item, height, active, near, onComments }: {
  item: ShortVideo; height: number; active: boolean; near: boolean;
  onComments: (item: ShortVideo) => void;
}) {
  const { state, refresh, signedIn } = useAppState();
  const insets = useSafeAreaInsets();
  const {state: appState} = useAppState(); const {heartColor} = useTheme(); const likeColor = appState.me?.premium ? heartColor : '#E5484D';
  const [liked, setLiked] = useState(!!item.liked);
  const [likes, setLikes] = useState(item.likes);
  const [reposted, setReposted] = useState(!!item.reposted);
  const [reposts, setReposts] = useState(item.reposts);
  const [saved, setSaved] = useState(!!item.bookmarked);
  const [muted, setMuted] = useState(false);
  const [paused, setPaused] = useState(false);
  const [following, setFollowing] = useState(false);
  const playerRef = useRef<{ toggle: () => void; setMuted: (m: boolean) => void } | null>(null);
  const lastTap = useRef(0);
  const tapTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [heartAt, setHeartAt] = useState<{ x: number; y: number } | null>(null);
  const heartScale = useSharedValue(0);
  const heartOpacity = useSharedValue(0);
  const heartAnim = useAnimatedStyle(() => ({
    opacity: heartOpacity.value,
    transform: [{ scale: heartScale.value }],
  }));

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sincroniza com o estado global
    if (state.me) setFollowing((state.followEdges[state.me.id] ?? []).includes(item.author.id));
  }, [state.me?.id, state.followEdges, item.author.id]); // eslint-disable-line react-hooks/exhaustive-deps
  // eslint-disable-next-line react-hooks/set-state-in-effect -- volta a tocar ao ficar ativo
  useEffect(() => { if (active) setPaused(false); }, [active]);
  useEffect(() => () => { if (tapTimer.current) clearTimeout(tapTimer.current); }, []);

  const doLike = async (onlyLike = false) => {
    if (onlyLike && liked) return;
    const next = !liked;
    setLiked(next); setLikes((v) => v + (next ? 1 : -1));
    try { await likePost(item.id); }
    catch { setLiked(!next); setLikes((v) => v + (next ? -1 : 1)); }
  };

  const burstHeart = (x: number, y: number) => {
    setHeartAt({ x, y });
    // eslint-disable-next-line react-hooks/immutability -- shared value do reanimated
    heartScale.value = 0.4;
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
    const { locationX, locationY } = e.nativeEvent;
    if (now - lastTap.current < 300) {
      lastTap.current = 0;
      if (tapTimer.current) { clearTimeout(tapTimer.current); tapTimer.current = null; }
      burstHeart(locationX, locationY);
      doLike(true);
      return;
    }
    lastTap.current = now;
    tapTimer.current = setTimeout(() => {
      tapTimer.current = null;
      playerRef.current?.toggle();
      setPaused((p) => !p);
    }, 300);
  };

  const isMe = !!state.me && item.author.id === state.me.id;
  const btn = (icon: React.ReactNode, label: string, onPress: () => void, a11y: string) => (
    <Pressable onPress={onPress} hitSlop={8} accessibilityLabel={a11y}
      style={({ pressed }) => ({ alignItems: 'center', gap: 4, minWidth: 52, opacity: pressed ? 0.6 : 1 })}>
      {icon}
      <Text style={{ color: '#fff', fontSize: 12, fontWeight: '700' }}>{label}</Text>
    </Pressable>
  );

  return (
    <View style={{ height, backgroundColor: '#000', overflow: 'hidden' }}>
      {item.posterUrl
        ? <Image source={{ uri: item.posterUrl }} contentFit="cover"
            style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
        : null}
      {item.videoUrl && near
        ? <ShortPlayer url={item.videoUrl} active={active} playingRef={playerRef} />
        : null}
      {!item.videoUrl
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
      {/* tudo embaixo, igual ao site: usuário, nome, seguir, legenda e botões */}
      <View style={{
        position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: spacing.lg,
        paddingBottom: insets.bottom + 20, paddingTop: 24, gap: 12,
        backgroundColor: 'rgba(0,0,0,0.45)',
      }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Avatar user={item.author} size={42}
            onPress={() => router.push(`/perfil/${item.author.username}` as any)} />
          <Pressable onPress={() => router.push(`/perfil/${item.author.username}` as any)}
            style={{ flex: 1, minWidth: 0 }}>
            <View style={{ flexDirection: 'row', gap: 4, alignItems: 'center' }}>
              <Text numberOfLines={1} style={{ color: '#fff', fontWeight: '700', fontSize: 15.5, flexShrink: 1 }}>
                {item.author.name}
              </Text>
              <Seals user={item.author} />
            </View>
            <Text numberOfLines={1} style={{ color: 'rgba(255,255,255,0.75)', fontSize: 13 }}>
              @{item.author.username}
            </Text>
          </Pressable>
          {!isMe
            ? <Pressable
                onPress={async () => {
                  if (!signedIn) return router.push('/login' as any);
                  const next = !following; setFollowing(next);
                  try { await toggleFollow(item.author.id); refresh(true); }
                  catch { setFollowing(!next); }
                }}
                style={{
                  backgroundColor: following ? 'rgba(255,255,255,0.18)' : '#EFF3F4',
                  borderRadius: 999, paddingVertical: 8, paddingHorizontal: 16,
                }}>
                <Text style={{ color: following ? '#fff' : '#000', fontWeight: '700', fontSize: 13.5 }}>
                  {following ? 'Seguindo' : 'Seguir'}
                </Text>
              </Pressable>
            : null}
        </View>
        {item.caption
          ? <Text style={{ color: '#fff', lineHeight: 20 }} numberOfLines={3}>{item.caption}</Text>
          : null}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingRight: 4, paddingTop: 4 }}>
          {btn(<MessageCircle size={26} color="#fff" />, String(item.comments || ''),
            () => onComments(item), 'Comentários')}
          {btn(<Repeat2 size={27} color={reposted ? '#1FA37A' : '#fff'} />, String(reposts || ''),
            async () => {
              const next = !reposted; setReposted(next); setReposts((v) => v + (next ? 1 : -1));
              try { await repostPost(item.id); }
              catch { setReposted(!next); setReposts((v) => v + (next ? -1 : 1)); }
            }, 'Repostar')}
          {btn(<Heart size={26} color={liked ? likeColor : '#fff'} fill={liked ? likeColor : 'transparent'} />,
            String(likes || ''), () => doLike(), liked ? 'Descurtir' : 'Curtir')}
          {btn(<Bookmark size={25} color="#fff" fill={saved ? '#fff' : 'transparent'} />,
            saved ? 'Salvo' : 'Salvar', async () => {
              const next = !saved; setSaved(next);
              try { await bookmarkPost(item.id); } catch { setSaved(!next); }
            }, 'Salvar')}
          {btn(muted ? <VolumeX size={25} color="#fff" /> : <Volume2 size={25} color="#fff" />,
            muted ? 'Sem som' : 'Som', () => {
              const next = !muted; setMuted(next); playerRef.current?.setMuted(next); // eslint-disable-line react-hooks/refs -- controle do player
            }, muted ? 'Ativar som' : 'Silenciar')}
          {btn(<ShareIcon size={25} color="#fff" />, 'Enviar',
            () => Share.share({ message: postShareUrl(item.id) }).catch(() => {}), 'Compartilhar')}
        </View>
      </View>
    </View>
  );
}

export default function Shorts() {
  const { state, error, loading, refresh, signedIn } = useAppState();
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ postId?: string }>();
  useFocusEffect(React.useCallback(() => { refresh(true); }, [])); // eslint-disable-line react-hooks/exhaustive-deps
  const [boxH, setBoxH] = useState(0);
  const [index, setIndex] = useState(0);
  const [commentsFor, setCommentsFor] = useState<ShortVideo | null>(null);
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const listRef = useRef<FlatList<ShortVideo>>(null);
  const jumped = useRef(false);

  const initialIndex = Math.max(0, state.shorts.findIndex((s) => s.id === params.postId));
  useEffect(() => {
    if (!jumped.current && boxH > 0 && state.shorts.length && initialIndex > 0) {
      jumped.current = true;
      setIndex(initialIndex);
      requestAnimationFrame(() => {
        try { listRef.current?.scrollToIndex({ index: initialIndex, animated: false }); } catch {}
      });
    }
  }, [boxH, state.shorts.length, initialIndex]);

  // callback estável exigido pelo FlatList
  const onView = useRef(({ viewableItems }: { viewableItems: any[] }) => {
    if (viewableItems[0]) setIndex(viewableItems[0].index ?? 0);
    // eslint-disable-next-line react-hooks/refs
  }).current;

  const replies = commentsFor
    ? state.allPosts.filter((p) => p.replyToId === commentsFor.id)
        .sort((a, b) => (Date.parse(a.createdAt ?? '') || 0) - (Date.parse(b.createdAt ?? '') || 0))
    : [];

  const sendReply = async () => {
    if (!commentsFor || !reply.trim()) return;
    if (!signedIn) { setCommentsFor(null); router.push('/login' as any); return; }
    setBusy(true); setNotice(null);
    try {
      await createPost(reply.trim(), { replyToId: commentsFor.id });
      setReply('');
      await refresh(true);
    } catch (e: any) {
      setNotice(e?.message ?? 'Não foi possível comentar agora.');
    } finally { setBusy(false); }
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}
      onLayout={(e) => setBoxH(e.nativeEvent.layout.height)}>
      {state.shorts.length === 0
        ? <View style={{ flex: 1, justifyContent: 'center' }}>
            <EmptyState
              title={loading ? 'Carregando vídeos…' : 'Nenhum vídeo curto agora'}
              body={error
                ? 'Não foi possível atualizar agora. Toque em tentar de novo.'
                : 'Publique um post com vídeo e ele passa aqui em tela cheia, deslizando para cima.'} />
            <View style={{ alignItems: 'center', gap: 12 }}>
              <Pressable onPress={() => router.push('/compor' as any)}
                style={{ backgroundColor: '#EFF3F4', borderRadius: 999, height: 42, paddingHorizontal: 24, justifyContent: 'center' }}>
                <Text style={{ color: '#000', fontWeight: '700' }}>Publicar vídeo</Text>
              </Pressable>
              {error
                ? <Pressable onPress={() => refresh()}>
                    <Text style={{ color: '#8B8F98' }}>Tentar de novo</Text>
                  </Pressable>
                : null}
            </View>
          </View>
        : boxH > 0
          ? <FlatList ref={listRef} data={state.shorts} keyExtractor={(s) => s.id}
              pagingEnabled showsVerticalScrollIndicator={false}
              snapToInterval={boxH} decelerationRate="fast"
              getItemLayout={(_, i) => ({ length: boxH, offset: boxH * i, index: i })}
              initialScrollIndex={initialIndex}
              windowSize={3} initialNumToRender={2} maxToRenderPerBatch={2}
              onViewableItemsChanged={onView}
              viewabilityConfig={{ itemVisiblePercentThreshold: 70 }}
              onScrollToIndexFailed={() => {}}
              renderItem={({ item, index: i }) => (
                <ShortItem item={item} height={boxH} active={i === index}
                  near={Math.abs(i - index) <= 1} onComments={setCommentsFor} />
              )} />
          : null}
      <Pressable onPress={safeBack} hitSlop={10} accessibilityLabel="Voltar"
        style={{ position: 'absolute', top: insets.top + 10, left: 16, backgroundColor: 'rgba(0,0,0,0.45)', borderRadius: 999, padding: 8 }}>
        <ChevronLeft size={24} color="#fff" />
      </Pressable>
      <Text style={{ position: 'absolute', top: insets.top + 18, left: 64, color: '#fff', fontWeight: '700', fontSize: 17 }}>
        Shorts
      </Text>

      {/* Comentários por cima do vídeo, sem sair da tela */}
      <Sheet visible={!!commentsFor} onClose={() => { setCommentsFor(null); setNotice(null); }}>
        <View style={{ gap: 12 }}>
          <Text style={{ color: theme.text, fontWeight: '700', fontSize: 17 }}>
            Comentários{replies.length ? ` · ${replies.length}` : ''}
          </Text>
          {replies.length === 0
            ? <Text style={{ color: theme.muted, lineHeight: 20 }}>
                Sem comentários ainda. Seja a primeira pessoa a comentar.
              </Text>
            : replies.map((r) => (
                <View key={r.id} style={{ flexDirection: 'row', gap: 12 }}>
                  <Avatar user={r.author} size={36}
                    onPress={() => { setCommentsFor(null); router.push(`/perfil/${r.author.username}` as any); }} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <View style={{ flexDirection: 'row', gap: 5, alignItems: 'center' }}>
                      <Text numberOfLines={1} style={{ color: theme.text, fontWeight: '600', fontSize: 14, flexShrink: 1 }}>
                        {r.author.name}
                      </Text>
                      <Seals user={r.author} />
                      <Text numberOfLines={1} style={{ color: theme.muted, fontSize: 13, flexShrink: 1 }}>
                        @{r.author.username}
                      </Text>
                    </View>
                    <Text style={{ color: theme.text, lineHeight: 20 }}>{r.text}</Text>
                  </View>
                </View>
              ))}
          {notice ? <Text style={{ color: theme.muted, lineHeight: 19 }}>{notice}</Text> : null}
          <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
            <Avatar user={state.me} size={36} />
            <TextInput value={reply} onChangeText={setReply} placeholder="Comentar…"
              placeholderTextColor={theme.faint} maxLength={280}
              style={{
                flex: 1, backgroundColor: theme.input, color: theme.text, borderRadius: 999,
                paddingHorizontal: 16, paddingVertical: 11, fontSize: 15,
              }} />
            <Pressable onPress={sendReply} disabled={busy || !reply.trim()}
              accessibilityLabel="Enviar comentário"
              style={{
                backgroundColor: theme.publish, borderRadius: 999, paddingVertical: 11,
                paddingHorizontal: 18, opacity: !reply.trim() ? 0.45 : 1,
              }}>
              {busy
                ? <ActivityIndicator color={theme.publishText} />
                : <Text style={{ color: theme.publishText, fontWeight: '700' }}>Enviar</Text>}
            </Pressable>
          </View>
          {commentsFor
            ? <Pressable
                onPress={() => { const id = commentsFor.id; setCommentsFor(null); router.push(`/post/${id}` as any); }}
                style={{ alignSelf: 'flex-start', paddingVertical: 4 }}>
                <Text style={{ color: theme.muted, fontWeight: '600', fontSize: 13.5 }}>Abrir post completo</Text>
              </Pressable>
            : null}
        </View>
      </Sheet>
    </View>
  );
}
