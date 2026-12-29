import React, { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { safePushAfterClose } from '@/state/nav';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { BadgeCheck, BadgeDollarSign, ChevronRight, Info, LayoutDashboard, Receipt, ShieldCheck } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScreenHeader } from '@/components/ScreenHeader';
import { EmptyState, GrayButton, Sheet } from '@/components/ui';
import { useAppState } from '@/state/AppState';
import { radius, spacing, useTheme } from '@/theme';

/**
 * Carteira (site atual): tudo em R$ — Programa de Criadores
 * (R$ 0,54 por publicação aprovada, só Premium) e gorjetas vindas do
 * estado real, em cards separados.
 *
 * Limite honesto do teste: ainda não há backend de pagamentos. As
 * aprovações e as solicitações de saque ficam registradas só neste
 * aparelho (AsyncStorage, chave compartilhada com Monetização e
 * Creator Studio), a chave Pix é guardada apenas mascarada e nenhum
 * Pix é enviado — isso é declarado na tela.
 */
const PROGRAM_KEY = (userId: string) => `scorp.creatorProgram.v1.${userId}`;
interface ProgramReview { status: 'aprovada' | 'recusada' | 'em_fila'; reason?: string; at: string; snippet: string }
interface ProgramDispute { id: string; postId: string; message: string; at: string; status: 'aberta' }
interface ProgramWithdrawal { id: string; amountCents: number; pixType: string; pixMasked: string; at: string; status: 'pendente' | 'cancelada' }
interface ProgramData { reviews: Record<string, ProgramReview>; disputes: ProgramDispute[]; withdrawals: ProgramWithdrawal[] }
const emptyProgram: ProgramData = { reviews: {}, disputes: [], withdrawals: [] };
async function loadProgram(userId: string): Promise<ProgramData> {
  try {
    const raw = await AsyncStorage.getItem(PROGRAM_KEY(userId));
    if (!raw) return emptyProgram;
    const p = JSON.parse(raw);
    return { reviews: p.reviews ?? {}, disputes: p.disputes ?? [], withdrawals: p.withdrawals ?? [] };
  } catch { return emptyProgram; }
}
async function saveProgram(userId: string, data: ProgramData) {
  await AsyncStorage.setItem(PROGRAM_KEY(userId), JSON.stringify(data)).catch(() => {});
}
const fmtBRLcents = (cents: number) => `R$ ${(cents / 100).toFixed(2).replace('.', ',')}`;
const PER_POST_CENTS = 54; // R$ 0,54 por publicação aprovada (site atual, só R$)
const fmtBRL = (v: number) => `R$ ${v.toFixed(2).replace('.', ',')}`;

/** Mascara a chave Pix; a chave completa nunca é guardada. */
function maskPix(key: string): string {
  const k = key.trim();
  if (k.includes('@')) {
    const [user, domain] = k.split('@');
    return `${user.slice(0, 2)}***@${domain ?? ''}`;
  }
  const digits = k.replace(/\D/g, '');
  if (digits.length >= 8) return `***${digits.slice(-4, -2)}-${digits.slice(-2)}`;
  return k.length <= 4 ? '***' : `${k.slice(0, 2)}***${k.slice(-2)}`;
}

const uid = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const PIX_TYPES = ['CPF', 'CNPJ', 'E-mail', 'Telefone', 'Aleatória'];
type InfoKind = 'programa' | 'studio' | 'premium' | null;

