import React, { useMemo, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Share, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { ChevronLeft, Link2, Search, Share as ShareIcon } from 'lucide-react-native';
import { isTestAccount, sendMessage, startConversation } from '@/api/client';
import { useAppState } from '@/state/AppState';
import { useTheme } from '@/theme';
import { Avatar, Seals, useModalMounted, ModalBackdrop } from './ui';
import { PostShareCard } from './PostShareCard';
import type { Post } from '@/api/types';

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/**
 * Compartilhar (vídeo 0:36 B): folha flutuante cinza #16181C raio 24,
 * inset 8, SEM handle/linha branca; header voltar + título centrado
 * 17 bold; busca pill h40 #202327; linhas avatar 40 nome 15 bold
 * @ 14 muted. Tocar numa pessoa envia o link na DM de verdade
 * (startConversation + sendMessage). Um modal por vez.
 */
export function ShareSheet({ visible, onClose, url, title = 'Compartilhar', onDone, post }:
  { visible: boolean; onClose: () => void; url: string; title?: string;
    onDone?: (msg: string) => void; post?: Post }) {
  const { theme } = useTheme(); const insets = useSafeAreaInsets();
  const { state, signedIn, loading } = useAppState();
  const [q, setQ] = useState(''); const [sending, setSending] = useState<string | null>(null);
  const mounted = useModalMounted(visible);
  const y = useSharedValue(240);
  React.useEffect(() => { if (visible) { try { y.value = 240;
    y.value = withSpring(0, { damping: 30, stiffness: 340, mass: 0.85 });
    setTimeout(() => { try { y.value = 0; } catch {} }, 220); } catch {} } }, [visible, y]);
  const anim = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  const people = useMemo(() => {
    const bare = norm(q.trim().replace(/^@/, ''));
    return (state.users ?? [])
      .filter(u => u.id !== state.me?.id && !isTestAccount(u)
        && (!bare || norm(u.name ?? '').includes(bare) || norm(u.username ?? '').includes(bare)))
      .slice(0, 30);
  }, [state.users, state.me?.id, q]);
  if (!mounted) return null;
  const close = () => { setQ(''); onClose(); };
  const sendTo = async (userId: string, username: string) => {
    if (!signedIn) { close(); onDone?.('Entre na sua conta para enviar na DM.'); return; }
    setSending(userId);
    try {
      const conv = await startConversation(userId);
      await sendMessage(conv, url);
      close(); onDone?.(`Enviado para @${username}.`);
    } catch (e: any) { onDone?.(e?.message ?? 'Não foi possível enviar agora.'); }
    finally { setSending(null); }
  };
  const ext = (label: string, icon: React.ReactNode) => (
    <Pressable accessibilityRole="button" accessibilityLabel={label}
      onPress={() => { close(); try { Share.share({ message: url }).catch(() => {}); } catch {} }}
      style={({ pressed }) => ({ height: 48, flexDirection: 'row', alignItems: 'center', gap: 14, opacity: pressed ? 0.6 : 1 })}>
      {icon}<Text style={{ color: theme.text, fontWeight: '600', fontSize: 15.5 }}>{label}</Text>
    </Pressable>);
  return <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={{ flex: 1, justifyContent: 'flex-end' }}>
      <ModalBackdrop/><Pressable style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: theme.overlay }}
        onPress={close} accessibilityLabel="Fechar" />
      <Animated.View style={[{ maxHeight: '78%', marginHorizontal: 8, marginBottom: insets.bottom + 8,
        borderRadius: 24, overflow: 'hidden', backgroundColor: theme.modal,
        borderWidth: 0, elevation: 0, shadowOpacity: 0, paddingHorizontal: 16,
        paddingTop: 12, paddingBottom: 16 }, anim]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', height: 40 }}>
          <Pressable onPress={close} hitSlop={10} accessibilityLabel="Voltar"
            style={{ width: 36, height: 36, alignItems: 'flex-start', justifyContent: 'center' }}>
            <ChevronLeft size={24} color={theme.text} /></Pressable>
          <Text style={{ flex: 1, textAlign: 'center', color: theme.text, fontWeight: '800', fontSize: 17 }}>{title}</Text>
          <View style={{ width: 36 }} />
        </View>
        <View style={{ height: 40, flexDirection: 'row', alignItems: 'center', gap: 8,
          backgroundColor: theme.input, borderRadius: 999, paddingHorizontal: 14, marginVertical: 10 }}>
          <Search size={18} color={theme.muted} />
          <TextInput value={q} onChangeText={setQ} placeholder="Buscar pessoas"
            placeholderTextColor={theme.faint} autoCapitalize="none" autoCorrect={false}
            style={{ flex: 1, color: theme.text, fontSize: 15, paddingVertical: 8 }} />
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          {post ? <PostShareCard post={post} url={url} onDone={onDone} /> : null}
          {people.map(u => <Pressable key={u.id} disabled={!!sending}
            accessibilityRole="button" accessibilityLabel={`Enviar para @${u.username}`}
            onPress={() => sendTo(u.id, u.username)}
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12,
              paddingVertical: 8, opacity: pressed ? 0.6 : 1 })}>
            <Avatar user={u} size={40} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <View style={{ flexDirection: 'row', gap: 4, alignItems: 'center' }}>
                <Text numberOfLines={1} style={{ color: theme.text, fontWeight: '700', fontSize: 15, flexShrink: 1 }}>{u.name || u.username}</Text>
                <Seals user={u} /></View>
              <Text numberOfLines={1} style={{ color: theme.muted, fontSize: 14 }}>@{u.username}</Text>
            </View>
            {sending === u.id ? <ActivityIndicator color={theme.muted} /> : null}
          </Pressable>)}
          {!people.length && loading && !q.trim() ? <View style={{ gap: 14, paddingVertical: 10 }}>
            {[0,1,2].map(i => <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ width: 40, height: 40, borderRadius: 999, backgroundColor: theme.input }} />
              <View style={{ flex: 1, gap: 6 }}>
                <View style={{ height: 12, width: '52%', borderRadius: 8, backgroundColor: theme.input }} />
                <View style={{ height: 12, width: '34%', borderRadius: 8, backgroundColor: theme.input }} />
              </View>
            </View>)}
          </View> : null}
          {!people.length && !loading ? <Text style={{ color: theme.muted, fontSize: 14, paddingVertical: 12 }}>
            {q.trim() ? 'Nenhuma pessoa com esse nome.' : 'Nenhuma pessoa para enviar ainda.'}</Text> : null}
          <View style={{ height: 1, backgroundColor: theme.dark ? '#26292E' : theme.border, marginVertical: 6 }} />
          {ext('Copiar link', <Link2 size={20} color={theme.text} />)}
          {ext('Enviar para…', <ShareIcon size={20} color={theme.text} />)}
        </ScrollView>
      </Animated.View>
    </KeyboardAvoidingView></Modal>;
}
