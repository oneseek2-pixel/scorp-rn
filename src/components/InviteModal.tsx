import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, Share, Text, TextInput, View } from 'react-native';
import { Gift, Link2, Share2, X } from 'lucide-react-native';
import { activateInviteCode, fetchInvite, normalizeUser } from '@/api/client';
import { useAppState } from '@/state/AppState';
import { radius, useTheme } from '@/theme';
import { Avatar, Seals, ModalBackdrop } from './ui';

/**
 * Convidar (dono 29/12): Premium gratis mutuo. Todo usuario tem
 * codigo de 6 digitos; um ativa o do outro, o outro ativa o dele,
 * os perfis aparecem aqui e os dois ganham 30 dias.
 * Modal linha pontilhada: bilhete com borda tracejada, separadores
 * pontilhados e passos ligados por linha pontilhada vertical.
 */
const Dotted = ({ color }: { color: string }) => (
  <View style={{ borderTopWidth: 2, borderStyle: 'dotted', borderColor: color, marginVertical: 16 }} />);

export function InviteModal({ visible, onClose }:
  { visible: boolean; onClose: () => void }) {
  const { theme } = useTheme();
  const { state, refresh } = useAppState();
  const [data, setData] = useState<any>(null);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    let alive = true;
    fetchInvite().then((r: any) => { if (alive) setData(r); })
      .catch((e: any) => { if (alive) setErr(e?.message ?? 'Não foi possível carregar seu código.'); });
    return () => { alive = false; };
  }, [visible]);

  const code = data?.code ?? '------';
  const people = [...(data?.pending ?? []), ...(data?.completed ?? [])];
  const activate = async () => {
    if (!/^\d{6}$/.test(input)) return setErr('Digite o código de 6 dígitos da outra pessoa.');
    setBusy(true); setErr(null);
    try {
      const r: any = await activateInviteCode(input);
      setInput(''); setMsg(r?.message ?? 'Código ativado.');
      setData(r); await refresh();
    } catch (e: any) { setErr(e?.message ?? 'Não foi possível ativar agora.'); }
    finally { setBusy(false); }
  };
  const shareText = `Ativa meu código ${code} na Scorp e eu ativo o seu: a gente ganha 30 dias de Premium de graça.`;

  if (!visible) return null;
  return <Modal visible={visible} transparent animationType="fade"
    onRequestClose={onClose} statusBarTranslucent>
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 }}>
      <ModalBackdrop/><Pressable style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
        backgroundColor: theme.overlay }} onPress={onClose} accessibilityLabel="Fechar" />
      <View style={{ width: '100%', maxWidth: 430, maxHeight: '92%',
        backgroundColor: theme.modal, borderRadius: 28, padding: 20 }}>
        <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Gift size={24} color="#9333EA" />
            <Text style={{ flex: 1, color: theme.text, fontWeight: '800', fontSize: 20 }}>
              Convidar e ganhar Premium</Text>
            <Pressable onPress={onClose} hitSlop={10} accessibilityLabel="Fechar">
              <X size={22} color={theme.text} /></Pressable>
          </View>
          <Text style={{ color: theme.muted, lineHeight: 20, marginTop: 8 }}>
            De graça, os dois juntos: um ativa o código do outro e vocês
            ganham {data?.rewardDays ?? 30} dias de Premium.</Text>

          <View style={{ borderWidth: 2, borderStyle: 'dashed', borderColor: theme.muted,
            borderRadius: 20, padding: 16, alignItems: 'center',
            backgroundColor: theme.surface, marginTop: 16 }}>
            <Text style={{ color: theme.muted, fontSize: 12, letterSpacing: 2 }}>SEU CÓDIGO</Text>
            <Text style={{ color: theme.text, fontSize: 40, lineHeight: 48,
              fontWeight: '900', letterSpacing: 10, marginLeft: 10 }}>{code}</Text>
            <Text style={{ color: theme.muted, fontSize: 13 }}>
              @{state.me?.username ?? ''} · passe pra outra pessoa ativar</Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
            <Pressable accessibilityLabel="Copiar código"
              onPress={() => Share.share({ message: code }).catch(() => {})}
              style={{ flex: 1, height: 44, borderRadius: radius.pill, borderWidth: 1,
                borderColor: theme.muted, flexDirection: 'row', gap: 7,
                alignItems: 'center', justifyContent: 'center' }}>
              <Link2 size={17} color={theme.text} />
              <Text style={{ color: theme.text, fontWeight: '700' }}>Copiar código</Text>
            </Pressable>
            <Pressable accessibilityLabel="Compartilhar convite"
              onPress={() => Share.share({ message: shareText }).catch(() => {})}
              style={{ flex: 1, height: 44, borderRadius: radius.pill,
                backgroundColor: theme.publish, flexDirection: 'row', gap: 7,
                alignItems: 'center', justifyContent: 'center' }}>
              <Share2 size={17} color={theme.publishText} />
              <Text style={{ color: theme.publishText, fontWeight: '700' }}>Compartilhar</Text>
            </Pressable>
          </View>

          <Dotted color={theme.muted} />
          {[
            ['Você ativa o código dela', ' aqui embaixo.'],
            ['Ela ativa o seu código', ` ${code} na conta dela.`],
            ['Os perfis aparecem aqui', ' e os dois ganham Premium.'],
          ].map(([b, rest], i, arr) => (
            <View key={b} style={{ flexDirection: 'row', gap: 12,
              paddingBottom: i === arr.length - 1 ? 2 : 16 }}>
              <View style={{ alignItems: 'center' }}>
                <View style={{ width: 28, height: 28, borderRadius: 999,
                  backgroundColor: theme.publish, alignItems: 'center', justifyContent: 'center', zIndex: 1 }}>
                  <Text style={{ color: theme.publishText, fontWeight: '800' }}>{i + 1}</Text>
                </View>
                {i < arr.length - 1
                  ? <View style={{ flex: 1, borderLeftWidth: 2, borderStyle: 'dotted',
                      borderColor: theme.muted, marginTop: 2 }} /> : null}
              </View>
              <Text style={{ flex: 1, color: theme.muted, lineHeight: 20, paddingTop: 4 }}>
                <Text style={{ color: theme.text, fontWeight: '700' }}>{b}</Text>{rest}</Text>
            </View>))}
          <Dotted color={theme.muted} />

          <View style={{ flexDirection: 'row', gap: 10 }}>
            <TextInput value={input} keyboardType="number-pad" maxLength={6}
              onChangeText={v => setInput(v.replace(/\D/g, '').slice(0, 6))}
              placeholder="000000" placeholderTextColor={theme.faint}
              accessibilityLabel="Código de 6 dígitos da outra pessoa"
              style={{ flex: 1, height: 52, borderWidth: 1, borderColor: theme.border,
                borderRadius: 14, color: theme.text, fontSize: 22, fontWeight: '800',
                letterSpacing: 6, textAlign: 'center' }} />
            <Pressable onPress={activate} disabled={busy} accessibilityLabel="Ativar código"
              style={{ height: 52, paddingHorizontal: 22, borderRadius: radius.pill,
                backgroundColor: theme.publish, alignItems: 'center', justifyContent: 'center',
                opacity: busy ? 0.6 : 1 }}>
              {busy ? <ActivityIndicator color={theme.publishText} />
                : <Text style={{ color: theme.publishText, fontWeight: '800', fontSize: 15 }}>Ativar</Text>}
            </Pressable>
          </View>
          {err ? <Text style={{ color: theme.danger, marginTop: 8, lineHeight: 19 }}>{err}</Text> : null}
          {msg ? <Text style={{ color: theme.text, marginTop: 8, lineHeight: 19 }}>{msg}</Text> : null}

          {people.length ? <>
            <Dotted color={theme.muted} />
            <Text style={{ color: theme.text, fontWeight: '800', fontSize: 15, marginBottom: 6 }}>
              Seus convites</Text>
            {people.map((item: any, i: number) => {
              const u = normalizeUser(item.profile ?? {});
              const st = item.completedAt ? 'Vocês ganharam Premium'
                : item.iActivated && !item.theyActivated
                  ? 'Você ativou · falta ela ativar o seu'
                  : 'Ela ativou o seu · ative o código dela';
              return <View key={u.id || i} style={{ flexDirection: 'row',
                alignItems: 'center', gap: 10, paddingVertical: 8 }}>
                <Avatar user={u} size={36} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                    <Text numberOfLines={1} style={{ color: theme.text, fontWeight: '700' }}>{u.name}</Text>
                    <Seals user={u} />
                  </View>
                  <Text style={{ color: theme.muted, fontSize: 13 }}>@{u.username}</Text>
                </View>
                <Text style={{ color: item.completedAt ? '#00BA7C' : theme.muted,
                  fontSize: 12.5, fontWeight: item.completedAt ? '700' : '400',
                  maxWidth: 130, textAlign: 'right' }}>{st}</Text>
              </View>;
            })}
          </> : null}
          {data?.premium ? <Text style={{ color: theme.muted, fontSize: 13,
            lineHeight: 18, marginTop: 14 }}>
            Premium ativo nesta conta{data.premiumExpiresAt
              ? ` até ${new Date(data.premiumExpiresAt).toLocaleDateString('pt-BR')}` : ''}.
            Convite com pessoa nova renova +{data.rewardDays ?? 30} dias.</Text> : null}
        </ScrollView>
      </View>
    </View>
  </Modal>;
}