export default function Carteira() {
  const { theme } = useTheme();
  const { state, signedIn, refresh, loading } = useAppState();
  const me = state.me;
  const [program, setProgram] = useState<ProgramData>(emptyProgram);
  const [info, setInfo] = useState<InfoKind>(null);
  const [sacarOpen, setSacarOpen] = useState(false);
  const [amount, setAmount] = useState('');
  const [pixType, setPixType] = useState(PIX_TYPES[0]);
  const [pixKey, setPixKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [msgOk, setMsgOk] = useState(true);

  useFocusEffect(useCallback(() => {
    refresh(true);
    if (me?.id) loadProgram(me.id).then(setProgram);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me?.id]));

  const approved = useMemo(
    () => Object.entries(program.reviews).filter(([, r]) => r.status === 'aprovada'),
    [program.reviews]);
  const earnedCents = approved.length * PER_POST_CENTS;
  const pendingCents = program.withdrawals
    .filter(w => w.status === 'pendente')
    .reduce((a, w) => a + w.amountCents, 0);
  const balanceCents = Math.max(0, earnedCents - pendingCents);

  const tips = state.creatorTips.filter((t: any) => me && String(t.toUserId) === me.id);
  const tipsTotal = tips.reduce((a: number, t: any) => a + (Number(t.amount) || 0), 0);
  const payouts = state.creatorPayouts.filter((x: any) => me && String(x.userId) === me.id);
  const payoutsTotal = payouts.reduce((a: number, t: any) => a + (Number(t.amount) || 0), 0);
  const brlBalance = Math.max(0, tipsTotal - payoutsTotal);

  const extrato = useMemo(() => {
    const rows: { id: string; at: string; title: string; sub: string; value: string; withdrawalId?: string }[] = [];
    for (const [postId, r] of approved) rows.push({
      id: `cred-${postId}`, at: r.at, title: 'Publicação aprovada',
      sub: r.snippet || 'Programa de Criadores', value: `+ ${fmtBRLcents(PER_POST_CENTS)}`,
    });
    for (const w of program.withdrawals) rows.push({
      id: `saq-${w.id}`, at: w.at,
      title: w.status === 'pendente' ? 'Saque solicitado · pendente' : 'Saque cancelado',
      sub: `Pix ${w.pixType} · ${w.pixMasked}`,
      value: w.status === 'pendente' ? `- ${fmtBRLcents(w.amountCents)}` : fmtBRLcents(w.amountCents),
      withdrawalId: w.status === 'pendente' ? w.id : undefined,
    });
    for (const t of tips) rows.push({
      id: `tip-${t.id}`, at: t.createdAt ?? '', title: 'Gorjeta recebida',
      sub: 'Registrada no servidor', value: `+ ${fmtBRL(Number(t.amount) || 0)}`,
    });
    for (const p of payouts) rows.push({
      id: `pay-${p.id}`, at: p.createdAt ?? '', title: 'Repasse de gorjetas solicitado',
      sub: `Status: ${p.status ?? 'solicitado'}`, value: `- ${fmtBRL(Number(p.amount) || 0)}`,
    });
    return rows.sort((a, b) => (b.at || '').localeCompare(a.at || ''));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [approved, program.withdrawals, state.creatorTips, state.creatorPayouts, me?.id]);

  const parseAmountCents = (v: string) => {
    const n = Number(v.replace(/\./g, '').replace(',', '.'));
    return Number.isFinite(n) ? Math.round(n * 100) : NaN;
  };

  const confirmSaque = async () => {
    if (!me) return;
    const cents = amount.trim() ? parseAmountCents(amount) : balanceCents;
    setMsgOk(false);
    if (!Number.isFinite(cents) || cents <= 0) return setMsg('Informe um valor de saque maior que zero.');
    if (cents > balanceCents) return setMsg(`Valor maior que o saldo disponível (${fmtBRLcents(balanceCents)}).`);
    if (pixKey.trim().length < 5) return setMsg('Informe sua chave Pix para registrar a solicitação.');
    setBusy(true);
    const withdrawal: ProgramWithdrawal = {
      id: uid(),
      amountCents: cents, pixType, pixMasked: maskPix(pixKey),
      at: new Date().toISOString(), status: 'pendente',
    };
    const next = { ...program, withdrawals: [withdrawal, ...program.withdrawals] };
    try { await saveProgram(me.id, next); } finally { setBusy(false); }
    setProgram(next); setSacarOpen(false);
    setAmount(''); setPixKey(''); setMsgOk(true);
    setMsg('Solicitação de saque registrada como pendente neste aparelho. No teste nenhum Pix é enviado e nenhum dinheiro real sai.');
  };

  const cancelSaque = async (id: string) => {
    if (!me) return;
    const next = { ...program, withdrawals: program.withdrawals.map(w => w.id === id ? { ...w, status: 'cancelada' as const } : w) };
    await saveProgram(me.id, next);
    setProgram(next); setMsgOk(true);
    setMsg('Solicitação cancelada. O valor voltou para o saldo.');
  };

  const card = { backgroundColor: theme.surface, borderRadius: 20, padding: spacing.lg, gap: 10 } as const;
  const whiteBtn = (label: string, onPress: () => void, disabled = false) => (
    <Pressable onPress={onPress} disabled={disabled || busy} accessibilityRole="button" accessibilityLabel={label}
      style={({ pressed }) => ({ backgroundColor: theme.publish, borderRadius: radius.pill, height: 50,
        alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.45 : pressed || busy ? 0.75 : 1 })}>
      {busy ? <ActivityIndicator color={theme.publishText} />
        : <Text style={{ color: theme.publishText, fontWeight: '600', fontSize: 15 }}>{label}</Text>}
    </Pressable>);
  const infoRow = (Icon: any, label: string, sub: string, kind: Exclude<InfoKind, null>) => (
    <Pressable key={label} onPress={() => { setSacarOpen(false); setInfo(kind); }} accessibilityRole="button"
      accessibilityLabel={`Informações sobre ${label}`}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 13, opacity: pressed ? 0.55 : 1 })}>
      <Icon size={23} strokeWidth={1.7} color={theme.text} />
      <View style={{ flex: 1, gap: 1 }}>
        <Text style={{ color: theme.text, fontWeight: '500', fontSize: 15.5 }}>{label}</Text>
        <Text style={{ color: theme.muted, fontSize: 13 }}>{sub}</Text>
      </View>
      <Info size={19} strokeWidth={1.8} color={theme.faint} />
      <ChevronRight size={18} strokeWidth={1.8} color={theme.faint} />
    </Pressable>);

  if ((loading || signedIn) && !me) return <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: theme.bg }}>
    <ScreenHeader title="Carteira" subtitle="Saldo e saques" />
    <View style={{ padding: spacing.lg, alignItems: 'center' }}>
      <EmptyState icon={<LayoutDashboard size={34} strokeWidth={1.5} color={theme.muted} />}
        title="Carregando sua Carteira" body="Buscando seu saldo no servidor." />
    </View>
  </SafeAreaView>;
  if (!signedIn || !me) return <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: theme.bg }}>
    <ScreenHeader title="Carteira" subtitle="Saldo e saques" />
    <View style={{ padding: spacing.lg, gap: 16, alignItems: 'center' }}>
      <EmptyState icon={<LayoutDashboard size={34} strokeWidth={1.5} color={theme.muted} />}
        title="Entre para ver sua Carteira"
        body="Saldo do Programa de Criadores, gorjetas, saques e extratos da sua conta aparecem aqui." />
      <GrayButton label="Entrar" primary onPress={() => router.push('/login' as any)} />
    </View>
  </SafeAreaView>;

  return <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: theme.bg }}>
    <ScreenHeader title="Carteira" subtitle={`@${me.username}`} />
    <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: 16, paddingBottom: 48, maxWidth: 560, width: '100%', alignSelf: 'center' }}
      keyboardShouldPersistTaps="handled">
      <View style={{ ...card, gap: 6 }}>
        <Text style={{ color: theme.muted, fontSize: 13 }}>Saldo do Programa de Criadores</Text>
        <Text style={{ color: theme.text, fontWeight: '700', fontSize: 34 }}>{fmtBRLcents(balanceCents)}</Text>
        <Text style={{ color: theme.muted, lineHeight: 19, fontSize: 13.5 }}>
          {approved.length} publicação(ões) aprovada(s) × R$ 0,54
          {pendingCents > 0 ? ` · ${fmtBRLcents(pendingCents)} em saque pendente` : ''}</Text>
        <View style={{ paddingTop: 6 }}>
          {whiteBtn('Sacar', () => { setMsg(null); setInfo(null); setSacarOpen(true); }, balanceCents <= 0)}
        </View>
        {balanceCents <= 0
          ? <Text style={{ color: theme.muted, fontSize: 13, lineHeight: 18 }}>
              Sem saldo para sacar ainda. Publique com Premium ativo e envie a publicação
              para revisão em Monetização: cada aprovada credita R$ 0,54.</Text>
          : null}
      </View>

      <View style={card}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 }}>
          <Text style={{ color: theme.text, fontWeight: '600', fontSize: 16 }}>Gorjetas</Text>
          <Text style={{ color: theme.text, fontWeight: '700', fontSize: 20 }}>{fmtBRL(brlBalance)}</Text>
        </View>
        <Text style={{ color: theme.muted, lineHeight: 19, fontSize: 13.5 }}>
          Saldo das gorjetas registradas no servidor, menos repasses já
          solicitados.</Text>
        {whiteBtn('Ver gorjetas e assinaturas', () => router.push('/monetizacao' as any))}
      </View>

      <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
        <ShieldCheck size={19} strokeWidth={1.8} color={theme.muted} />
        <Text style={{ flex: 1, color: theme.muted, lineHeight: 19, fontSize: 13.5 }}>
          Ambiente de teste: nenhum dinheiro real entra ou sai. Aprovações e
          solicitações de saque ficam registradas só neste aparelho, a chave Pix
          é guardada apenas mascarada e nenhum Pix é enviado.</Text>
      </View>

      {msg ? <Text style={{ color: msgOk ? theme.text : theme.danger, lineHeight: 20, textAlign: 'center' }}>{msg}</Text> : null}

      <View style={{ ...card, paddingVertical: 6 }}>
        {infoRow(BadgeDollarSign, 'Programa de Criadores', 'R$ 0,54 por publicação aprovada', 'programa')}
        {infoRow(LayoutDashboard, 'Creator Studio', 'Seus números, posts e ganhos', 'studio')}
        {infoRow(BadgeCheck, 'Premium', 'Selo azul e monetização liberada', 'premium')}
      </View>

      <View style={{ gap: 4 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Receipt size={19} strokeWidth={1.8} color={theme.text} />
          <Text style={{ color: theme.text, fontWeight: '600', fontSize: 16 }}>Extratos</Text>
        </View>
        {extrato.length === 0
          ? <Text style={{ color: theme.muted, lineHeight: 19, paddingTop: 6 }}>
              Nenhum lançamento ainda. Publicações aprovadas, gorjetas e saques aparecem aqui.</Text>
          : extrato.map(r => (
            <View key={r.id} style={{ flexDirection: 'row', gap: 12, paddingVertical: 11, alignItems: 'flex-start' }}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ color: theme.text, fontWeight: '500', fontSize: 14.5 }}>{r.title}</Text>
                <Text style={{ color: theme.muted, fontSize: 13, lineHeight: 17 }} numberOfLines={2}>{r.sub}</Text>
                <Text style={{ color: theme.faint, fontSize: 12 }}>
                  {r.at ? new Date(r.at).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''}</Text>
                {r.withdrawalId
                  ? <Pressable onPress={() => cancelSaque(r.withdrawalId!)} accessibilityRole="button"
                      accessibilityLabel="Cancelar solicitação de saque" hitSlop={8}
                      style={({ pressed }) => ({ opacity: pressed ? 0.55 : 1, paddingTop: 2 })}>
                      <Text style={{ color: theme.text, fontWeight: '600', fontSize: 13 }}>Cancelar solicitação</Text>
                    </Pressable>
                  : null}
              </View>
              <Text style={{ color: theme.text, fontWeight: '600', fontSize: 14.5 }}>{r.value}</Text>
            </View>))}
      </View>
    </ScrollView>

    {/* Sacar: solicitação Pix pendente, chave mascarada, sem dinheiro real */}
    <Sheet visible={sacarOpen} onClose={() => setSacarOpen(false)}>
      <View style={{ gap: 14 }}>
        <Text style={{ color: theme.text, fontWeight: '700', fontSize: 19 }}>Sacar saldo</Text>
        <Text style={{ color: theme.muted, lineHeight: 20 }}>
          Saldo disponível: {fmtBRLcents(balanceCents)}. A solicitação fica pendente
          registrada neste aparelho; no teste nenhum Pix é enviado e nenhum
          dinheiro real sai. Sua chave é guardada só mascarada.</Text>
        <View style={{ gap: 6 }}>
          <Text style={{ color: theme.muted, fontSize: 13, fontWeight: '600' }}>Valor em reais (vazio = saldo todo)</Text>
          <TextInput value={amount} onChangeText={setAmount} placeholder={fmtBRLcents(balanceCents)}
            placeholderTextColor={theme.faint} keyboardType="decimal-pad"
            style={{ backgroundColor: theme.input, color: theme.text, borderRadius: radius.pill, paddingHorizontal: 16, height: 50, fontSize: 15 }} />
        </View>
        <View style={{ gap: 6 }}>
          <Text style={{ color: theme.muted, fontSize: 13, fontWeight: '600' }}>Tipo de chave Pix</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {PIX_TYPES.map(t => (
              <Pressable key={t} onPress={() => setPixType(t)} accessibilityRole="button" accessibilityLabel={`Chave ${t}`}
                style={({ pressed }) => ({ backgroundColor: pixType === t ? theme.publish : theme.surfaceMuted,
                  borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 9, opacity: pressed ? 0.75 : 1 })}>
                <Text style={{ color: pixType === t ? theme.publishText : theme.text, fontWeight: '600', fontSize: 13.5 }}>{t}</Text>
              </Pressable>))}
          </View>
        </View>
        <View style={{ gap: 6 }}>
          <Text style={{ color: theme.muted, fontSize: 13, fontWeight: '600' }}>Chave Pix</Text>
          <TextInput value={pixKey} onChangeText={setPixKey} placeholder="Sua chave Pix"
            placeholderTextColor={theme.faint} autoCapitalize="none" autoCorrect={false}
            style={{ backgroundColor: theme.input, color: theme.text, borderRadius: radius.pill, paddingHorizontal: 16, height: 50, fontSize: 15 }} />
          {pixKey.trim().length >= 5
            ? <Text style={{ color: theme.muted, fontSize: 13 }}>Ficará registrada assim: {maskPix(pixKey)}</Text> : null}
        </View>
        {msg && !msgOk ? <Text style={{ color: theme.danger, lineHeight: 19 }}>{msg}</Text> : null}
        {whiteBtn('Solicitar saque', confirmSaque)}
        <Pressable onPress={() => setSacarOpen(false)} accessibilityRole="button" accessibilityLabel="Cancelar"
          style={({ pressed }) => ({ backgroundColor: theme.surfaceMuted, borderRadius: radius.pill, height: 50,
            alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.75 : 1 })}>
          <Text style={{ color: theme.text, fontWeight: '600', fontSize: 15 }}>Cancelar</Text>
        </Pressable>
      </View>
    </Sheet>

    {/* Informações: Programa de Criadores / Creator Studio / Premium */}
    <Sheet visible={info !== null} onClose={() => setInfo(null)}>
      {info === 'programa' ? <View style={{ gap: 12 }}>
        <Text style={{ color: theme.text, fontWeight: '700', fontSize: 19 }}>Programa de Criadores</Text>
        <Text style={{ color: theme.muted, lineHeight: 20 }}>
          Quem tem Premium ganha R$ 0,54 por publicação aprovada na revisão.
          O saldo acumula aqui na Carteira e o saque é solicitado via Pix.</Text>
        {[[1, 'R$ 0,54'], [10, 'R$ 5,40'], [100, 'R$ 54,00']].map(([n, v]) => (
          <View key={String(n)} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
            <Text style={{ color: theme.text, fontSize: 15 }}>{n} publicação(ões) aprovada(s)</Text>
            <Text style={{ color: theme.text, fontWeight: '700', fontSize: 15 }}>{v}</Text>
          </View>))}
        <Text style={{ color: theme.muted, lineHeight: 20 }}>
          Anti-fraude: um crédito por publicação, só conteúdo próprio e original,
          texto duplicado não aprova e há teto de aprovações por dia no teste.
          No teste nenhum dinheiro real é pago.</Text>
        {whiteBtn('Abrir Monetização', () => { setInfo(null); safePushAfterClose('/monetizacao'); })}
      </View> : null}
      {info === 'studio' ? <View style={{ gap: 12 }}>
        <Text style={{ color: theme.text, fontWeight: '700', fontSize: 19 }}>Creator Studio</Text>
        <Text style={{ color: theme.muted, lineHeight: 20 }}>
          Seus números reais: posts, visualizações, curtidas, seguidores,
          gorjetas, assinantes e atalhos para monetização, análises e afiliados.</Text>
        {whiteBtn('Abrir Creator Studio', () => { setInfo(null); safePushAfterClose('/creator-studio'); })}
      </View> : null}
      {info === 'premium' ? <View style={{ gap: 12 }}>
        <Text style={{ color: theme.text, fontWeight: '700', fontSize: 19 }}>Premium</Text>
        <Text style={{ color: theme.muted, lineHeight: 20 }}>
          {me.premium
            ? `Premium ativo nesta conta${me.premiumExpiresAt ? ` até ${new Date(me.premiumExpiresAt).toLocaleDateString('pt-BR')}` : ''}: selo azul, monetização e Creator Studio liberados.`
            : 'Premium libera o selo azul e a monetização de criadores. Entra por código de acesso de 1 mês ou pela fila gratuita de 30 dias.'}</Text>
        {whiteBtn('Ver Premium', () => { setInfo(null); safePushAfterClose('/premium'); })}
      </View> : null}
    </Sheet>
  </SafeAreaView>;
}
