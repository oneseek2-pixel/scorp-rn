import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Platform, Pressable, Share, Switch, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { safeBack, safePushAfterClose } from '@/state/nav';
import { Archive, ArrowUp, Bell, BellOff, CameraOff, Check, ChevronLeft, ChevronRight, Copy, FileText, ImagePlus, Link2, LogIn, LogOut, Megaphone, Mic, MoreHorizontal, Palette, Pin, PinOff, Plus, Search, ShieldCheck, Timer, Trash2, UserPlus, Users } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { Image } from 'expo-image';
import { addRoomMember, deleteRoomMessage, fetchRoom, joinRoom, leaveRoom, normalizeRoom, pinRoomMessage, startConversation, unpinRoomMessage, updateRoom, uploadMedia, sendRoomMessage } from '@/api/client';
import { showToast } from '@/components/Toast';
import type { Room, RoomMessage, User } from '@/api/types';
import { Avatar, EmptyState, GlassSheetSurface, LoadingLogo, SealIcon, Seals, Sheet, isEmpresaRoom } from '@/components/ui';
import { MediaFullscreen } from '@/components/MediaFullscreen';
import { FeedVideo } from '@/components/FeedVideo';
import { VoiceMessage } from '@/components/VoiceMessage';
import { useAppState } from '@/state/AppState';
import { numericText, radius, spacing, useTheme } from '@/theme';

const mediaName = (ext: string) => `sala-${Date.now()}.${ext}`;
type ModalKind = null | 'details' | 'options' | 'plus' | 'message' | 'confirmLeave'
  | 'pinned' | 'theme' | 'media' | 'links' | 'docs' | 'disappearing' | 'addMember'
  | 'member' | 'nickname' | 'searchRoom';

/** Temas do grupo (gradientes próprios, sem lib nova: faixas de cor). */
export const ROOM_THEMES = [
  { id: 'padrao', label: 'Padrão', colors: [] as string[], mine: '', other: '' },
  { id: 'noite', label: 'Noite', colors: ['#0B1026', '#1E2A5A'], mine: '#7856FF', other: 'rgba(255,255,255,0.14)' },
  { id: 'oceano', label: 'Oceano', colors: ['#062A33', '#0E5A6D'], mine: '#17A2B8', other: 'rgba(255,255,255,0.14)' },
  { id: 'floresta', label: 'Floresta', colors: ['#0C2417', '#1E5A3A'], mine: '#00BA7C', other: 'rgba(255,255,255,0.14)' },
  { id: 'por-do-sol', label: 'Pôr do sol', colors: ['#2A1026', '#8A2A3A'], mine: '#F91880', other: 'rgba(255,255,255,0.14)' },
  { id: 'grafite', label: 'Grafite', colors: ['#16181C', '#3A3F44'], mine: '#FFFFFF', other: 'rgba(255,255,255,0.14)' },
  { id: 'nevoa', label: 'Névoa', colors: ['#F7F9FA', '#C9D1D9'], mine: '#0F1419', other: 'rgba(15,20,25,0.08)' },
  { id: 'areia', label: 'Areia', colors: ['#F5EBDC', '#E3CFA8'], mine: '#8A5A1E', other: 'rgba(15,20,25,0.08)' },
] as const;
type RoomTheme = typeof ROOM_THEMES[number];
const themeById = (id?: string | null): RoomTheme =>
  ROOM_THEMES.find(t => t.id === id) ?? ROOM_THEMES[0];
const isLightTheme = (t: RoomTheme) => t.id === 'nevoa' || t.id === 'areia';

function ThemeBackground({ roomTheme }: { roomTheme: RoomTheme }) {
  if (roomTheme.colors.length < 2) return null;
  return <View pointerEvents="none"
    style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: roomTheme.colors[1] }}>
    {Array.from({ length: 16 }, (_, i) => <View key={i}
      style={{ flex: 1, backgroundColor: roomTheme.colors[0], opacity: 1 - i / 16 }} />)}
  </View>;
}
function Glass({ children, style }: { children: React.ReactNode; style?: any }) {
  const { theme } = useTheme();
  return <GlassSheetSurface intensity={22}
    style={[{ borderRadius: radius.pill, overflow: 'hidden',
      backgroundColor: theme.dark ? 'rgba(36,39,44,0.92)' : 'rgba(255,255,255,0.94)' }, style]}>
    {children}</GlassSheetSurface>;
}
interface LocalRoomPrefs { theme?: string; nicknames?: Record<string, string>;
  disappearing?: string; screenshotBlock?: boolean; muted?: boolean }

/**
 * Grupo/canal (vídeo 185s na identidade Scorp): barra de fixadas
 * múltiplas, voz recebida com waveform, tema/fundo do grupo, info
 * completa (mídia/links/documentos, desaparecem, capturas, silenciar,
 * tema, convite, membros com Admin/apelido), página de tema.
 * Campos novos do servidor são defensivos; sem eles, preferência
 * fica neste aparelho e a tela avisa — nada fingido. Gravar voz e
 * FLAG_SECURE precisam de lib nativa não instalada (reportado).
 */
