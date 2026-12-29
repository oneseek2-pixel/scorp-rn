import React, { useEffect, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, Share, Text, View, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { Bookmark, Heart, MessageCircle, Repeat2, Share as ShareIcon, X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { bookmarkPost, likePost, postShareUrl, repostPost, toggleFollow } from '@/api/client';
import type { Post, User } from '@/api/types';
import { useAppState } from '@/state/AppState';
import { useTheme } from '@/theme';
import { Avatar, Seals, useModalMounted } from './ui';
import { safePushAfterClose } from '@/state/nav';

/**
 * Imagem fullscreen igual aos vídeos curtos: foto em tela cheia sem borda,
 * autor/legenda embaixo à esquerda e botões de ação DO LADO, em coluna
 * vertical à direita sobre a foto (não embaixo), sem cobrir a legenda.
 * Com post: curtir/comentar/repostar/salvar/compartilhar de verdade.
 * Nenhum handler derruba o app: autor/post faltando, rota e
 * compartilhamento são protegidos e toque repetido não alterna 2x.
 */
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
const safeShare = (message: string) => {
  try { Share.share({ message }).catch(() => {}); } catch {}
};

export function MediaFullscreen({ uri, user, post, caption, onClose }:
  { uri: string | null; user?: User | null; post?: Post; caption?: string; onClose: () => void }) {
  const { state, refresh, signedIn } = useAppState();
  const { heartColor } = useTheme();
  const likeColor = state.me?.premium && heartColor ? heartColor : '#FFFFFF';
  const win = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [chrome, setChrome] = useState(true);
  const [liked, setLiked] = useState(!!post?.liked);
  const [likes, setLikes] = useState(num(post?.likes));
  const [reposted, setReposted] = useState(!!post?.reposted);
  const [reposts, setReposts] = useState(num(post?.reposts));
  const [saved, setSaved] = useState(!!post?.bookmarked);
  const lastTap = useRef(0);
  const tapTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const busyRef = useRef<Set<string>>(new Set());
  const [heartAt, setHeartAt] = useState<{ x: number; y: number } | null>(null);
  const heartScale = useSharedValue(0);
  const heartOpacity = useSharedValue(0);
  const heartAnim = useAnimatedStyle(() => ({
    opacity: heartOpacity.value, transform: [{ scale: heartScale.value }],
  }));
  const [seenPostId, setSeenPostId] = useState(post?.id);
  if (seenPostId !== post?.id) {
    setSeenPostId(post?.id);
    setLiked(!!post?.liked); setLikes(num(post?.likes));
    setReposted(!!post?.reposted); setReposts(num(post?.reposts));
    setSaved(!!post?.bookmarked);
  }
  const [followOverride, setFollowOverride] = useState<{ userId: string; value: boolean } | null>(null);
  const followingDerived = !!user?.id && !!state.me
    && (state.followEdges?.[state.me.id] ?? []).includes(user.id);
  const following = followOverride && user?.id && followOverride.userId === user.id
    ? followOverride.value : followingDerived;
  useEffect(() => () => { if (tapTimer.current) clearTimeout(tapTimer.current); }, []);
  // Modal nunca desmonta aberto (janela fantasma comendo toque no Android):
  // guarda a ultima uri e fecha com visible=false.
  const [lastUri,setLastUri]=useState<string|null>(null);
  if(typeof uri==='string'&&uri&&uri!==lastUri) setLastUri(uri);
  const shownUri=(typeof uri==='string'&&uri)?uri:lastUri;
  const mounted = useModalMounted(!!uri);
  if (!shownUri || !mounted) return null;
  const close = () => { try { onClose(); } catch {} };
  const isMe = !!state.me && !!user?.id && user.id === state.me.id;
  const goProfile = () => {
    if (user?.username) { close(); safePushAfterClose(`/perfil/${encodeURIComponent(user.username)}`); }
  };
  const once = async (key: string, fn: () => Promise<void>) => {
    if (busyRef.current.has(key)) return;
    busyRef.current.add(key);
    try { await fn(); } catch {} finally { busyRef.current.delete(key); }
  };
  const doFollow = () => once('follow', async () => {
    if (!user?.id) return;
    if (!signedIn) { close(); safePushAfterClose('/login'); return; }
    const next = !following;
    setFollowOverride({ userId: user.id, value: next });
    try {
      await toggleFollow(user.id);
      try { refresh(true).catch(() => {}); } catch {}
    } catch { setFollowOverride({ userId: user.id, value: !next }); }
  });
  const doLike = (onlyLike = false) => once('like', async () => {
    if (!post?.id || (onlyLike && liked)) return;
    const next = !liked;
    setLiked(next); setLikes((v) => Math.max(0, v + (next ? 1 : -1)));
    try { await likePost(post.id); }
    catch { setLiked(!next); setLikes((v) => Math.max(0, v + (next ? -1 : 1))); }
  });
  const onTapPhoto = (e: any) => {
    const now = Date.now();
    if (now - lastTap.current < 300) {
      lastTap.current = 0;
      if (tapTimer.current) { clearTimeout(tapTimer.current); tapTimer.current = null; }
      setHeartAt({ x: num(e?.nativeEvent?.locationX), y: num(e?.nativeEvent?.locationY) });
      // eslint-disable-next-line react-hooks/immutability -- shared value do reanimated
      heartScale.value = 0.4; heartOpacity.value = 1;
      heartScale.value = withSequence(withSpring(1.25, { damping: 9, stiffness: 320 }),
        withSpring(1, { damping: 14, stiffness: 300 }), withTiming(1, { duration: 260 }));
      heartOpacity.value = withSequence(withTiming(1, { duration: 420 }), withTiming(0, { duration: 280 }));
      doLike(true);
      return;
    }
    lastTap.current = now;
    if (tapTimer.current) clearTimeout(tapTimer.current);
    tapTimer.current = setTimeout(() => { tapTimer.current = null; setChrome((c) => !c); }, 300);
  };
  // Botão da lateral: círculo transparente sobre a foto, rótulo embaixo.
  const btn = (icon: React.ReactNode, label: string, onPress: () => void, a11y: string) => (
    <Pressable onPress={() => { try { onPress(); } catch {} }} hitSlop={6} accessibilityLabel={a11y}
      style={({ pressed }) => ({ alignItems: 'center', gap: 2, width: 48, opacity: pressed ? 0.6 : 1 })}>
      <View style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}>
        {icon}
      </View>
      <Text numberOfLines={1} style={{ color: '#fff', fontSize: 11.5, fontWeight: '700',
        textShadowColor: 'rgba(0,0,0,0.65)', textShadowOffset: { width: 0, height: 1 },
        textShadowRadius: 3 }}>{label}</Text>
    </Pressable>
  );
  const text = caption ?? post?.text;
  return (
    <Modal visible={!!uri} transparent={false} animationType="fade" onRequestClose={close} statusBarTranslucent>
      <View style={{ flex: 1, backgroundColor: '#000' }}>
        <ScrollView style={{ flex: 1 }}
          contentContainerStyle={{ flexGrow: 1, alignItems: 'center', justifyContent: 'center' }}
          maximumZoomScale={4} minimumZoomScale={1} centerContent
          showsVerticalScrollIndicator={false} showsHorizontalScrollIndicator={false}>
          <Pressable onPress={onTapPhoto} accessibilityLabel="Foto em tela cheia">
            <Image source={{ uri: shownUri }} style={{ width: win.width, height: win.height }} contentFit="contain" />
          </Pressable>
        </ScrollView>
        {heartAt
          ? <Animated.View pointerEvents="none"
              style={[{ position: 'absolute', left: heartAt.x - 44, top: heartAt.y - 44,
                width: 88, height: 88, alignItems: 'center', justifyContent: 'center' }, heartAnim]}>
              <Heart size={84} color={likeColor} fill={likeColor} strokeWidth={1.4} />
            </Animated.View>
          : null}
        {chrome
          ? <>
              <Pressable onPress={close} hitSlop={10} accessibilityLabel="Fechar imagem"
                style={{ position: 'absolute', top: insets.top + 10, left: 16,
                  backgroundColor: 'rgba(0,0,0,0.45)', borderRadius: 999, padding: 8 }}>
                <X size={24} color="#fff" />
              </Pressable>
              {/* Autor + legenda embaixo à esquerda, sem passar por baixo da lateral */}
              <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 84, bottom: 0,
                paddingLeft: 16, paddingRight: 8, paddingBottom: insets.bottom + 20, gap: 10 }}>
                {user
                  ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                      <Avatar user={user} size={42}
                        onPress={user.username ? goProfile : undefined} />
                      <Pressable onPress={goProfile} disabled={!user.username}
                        style={{ flex: 1, minWidth: 0 }}>
                        <View style={{ flexDirection: 'row', gap: 4, alignItems: 'center' }}>
                          <Text numberOfLines={1} style={{ color: '#fff', fontWeight: '800',
                            fontSize: 15.5, flexShrink: 1,
                            textShadowColor: 'rgba(0,0,0,0.65)',
                            textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3 }}>
                            {user.name ?? 'Scorp'}
                          </Text>
                          <Seals user={user} />
                        </View>
                        {user.username
                          ? <Text numberOfLines={1} style={{ color: 'rgba(255,255,255,0.85)', fontSize: 13,
                              textShadowColor: 'rgba(0,0,0,0.65)',
                              textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3 }}>
                              @{user.username}
                            </Text>
                          : null}
                      </Pressable>
                      {!isMe && user.id
                        ? <Pressable onPress={doFollow}
                            style={{ backgroundColor: following ? 'rgba(255,255,255,0.22)' : '#eff3f4',
                              borderRadius: 999, paddingVertical: 8, paddingHorizontal: 16 }}>
                            <Text style={{ color: following ? '#fff' : '#000', fontWeight: '800', fontSize: 13.5 }}>
                              {following ? 'Seguindo' : 'Seguir'}
                            </Text>
                          </Pressable>
                        : null}
                    </View>
                  : null}
                {text
                  ? <Text style={{ color: '#fff', lineHeight: 20,
                      textShadowColor: 'rgba(0,0,0,0.65)',
                      textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3 }}
                      numberOfLines={3}>{text}</Text>
                  : null}
              </View>
              {/* Ações DO LADO: coluna vertical à direita sobre a foto */}
              <View pointerEvents="box-none" style={{ position: 'absolute', right: 10, bottom: insets.bottom + 20,
                alignItems: 'center', gap: 14, backgroundColor: 'rgba(18,18,20,0.55)',
                borderRadius: 999, paddingVertical: 16, paddingHorizontal: 6 }}>
                {post?.id
                  ? btn(<MessageCircle size={24} color="#fff" />, String(num(post.comments) || ''),
                      () => { close(); safePushAfterClose(`/post/${encodeURIComponent(post.id)}`); },
                      'Comentários')
                  : null}
                {post?.id
                  ? btn(<Repeat2 size={25} color={reposted ? '#1FA37A' : '#fff'} />,
                      String(reposts || ''),
                      // eslint-disable-next-line react-hooks/refs -- handler de toque, não render
                      () => once('repost', async () => {
                        const next = !reposted; setReposted(next);
                        setReposts((v) => Math.max(0, v + (next ? 1 : -1)));
                        try { await repostPost(post.id); }
                        catch { setReposted(!next); setReposts((v) => Math.max(0, v + (next ? -1 : 1))); }
                      }), 'Repostar')
                  : null}
                {post?.id
                  ? btn(<Heart size={24} color={liked ? likeColor : '#fff'}
                        fill={liked ? likeColor : 'transparent'} />,
                      String(likes || ''),
                      // eslint-disable-next-line react-hooks/refs -- handler de toque, não render
                      () => doLike(), liked ? 'Descurtir' : 'Curtir')
                  : null}
                {post?.id
                  ? btn(<Bookmark size={23} color="#fff" fill={saved ? '#fff' : 'transparent'} />,
                      saved ? 'Salvo' : 'Salvar',
                      // eslint-disable-next-line react-hooks/refs -- handler de toque, não render
                      () => once('save', async () => {
                        const next = !saved; setSaved(next);
                        try { await bookmarkPost(post.id); } catch { setSaved(!next); }
                      }), 'Salvar')
                  : null}
                {btn(<ShareIcon size={23} color="#fff" />, 'Enviar',
                  () => safeShare(post?.id ? postShareUrl(post.id) : shownUri), 'Compartilhar')}
              </View>
            </>
          : null}
      </View>
    </Modal>
  );
}
