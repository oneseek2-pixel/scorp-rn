import React, { useEffect, useRef, useState } from 'react';
import { Animated, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Share, Switch, Text, TextInput, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AnimatedRe, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { ArrowUp, Captions, CaptionsOff, Check, ChevronDown, ChevronRight, EyeOff, Flag, Globe, Hand, Heart, Info, Link2, MessageCircle, Mic, MicOff, MoreHorizontal, Plus, ScrollText, Settings2, Share as ShareIcon, ShieldCheck, SquarePen, UserPlus, Users, X } from 'lucide-react-native';
import { Image } from 'expo-image';
import { approveSpeaker, endSpace, isTestAccount, joinSpace, leaveSpace, reactSpace, removeSharedPost, reportSpace, requestToSpeak, sendMessage, sendSpaceMessage, sharePostToSpace, startConversation } from '@/api/client';
import { spaceShareUrl } from '@/api/scorpLink';
import type { User } from '@/api/types';
import { useAppState } from '@/state/AppState';
import { HEART_PINK, numericText, radius, spacing, useTheme } from '@/theme';
import { Avatar, GlassSheetSurface, Seals, useModalMounted, ModalBackdrop } from './ui';
import { SpaceCard, spaceListenerCount } from './SpaceCard';
import { SpaceAudio } from './CallScreen';
import { safePushAfterClose } from '@/state/nav';
import { GrayBtn, Notice } from './common';

export { SpaceCard };

const WELCOME_KEY = 'scorp.spacesWelcomeSeen';
const CAPTIONS_KEY = 'scorp.spaceCaptions';
const PURPLE = '#7856FF';
const safeShare = (message: string) => { try { Share.share({ message }).catch(() => {}); } catch {} };

type Mode = 'welcome' | 'preview' | 'full' | 'menu' | 'share' | 'shareDm' | 'listeners'
  | 'chat' | 'invite' | 'picker' | 'confirmEnd' | 'about' | 'settings' | 'rules' | 'report';

/** Folha (prévia/menus) na cor do tema, sem contorno, um modal por vez. */
function GlassSheet({ visible = true, onClose, children }:
  { visible?: boolean; onClose: () => void; children: React.ReactNode }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const y = useSharedValue(240);
  useEffect(() => { y.value = withSpring(0, { damping: 26, stiffness: 260, mass: 0.9 }); setTimeout(() => { try { y.value = 0; } catch {} }, 220); }, [y]);
  const anim = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  const close = () => { try { onClose(); } catch {} };
  const mounted = useModalMounted(visible); if (!mounted) return null;
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close} statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1, justifyContent: 'flex-end' }}>
        <ModalBackdrop/><Pressable style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: theme.overlay }}
          onPress={close} accessibilityLabel="Fechar" />
        <AnimatedRe.View style={[{ maxHeight: '86%', marginHorizontal: 8, marginBottom: insets.bottom + 8,
          borderRadius: 24, overflow: 'hidden', backgroundColor: theme.modal, borderWidth: 0, elevation: 0, shadowOpacity: 0 }, anim]}>
          <GlassSheetSurface style={{ backgroundColor: theme.modal, paddingTop: 12 }}>
            <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: spacing.xl, paddingBottom: spacing.xl }}>
              {children}
            </ScrollView>
          </GlassSheetSurface>
        </AnimatedRe.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** Coração que sobe ao reagir (só transform/opacity). */
function FloatingHeart({ x, onDone }: { x: number; onDone: () => void }) {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: 1400, useNativeDriver: true })
      .start(() => onDone());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return <Animated.View pointerEvents="none" style={{ position: 'absolute', bottom: 90, left: x,
    opacity: v.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 1, 0] }),
    transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -170] }) },
      { scale: v.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0.6, 1.15, 1] }) }] }}>
    <Heart size={30} color={HEART_PINK} fill={HEART_PINK} />
  </Animated.View>;
}

/**
 * Space (vídeo 185s recriado na identidade Scorp): folha prévia ->
 * tela cheia. Boas-vindas uma vez só, ouvir anonimamente (não entra
 * na grade), grade 4 colunas, posts compartilhados em carrossel,
 * barra inferior mic/solicitação, convidar, coração, comentários em
 * folha, menu ... completo. Legenda só com transcrição real do
 * servidor — sem inventar texto. Áudio ao vivo ainda sem canal no
 * app: presença/pedidos/posts/chat/reação são reais.
 */