export default function Sala() {
  const { id } = useLocalSearchParams<{ id: string }>(); const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { state, signedIn } = useAppState();
  const [room, setRoom] = useState<Room | null>(null);
  const [loading, setLoading] = useState(true); const [loadError, setLoadError] = useState<string | null>(null);
  const [text, setText] = useState(''); const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [modal, setModal] = useState<ModalKind>(null);
  const [selected, setSelected] = useState<RoomMessage | null>(null);
  const [memberTarget, setMemberTarget] = useState<string | null>(null);
  const [nicknameText, setNicknameText] = useState('');
  const [showAllMembers, setShowAllMembers] = useState(false);
  const [roomQuery, setRoomQuery] = useState('');
  const [themeDraft, setThemeDraft] = useState<string>('padrao');
  const [prefs, setPrefs] = useState<LocalRoomPrefs>({});
  const [full, setFull] = useState<string | null>(null);
  const [pending, setPending] = useState<RoomMessage[]>([]);
  const listRef = useRef<FlatList>(null); const nearBottom = useRef(true);
  const prefsKey = id ? `scorp.roomPrefs.${id}` : null;
  useEffect(() => {
    if (!prefsKey) return;
    AsyncStorage.getItem(prefsKey).then(v => {
      try { if (v) setPrefs(JSON.parse(v)); } catch {}
    }).catch(() => {});
  }, [prefsKey]);
  const savePrefs = (patch: LocalRoomPrefs) => {
    setPrefs(prev => {
      const next = { ...prev, ...patch,
        nicknames: { ...(prev.nicknames ?? {}), ...(patch.nicknames ?? {}) } };
      if (prefsKey) AsyncStorage.setItem(prefsKey, JSON.stringify(next)).catch(() => {});
      return next;
    });
  };
  /** Tenta gravar no servidor; se recusar, fica neste aparelho. */
  const saveRoomSetting = async (patch: Record<string, any>, local: LocalRoomPrefs, okMsg: string) => {
    savePrefs(local);
    if (!id) return;
    try { await updateRoom(id, patch); await load(); showToast(okMsg); }
    catch { showToast(`${okMsg} (neste aparelho; o servidor ainda não confirmou)`); }
  };
  const load = useCallback(async () => {
    if (!id) return;
    try { const raw: any = await fetchRoom(id); setRoom(normalizeRoom(raw?.room ?? raw)); setLoadError(null); }
    catch (e: any) { setLoadError(e?.message ?? 'Não foi possível abrir esta sala agora.'); }
    finally { setLoading(false); }
  }, [id]);
  useEffect(() => { load(); }, [load]);
  const me = state.me;
  const isOwner = !!room && (room.myRole === 'owner' || (!!me && room.ownerId === me.id));
  const isAdmin = !!room && (isOwner || room.myRole === 'admin' ||
    (!!me && (room.adminIds ?? []).includes(me.id)));
  const isMember = !!room && (room.isMember || isAdmin || (!!me && room.memberIds.includes(me.id)));
  const official = isEmpresaRoom(room);
  const canPost = !!room && isMember && (room.kind === 'group' || isAdmin);
  const roomTheme = themeById(room?.theme ?? prefs.theme);
  const themed = roomTheme.id !== 'padrao';
  const lightBg = themed ? isLightTheme(roomTheme) : !theme.dark;
  const onBg = themed ? (lightBg ? '#0F1419' : '#E7E9EA') : theme.text;
  const onBgMuted = themed ? (lightBg ? 'rgba(15,20,25,0.6)' : 'rgba(231,233,234,0.65)') : theme.muted;
  const nicknames = { ...(prefs.nicknames ?? {}), ...(room?.nicknames ?? {}) };
  const disappearing = room?.disappearing ?? prefs.disappearing ?? 'off';
  const screenshotBlock = room?.screenshotBlock ?? prefs.screenshotBlock ?? false;
  const mutedRoom = (!!me && (room?.mutedByIds ?? []).includes(me.id)) || !!prefs.muted;
  const pinnedIds = room?.pinnedMessageIds?.length ? room.pinnedMessageIds
    : room?.pinnedMessageId ? [room.pinnedMessageId] : [];
  const pinnedMsgs = pinnedIds
    .map(pid => (room?.messages ?? []).find(m => m.id === pid))
    .filter(Boolean) as RoomMessage[];
  const memberUser = (mid: string): User | undefined =>
    (me && mid === me.id ? me : undefined) ?? state.users.find(u => u.id === mid) ??
    state.suggestedUsers.find(u => u.id === mid);
  const displayName = (mid?: string) => {
    if (!mid) return 'Membro';
    return nicknames[mid] || memberUser(mid)?.name || 'Membro';
  };
  const senderOf = (m: RoomMessage): User | undefined => {
    if (m.mine || (me && m.senderId === me.id)) return me ?? undefined;
    return m.senderId ? memberUser(m.senderId) : undefined;
  };
  const isAdminMember = (mid: string) =>
    mid === room?.ownerId || (room?.adminIds ?? []).includes(mid);
  const typingNames = (room?.typingUserIds ?? []).filter(x => x !== me?.id);
  const typingFresh = typingNames.length > 0 &&
    // eslint-disable-next-line react-hooks/purity -- frescor do digitando
    (!room?.typingAt || Date.now() - Date.parse(room.typingAt) < 20000);

  const send = async () => {
    if (!text.trim() || !id || !canPost) return; const body = text.trim();
    const optimistic: RoomMessage = { id: `pending-${Date.now()}`, text: body, mine: true, createdAt: new Date().toISOString(), reactions: [] };
    setPending(p => [...p, optimistic]); setText(''); setBusy(true); setNotice(null);
    try { await sendRoomMessage(id, body); await load(); }
    catch (e: any) { setText(body); setNotice(e?.message ?? 'Não foi possível enviar agora. Sua mensagem continua no campo.'); }
    finally { setPending(p => p.filter(m => m.id !== optimistic.id)); setBusy(false); }
  };
  const pickMedia = async () => {
    if (!id || !canPost) return;
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) { setNotice('Permita o acesso às fotos e vídeos para enviar mídia.'); return; }
      const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images', 'videos'], quality: 0.85, videoMaxDuration: 180 });
      if (r.canceled || !r.assets?.[0]) return;
      const a = r.assets[0]; const isVideo = a.type === 'video';
      setBusy(true); setNotice(isVideo ? 'Enviando vídeo…' : 'Enviando foto…');
      const url = await uploadMedia(a.uri, a.mimeType ?? (isVideo ? 'video/mp4' : 'image/jpeg'),
        a.fileName ?? mediaName(isVideo ? 'mp4' : 'jpg'));
      await sendRoomMessage(id, text.trim(), { mediaUrl: url, mediaType: isVideo ? 'video' : 'image' });
      setText(''); setNotice(null); await load();
    } catch (e: any) { setNotice(e?.message ?? 'Não foi possível enviar a mídia agora.'); }
    finally { setBusy(false); }
  };
  const join = async () => {
    if (!id) return;
    if (!signedIn) { setModal(null); safePushAfterClose('/login'); return; }
    setBusy(true);
    try { await joinRoom(id); setModal(null); await load(); }
    catch (e: any) { setNotice(e?.message ?? 'Não foi possível entrar agora.'); }
    finally { setBusy(false); }
  };
  const leave = async () => {
    if (!id) return; setBusy(true);
    try { await leaveRoom(id); setModal(null); await load(); setNotice('Você saiu desta sala.'); }
    catch (e: any) { setNotice(e?.message ?? 'Não foi possível sair agora.'); }
    finally { setBusy(false); }
  };
  const roomAvatar = (size: number) => room?.avatarUrl
    ? <Image source={{ uri: room.avatarUrl }} style={{ width: size, height: size, borderRadius: official ? size * 0.28 : size / 2, backgroundColor: theme.surfaceMuted }} contentFit="cover" />
    : <View style={{ width: size, height: size, borderRadius: official ? size * 0.28 : size / 2, backgroundColor: theme.surfaceMuted, alignItems: 'center', justifyContent: 'center' }}>
      {room?.kind === 'channel' ? <Megaphone size={size * 0.46} color={theme.muted} /> : <Users size={size * 0.46} color={theme.muted} />}</View>;
  const row = (icon: React.ReactNode, label: string, fn: () => void | Promise<void>, danger = false, sub?: string, right?: React.ReactNode) => (
    <Pressable key={label} onPress={fn} accessibilityRole="button" accessibilityLabel={label}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 12, opacity: pressed ? 0.6 : 1 })}>
      {icon}<View style={{ flex: 1 }}>
        <Text style={{ color: danger ? theme.danger : theme.text, fontWeight: '600', fontSize: 15.5 }}>{label}</Text>
        {sub ? <Text style={{ color: theme.muted, fontSize: 13, paddingTop: 2 }}>{sub}</Text> : null}</View>
      {right ?? <ChevronRight size={18} color={theme.muted} />}</Pressable>);
  const members = room?.memberIds ?? [];
  const mediaMsgs = (room?.messages ?? []).filter(m => !m.deleted && m.mediaUrl && (m.mediaType === 'image' || m.mediaType === 'video'));
  const linkMsgs = (room?.messages ?? []).filter(m => !m.deleted && /https?:\/\/[^\s]+/i.test(m.text ?? ''));
  const docMsgs = (room?.messages ?? []).filter(m => !m.deleted && m.mediaUrl &&
    !['image', 'video', 'audio', 'voice'].includes(m.mediaType ?? ''));
  const inviteUrl = room?.inviteLink ??
    (room?.inviteCode ? `https://scorpx.pages.dev/#/sala/${room.id}?convite=${room.inviteCode}`
      : `https://scorpx.pages.dev/#/sala/${room?.id ?? ''}`);
  const disappearingLabel = disappearing === '24h' ? '24 horas'
    : disappearing === '7d' ? '7 dias' : disappearing === '90d' ? '90 dias' : 'Desligado';

  const infoView = () => room ? <View style={{ gap: 4 }}>
    <View style={{ alignItems: 'center', gap: 8, paddingBottom: 10 }}>
      {roomAvatar(84)}
      <View style={{ flexDirection: 'row', gap: 5, alignItems: 'center' }}>
        <Text style={{ color: theme.text, fontWeight: '800', fontSize: 21 }}>{room.name}</Text>
        {official ? <SealIcon size={16} kind="empresa" /> : null}</View>
      <Text style={{ color: theme.muted, fontSize: 13.5 }}>
        {room.kind === 'channel' ? 'Canal' : 'Grupo'} · <Text style={numericText}>{room.memberCount ?? members.length}</Text> membros
        {official ? ' · Empresa verificada' : ''}{isOwner ? ' · Você é dono' : isAdmin ? ' · Você é admin' : ''}</Text>
      {room.description ? <Text style={{ color: theme.text, textAlign: 'center', lineHeight: 20, paddingHorizontal: 12 }}>{room.description}</Text> : null}
    </View>
    <View style={{ flexDirection: 'row', justifyContent: 'space-around', paddingVertical: 10 }}>
      {([
        [<UserPlus key="i" size={21} color={theme.text} />, 'Adicionar', () => setModal('addMember')],
        [<Archive key="i" size={21} color={theme.text} />, 'Arquivo', () => setModal('media')],
        [<Search key="i" size={21} color={theme.text} />, 'Buscar', () => setModal('searchRoom')],
        [<MoreHorizontal key="i" size={21} color={theme.text} />, 'Mais', () => setModal('options')],
      ] as const).map(([icon, label, fn]) => (
        <Pressable key={label} onPress={fn} accessibilityRole="button" accessibilityLabel={label}
          style={{ alignItems: 'center', gap: 6, width: 72 }}>
          <View style={{ width: 52, height: 52, borderRadius: 999, backgroundColor: theme.surfaceMuted, alignItems: 'center', justifyContent: 'center' }}>{icon}</View>
          <Text style={{ color: theme.text, fontWeight: '600', fontSize: 12.5 }}>{label}</Text>
        </Pressable>))}
    </View>
    {row(<ImagePlus size={21} color={theme.text} />, 'Mídia', () => setModal('media'), false, `${mediaMsgs.length} foto(s) e vídeo(s)`)}
    {row(<Link2 size={21} color={theme.text} />, 'Links', () => setModal('links'), false, `${linkMsgs.length} link(s)`)}
    {row(<FileText size={21} color={theme.text} />, 'Documentos', () => setModal('docs'), false, `${docMsgs.length} documento(s)`)}
    {row(<Timer size={21} color={theme.text} />, 'Mensagens que desaparecem', () => setModal('disappearing'), false, disappearingLabel)}
    {row(<CameraOff size={21} color={theme.text} />, 'Bloquear capturas de tela', () => {}, false,
      screenshotBlock ? 'Ligado neste aparelho — o bloqueio real precisa de módulo nativo neste build'
        : 'Desligado',
      <Switch value={screenshotBlock}
        onValueChange={v => saveRoomSetting({ screenshotBlock: v }, { screenshotBlock: v },
          v ? 'Bloquear capturas ligado.' : 'Bloquear capturas desligado.')}
        trackColor={{ false: theme.surfaceMuted, true: '#7856FF' }} thumbColor="#FFFFFF" />)}
    {row(mutedRoom ? <BellOff size={21} color={theme.text} /> : <Bell size={21} color={theme.text} />,
      'Silenciar notificações', () => {}, false, mutedRoom ? 'Silenciado' : 'Você recebe avisos desta sala',
      <Switch value={mutedRoom}
        onValueChange={v => saveRoomSetting({ muted: v }, { muted: v },
          v ? 'Notificações silenciadas.' : 'Notificações ligadas.')}
        trackColor={{ false: theme.surfaceMuted, true: '#7856FF' }} thumbColor="#FFFFFF" />)}
    {row(<Palette size={21} color={theme.text} />, 'Tema', () => { setThemeDraft(roomTheme.id); setModal('theme'); },
      false, `Tema atual: ${roomTheme.label}`)}
    {row(<Link2 size={21} color={theme.text} />, 'Link de convite', () => {
      Share.share({ message: inviteUrl }).catch(() => {}); }, false, inviteUrl)}
    {isAdmin ? row(<ShieldCheck size={21} color={theme.text} />, 'Admin', () => {}, false,
      'Você pode publicar, fixar e gerenciar esta sala', <View />) : null}
    {!isMember
      ? row(<LogIn size={21} color={theme.text} />, room.kind === 'channel' ? 'Entrar no canal' : 'Entrar no grupo', join)
      : !isOwner ? row(<LogOut size={21} color={theme.danger} />, 'Sair da sala', () => setModal('confirmLeave'), true) : null}
    <View style={{ flexDirection: 'row', alignItems: 'center', paddingTop: 16, paddingBottom: 4 }}>
      <Text style={{ flex: 1, color: theme.muted, fontWeight: '700', fontSize: 13 }}>
        Membros{members.length ? ` · ${members.length}` : ''}</Text>
      {members.length > 8 ? <Pressable hitSlop={8} onPress={() => setShowAllMembers(!showAllMembers)}
        accessibilityRole="button" accessibilityLabel="Ver todos os membros">
        <Text style={{ color: theme.text, fontWeight: '700', fontSize: 13.5 }}>
          {showAllMembers ? 'Ver menos' : 'Ver todos'}</Text></Pressable> : null}
    </View>
    {row(<UserPlus size={21} color={theme.text} />, 'Adicionar membro', () => setModal('addMember'))}
    {(showAllMembers ? members : members.slice(0, 8)).map(mid => {
      const u = memberUser(mid);
      return <View key={mid} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 }}>
        <Pressable disabled={!u} onPress={() => { if (u) { setModal(null); safePushAfterClose(`/perfil/${u.username}`); } }}>
          <Avatar user={u} size={42} /></Pressable>
        <Pressable style={{ flex: 1, minWidth: 0 }} disabled={!u}
          onPress={() => { if (u) { setModal(null); safePushAfterClose(`/perfil/${u.username}`); } }}>
          <View style={{ flexDirection: 'row', gap: 5, alignItems: 'center' }}>
            <Text numberOfLines={1} style={{ color: theme.text, fontWeight: '700', flexShrink: 1 }}>{displayName(mid)}</Text>
            {u ? <Seals user={u} /> : null}
            {isAdminMember(mid) ? <View style={{ backgroundColor: theme.surfaceMuted, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 }}>
              <Text style={{ color: theme.text, fontSize: 11.5, fontWeight: '800' }}>Admin</Text></View> : null}
            {me && mid === me.id ? <Text style={{ color: theme.muted, fontSize: 13, fontWeight: '700' }}>você</Text> : null}
          </View>
          {u ? <Text style={{ color: theme.muted, fontSize: 13 }}>
            @{u.username}{nicknames[mid] && nicknames[mid] !== u.name ? ` · ${u.name}` : ''}</Text> : null}
        </Pressable>
        <Pressable hitSlop={8} accessibilityLabel={`Opções de ${displayName(mid)}`}
          onPress={() => { setMemberTarget(mid); setModal('member'); }}>
          <MoreHorizontal size={20} color={theme.muted} /></Pressable>
      </View>;
    })}
    {!members.length ? <Text style={{ color: theme.muted, paddingVertical: 8 }}>A lista de membros não veio do servidor.</Text> : null}
  </View> : null;

  const themeView = () => {
    const draft = themeById(themeDraft);
    return <View style={{ gap: 14 }}>
      <Text style={{ color: theme.text, fontWeight: '800', fontSize: 19 }}>Tema do grupo</Text>
      {!isAdmin ? <Text style={{ color: theme.muted, lineHeight: 19 }}>
        Só admins podem mudar o tema para todo mundo. Você pode ver a prévia; ao aplicar sem ser admin,
        o tema vale só neste aparelho.</Text> : null}
      <View style={{ borderRadius: 18, overflow: 'hidden', padding: 16, gap: 10,
        backgroundColor: draft.colors[1] ?? theme.surface }}>
        {draft.colors.length > 1 ? <View pointerEvents="none"
          style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '55%', backgroundColor: draft.colors[0], opacity: 0.85 }} /> : null}
        <View style={{ alignSelf: 'flex-start', maxWidth: '80%', borderRadius: 18, paddingVertical: 10, paddingHorizontal: 14,
          backgroundColor: draft.id === 'padrao' ? theme.surfaceMuted : draft.other }}>
          <Text style={{ color: draft.id === 'padrao' ? theme.text : isLightTheme(draft) ? '#0F1419' : '#E7E9EA', lineHeight: 19 }}>
            Assim fica a conversa com este tema</Text>
        </View>
        <View style={{ alignSelf: 'flex-end', maxWidth: '80%', borderRadius: 18, paddingVertical: 10, paddingHorizontal: 14,
          backgroundColor: draft.id === 'padrao' ? theme.text : draft.mine }}>
          <Text style={{ color: draft.id === 'padrao' ? theme.bg : draft.id === 'grafite' ? '#0F1419' : '#FFFFFF', lineHeight: 19 }}>
            E assim ficam as suas mensagens</Text>
        </View>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        {ROOM_THEMES.map(t => {
          const sel = themeDraft === t.id;
          return <Pressable key={t.id} onPress={() => setThemeDraft(t.id)}
            accessibilityRole="button" accessibilityLabel={`Tema ${t.label}`} accessibilityState={{ selected: sel }}
            style={{ width: '30%', alignItems: 'center', gap: 6 }}>
            <View style={{ width: '100%', aspectRatio: 1.25, borderRadius: 16, overflow: 'hidden',
              backgroundColor: t.colors[1] ?? theme.surfaceMuted,
              borderWidth: sel ? 2 : 0, borderColor: theme.text,
              alignItems: 'center', justifyContent: 'center' }}>
              {t.colors.length > 1 ? <View pointerEvents="none"
                style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '55%', backgroundColor: t.colors[0], opacity: 0.9 }} /> : null}
              {sel ? <View style={{ backgroundColor: theme.publish, borderRadius: 999, padding: 5 }}>
                <Check size={15} color={theme.publishText} /></View> : null}
            </View>
            <Text numberOfLines={1} style={{ color: sel ? theme.text : theme.muted, fontSize: 12.5, fontWeight: sel ? '800' : '600' }}>
              {t.label}</Text>
          </Pressable>;
        })}
      </View>
      <Pressable disabled={busy} accessibilityRole="button" accessibilityLabel="Aplicar tema"
        onPress={async () => {
          setModal('details');
          await saveRoomSetting({ theme: themeDraft }, { theme: themeDraft },
            `Tema ${draft.label} aplicado.`);
        }}
        style={{ backgroundColor: theme.publish, borderRadius: radius.pill, height: 52, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: theme.publishText, fontWeight: '800', fontSize: 15 }}>Aplicar</Text>
      </Pressable>
      <Pressable onPress={() => setModal('details')} style={{ alignItems: 'center', paddingVertical: 4 }}>
        <Text style={{ color: theme.muted, fontWeight: '600' }}>Voltar</Text></Pressable>
    </View>;
  };

  return <View style={{ flex: 1, backgroundColor: theme.bg }}>
    <ThemeBackground roomTheme={roomTheme} />
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
      {loading
        ? <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><LoadingLogo size={48} /></View>
        : !room
          ? <View style={{ flex: 1, justifyContent: 'center', paddingTop: 60 }}>
            <EmptyState title="Sala não encontrada" body={loadError ?? 'Volte e abra a sala de novo.'} />
            <View style={{ alignItems: 'center' }}>
              <Pressable onPress={() => { setLoading(true); load(); }}
                style={{ backgroundColor: theme.publish, borderRadius: radius.pill, height: 42, paddingHorizontal: 24, justifyContent: 'center' }}>
                <Text style={{ color: theme.publishText, fontWeight: '700' }}>Tentar de novo</Text></Pressable></View></View>
          : <FlatList ref={listRef} data={[...(room.messages ?? []), ...pending]} keyExtractor={m => m.id}
            windowSize={5} initialNumToRender={6} maxToRenderPerBatch={6}
            onScroll={e => { const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
              nearBottom.current = contentSize.height - contentOffset.y - layoutMeasurement.height < 160; }}
            scrollEventThrottle={64}
            onContentSizeChange={() => { if (nearBottom.current) listRef.current?.scrollToEnd({ animated: true }); }}
            contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingTop: insets.top + 72, paddingBottom: 16, gap: 12, flexGrow: 1 }}
            renderItem={({ item }) => {
              const sender = senderOf(item); const mine = !!item.mine || (!!me && item.senderId === me.id);
              const grouped: Record<string, number> = {};
              for (const r of item.reactions ?? []) grouped[r.emoji] = (grouped[r.emoji] ?? 0) + 1;
              const isVoice = !!item.mediaUrl && (item.mediaType === 'audio' || item.mediaType === 'voice');
              return <View style={{ alignSelf: mine ? 'flex-end' : 'flex-start', maxWidth: '85%', gap: 4 }}>
                {!mine && room.kind === 'group'
                  ? <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center', paddingLeft: 4 }}>
                    <Avatar user={sender} size={20} />
                    <Text style={{ color: onBgMuted, fontWeight: '700', fontSize: 12.5 }}>{displayName(item.senderId)}</Text>
                    {sender ? <Seals user={sender} /> : null}
                    {item.senderId && isAdminMember(item.senderId)
                      ? <Text style={{ color: onBgMuted, fontSize: 11.5, fontWeight: '800' }}>Admin</Text> : null}
                  </View> : null}
                <Pressable onLongPress={() => { if (!item.deleted) { setSelected(item); setModal('message'); } }} delayLongPress={280}
                  style={{ backgroundColor: item.deleted ? theme.surface
                      : mine ? (themed ? roomTheme.mine : theme.text)
                      : (themed ? roomTheme.other : theme.surface),
                    borderRadius: 20, paddingVertical: 12, paddingHorizontal: 16, gap: 8 }}>
                  {item.deleted
                    ? <Text style={{ color: theme.muted, fontStyle: 'italic', lineHeight: 20 }}>Mensagem apagada</Text>
                    : <>
                      {item.mediaUrl && item.mediaType === 'image'
                        ? <Pressable onPress={() => setFull(item.mediaUrl!)}>
                          <Image source={{ uri: item.mediaUrl }} style={{ width: 220, height: 220, borderRadius: 14, backgroundColor: theme.surfaceMuted }} contentFit="cover" /></Pressable> : null}
                      {item.mediaUrl && item.mediaType === 'video'
                        ? <View style={{ width: 220 }}><FeedVideo url={item.mediaUrl} inline /></View> : null}
                      {isVoice ? <VoiceMessage url={item.mediaUrl!} durationSec={item.durationSec}
                        waveform={item.waveform} mine={mine && !themed} /> : null}
                      {item.text ? <Text style={{ color: mine
                          ? (themed ? (roomTheme.id === 'grafite' ? '#0F1419' : '#FFFFFF') : theme.bg)
                          : (themed ? onBg : theme.text), lineHeight: 20 }}>{item.text}</Text> : null}
                    </>}
                </Pressable>
                {item.id.startsWith('pending-')
                  ? <Text style={{ color: onBgMuted, fontSize: 12.5, alignSelf: 'flex-end' }}>Enviando</Text> : null}
                {Object.keys(grouped).length ? <View style={{ flexDirection: 'row', gap: 4, alignSelf: mine ? 'flex-end' : 'flex-start' }}>
                  {Object.entries(grouped).map(([emoji, n]) => (
                    <View key={emoji} style={{ backgroundColor: theme.surface, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 4 }}>
                      <Text style={{ fontSize: 13 }}>{emoji}{n > 1 ? ` ${n}` : ''}</Text></View>))}
                </View> : null}
              </View>;
            }}
            ListEmptyComponent={<View style={{ paddingTop: 40 }}>
              <EmptyState title={room.kind === 'channel' ? 'Nenhuma publicação ainda' : 'Nenhuma mensagem ainda'}
                body={canPost ? 'Mande a primeira mensagem.' : room.kind === 'channel' ? 'Quando um admin publicar, aparece aqui.' : 'Entre no grupo para conversar.'} /></View>} />}
      {pinnedMsgs.length ? <Pressable onPress={() => setModal('pinned')}
        accessibilityRole="button" accessibilityLabel="Ver mensagens fixadas"
        style={{ flexDirection: 'row', alignItems: 'center', gap: 10,
          paddingHorizontal: spacing.lg, paddingVertical: 9,
          backgroundColor: themed ? 'rgba(0,0,0,0.25)' : theme.surface }}>
        <Pin size={16} color={themed ? '#FFFFFF' : theme.muted} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={{ color: themed ? '#FFFFFF' : theme.text, fontWeight: '800', fontSize: 13 }}>
            Mensagem fixada nº 1{pinnedMsgs.length > 1 ? ` de ${pinnedMsgs.length}` : ''}</Text>
          <Text numberOfLines={1} style={{ color: themed ? 'rgba(255,255,255,0.8)' : theme.muted, fontSize: 13 }}>
            {pinnedMsgs[0].text || (pinnedMsgs[0].mediaType === 'video' ? 'Vídeo' : pinnedMsgs[0].mediaType === 'audio' ? 'Mensagem de voz' : 'Foto')}</Text>
        </View>
        <ChevronRight size={17} color={themed ? '#FFFFFF' : theme.muted} />
      </Pressable> : null}
      {notice ? <Pressable onPress={() => setNotice(null)}>
        <Text style={{ color: onBgMuted, paddingHorizontal: spacing.xl, paddingBottom: 8, lineHeight: 19 }}>{notice}</Text></Pressable> : null}
      {room ? <View style={{ paddingHorizontal: spacing.md, paddingTop: 8, paddingBottom: insets.bottom + 10 }}>
        {!isMember
          ? <Pressable onPress={join} disabled={busy}
            style={{ backgroundColor: theme.publish, borderRadius: radius.pill, height: 52, alignItems: 'center', justifyContent: 'center', opacity: busy ? 0.6 : 1 }}>
            {busy ? <ActivityIndicator color={theme.publishText} />
              : <Text style={{ color: theme.publishText, fontWeight: '700', fontSize: 15 }}>
                {room.kind === 'channel' ? 'Entrar no canal' : 'Entrar no grupo'}</Text>}</Pressable>
          : !canPost
            ? <Glass><View style={{ height: 52, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 }}>
              <Text style={{ color: theme.muted, fontSize: 13.5, textAlign: 'center' }}>Só admins publicam neste canal.</Text>
            </View></Glass>
            : <Glass>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2, paddingHorizontal: 6, paddingVertical: 5 }}>
                <Pressable onPress={() => setModal('plus')} hitSlop={6} accessibilityLabel="Mais opções de envio"
                  style={{ width: 40, height: 40, borderRadius: 999, alignItems: 'center', justifyContent: 'center' }}>
                  <Plus size={22} color={theme.text} /></Pressable>
                <TextInput value={text} onChangeText={setText} placeholder="Mensagem" placeholderTextColor={theme.faint}
                  onSubmitEditing={send} returnKeyType="send" multiline
                  style={{ flex: 1, color: theme.text, paddingHorizontal: 6, paddingVertical: 8, fontSize: 15, maxHeight: 110 }} />
                {text.trim()
                  ? <Pressable onPress={send} hitSlop={6} accessibilityLabel="Enviar"
                    style={{ width: 40, height: 40, borderRadius: 999, backgroundColor: theme.publish, alignItems: 'center', justifyContent: 'center' }}>
                    <ArrowUp size={19} color={theme.publishText} /></Pressable>
                  : <Pressable onPress={() => setNotice('Gravar mensagem de voz ainda não está disponível neste app (falta o módulo de áudio). Vozes recebidas tocam aqui.')}
                    hitSlop={6} accessibilityLabel="Mensagem de voz"
                    style={{ width: 40, height: 40, borderRadius: 999, alignItems: 'center', justifyContent: 'center' }}>
                    <Mic size={20} color={theme.text} /></Pressable>}
              </View>
            </Glass>}
      </View> : null}
    </KeyboardAvoidingView>
    <View pointerEvents="box-none" style={{ position: 'absolute', top: insets.top + 8, left: spacing.md, right: spacing.md,
      flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <Glass><Pressable onPress={() => safeBack()} accessibilityLabel="Voltar"
        style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
        <ChevronLeft size={22} color={theme.text} /></Pressable></Glass>
      <Glass style={{ flex: 1 }}>
        <Pressable onPress={() => room && setModal('details')} accessibilityLabel="Informações do grupo"
          style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 6, paddingRight: 14, height: 44 }}>
          {roomAvatar(32)}
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', gap: 4, alignItems: 'center' }}>
              <Text numberOfLines={1} style={{ color: theme.text, fontWeight: '800', fontSize: 15, flexShrink: 1 }}>{room?.name ?? 'Sala'}</Text>
              {official ? <SealIcon size={16} kind="empresa" /> : null}
              {mutedRoom ? <BellOff size={14} color={theme.muted} /> : null}</View>
            {room ? <Text numberOfLines={1} style={{ color: typingFresh ? '#7856FF' : theme.muted, fontSize: 13, fontWeight: typingFresh ? '700' : '400' }}>
              {typingFresh
                ? `${typingNames.map(displayName).join(', ')} está digitando…`
                : `${room.kind === 'channel' ? 'Canal' : 'Grupo'} · ${room.memberCount ?? members.length} membros`}</Text> : null}
          </View>
        </Pressable>
      </Glass>
      <Glass><Pressable onPress={() => room && setModal('options')} accessibilityLabel="Opções da sala"
        style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
        <MoreHorizontal size={22} color={theme.text} /></Pressable></Glass>
    </View>
    <Sheet visible={!!modal} onClose={() => setModal(null)}>
      {modal === 'plus' ? <View>
        <Text style={{ color: theme.text, fontWeight: '800', fontSize: 18, paddingBottom: 6 }}>Enviar</Text>
        {row(<ImagePlus size={21} color={theme.text} />, 'Carregar',
          async () => { setModal(null); await pickMedia(); }, false, 'Foto ou vídeo da galeria')}
      </View>
      : modal === 'message' ? <View>
        {selected?.text ? row(<Copy size={21} color={theme.text} />, 'Copiar texto', async () => {
          setModal(null); await Share.share({ message: selected.text }).catch(() => {}); }) : null}
        {selected && isAdmin && !pinnedIds.includes(selected.id)
          ? row(<Pin size={21} color={theme.text} />, 'Fixar mensagem', async () => {
            const m = selected; setModal(null); if (!id || !m) return;
            try { await pinRoomMessage(id, m.id); await load(); showToast('Mensagem fixada.'); }
            catch (e: any) { showToast(e?.message ?? 'Não foi possível fixar agora.'); } }) : null}
        {selected && isAdmin && pinnedIds.includes(selected.id)
          ? row(<PinOff size={21} color={theme.text} />, 'Desafixar mensagem', async () => {
            const m = selected; setModal(null); if (!id || !m) return;
            try { await unpinRoomMessage(id, m.id); await load(); showToast('Mensagem desafixada.'); }
            catch (e: any) { showToast(e?.message ?? 'Não foi possível desafixar agora.'); } }) : null}
        {selected && (selected.mine || (!!me && selected.senderId === me.id) || isAdmin || room?.myRole === 'moderator')
          ? row(<Trash2 size={21} color={theme.danger} />, 'Apagar mensagem', async () => {
            const m = selected; setModal(null); if (!id || !m) return;
            try { await deleteRoomMessage(id, m.id); await load(); showToast('Mensagem apagada.'); }
            catch (e: any) { showToast(e?.message ?? 'Não foi possível apagar agora.'); } }, true) : null}
      </View>
      : modal === 'pinned' ? <View style={{ gap: 4 }}>
        <Text style={{ color: theme.text, fontWeight: '800', fontSize: 18, paddingBottom: 8 }}>
          {pinnedMsgs.length} {pinnedMsgs.length === 1 ? 'mensagem fixada' : 'mensagens fixadas'}</Text>
        {pinnedMsgs.map((m, i) => (
          <View key={m.id} style={{ flexDirection: 'row', gap: 12, paddingVertical: 10, alignItems: 'flex-start' }}>
            <Avatar user={senderOf(m) ?? null} size={38} />
            <Pressable style={{ flex: 1, minWidth: 0 }} onPress={() => {
              setModal(null);
              const idx = (room?.messages ?? []).findIndex(x => x.id === m.id);
              if (idx >= 0) setTimeout(() => {
                try { listRef.current?.scrollToIndex({ index: idx, animated: true, viewPosition: 0.4 }); } catch {}
              }, 300);
            }}>
              <Text style={{ color: theme.muted, fontSize: 12.5, fontWeight: '700' }}>
                Mensagem fixada nº {i + 1} · {displayName(m.senderId)}</Text>
              <Text style={{ color: theme.text, lineHeight: 20 }}>
                {m.text || (m.mediaType === 'video' ? 'Vídeo' : m.mediaType === 'audio' ? 'Mensagem de voz' : 'Foto')}</Text>
            </Pressable>
            {isAdmin ? <Pressable hitSlop={8} accessibilityLabel="Desafixar"
              onPress={async () => { if (!id) return;
                try { await unpinRoomMessage(id, m.id); await load(); showToast('Mensagem desafixada.'); }
                catch (e: any) { showToast(e?.message ?? 'Não foi possível desafixar agora.'); } }}>
              <PinOff size={18} color={theme.muted} /></Pressable> : null}
          </View>))}
        {!pinnedMsgs.length ? <Text style={{ color: theme.muted }}>Nenhuma mensagem fixada.</Text> : null}
      </View>
      : modal === 'theme' ? themeView()
      : modal === 'media' || modal === 'links' || modal === 'docs' ? <View style={{ gap: 8 }}>
        <Text style={{ color: theme.text, fontWeight: '800', fontSize: 18 }}>
          {modal === 'media' ? 'Mídia' : modal === 'links' ? 'Links' : 'Documentos'}</Text>
        {modal === 'media' ? (mediaMsgs.length
          ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {mediaMsgs.map(m => m.mediaType === 'image'
              ? <Pressable key={m.id} onPress={() => { setModal(null); setFull(m.mediaUrl!); }}>
                <Image source={{ uri: m.mediaUrl }} style={{ width: 104, height: 104, borderRadius: 12, backgroundColor: theme.surfaceMuted }} contentFit="cover" /></Pressable>
              : <View key={m.id} style={{ width: 104, height: 104, borderRadius: 12, backgroundColor: theme.surfaceMuted, alignItems: 'center', justifyContent: 'center', gap: 4 }}>
                <Megaphone size={22} color={theme.muted} />
                <Text style={{ color: theme.muted, fontSize: 12, fontWeight: '700' }}>Vídeo</Text></View>)}
          </View>
          : <Text style={{ color: theme.muted }}>Nenhuma foto ou vídeo nesta sala ainda.</Text>)
        : (modal === 'links' ? linkMsgs : docMsgs).length
          ? (modal === 'links' ? linkMsgs : docMsgs).map(m => (
            <View key={m.id} style={{ gap: 2, paddingVertical: 8 }}>
              <Text style={{ color: theme.muted, fontSize: 12.5, fontWeight: '700' }}>{displayName(m.senderId)}</Text>
              <Text style={{ color: theme.text, lineHeight: 19 }}>
                {modal === 'links' ? (m.text.match(/https?:\/\/[^\s]+/i)?.[0] ?? m.text) : (m.text || m.mediaUrl)}</Text>
            </View>))
          : <Text style={{ color: theme.muted }}>
            {modal === 'links' ? 'Nenhum link nesta sala ainda.' : 'Nenhum documento nesta sala ainda.'}</Text>}
        <Pressable onPress={() => setModal('details')} style={{ alignItems: 'center', paddingVertical: 10 }}>
          <Text style={{ color: theme.muted, fontWeight: '600' }}>Voltar</Text></Pressable>
      </View>
      : modal === 'disappearing' ? <View>
        <Text style={{ color: theme.text, fontWeight: '800', fontSize: 18, paddingBottom: 6 }}>Mensagens que desaparecem</Text>
        <Text style={{ color: theme.muted, lineHeight: 19, paddingBottom: 8 }}>
          Mensagens novas somem depois do prazo escolhido{isAdmin ? '' : ' (só admins mudam para todo mundo; sem admin, vale neste aparelho)'}.</Text>
        {([['off', 'Desligado'], ['24h', '24 horas'], ['7d', '7 dias'], ['90d', '90 dias']] as const).map(([v, label]) =>
          row(<Timer size={21} color={theme.text} />, label, async () => {
            setModal('details');
            await saveRoomSetting({ disappearing: v }, { disappearing: v },
              v === 'off' ? 'Mensagens que desaparecem desligado.' : `Mensagens somem após ${label}.`);
          }, false, undefined,
          disappearing === v ? <Check size={19} color={theme.text} /> : <View />))}
        <Pressable onPress={() => setModal('details')} style={{ alignItems: 'center', paddingVertical: 10 }}>
          <Text style={{ color: theme.muted, fontWeight: '600' }}>Voltar</Text></Pressable>
      </View>
      : modal === 'addMember' ? <View>
        <Text style={{ color: theme.text, fontWeight: '800', fontSize: 18, paddingBottom: 6 }}>Adicionar membro</Text>
        {(state.users ?? []).filter(u => !members.includes(u.id)).slice(0, 30).map(u => (
          <Pressable key={u.id} disabled={busy} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 9 }}
            onPress={async () => { if (!id) return; setBusy(true);
              try { await addRoomMember(id, u.id); await load(); setModal('details');
                showToast(`@${u.username} entrou na sala.`); }
              catch (e: any) { showToast(e?.message ?? 'O servidor ainda não aceitou adicionar por aqui. Mande o link de convite.'); }
              finally { setBusy(false); } }}>
            <Avatar user={u} size={42} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <View style={{ flexDirection: 'row', gap: 4, alignItems: 'center' }}>
                <Text numberOfLines={1} style={{ color: theme.text, fontWeight: '700', flexShrink: 1 }}>{u.name}</Text>
                <Seals user={u} /></View>
              <Text style={{ color: theme.muted, fontSize: 13 }}>@{u.username}</Text>
            </View>
            <UserPlus size={19} color={theme.muted} />
          </Pressable>))}
        <Pressable onPress={() => setModal('details')} style={{ alignItems: 'center', paddingVertical: 10 }}>
          <Text style={{ color: theme.muted, fontWeight: '600' }}>Voltar</Text></Pressable>
      </View>
      : modal === 'member' && memberTarget ? <View>
        <View style={{ alignItems: 'center', gap: 6, paddingBottom: 10 }}>
          <Avatar user={memberUser(memberTarget)} size={64} />
          <Text style={{ color: theme.text, fontWeight: '800', fontSize: 17 }}>{displayName(memberTarget)}</Text>
          {memberUser(memberTarget) ? <Text style={{ color: theme.muted }}>@{memberUser(memberTarget)!.username}</Text> : null}
          {isAdminMember(memberTarget) ? <Text style={{ color: theme.muted, fontWeight: '800', fontSize: 12.5 }}>Admin</Text> : null}
        </View>
        {memberTarget !== me?.id ? row(<ArrowUp size={21} color={theme.text} />, 'Enviar mensagem', async () => {
          const target = memberTarget; setModal(null);
          try { const conv = await startConversation(target);
            safePushAfterClose(`/conversa/${encodeURIComponent(conv)}`); }
          catch (e: any) { showToast(e?.message ?? 'Não foi possível abrir a conversa.'); } }) : null}
        {row(<Palette size={21} color={theme.text} />, 'Escolher apelido', () => {
          setNicknameText(nicknames[memberTarget] ?? ''); setModal('nickname'); },
          false, nicknames[memberTarget] ? `Apelido atual: ${nicknames[memberTarget]}` : 'Só você vê neste aparelho, salvo o servidor confirmar')}
        {memberUser(memberTarget) ? row(<Users size={21} color={theme.text} />, 'Ver perfil', () => {
          const u = memberUser(memberTarget); setModal(null);
          if (u) safePushAfterClose(`/perfil/${u.username}`); }) : null}
        <Pressable onPress={() => setModal('details')} style={{ alignItems: 'center', paddingVertical: 10 }}>
          <Text style={{ color: theme.muted, fontWeight: '600' }}>Voltar</Text></Pressable>
      </View>
      : modal === 'nickname' && memberTarget ? <View style={{ gap: 12 }}>
        <Text style={{ color: theme.text, fontWeight: '800', fontSize: 18 }}>
          Apelido de {memberUser(memberTarget)?.name ?? 'membro'}</Text>
        <TextInput value={nicknameText} onChangeText={setNicknameText} autoFocus maxLength={30}
          placeholder="Apelido" placeholderTextColor={theme.faint}
          style={{ backgroundColor: theme.input, color: theme.text, borderRadius: radius.pill,
            paddingHorizontal: 18, height: 50, fontSize: 15 }} />
        <Pressable accessibilityRole="button" accessibilityLabel="Salvar apelido"
          onPress={async () => {
            const target = memberTarget; const value = nicknameText.trim();
            setModal('details');
            await saveRoomSetting(
              { nicknames: { [target]: value || null } },
              { nicknames: { [target]: value } },
              value ? `Apelido salvo: ${value}.` : 'Apelido removido.');
          }}
          style={{ backgroundColor: theme.publish, borderRadius: radius.pill, height: 50, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: theme.publishText, fontWeight: '800', fontSize: 15 }}>Salvar</Text></Pressable>
        <Pressable onPress={() => setModal('member')} style={{ alignItems: 'center', paddingVertical: 4 }}>
          <Text style={{ color: theme.muted, fontWeight: '600' }}>Voltar</Text></Pressable>
      </View>
      : modal === 'searchRoom' ? <View style={{ gap: 10 }}>
        <Text style={{ color: theme.text, fontWeight: '800', fontSize: 18 }}>Buscar na conversa</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: theme.input, borderRadius: radius.pill, paddingHorizontal: 16 }}>
          <Search size={17} color={theme.muted} />
          <TextInput value={roomQuery} onChangeText={setRoomQuery} autoFocus
            placeholder="Buscar mensagens" placeholderTextColor={theme.faint}
            style={{ flex: 1, color: theme.text, paddingVertical: 12, fontSize: 14.5 }} />
        </View>
        {roomQuery.trim() ? (room?.messages ?? [])
          .filter(m => !m.deleted && (m.text ?? '').toLowerCase().includes(roomQuery.trim().toLowerCase()))
          .slice(-20).map(m => (
            <Pressable key={m.id} onPress={() => {
              setModal(null);
              const idx = (room?.messages ?? []).findIndex(x => x.id === m.id);
              if (idx >= 0) setTimeout(() => {
                try { listRef.current?.scrollToIndex({ index: idx, animated: true, viewPosition: 0.4 }); } catch {}
              }, 300);
            }} style={{ gap: 2, paddingVertical: 8 }}>
              <Text style={{ color: theme.muted, fontSize: 12.5, fontWeight: '700' }}>{displayName(m.senderId)}</Text>
              <Text numberOfLines={2} style={{ color: theme.text, lineHeight: 19 }}>{m.text}</Text>
            </Pressable>))
          : <Text style={{ color: theme.muted }}>Digite para buscar nas mensagens desta sala.</Text>}
        {roomQuery.trim() && !(room?.messages ?? []).some(m => !m.deleted &&
          (m.text ?? '').toLowerCase().includes(roomQuery.trim().toLowerCase()))
          ? <Text style={{ color: theme.muted }}>Nenhuma mensagem com esse texto.</Text> : null}
        <Pressable onPress={() => setModal('details')} style={{ alignItems: 'center', paddingVertical: 8 }}>
          <Text style={{ color: theme.muted, fontWeight: '600' }}>Voltar</Text></Pressable>
      </View>
      : modal === 'confirmLeave' && room ? <View style={{ gap: 12 }}>
        <Text style={{ color: theme.text, fontWeight: '800', fontSize: 18 }}>
          Sair {room.kind === 'channel' ? 'do canal' : 'do grupo'}?</Text>
        <Text style={{ color: theme.muted, lineHeight: 20 }}>Você deixa de receber as mensagens desta sala. Pode entrar de novo depois.</Text>
        <Pressable disabled={busy} onPress={leave}
          style={{ backgroundColor: theme.danger, borderRadius: radius.pill, height: 50, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: '#fff', fontWeight: '700', fontSize: 15 }}>Sair</Text></Pressable>
        <Pressable onPress={() => setModal('details')} style={{ alignItems: 'center', paddingVertical: 6 }}>
          <Text style={{ color: theme.muted, fontWeight: '600' }}>Voltar</Text></Pressable>
      </View>
      : room ? infoView() : null}
    </Sheet>
    <MediaFullscreen uri={modal ? null : full} onClose={() => setFull(null)} />
  </View>;
}
