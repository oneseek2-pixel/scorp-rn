import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, FlatList, KeyboardAvoidingView, Modal, Platform, Pressable,
  ScrollView, Text, TextInput, View, useWindowDimensions,
} from 'react-native';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { safeBack, safePush, safePushAfterClose } from '@/state/nav';
import {
  Bookmark, ChevronDown, ChevronLeft, ChevronUp, Heart, MessageCircle, MoreHorizontal, Repeat2,
  Share as ShareIcon, X,
} from 'lucide-react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated from 'react-native-reanimated';
import { Avatar, EmptyState, Seals, Sheet } from '@/components/ui';
import { ShareSheet } from '@/components/ShareSheet';
import { bookmarkPost, createPost, fetchPostsPage, likePost, postShareUrl, recordViews, repostPost, toggleFollow } from '@/api/client';
import { ScorpVideoPlayer } from '@/components/ScorpVideoPlayer';
import { LikeHeartIcon, useBigHeart, useLikePop } from '@/components/LikeHeart';
import { useAppState } from '@/state/AppState';
import type { ShortVideo } from '@/api/types';
import { numericText, spacing, useTheme } from '@/theme';
import { stripScorpVideoLink } from '@/api/scorpLink';
import { OriginalVideoPreview } from '@/components/OriginalVideo';
import { emptyInterests, loadInterests, orderShorts, recordWatch, type Interests } from '@/state/interests';

/**
 * Só vídeos curtos, igual ao site: fullscreen de verdade sem borda
 * (cover), deslizar passa de um para outro, dois toques = coração
 * grande ROSA preenchido com pop/spring no ponto do toque (sem
 * círculo) e curtida rosa na fileira; um toque pausa/toca no player próprio (progresso fino, tempo, mudo,
 * tela cheia própria, sem controle nativo do celular). Autor/legenda embaixo e botões de ação EMBAIXO, em
 * fileira horizontal (curtir, comentar, repost, compartilhar) numa
 * pill sobre o vídeo, sem cobrir a legenda nem os controles.
 * Comentários abrem em folha de vidro transparente (leve desfoque, sem contorno, cor do tema), um modal
 * por vez, fechando por toque fora / voltar.
 * Só o vídeo ativo (e o vizinho) tem player — player em todos
 * derrubava o app. Nenhum handler derruba o app: dado faltando,
 * rota e compartilhamento são protegidos e ação repetida no mesmo
 * botão não dispara duas vezes.
 */
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
/* safePush vem de @/state/nav: trava anti toque-duplo, sem tela duplicada */

/**
 * Comentários dos Curtos igual ao print (02/01): folha que sobe por
 * cima do vídeo — vídeo pequeno no topo, post (autor/legenda/
 * contadores), respostas rolando e responder fixo embaixo.
 * UM modal montado por vez: vários Modals montados juntos no
 * Android faziam o modal dos três pontinhos não aparecer.
 */