export function SpaceSheet({ spaceId, onClose, initialMode = 'preview' }:
  { spaceId: string | null; onClose: () => void; initialMode?: 'preview' | 'full' }) {
  const { theme } = useTheme(); const insets = useSafeAreaInsets();
  const { state, refresh, signedIn } = useAppState();
  const [notice, setNotice] = useState<string | null>(null);
  const [muted, setMuted] = useState(true);
  const [mode, setMode] = useState<Mode | null>(null);
  const [from, setFrom] = useState<'preview' | 'full'>('preview');
  const [busy, setBusy] = useState(false);
  const [anonymous, setAnonymous] = useState(false);
  const [captionsOn, setCaptionsOn] = useState(false);
  const [chatText, setChatText] = useState(''); const [sendingChat, setSendingChat] = useState(false);
  const [hearts, setHearts] = useState<{ id: number; x: number }[]>([]);
  const [localReactions, setLocalReactions] = useState(0);
  const [seenSpaceId, setSeenSpaceId] = useState(spaceId);
  if (seenSpaceId !== spaceId) {
    setSeenSpaceId(spaceId); setMode(null); setAnonymous(false);
    setNotice(null); setLocalReactions(0); setHearts([]);
  }
  const safeRefresh = () => { try { refresh(true).catch(() => {}); } catch {} };
  useEffect(() => {
    if (!spaceId) return;
    safeRefresh();
    AsyncStorage.getItem(CAPTIONS_KEY).then(v => setCaptionsOn(v === '1')).catch(() => {});
    AsyncStorage.getItem(WELCOME_KEY).then(v => {
      setMode(prev => prev ?? (v === '1' ? initialMode : 'welcome'));
    }).catch(() => setMode(prev => prev ?? initialMode));
    const t = setInterval(safeRefresh, 10000); return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spaceId]);
  const [lastSpaceId, setLastSpaceId] = useState<string | null>(spaceId);
  if (spaceId && spaceId !== lastSpaceId) setLastSpaceId(spaceId);
  const effectiveId = spaceId ?? lastSpaceId;
  const space = (state.spaces ?? []).find(s => s?.id === effectiveId);
  const byId = (pid?: string | null) => pid ? (state.users ?? []).find(u => u?.id === pid) : undefined;
  const run = async (fn: () => Promise<string>) => {
    if (busy) return; setBusy(true);
    try { const m = await fn(); setNotice(typeof m === 'string' && m ? m : null); safeRefresh(); }
    catch (e: any) { setNotice(typeof e?.message === 'string' ? e.message : 'Não foi possível agora.'); }
    finally { setBusy(false); }
  };
  const go = (m: Mode, back: 'preview' | 'full') => { setFrom(back); setMode(m); };
  const autoJoinedRef = useRef<string | null>(null);
  useEffect(() => {
    if (mode !== 'full' || !signedIn || anonymous || !space || space.status !== 'live') return;
    if (autoJoinedRef.current === space.id) return;
    autoJoinedRef.current = space.id;
    const me = state.me?.id;
    if (me && !(space.participantIds ?? []).includes(me))
      joinSpace(space.id).then(safeRefresh).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, signedIn, anonymous, space?.id]);
  const close = () => { try { onClose(); } catch {} };

  if (!effectiveId) return <GlassSheet visible={false} onClose={onClose}><View /></GlassSheet>;
  if (!space) return <GlassSheet visible={!!spaceId} onClose={onClose}><View style={{ gap: 12 }}>
    <Text style={{ color: theme.text, fontWeight: '800', fontSize: 19 }}>Space</Text>
    <Text style={{ color: theme.muted, lineHeight: 20 }}>Carregando a sala… se ela foi encerrada, volte para Spaces.</Text>
    <GrayBtn label="Fechar" onPress={close} /></View></GlassSheet>;

  const speakerIds = space.speakerIds ?? []; const participantIds = space.participantIds ?? [];
  const requestedIds = space.requestedSpeakerIds ?? []; const sharedPosts = space.sharedPosts ?? [];
  const speakers = speakerIds.map(byId).filter(Boolean) as User[];
  const listeners = participantIds.filter(pid => !speakerIds.includes(pid)).map(byId).filter(Boolean) as User[];
  const requests = requestedIds.map(byId).filter(Boolean) as User[];
  const host = byId(space.hostId);
  const isHost = state.me?.id === space.hostId;
  const iSpeak = !!state.me && speakerIds.includes(state.me.id);
  const iRequested = !!state.me && requestedIds.includes(state.me.id);
  const iAmIn = !!state.me && participantIds.includes(state.me.id);
  const live = space.status === 'live';
  const n = spaceListenerCount(space);
  const anonCount = typeof space.anonymousCount === 'number'
    ? space.anonymousCount : (space.anonymousParticipantIds?.length ?? 0);
  const reactionCount = (space.reactions?.length ?? 0) + localReactions;
  const url = spaceShareUrl(space.id);
  const roleOf = (u: User) => u.id === space.hostId ? 'Host' : speakerIds.includes(u.id) ? 'Orador' : 'Ouvinte';

  const enter = async (anon: boolean) => {
    if (!signedIn) { close(); safePushAfterClose('/login'); return; }
    setBusy(true);
    try { await joinSpace(space.id, { anonymous: anon }); }
    catch { /* anônimo vale neste aparelho mesmo sem campo no servidor */ }
    finally { setBusy(false); }
    setAnonymous(anon); setMode('full'); safeRefresh();
  };
  const leave = () => run(async () => {
    try { await leaveSpace(space.id); } catch {}
    setAnonymous(false); close(); return '';
  });
  const react = () => {
    const id = Date.now() + Math.random();
    setHearts(h => [...h.slice(-7), { id, x: 40 + Math.random() * 220 }]);
    setLocalReactions(c => c + 1);
    if (signedIn && !anonymous) reactSpace(space.id).then(safeRefresh).catch(() => {});
  };
  const setCaptions = (v: boolean) => {
    setCaptionsOn(v);
    AsyncStorage.setItem(CAPTIONS_KEY, v ? '1' : '0').catch(() => {});
  };
  const sendChat = () => {
    if (!chatText.trim() || sendingChat) return;
    setSendingChat(true);
    sendSpaceMessage(space.id, chatText.trim())
      .then(() => { setChatText(''); safeRefresh(); })
      .catch((e: any) => setNotice(e?.message ?? 'Não foi possível enviar.'))
      .finally(() => setSendingChat(false));
  };
  const sendLinkTo = async (u: User) => {
    if (!signedIn) { close(); safePushAfterClose('/login'); return; }
    await run(async () => {
      const conv = await startConversation(u.id);
      await sendMessage(conv, url);
      setMode(from);
      return `Space enviado para @${u.username} no Bate-papo.`;
    });
  };

  const personCell = (u: User) => (
    <Pressable key={u.id} disabled={!u.username}
      onPress={() => { close(); if (u.username) safePushAfterClose(`/perfil/${encodeURIComponent(u.username)}`); }}
      style={{ alignItems: 'center', gap: 4, width: '25%', paddingVertical: 8 }}>
      <View><Avatar user={u} size={62} />
        {roleOf(u) !== 'Ouvinte' ? <View style={{ position: 'absolute', right: -3, bottom: -3,
          backgroundColor: theme.surfaceMuted, borderRadius: 999, padding: 4 }}>
          {muted && u.id === state.me?.id
            ? <MicOff size={12} color={theme.muted} /> : <Mic size={12} color={theme.text} />}</View> : null}
      </View>
      <View style={{ flexDirection: 'row', gap: 3, alignItems: 'center', maxWidth: '100%', paddingHorizontal: 2 }}>
        <Text style={{ color: theme.text, fontWeight: '700', fontSize: 13, flexShrink: 1 }} numberOfLines={1}>{u.name ?? 'Scorp'}</Text>
        <Seals user={u} /></View>
      <Text style={{ color: theme.muted, fontSize: 12.5 }}>{roleOf(u)}</Text>
    </Pressable>);
  const row = (icon: React.ReactNode, label: string, fn: () => void, danger = false, sub?: string) => (
    <Pressable key={label} onPress={fn} accessibilityRole="button" accessibilityLabel={label}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 13, opacity: pressed ? 0.6 : 1 })}>
      {icon}<View style={{ flex: 1 }}>
        <Text style={{ color: danger ? theme.danger : theme.text, fontWeight: '600', fontSize: 15.5 }}>{label}</Text>
        {sub ? <Text style={{ color: theme.muted, fontSize: 13, paddingTop: 2 }}>{sub}</Text> : null}</View>
    </Pressable>);
  const people = (state.users ?? []).filter(u => u.id !== state.me?.id && !isTestAccount(u)).slice(0, 30);
  const peopleList = (onPick: (u: User) => void) => (<>
    {people.map(u => (
      <Pressable key={u.id} onPress={() => onPick(u)} disabled={busy}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 9 }}>
        <Avatar user={u} size={42} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <View style={{ flexDirection: 'row', gap: 4, alignItems: 'center' }}>
            <Text numberOfLines={1} style={{ color: theme.text, fontWeight: '700', flexShrink: 1 }}>{u.name}</Text>
            <Seals user={u} /></View>
          <Text style={{ color: theme.muted, fontSize: 13 }}>@{u.username}</Text>
        </View>
        <UserPlus size={19} color={theme.muted} />
      </Pressable>))}
    {!people.length ? <Text style={{ color: theme.muted, paddingVertical: 10 }}>Nenhuma pessoa para convidar ainda.</Text> : null}
  </>);
  const chatList = (space.messages ?? []).length
    ? [...(space.messages ?? [])].sort((a, b) => (Date.parse(a.createdAt ?? '') || 0) - (Date.parse(b.createdAt ?? '') || 0))
      .slice(-40).map(m => { const u = byId(m.senderId);
        return <View key={m.id} style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start', paddingVertical: 6 }}>
          <Avatar user={u ?? null} size={30} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={{ color: theme.muted, fontSize: 12.5, fontWeight: '700' }}>{u?.name ?? 'Scorp'}{u?.username ? ` · @${u.username}` : ''}</Text>
            <Text style={{ color: theme.text, lineHeight: 19 }}>{m.text}</Text>
          </View></View>; })
    : <Text style={{ color: theme.muted, lineHeight: 19 }}>Nenhuma mensagem ainda. Escreva a primeira aqui embaixo.</Text>;

  /* ---------- subvisões (mesma folha, um modal por vez) ---------- */
  const subView = (): React.ReactNode => {
    switch (mode) {
      case 'welcome': {
        const faces = [...speakers, ...listeners, ...(state.suggestedUsers ?? [])]
          .filter((u, i, a) => a.findIndex(x => x.id === u.id) === i).slice(0, 5);
        return <View style={{ gap: 16, alignItems: 'center', paddingTop: 8 }}>
          <View style={{ flexDirection: 'row' }}>
            {faces.length ? faces.map((u, i) => (
              <View key={u.id} style={{ marginLeft: i ? -14 : 0, borderWidth: 2, borderColor: theme.modal, borderRadius: 999 }}>
                <Avatar user={u} size={52} /></View>))
              : <Avatar user={host ?? null} size={52} />}
          </View>
          <Text style={{ color: theme.text, fontWeight: '800', fontSize: 22, textAlign: 'center' }}>Bem-vindo ao Espaços</Text>
          {[
            [<Globe key="i" size={21} color={theme.text} />, 'Conversas públicas ao vivo', 'Qualquer pessoa pode entrar e ouvir o que está rolando.'],
            [<Mic key="i" size={21} color={theme.text} />, 'Até 10 oradores', 'O anfitrião escolhe quem fala; ouvintes pedem a palavra.'],
            [<ScrollText key="i" size={21} color={theme.text} />, 'Suas regras', 'Quem cria o Space define as regras da sala.'],
          ].map(([icon, title, body]: any) => (
            <View key={title} style={{ flexDirection: 'row', gap: 14, alignSelf: 'stretch', alignItems: 'flex-start' }}>
              <View style={{ width: 44, height: 44, borderRadius: 999, backgroundColor: theme.surfaceMuted, alignItems: 'center', justifyContent: 'center' }}>{icon}</View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ color: theme.text, fontWeight: '800', fontSize: 15.5 }}>{title}</Text>
                <Text style={{ color: theme.muted, lineHeight: 19 }}>{body}</Text>
              </View>
            </View>))}
          <Pressable accessibilityRole="button" accessibilityLabel="Entendi"
            onPress={() => { AsyncStorage.setItem(WELCOME_KEY, '1').catch(() => {}); setMode(initialMode); }}
            style={{ alignSelf: 'stretch', backgroundColor: theme.publish, borderRadius: radius.pill, height: 52, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: theme.publishText, fontWeight: '800', fontSize: 15 }}>Entendi</Text>
          </Pressable>
        </View>;
      }
      case 'menu': return <View>
        {from === 'full' ? <>
          {row(<Info size={21} color={theme.text} />, 'Sobre os Espaços', () => setMode('about'))}
          {row(<Settings2 size={21} color={theme.text} />, 'Ajustar configurações', () => setMode('settings'))}
          {row(<ScrollText size={21} color={theme.text} />, 'Ver regras', () => setMode('rules'))}
          {row(captionsOn ? <CaptionsOff size={21} color={theme.text} /> : <Captions size={21} color={theme.text} />,
            captionsOn ? 'Ocultar legendas' : 'Mostrar legendas',
            () => { setCaptions(!captionsOn); setMode('full'); })}
          {signedIn && !anonymous ? row(<Plus size={21} color={theme.text} />, 'Enviar post para a sala', () => setMode('picker')) : null}
          {isHost && live ? row(<X size={21} color={theme.danger} />, 'Encerrar Space', () => setMode('confirmEnd'), true) : null}
        </> : null}
        {row(<Flag size={21} color={theme.danger} />, 'Denunciar este Espaço', () => setMode('report'), true)}
        <Pressable onPress={() => setMode(from)} style={{ alignItems: 'center', paddingVertical: 10 }}>
          <Text style={{ color: theme.muted, fontWeight: '600' }}>Voltar</Text></Pressable>
      </View>;
      case 'share': return <View>
        <Text style={{ color: theme.text, fontWeight: '800', fontSize: 18, paddingBottom: 6 }}>Compartilhar Space</Text>
        {row(<SquarePen size={21} color={theme.text} />, 'Postar isso', () => {
          close(); safePushAfterClose(`/compor?draftText=${encodeURIComponent(`${space.title}\n${url}`)}`); })}
        {row(<MessageCircle size={21} color={theme.text} />, 'Enviar via Bate-papo', () => setMode('shareDm'))}
        {row(<Link2 size={21} color={theme.text} />, 'Copiar link', () => { safeShare(url); setMode(from); })}
        {row(<ShareIcon size={21} color={theme.text} />, 'Compartilhar via…', () => { safeShare(`${space.title}\n${url}`); setMode(from); })}
        <Pressable onPress={() => setMode(from)} style={{ alignItems: 'center', paddingVertical: 10 }}>
          <Text style={{ color: theme.muted, fontWeight: '600' }}>Voltar</Text></Pressable>
      </View>;
      case 'shareDm': return <View>
        <Text style={{ color: theme.text, fontWeight: '800', fontSize: 18, paddingBottom: 6 }}>Enviar via Bate-papo</Text>
        {peopleList(sendLinkTo)}
        <Pressable onPress={() => setMode('share')} style={{ alignItems: 'center', paddingVertical: 10 }}>
          <Text style={{ color: theme.muted, fontWeight: '600' }}>Voltar</Text></Pressable>
      </View>;
      case 'invite': return <View>
        <Text style={{ color: theme.text, fontWeight: '800', fontSize: 18, paddingBottom: 6 }}>Convidar para o Space</Text>
        <Text style={{ color: theme.muted, lineHeight: 19, paddingBottom: 8 }}>A pessoa recebe o link deste Space no Bate-papo.</Text>
        {peopleList(sendLinkTo)}
        <Pressable onPress={() => setMode('full')} style={{ alignItems: 'center', paddingVertical: 10 }}>
          <Text style={{ color: theme.muted, fontWeight: '600' }}>Voltar</Text></Pressable>
      </View>;
      case 'listeners': return <View>
        <Text style={{ color: theme.text, fontWeight: '800', fontSize: 18, paddingBottom: 6 }}>
          Quem está no Space · <Text style={numericText}>{n}</Text></Text>
        {[...speakers, ...listeners].map(u => (
          <Pressable key={u.id} onPress={() => { close(); if (u.username) safePushAfterClose(`/perfil/${encodeURIComponent(u.username)}`); }}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 9 }}>
            <Avatar user={u} size={42} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <View style={{ flexDirection: 'row', gap: 4, alignItems: 'center' }}>
                <Text numberOfLines={1} style={{ color: theme.text, fontWeight: '700', flexShrink: 1 }}>{u.name}</Text>
                <Seals user={u} /></View>
              <Text style={{ color: theme.muted, fontSize: 13 }}>@{u.username} · {roleOf(u)}</Text>
            </View>
          </Pressable>))}
        {anonCount > 0 ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 9 }}>
          <View style={{ width: 42, height: 42, borderRadius: 999, backgroundColor: theme.surfaceMuted, alignItems: 'center', justifyContent: 'center' }}>
            <EyeOff size={19} color={theme.muted} /></View>
          <Text style={{ color: theme.muted }}>{anonCount} {anonCount === 1 ? 'ouvinte anônimo' : 'ouvintes anônimos'}</Text>
        </View> : null}
        <Pressable onPress={() => setMode(from)} style={{ alignItems: 'center', paddingVertical: 10 }}>
          <Text style={{ color: theme.muted, fontWeight: '600' }}>Voltar</Text></Pressable>
      </View>;
      case 'chat': return <View>
        <Text style={{ color: theme.text, fontWeight: '800', fontSize: 18, paddingBottom: 8 }}>Comentários</Text>
        <Notice text={notice} onClose={() => setNotice(null)} />
        {chatList}
        {live && signedIn && !anonymous ? <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center', paddingTop: 12 }}>
          <Avatar user={state.me ?? null} size={34} />
          <TextInput value={chatText} onChangeText={setChatText} placeholder="Comentar no Space…"
            placeholderTextColor={theme.faint} maxLength={280} onSubmitEditing={sendChat}
            style={{ flex: 1, backgroundColor: theme.input, color: theme.text, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 11, fontSize: 15 }} />
          <Pressable disabled={!chatText.trim() || sendingChat} accessibilityLabel="Enviar comentário"
            onPress={sendChat}
            style={{ backgroundColor: PURPLE, borderRadius: 999, width: 42, height: 42, alignItems: 'center', justifyContent: 'center', opacity: !chatText.trim() ? 0.45 : 1 }}>
            <ArrowUp size={20} color="#FFFFFF" /></Pressable>
        </View> : anonymous ? <View style={{ gap: 10, paddingTop: 12 }}>
          <Text style={{ color: theme.muted, lineHeight: 19 }}>Você está ouvindo anonimamente. Para comentar, entre com seu perfil.</Text>
          <GrayBtn label="Entrar com meu perfil" onPress={() => enter(false)} />
        </View> : null}
        <Pressable onPress={() => setMode('full')} style={{ alignItems: 'center', paddingVertical: 12 }}>
          <Text style={{ color: theme.muted, fontWeight: '600' }}>Voltar ao Space</Text></Pressable>
      </View>;
      case 'picker': return <View>
        <Text style={{ color: theme.text, fontWeight: '800', fontSize: 18, paddingBottom: 4 }}>Enviar post para a sala</Text>
        <Text style={{ color: theme.muted, paddingBottom: 12, lineHeight: 19 }}>Ele aparece no carrossel do Space para todo mundo.</Text>
        {(state.allPosts ?? []).filter(p => !!p?.id && !p.replyToId).slice(0, 20).map(p => (
          <Pressable key={p.id} disabled={busy} onPress={async () => { setMode('full');
            await run(async () => { await sharePostToSpace(space.id, p.id); return 'Post enviado para a sala.'; }); }}
            style={({ pressed }) => ({ flexDirection: 'row', gap: 12, alignItems: 'center', paddingVertical: 12, opacity: pressed ? 0.6 : 1 })}>
            <Avatar user={p.author ?? null} size={38} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text numberOfLines={1} style={{ color: theme.text, fontWeight: '800' }}>
                {p.author.name} <Text style={{ color: theme.muted, fontWeight: '400' }}>@{p.author?.username ?? ''}</Text></Text>
              <Text numberOfLines={2} style={{ color: theme.muted, lineHeight: 18 }}>
                {p.text || (p.videoUrl ? 'Vídeo' : p.imageUrl ? 'Foto' : 'Post')}</Text>
            </View>
            <Plus size={20} color={theme.text} />
          </Pressable>))}
        {!(state.allPosts ?? []).length ? <Text style={{ color: theme.muted }}>Nenhum post para enviar ainda.</Text> : null}
        <Pressable onPress={() => setMode('full')} style={{ alignItems: 'center', paddingVertical: 10 }}>
          <Text style={{ color: theme.muted, fontWeight: '600' }}>Voltar</Text></Pressable>
      </View>;
      case 'confirmEnd': return <View style={{ gap: 12 }}>
        <Text style={{ color: theme.text, fontWeight: '800', fontSize: 19 }}>Encerrar este Space?</Text>
        <Text style={{ color: theme.muted, lineHeight: 20 }}>A sala fecha para todo mundo e fica em Spaces → Gravações com os posts compartilhados.</Text>
        <Pressable disabled={busy} onPress={() => { setMode('full');
          run(async () => { await endSpace(space.id); return 'Space encerrado.'; }); }}
          style={{ backgroundColor: theme.danger, borderRadius: radius.pill, height: 50, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: '#fff', fontWeight: '700', fontSize: 15 }}>Encerrar</Text></Pressable>
        <Pressable onPress={() => setMode('full')} style={{ alignItems: 'center', paddingVertical: 6 }}>
          <Text style={{ color: theme.muted, fontWeight: '600' }}>Voltar</Text></Pressable>
      </View>;
      case 'about': return <View style={{ gap: 12 }}>
        <Text style={{ color: theme.text, fontWeight: '800', fontSize: 19 }}>Sobre os Espaços</Text>
        <Text style={{ color: theme.muted, lineHeight: 20 }}>
          Espaços são conversas públicas ao vivo na Scorp. O anfitrião conduz, até 10 oradores falam,
          ouvintes pedem a palavra, compartilham posts na sala e comentam. Dá para ouvir anonimamente,
          sem aparecer na grade de ouvintes.</Text>
        <Text style={{ color: theme.muted, lineHeight: 20 }}>
          Neste app, presença, pedidos, posts, comentários e reações já são reais. O canal de áudio ao vivo
          ainda está sendo ligado — por isso o microfone ainda não transmite.</Text>
        <GrayBtn label="Entendi" onPress={() => setMode(from)} />
      </View>;
      case 'settings': return <View style={{ gap: 14 }}>
        <Text style={{ color: theme.text, fontWeight: '800', fontSize: 19 }}>Ajustar configurações</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Captions size={22} color={theme.text} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ color: theme.text, fontWeight: '700', fontSize: 15.5 }}>Legendas</Text>
            <Text style={{ color: theme.muted, fontSize: 13, lineHeight: 18 }}>
              Mostra a transcrição do que os oradores falam, quando o Space tiver transcrição ao vivo.</Text>
          </View>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text style={{ color: theme.text, fontSize: 15.5 }}>Exibir legendas</Text>
          <Switch value={captionsOn} onValueChange={setCaptions}
            trackColor={{ false: theme.surfaceMuted, true: PURPLE }} thumbColor="#FFFFFF" />
        </View>
        <Pressable onPress={() => setMode(from)} accessibilityRole="button" accessibilityLabel="Concluído"
          style={{ backgroundColor: theme.publish, borderRadius: radius.pill, height: 50, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: theme.publishText, fontWeight: '800', fontSize: 15 }}>Concluído</Text></Pressable>
      </View>;
      case 'rules': {
        const rules = Array.isArray(space.rules) ? space.rules.filter(Boolean)
          : typeof space.rules === 'string' && space.rules.trim() ? [space.rules.trim()] : [];
        return <View style={{ gap: 12 }}>
          <Text style={{ color: theme.text, fontWeight: '800', fontSize: 19 }}>Regras deste Space</Text>
          {rules.length ? rules.map((r, i) => (
            <View key={i} style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
              <ShieldCheck size={19} color={theme.text} />
              <Text style={{ flex: 1, color: theme.text, lineHeight: 20 }}>{r}</Text>
            </View>))
            : <Text style={{ color: theme.muted, lineHeight: 20 }}>
              O anfitrião não definiu regras próprias para este Space. Valem as regras da Scorp:
              respeito com todo mundo, nada de spam, assédio ou conteúdo ilegal. O anfitrião pode
              tirar quem desrespeitar a sala.</Text>}
          <GrayBtn label="Entendi" onPress={() => setMode(from)} />
        </View>;
      }
      case 'report': return <View>
        <Text style={{ color: theme.text, fontWeight: '800', fontSize: 18, paddingBottom: 6 }}>Denunciar este Espaço</Text>
        {['Assédio ou discurso de ódio', 'Spam ou golpe', 'Conteúdo sexual ou violento', 'Outro motivo'].map(reason =>
          row(<Flag size={21} color={theme.danger} />, reason, () => {
            setMode(from);
            run(async () => { await reportSpace(space.id, `Denúncia de Space: ${reason}`); return 'Denúncia enviada. Obrigado por avisar.'; });
          }))}
        <Pressable onPress={() => setMode(from)} style={{ alignItems: 'center', paddingVertical: 10 }}>
          <Text style={{ color: theme.muted, fontWeight: '600' }}>Cancelar</Text></Pressable>
      </View>;
      default: return null;
    }
  };

  /* ---------- folha prévia ---------- */
  if (mode !== 'full') {
    return <GlassSheet visible={!!spaceId} onClose={close}>
      {mode === null
        ? <Text style={{ color: theme.muted, textAlign: 'center', paddingVertical: 24 }}>Abrindo o Space…</Text>
        : mode === 'preview' ? <View style={{ gap: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 18 }}>
            <Pressable hitSlop={8} accessibilityLabel="Compartilhar Space" onPress={() => go('share', 'preview')}>
              <ShareIcon size={21} color={theme.text} /></Pressable>
            <Pressable hitSlop={8} accessibilityLabel="Opções do Space" onPress={() => go('menu', 'preview')}>
              <MoreHorizontal size={22} color={theme.text} /></Pressable>
            <View style={{ flex: 1 }} />
            <Pressable hitSlop={8} accessibilityLabel="Fechar" onPress={close}>
              <X size={22} color={theme.text} /></Pressable>
          </View>
          <View style={{ alignItems: 'center', gap: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              {live ? <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: '#E5484D' }} /> : null}
              <Text style={{ color: live ? '#E5484D' : theme.muted, fontWeight: '800', fontSize: 13 }}>
                {live ? 'Ao vivo' : 'Encerrado'} · <Text style={numericText}>{n}</Text> ouvindo</Text>
            </View>
            <Text style={{ color: theme.text, fontWeight: '800', fontSize: 23, lineHeight: 29, textAlign: 'center' }}>{space.title}</Text>
            {space.description ? <Text style={{ color: theme.muted, textAlign: 'center', lineHeight: 19 }}>{space.description}</Text> : null}
          </View>
          <Notice text={notice} onClose={() => setNotice(null)} />
          <View style={{ gap: 4 }}>
            {speakers.length ? speakers.map(u => (
              <View key={u.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 7 }}>
                <Avatar user={u} size={46} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <View style={{ flexDirection: 'row', gap: 4, alignItems: 'center' }}>
                    <Text numberOfLines={1} style={{ color: theme.text, fontWeight: '800', flexShrink: 1 }}>{u.name}</Text>
                    <Seals user={u} /></View>
                  <Text style={{ color: theme.muted, fontSize: 13 }}>@{u.username}</Text>
                </View>
                <View style={{ backgroundColor: theme.surfaceMuted, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}>
                  <Text style={{ color: theme.text, fontWeight: '700', fontSize: 12.5 }}>{roleOf(u)}</Text>
                </View>
              </View>))
              : <Text style={{ color: theme.muted, textAlign: 'center' }}>Ninguém falando ainda.</Text>}
          </View>
          {listeners.length + anonCount > 0 ? <Pressable onPress={() => go('listeners', 'preview')}
            accessibilityRole="button" accessibilityLabel="Ver ouvintes"
            style={{ alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 6,
              backgroundColor: theme.surfaceMuted, borderRadius: 999, paddingHorizontal: 14, height: 34 }}>
            <Users size={15} color={theme.text} />
            <Text style={{ color: theme.text, fontWeight: '700', fontSize: 13 }}>
              mais {listeners.length + anonCount} {listeners.length + anonCount === 1 ? 'ouvinte' : 'ouvintes'}</Text>
            <ChevronRight size={15} color={theme.muted} />
          </Pressable> : null}
          <Pressable disabled={busy} onPress={() => enter(false)} accessibilityRole="button"
            accessibilityLabel={live ? 'Comece a ouvir' : 'Abrir gravação'}
            style={{ backgroundColor: theme.publish, borderRadius: radius.pill, height: 54, alignItems: 'center', justifyContent: 'center', opacity: busy ? 0.6 : 1 }}>
            <Text style={{ color: theme.publishText, fontWeight: '800', fontSize: 16 }}>
              {!live ? 'Abrir gravação' : iAmIn || isHost ? 'Voltar para o Space' : 'Comece a ouvir'}</Text>
          </Pressable>
          {live && !iAmIn && !isHost ? <Pressable disabled={busy} onPress={() => enter(true)}
            accessibilityRole="button" accessibilityLabel="Ouvir anonimamente"
            style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 44 }}>
            <EyeOff size={18} color={theme.text} />
            <Text style={{ color: theme.text, fontWeight: '700', fontSize: 15 }}>Ouvir anonimamente</Text>
          </Pressable> : null}
        </View>
        : subView()}
    </GlassSheet>;
  }

  /* ---------- tela cheia ---------- */
  const gridPeople = [...speakers, ...listeners];
  const shownGrid = gridPeople.slice(0, 12);
  const restCount = Math.max(0, gridPeople.length - shownGrid.length) + anonCount;
  const captions = space.captions ?? [];
  return (
    <Modal visible={!!spaceId} animationType="slide" onRequestClose={() => setMode('preview')} statusBarTranslucent>
      {live && signedIn ? <SpaceAudio room={`space:${space.id}`}
        canSpeak={iSpeak || isHost} muted={muted}
        onError={() => setNotice('Permita o microfone para falar na Sala.')} /> : null}
      <View style={{ flex: 1, backgroundColor: theme.bg, paddingTop: insets.top }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 18, paddingHorizontal: spacing.lg, height: 52 }}>
          <Pressable hitSlop={8} accessibilityLabel="Compartilhar Space" onPress={() => go('share', 'full')}>
            <ShareIcon size={21} color={theme.text} /></Pressable>
          <Pressable hitSlop={8} accessibilityLabel="Opções do Space" onPress={() => go('menu', 'full')}>
            <MoreHorizontal size={22} color={theme.text} /></Pressable>
          <View style={{ flex: 1 }} />
          <Pressable hitSlop={8} accessibilityRole="button" accessibilityLabel="Sair do Space"
            onPress={() => isHost && live ? setMode('confirmEnd') : leave()}>
            <Text style={{ color: theme.danger, fontWeight: '800', fontSize: 15 }}>Sair</Text></Pressable>
        </View>
        {anonymous ? <View style={{ backgroundColor: PURPLE, paddingVertical: 9, paddingHorizontal: spacing.lg,
          flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <EyeOff size={16} color="#FFFFFF" />
          <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 13.5 }}>Você está ouvindo anonimamente</Text>
        </View> : null}
        <ScrollView showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingBottom: 24, gap: 14 }}>
          <View style={{ alignItems: 'center', gap: 8, paddingTop: 6 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              {live ? <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: '#E5484D' }} /> : null}
              <Text style={{ color: live ? '#E5484D' : theme.muted, fontWeight: '800', fontSize: 13 }}>
                {live ? 'AO VIVO' : 'ENCERRADO'} · <Text style={numericText}>{n}</Text> ouvindo</Text>
            </View>
            <Text style={{ color: theme.text, fontWeight: '800', fontSize: 23, lineHeight: 29, textAlign: 'center' }}>{space.title}</Text>
            <Text style={{ color: theme.muted, fontSize: 13, textAlign: 'center', lineHeight: 18 }}>
              Presença, pedidos, posts, comentários e áudio ao vivo são reais.</Text>
          </View>
          <Notice text={notice} onClose={() => setNotice(null)} />
          {captionsOn ? <View style={{ backgroundColor: theme.surface, borderRadius: 16, padding: 14, gap: 6 }}>
            <Text style={{ color: theme.muted, fontWeight: '800', fontSize: 12.5 }}>LEGENDAS</Text>
            {captions.length ? captions.slice(-3).map((c, i) => { const u = byId(c.speakerId);
              return <Text key={c.id ?? i} style={{ color: theme.text, lineHeight: 20 }}>
                {u ? <Text style={{ fontWeight: '800' }}>{u.name}: </Text> : null}{c.text}</Text>; })
              : <Text style={{ color: theme.muted, lineHeight: 19 }}>
                Legendas indisponíveis: este Space ainda não tem transcrição ao vivo.</Text>}
          </View> : null}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {shownGrid.length ? shownGrid.map(personCell)
              : <Text style={{ color: theme.muted, paddingVertical: 12 }}>Ninguém na sala ainda.</Text>}
          </View>
          {restCount > 0 ? <Pressable onPress={() => go('listeners', 'full')}
            accessibilityRole="button" accessibilityLabel="Ver todos os ouvintes"
            style={{ alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 6,
              backgroundColor: theme.surfaceMuted, borderRadius: 999, paddingHorizontal: 14, height: 34 }}>
            <Text style={{ color: theme.text, fontWeight: '700', fontSize: 13 }}>
              mais {restCount} {restCount === 1 ? 'ouvinte' : 'ouvintes'}</Text>
            <ChevronDown size={15} color={theme.muted} />
          </Pressable> : null}
          {isHost && live && requests.length ? <View style={{ gap: 4 }}>
            <Text style={{ color: theme.muted, fontWeight: '800', fontSize: 13 }}>PEDIDOS PARA FALAR</Text>
            {requests.map(u => <View key={u.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 }}>
              <Avatar user={u} size={42} />
              <View style={{ flex: 1 }}>
                <Text style={{ color: theme.text, fontWeight: '800' }}>{u.name}</Text>
                <Text style={{ color: theme.muted }}>@{u.username} quer falar</Text></View>
              <Pressable hitSlop={8} accessibilityLabel={`Aprovar ${u.name}`}
                onPress={() => run(async () => { await approveSpeaker(space.id, u.id, true); return `${u.name} agora pode falar.`; })}
                style={{ backgroundColor: theme.surfaceMuted, borderRadius: 999, padding: 8 }}>
                <Check size={19} color={theme.text} /></Pressable>
              <Pressable hitSlop={8} accessibilityLabel={`Recusar ${u.name}`}
                onPress={() => run(async () => { await approveSpeaker(space.id, u.id, false); return `Pedido de ${u.name} recusado.`; })}
                style={{ backgroundColor: theme.surfaceMuted, borderRadius: 999, padding: 8 }}>
                <X size={19} color={theme.danger} /></Pressable>
            </View>)}
          </View> : null}
          {sharedPosts.length ? <View style={{ gap: 10 }}>
            <Text style={{ color: theme.muted, fontWeight: '800', fontSize: 13 }}>POSTS COMPARTILHADOS</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}
              style={{ marginHorizontal: -spacing.lg }}
              contentContainerStyle={{ paddingHorizontal: spacing.lg, gap: 12 }}>
              {sharedPosts.map(sp => {
                const p = (state.allPosts ?? []).find(x => x?.id === sp?.postId);
                const sender = byId(sp.senderId ?? '');
                return <View key={sp.id} style={{ width: 268, backgroundColor: theme.surface, borderRadius: 16, padding: 14, gap: 8 }}>
                  <Text style={{ color: theme.muted, fontSize: 12.5, fontWeight: '700' }}>
                    Compartilhado por {sender?.name ?? 'alguém na sala'}</Text>
                  {p ? <Pressable onPress={() => { close(); safePushAfterClose(`/post/${encodeURIComponent(p.id)}`); }}>
                    <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                      <Avatar user={p.author ?? null} size={32} />
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <View style={{ flexDirection: 'row', gap: 4, alignItems: 'center' }}>
                          <Text numberOfLines={1} style={{ color: theme.text, fontWeight: '800', flexShrink: 1 }}>{p.author?.name ?? 'Scorp'}</Text>
                          {p.author ? <Seals user={p.author} /> : null}</View>
                        <Text style={{ color: theme.muted, fontSize: 12.5 }}>@{p.author?.username ?? ''}</Text>
                      </View>
                    </View>
                    {p.text ? <Text style={{ color: theme.text, lineHeight: 20, paddingTop: 6 }} numberOfLines={4}>{p.text}</Text> : null}
                    {p.imageUrl ? <Image source={{ uri: p.imageUrl }} style={{ width: '100%', height: 130, borderRadius: 12, marginTop: 8 }} contentFit="cover" /> : null}
                    {p.videoUrl ? <Text style={{ color: theme.muted, fontSize: 12.5, paddingTop: 6 }}>Vídeo · toque para abrir</Text> : null}
                  </Pressable> : <Text style={{ color: theme.muted }}>Post não está mais disponível.</Text>}
                  {(sp.senderId === state.me?.id || isHost) ? <Pressable hitSlop={8}
                    accessibilityLabel="Tirar post da sala"
                    onPress={() => run(async () => { await removeSharedPost(space.id, sp.id); return 'Post tirado da sala.'; })}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <X size={15} color={theme.muted} />
                    <Text style={{ color: theme.muted, fontSize: 12.5, fontWeight: '700' }}>Tirar da sala</Text>
                  </Pressable> : null}
                </View>;
              })}
            </ScrollView>
          </View> : null}
        </ScrollView>
        {hearts.map(h => <FloatingHeart key={h.id} x={h.x}
          onDone={() => setHearts(prev => prev.filter(x => x.id !== h.id))} />)}
        {live ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14,
          paddingHorizontal: spacing.lg, paddingTop: 10, paddingBottom: insets.bottom + 12 }}>
          {iSpeak ? <Pressable accessibilityRole="button"
              accessibilityLabel={muted ? 'Ativar microfone' : 'Silenciar microfone'}
              onPress={() => { setMuted(!muted);
                if (muted) setNotice('Microfone ativado na sala. O canal de áudio ao vivo ainda não está ligado neste app.'); }}
              style={{ alignItems: 'center', gap: 3 }}>
              <View style={{ width: 52, height: 52, borderRadius: 999, backgroundColor: theme.surfaceMuted, alignItems: 'center', justifyContent: 'center' }}>
                {muted ? <MicOff size={22} color={theme.muted} /> : <Mic size={22} color={theme.text} />}</View>
              <Text style={{ color: theme.muted, fontSize: 11.5, fontWeight: '700' }}>{muted ? 'Mudo' : 'Falando'}</Text>
            </Pressable>
            : <Pressable accessibilityRole="button" disabled={busy || anonymous}
              accessibilityLabel="Solicitação para falar"
              onPress={() => {
                if (!signedIn) { close(); safePushAfterClose('/login'); return; }
                run(async () => (await requestToSpeak(space.id))
                  ? 'Pedido enviado. O anfitrião aprova aqui na sala.' : 'Pedido cancelado.');
              }}
              style={{ alignItems: 'center', gap: 3, opacity: anonymous ? 0.45 : 1 }}>
              <View style={{ width: 52, height: 52, borderRadius: 999,
                backgroundColor: iRequested ? theme.publish : theme.surfaceMuted, alignItems: 'center', justifyContent: 'center' }}>
                <Hand size={22} color={iRequested ? theme.publishText : theme.text} /></View>
              <Text style={{ color: theme.muted, fontSize: 11.5, fontWeight: '700' }}>
                {iRequested ? 'Pedido enviado' : 'Solicitação'}</Text>
            </Pressable>}
          <Pressable accessibilityRole="button" accessibilityLabel="Convidar pessoas"
            onPress={() => go('invite', 'full')} style={{ alignItems: 'center', gap: 3 }}>
            <View style={{ width: 52, height: 52, borderRadius: 999, backgroundColor: theme.surfaceMuted, alignItems: 'center', justifyContent: 'center' }}>
              <View style={{ flexDirection: 'row' }}>
                <Users size={21} color={theme.text} />
                <Plus size={13} color={theme.text} style={{ marginLeft: -5, marginTop: -4 }} />
              </View>
            </View>
            <Text style={{ color: theme.muted, fontSize: 11.5, fontWeight: '700' }}>Convidar</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Reagir com coração"
            onPress={react} style={{ alignItems: 'center', gap: 3 }}>
            <View style={{ width: 52, height: 52, borderRadius: 999, backgroundColor: theme.surfaceMuted, alignItems: 'center', justifyContent: 'center' }}>
              <Heart size={22} color={HEART_PINK} fill={reactionCount ? HEART_PINK : 'transparent'} /></View>
            <Text style={{ color: theme.muted, fontSize: 11.5, fontWeight: '700', ...numericText }}>
              {reactionCount ? reactionCount : 'Reagir'}</Text>
          </Pressable>
          <View style={{ flex: 1 }} />
          <Pressable accessibilityRole="button" accessibilityLabel="Abrir comentários"
            onPress={() => go('chat', 'full')}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: PURPLE,
              borderRadius: 999, height: 52, paddingHorizontal: 18 }}>
            <MessageCircle size={20} color="#FFFFFF" />
            <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 14, ...numericText }}>
              {(space.messages ?? []).length}</Text>
          </Pressable>
        </View> : null}
      </View>
    </Modal>
  );
}