function CommentsSheet({ item, replies, reply, setReply, busy, notice, onClose, onSend, onOpenPost, onOpenProfile }: {
  item: ShortVideo;
  replies: any[];
  reply: string; setReply: (v: string) => void;
  busy: boolean; notice: string | null;
  onClose: () => void; onSend: () => void;
  onOpenPost: () => void; onOpenProfile: (username: string) => void;
}) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { state } = useAppState();
  const [likedReplies, setLikedReplies] = useState<Record<string, boolean>>({});
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
            backgroundColor: 'rgba(0,0,0,0.45)' }}
          onPress={onClose} accessibilityLabel="Fechar comentários" />
        <View style={{ height: '84%', backgroundColor: theme.bg,
          borderTopLeftRadius: 24, borderTopRightRadius: 24, overflow: 'hidden' }}>
          <View style={{ alignItems: 'center', paddingTop: 10 }}>
            <View style={{ width: 40, height: 4, borderRadius: 999,
              backgroundColor: theme.dark ? '#3A3F44' : '#CFD9DE' }} />
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center',
            paddingHorizontal: spacing.lg, paddingVertical: 10 }}>
            <Text style={{ flex: 1, color: theme.text, fontWeight: '800', fontSize: 17 }}>
              Respostas{replies.length ? ` · ${replies.length}` : ''}
            </Text>
            <Pressable onPress={onClose} hitSlop={10} accessibilityLabel="Fechar respostas"
              style={{ width: 32, height: 32, alignItems: 'center', justifyContent: 'center' }}>
              <X size={20} color={theme.text} />
            </Pressable>
          </View>
          {/* Vídeo pequeno no topo + post */}
          <Pressable onPress={onOpenPost} accessibilityRole="button"
            accessibilityLabel="Abrir post completo"
            style={({ pressed }) => ({ flexDirection: 'row', gap: 12,
              paddingHorizontal: spacing.lg, paddingBottom: 14,
              borderBottomWidth: 1, borderBottomColor: theme.border,
              opacity: pressed ? 0.7 : 1 })}>
            {item.posterUrl
              ? <Image source={{ uri: item.posterUrl }} contentFit="cover"
                  style={{ width: 54, height: 72, borderRadius: 10,
                    backgroundColor: theme.surfaceMuted }} />
              : <View style={{ width: 54, height: 72, borderRadius: 10,
                  backgroundColor: '#111214', alignItems: 'center', justifyContent: 'center' }}>
                  <MessageCircle size={20} color="#fff" /></View>}
            <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
              {!item.categoryFeed ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Avatar user={item.author ?? null} size={22} />
                <Text numberOfLines={1} style={{ color: theme.text, fontWeight: '700',
                  fontSize: 14.5, flexShrink: 1 }}>{item.author?.name ?? 'Scorp'}</Text>
                {item.author ? <Seals user={item.author} /> : null}
                {item.author?.username
                  ? <Text numberOfLines={1} style={{ color: theme.muted, fontSize: 13, flexShrink: 1 }}>
                      @{item.author.username}</Text> : null}
              </View> : null}
              {item.caption
                ? <Text style={{ color: theme.text, fontSize: 15, lineHeight: 20 }} numberOfLines={2}>
                    {item.caption}</Text> : null}
              <View style={{ flexDirection: 'row', gap: 18, alignItems: 'center', paddingTop: 2 }}>
                <View style={{ flexDirection: 'row', gap: 4, alignItems: 'center' }}>
                  <MessageCircle size={16} color={theme.muted} />
                  <Text style={{ color: theme.muted, fontSize: 13, ...numericText }}>{num(item.comments) || ''}</Text></View>
                <View style={{ flexDirection: 'row', gap: 4, alignItems: 'center' }}>
                  <Repeat2 size={17} color={theme.muted} />
                  <Text style={{ color: theme.muted, fontSize: 13, ...numericText }}>{num(item.reposts) || ''}</Text></View>
                <View style={{ flexDirection: 'row', gap: 4, alignItems: 'center' }}>
                  <Heart size={16} color={theme.muted} />
                  <Text style={{ color: theme.muted, fontSize: 13, ...numericText }}>{num(item.likes) || ''}</Text></View>
              </View>
            </View>
          </Pressable>
          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingVertical: 14, gap: 16 }}>
            {replies.length === 0
              ? <Text style={{ color: theme.muted, lineHeight: 20 }}>
                  Sem respostas ainda. Seja a primeira pessoa a responder.
                </Text>
              : replies.map((r) => {
                  const liked = likedReplies[r.id] ?? !!r.liked;
                  return <View key={r.id} style={{ flexDirection: 'row', gap: 12 }}>
                    <Avatar user={r.author ?? null} size={40}
                      onPress={r.author?.username ? () => onOpenProfile(r.author.username) : undefined} />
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
                    <Pressable hitSlop={8}
                      accessibilityLabel={liked ? 'Descurtir resposta' : 'Curtir resposta'}
                      onPress={async () => {
                        setLikedReplies(o => ({ ...o, [r.id]: !liked }));
                        try { await likePost(r.id); }
                        catch { setLikedReplies(o => ({ ...o, [r.id]: liked })); }
                      }}
                      style={{ alignItems: 'center', gap: 2, paddingTop: 2 }}>
                      <Heart size={18} color={liked ? '#F91880' : theme.muted}
                        fill={liked ? '#F91880' : 'transparent'} />
                      {num(r.likes) + (liked && !r.liked ? 1 : 0) > 0
                        ? <Text style={{ color: theme.muted, fontSize: 12, ...numericText }}>
                            {num(r.likes) + (liked && !r.liked ? 1 : 0)}</Text> : null}
                    </Pressable>
                  </View>;
                })}
            {notice ? <Text style={{ color: theme.muted, lineHeight: 19 }}>{notice}</Text> : null}
          </ScrollView>
          <View style={{ paddingHorizontal: spacing.lg, paddingTop: 8,
            paddingBottom: insets.bottom + 10, gap: 8,
            borderTopWidth: 1, borderTopColor: theme.border,
            backgroundColor: theme.bg }}>
            <OriginalVideoPreview text={reply} />
            <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
              <Avatar user={state.me ?? null} size={40} />
              <TextInput value={reply} onChangeText={setReply} placeholder="Responder…"
                placeholderTextColor={theme.faint} maxLength={280}
                style={{ flex: 1, backgroundColor: theme.input, color: theme.text,
                  borderRadius: 999, paddingHorizontal: 16, paddingVertical: 11, fontSize: 15 }} />
              <Pressable onPress={onSend} disabled={busy || !reply.trim()}
                accessibilityLabel="Enviar resposta"
                style={{ backgroundColor: theme.publish, borderRadius: 999,
                  paddingVertical: 11, paddingHorizontal: 18, opacity: !reply.trim() ? 0.45 : 1 }}>
                {busy
                  ? <ActivityIndicator color={theme.publishText} />
                  : <Text style={{ color: theme.publishText, fontWeight: '700' }}>Enviar</Text>}
              </Pressable>
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function ShortItem({ item, height, active, near, onComments, onShare }: {
  item: ShortVideo; height: number; active: boolean; near: boolean;
  onComments: (item: ShortVideo) => void; onShare: (item: ShortVideo) => void;
}) {
  const { state, refresh, signedIn } = useAppState();
  const insets = useSafeAreaInsets();
  const author = item?.author ?? null;
  const authorId = author?.id ?? '';
  const username = author?.username ?? '';
  const [liked, setLiked] = useState(!!item?.liked);
  const [likes, setLikes] = useState(num(item?.likes));
  const [reposted, setReposted] = useState(!!item?.reposted);
  const [saved, setSaved] = useState(!!item?.bookmarked);
  const [reposts, setReposts] = useState(num(item?.reposts));
  const [followOverride, setFollowOverride] = useState<{ userId: string; value: boolean } | null>(null);
  const [captionOpen, setCaptionOpen] = useState(false);
  const followingDerived = !!state.me && !!authorId
    && (state.followEdges?.[state.me.id] ?? []).includes(authorId);
  const following = followOverride && authorId && followOverride.userId === authorId
    ? followOverride.value : followingDerived;
  const busyRef = useRef<Set<string>>(new Set());
  const { burst: burstHeart, node: bigHeart } = useBigHeart();
  const { style: railHeartAnim, pop: popHeart, node: likeBurst } = useLikePop();

  /** Uma ação por vez por botão: toque duplo não alterna duas vezes. */
  const once = async (key: string, fn: () => Promise<void>) => {
    if (busyRef.current.has(key)) return;
    busyRef.current.add(key);
    try { await fn(); } catch {} finally { busyRef.current.delete(key); }
  };

  const doLike = (onlyLike = false) => once('like', async () => {
    if (!item?.id) return;
    if (onlyLike && liked) { popHeart(true); return; } // já curtido: só o pop, sem descurtir
    const next = !liked;
    popHeart(next);
    setLiked(next); setLikes((v) => Math.max(0, v + (next ? 1 : -1)));
    try { await likePost(item.id); }
    catch { setLiked(!next); setLikes((v) => Math.max(0, v + (next ? -1 : 1))); }
  });

  const isMe = !!state.me && !!authorId && authorId === state.me.id;
  const openProfile = () => { if (username) safePush(`/perfil/${encodeURIComponent(username)}`); };
  // Botão da fileira de baixo: transparente sobre o vídeo, rótulo embaixo.
  const btn = (icon: React.ReactNode, label: string, onPress: () => void, a11y: string,
    circle = false) => (
    <Pressable onPress={() => { try { onPress(); } catch {} }} hitSlop={4} accessibilityLabel={a11y}
      style={({ pressed }) => ({ ...(circle ? { width: 46 } : { flex: 1 }),
        height: 46, borderRadius: 999, marginHorizontal: 3,
        backgroundColor: 'rgba(255,255,255,0.26)', flexDirection: 'row', alignItems: 'center',
        justifyContent: 'center', gap: 6, opacity: pressed ? 0.65 : 1 })}>
      {icon}
      {label ? <Text numberOfLines={1} style={{ color: '#fff', fontSize: 13.5, fontWeight: '800', ...numericText }}>{label}</Text> : null}
    </Pressable>
  );

  return (
    <View style={{ height, backgroundColor: '#111214', overflow: 'hidden' }}>
      {item?.posterUrl
        ? <Image source={{ uri: item.posterUrl }} contentFit="cover"
            style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
        : null}
      {item?.videoUrl && near
        ? <ScorpVideoPlayer url={item.videoUrl} poster={item.posterUrl}
            autoPlay active={active} contentFit="cover" shortsBar
            onDoubleTap={(x, y) => { burstHeart(x, y); doLike(true); }}
            onWatch={(sec, dur) => recordWatch(item, sec, dur)} />
        : null}
      {!item?.videoUrl
        ? <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: '#8B8F98' }}>Vídeo indisponível</Text>
          </View>
        : null}
      {bigHeart}
      {/* Autor + legenda acima dos controles do player e da fileira de ações */}
      <View pointerEvents="box-none" style={{
        position: 'absolute', left: 0, right: 0, bottom: 0,
        paddingLeft: spacing.lg, paddingRight: spacing.lg,
        paddingBottom: insets.bottom + 128, gap: 10,
      }}>
        {/* Pais/tema oficial: sem foto/@/nome/seguir — so video+descricao */}
        {!item?.categoryFeed ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ borderWidth: 2, borderColor: '#fff', borderRadius: 999 }}>
            <Avatar user={author} size={40} onPress={username ? openProfile : undefined} />
          </View>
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
                  backgroundColor: 'rgba(255,255,255,0.28)',
                  borderRadius: 999, height: 36, paddingHorizontal: 18, justifyContent: 'center',
                }}>
                <Text style={{ color: '#fff', fontWeight: '700', fontSize: 14 }}>
                  {following ? 'Seguindo' : 'Seguir'}
                </Text>
              </Pressable>
            : null}
        </View> : null}
        {(item?.originalPostId ? stripScorpVideoLink(item.caption ?? '') : item?.caption)
          ? <View style={{ gap: 2 }}>
              <Text style={{ color: '#fff', fontSize: 15.5, lineHeight: 21, fontWeight: '700',
                  textShadowColor: 'rgba(0,0,0,0.65)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3 }}
                  numberOfLines={captionOpen ? undefined : 2}>{item.originalPostId ? stripScorpVideoLink(item.caption ?? '') : item.caption}</Text>
              {(item.caption ?? '').length > 90
                ? <Pressable onPress={() => setCaptionOpen(!captionOpen)} hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel={captionOpen ? 'Mostrar menos' : 'Mostrar mais'}
                    accessibilityState={{ expanded: captionOpen }}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 2, alignSelf: 'flex-start' }}>
                    <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 14, fontWeight: '600' }}>
                      {captionOpen ? 'Mostrar menos' : 'Mostrar mais'}</Text>
                    {captionOpen
                      ? <ChevronUp size={16} color="rgba(255,255,255,0.85)" />
                      : <ChevronDown size={16} color="rgba(255,255,255,0.85)" />}
                  </Pressable>
                : null}
            </View>
          : null}
      </View>
      {/* Ações EMBAIXO: fileira horizontal curtir > comentar > repost >
          compartilhar, numa pill de vidro escuro (sem BlurView no
          Android: translúcido sólido legível sobre qualquer vídeo),
          acima da barra de progresso e sem cobrir autor/legenda. */}
      <View pointerEvents="box-none" style={{
        position: 'absolute', left: 12, right: 12, bottom: insets.bottom + 62,
        flexDirection: 'row', alignItems: 'center',
      }}>
        {btn(<MessageCircle size={23} color="#fff" />, String(num(item?.comments) || ''),
          () => { if (item?.id) onComments(item); }, 'Comentários')}
        {btn(<Repeat2 size={24} color="#fff" fill={reposted ? '#fff' : 'transparent'} />, String(reposts || ''),
          // eslint-disable-next-line react-hooks/refs -- handler de toque, não render
          () => once('repost', async () => {
            if (!item?.id) return;
            const next = !reposted; setReposted(next);
            setReposts((v) => Math.max(0, v + (next ? 1 : -1)));
            try { await repostPost(item.id); }
            catch { setReposted(!next); setReposts((v) => Math.max(0, v + (next ? -1 : 1))); }
          }), 'Repostar')}
        {btn(<View><Animated.View style={railHeartAnim}><LikeHeartIcon liked={liked} size={24} idleColor="#fff" /></Animated.View>{likeBurst}</View>,
          String(likes || ''),
          // eslint-disable-next-line react-hooks/refs -- handler de toque, não render
          () => doLike(), liked ? 'Descurtir' : 'Curtir')}
        {btn(<Bookmark size={22} color="#fff" fill={saved ? '#fff' : 'transparent'} />, '',
          () => once('save', async () => {
            if (!item?.id) return; const next = !saved; setSaved(next);
            try { await bookmarkPost(item.id); } catch { setSaved(!next); }
          }), saved ? 'Remover dos salvos' : 'Salvar', true)}
        {btn(<ShareIcon size={22} color="#fff" />, '',
          () => { if (item?.id) onShare(item); }, 'Compartilhar', true)}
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
  // Abrir pelo vídeo do feed (?postId=): já nasce nesse vídeo, ativo
  // e tocando — não no primeiro da lista.
  const shortsNow = (state.shorts ?? []).filter((s) => !!s?.id);
  const foundNow = params?.postId ? shortsNow.findIndex((s) => s.id === params.postId) : -1;
  const [boxH, setBoxH] = useState(0);
  const [index, setIndex] = useState(foundNow > 0 ? foundNow : 0);
  const [commentsFor, setCommentsFor] = useState<ShortVideo | null>(null);
  const [shareFor, setShareFor] = useState<ShortVideo | null>(null);
  const [optionsFor, setOptionsFor] = useState<ShortVideo | null>(null);
  const winH = useWindowDimensions().height;
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const listRef = useRef<FlatList<ShortVideo>>(null);
  const jumped = useRef(false);

  const [interests, setInterests] = useState<Interests>(emptyInterests());
  useEffect(() => { loadInterests().then(setInterests).catch(() => {}); }, []);
  const frozenShorts = useRef<ShortVideo[] | null>(null);
  const shortsRaw = (state.shorts ?? []).filter((s) => !!s?.id);
  if (!frozenShorts.current && shortsRaw.length)
    frozenShorts.current = orderShorts(shortsRaw, interests, {
      loggedOut: !state.me, meId: state.me?.id ?? '',
      startId: params?.postId ?? '' });
  const [extraShorts,setExtraShorts]=useState<ShortVideo[]>([]);
  const pageRef=useRef({offset:300,loading:false,done:false});
  const baseShorts = frozenShorts.current ?? shortsRaw;
  const shorts = [...baseShorts,...extraShorts.filter(x=>!baseShorts.some(y=>y.id===x.id))];
  const loadMoreShorts=React.useCallback(async()=>{
    const pg=pageRef.current; if(pg.loading||pg.done) return; pg.loading=true;
    try{ const r=await fetchPostsPage('shorts',pg.offset,300);
      if(!r.posts.length){ pg.done=true; return; }
      pg.offset=r.nextOffset??(pg.offset+r.posts.length);
      setExtraShorts(prev=>[...prev,...r.posts.filter(x=>x.videoUrl).map(x=>({id:x.id,author:x.author,caption:x.text,videoUrl:x.videoUrl,posterUrl:x.posterUrl??x.imageUrl,shortsOnly:x.shortsOnly,likes:x.likes,comments:x.comments,reposts:x.reposts,views:x.views,liked:x.liked,reposted:x.reposted,bookmarked:x.bookmarked,originalPostId:x.originalPostId,originalAuthorId:x.originalAuthorId,categoryFeed:x.categoryFeed,category:x.category,createdAt:x.createdAt}))]);
    }catch{}finally{ pg.loading=false; }
  },[]);
  useEffect(()=>{ const cur=shorts[index]; if(cur?.id) recordViews([cur.id]);
    if(index>=shorts.length-20) loadMoreShorts(); },[index,shorts.length]);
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
    <View style={{ flex: 1, backgroundColor: shorts.length ? '#111214' : theme.bg }}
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
              onEndReached={loadMoreShorts} onEndReachedThreshold={2}
              renderItem={({ item, index: i }) => (
                <ShortItem item={item} height={boxH} active={i === index}
                  near={Math.abs(i - index) <= 1} onComments={setCommentsFor}
                  onShare={(it) => { setCommentsFor(null); setShareFor(it); }} />
              )} />}
      <Pressable onPress={() => { try { safeBack(); } catch {} }} hitSlop={10} accessibilityLabel="Voltar"
        style={{ position: 'absolute', top: insets.top + 10, left: 16,
          width: 40, height: 40, alignItems: 'center', justifyContent: 'center',
          backgroundColor: shorts.length ? 'rgba(255,255,255,0.26)' : theme.surfaceMuted,
          borderRadius: 999 }}>
        <ChevronLeft size={24} color={shorts.length ? '#fff' : theme.text} />
      </Pressable>
      {shorts.length ? <Pressable hitSlop={10} accessibilityLabel="Opções do vídeo"
        onPress={() => { setCommentsFor(null); setShareFor(null);
          setOptionsFor(shorts[Math.min(index, shorts.length - 1)] ?? null); }}
        style={{ position: 'absolute', top: insets.top + 10, right: 16,
          width: 40, height: 40, alignItems: 'center', justifyContent: 'center',
          backgroundColor: 'rgba(255,255,255,0.26)', borderRadius: 999 }}>
        <MoreHorizontal size={22} color="#fff" />
      </Pressable> : null}

      {/* UM modal montado por vez (Android): comentários OU três
          pontinhos OU compartilhar — modal fantasma montado junto
          fazia o dos três pontinhos não aparecer. */}
      {commentsFor
        ? <CommentsSheet item={commentsFor} replies={replies}
            reply={reply} setReply={setReply} busy={busy} notice={notice}
            onClose={() => { setCommentsFor(null); setNotice(null); }}
            onSend={() => { sendReply().catch(() => {}); }}
            onOpenPost={() => { const id = commentsFor.id; setCommentsFor(null);
              safePushAfterClose(`/post/${encodeURIComponent(id)}`); }}
            onOpenProfile={(u) => { setCommentsFor(null);
              safePushAfterClose(`/perfil/${encodeURIComponent(u)}`); }} />
        : optionsFor
        ? <Sheet visible onClose={() => setOptionsFor(null)}>
            <View style={{ gap: 4 }}>
              {optionsFor.author?.username && !optionsFor.categoryFeed ? <Pressable
                onPress={() => { const u = optionsFor.author.username; setOptionsFor(null);
                  safePushAfterClose(`/perfil/${encodeURIComponent(u)}`); }}
                style={({ pressed }) => ({ minHeight: 48, justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>
                <Text style={{ color: theme.text, fontWeight: '600', fontSize: 15.5 }}>
                  Ver perfil de @{optionsFor.author.username}</Text></Pressable> : null}
              {optionsFor.id ? <Pressable
                onPress={() => { const id = optionsFor.id; setOptionsFor(null);
                  safePushAfterClose(`/post/${encodeURIComponent(id)}`); }}
                style={({ pressed }) => ({ minHeight: 48, justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>
                <Text style={{ color: theme.text, fontWeight: '600', fontSize: 15.5 }}>Abrir post completo</Text>
              </Pressable> : null}
              <Pressable
                onPress={() => { const it = optionsFor; setOptionsFor(null);
                  setTimeout(() => setShareFor(it), 280); }}
                style={({ pressed }) => ({ minHeight: 48, justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>
                <Text style={{ color: theme.text, fontWeight: '600', fontSize: 15.5 }}>Compartilhar vídeo</Text>
              </Pressable>
            </View>
          </Sheet>
        : shareFor
        ? <ShareSheet visible onClose={() => setShareFor(null)}
            url={shareFor.id ? postShareUrl(shareFor.id) : ''} title="Compartilhar vídeo"
            onDone={setNotice} />
        : null}
      {notice && !commentsFor ? <Pressable onPress={() => setNotice(null)}
        style={{ position: 'absolute', left: 16, right: 16, bottom: insets.bottom + 196,
          backgroundColor: theme.modal, borderRadius: 16, padding: 14 }}>
        <Text style={{ color: theme.text, textAlign: 'center', fontWeight: '600' }}>{notice}</Text>
      </Pressable> : null}
    </View>
  );
}
