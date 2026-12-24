import React, { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { BadgeCheck, BadgeDollarSign, Flag, Heart, Lock, ShieldCheck, Wallet } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { requestPayout } from '@/api/client';
import { ScreenHeader } from '@/components/ScreenHeader';
import { EmptyState, GrayButton, Sheet } from '@/components/ui';
import { useAppState } from '@/state/AppState';
import { radius, spacing, useTheme } from '@/theme';

/**
 * Monetização — Programa de Criadores (site atual): só com Premium,
 * US$ 0,10 por publicação aprovada, histórico e contestação.
 *
 * Limite honesto do teste: ainda não há revisão no servidor nem
 * pagamento real. A revisão aqui é uma pré-checagem automática local
 * com regras declaradas na tela (não finge ser IA no servidor), o
 * saldo fica registrado só neste aparelho (mesma chave da Carteira)
 * e nenhum Pix é enviado. Gorjetas/assinaturas continuam vindo do
 * estado real do servidor.
 */
const PROGRAM_KEY = (userId: string) => `scorp.creatorProgram.v1.${userId}`;
interface Review { status: 'aprovada' | 'recusada' | 'em_fila'; reason?: string; at: string; snippet: string }
interface Dispute { id: string; postId: string; message: string; at: string; status: 'aberta' }
interface ProgramData { reviews: Record<string, Review>; disputes: Dispute[]; withdrawals: any[] }
const emptyProgram: ProgramData = { reviews: {}, disputes: [], withdrawals: [] };
async function loadProgram(userId: string): Promise<ProgramData> {
  try {
    const raw = await AsyncStorage.getItem(PROGRAM_KEY(userId));
    if (!raw) return emptyProgram;
    const p = JSON.parse(raw);
    return { reviews: p.reviews ?? {}, disputes: p.disputes ?? [], withdrawals: p.withdrawals ?? [] };
  } catch { return emptyProgram; }
}
const fmtUSD = (cents: number) => `US$ ${(cents / 100).toFixed(2).replace('.', ',')}`;
const fmtBRL = (v: number) => `R$ ${v.toFixed(2).replace('.', ',')}`;
const DAILY_CAP = 10; // teto de aprovações por dia no teste (anti-fraude declarado)
const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();

export default function Monetizacao() {
  const { theme } = useTheme();
  const { state, signedIn, refresh } = useAppState();
  const me = state.me;
  const premium = !!me?.premium;
  const [program, setProgram] = useState<ProgramData>(emptyProgram);
  const [msg, setMsg] = useState<string | null>(null);
  const [msgOk, setMsgOk] = useState(true);
  const [busy, setBusy] = useState(false);
  const [disputePostId, setDisputePostId] = useState<string | null>(null);
  const [disputeText, setDisputeText] = useState('');

  useFocusEffect(useCallback(() => {
    refresh(true);
    if (me?.id) loadProgram(me.id).then(setProgram);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me?.id]));

  const mine = useMemo(
    () => me ? state.allPosts.filter(p => p.author.id === me.id && !p.replyToId) : [],
    [state.allPosts, me]);
  const approvedCount = Object.values(program.reviews).filter(r => r.status === 'aprovada').length;
  const tips = state.creatorTips.filter((t: any) => me && String(t.toUserId) === me.id);
  const tipsTotal = tips.reduce((a: number, t: any) => a + (Number(t.amount) || 0), 0);
  const subs = state.creatorSubscriptions.filter((x: any) => me && String(x.creatorId) === me.id && x.status !== 'cancelled');
  const payouts = state.creatorPayouts.filter((x: any) => me && String(x.userId) === me.id);
  const payoutsTotal = payouts.reduce((a: number, t: any) => a + (Number(t.amount) || 0), 0);
  const brlBalance = Math.max(0, tipsTotal - payoutsTotal);

  const persist = async (next: ProgramData) => {
    if (!me) return;
    setProgram(next);
    await AsyncStorage.setItem(PROGRAM_KEY(me.id), JSON.stringify(next)).catch(() => {});
  };

  /**
   * Pré-checagem automática local (regras declaradas na tela).
   * Não é a revisão final da Scorp: no lançamento ela roda no servidor.
   */
  const submitForReview = async (postId: string) => {
    if (!me || !premium) return;
    const post = mine.find(p => p.id === postId);
    if (!post) return;
    const existing = program.reviews[postId];
    if (existing && existing.status !== 'em_fila') return;
    const text = norm(post.articleTitle ? `${post.articleTitle} ${post.text}` : post.text);
    const hasMedia = !!(post.imageUrl || post.videoUrl || post.media?.length || post.isArticle);
    const linkCount = (post.text.match(/https?:\/\/|www\./gi) ?? []).length;
    const duplicate = text.length > 0 && mine.some(p => p.id !== postId && norm(p.text) === text);
    const today = new Date().toDateString();
    const approvedToday = Object.values(program.reviews)
      .filter(r => r.status === 'aprovada' && new Date(r.at).toDateString() === today).length;

    let review: Review;
    const snippet = (post.articleTitle || post.text || '(mídia)').slice(0, 90);
    const at = new Date().toISOString();
    if (duplicate) review = { status: 'recusada', reason: 'Texto duplicado de outra publicação sua. Só conteúdo original aprova.', at, snippet };
    else if (linkCount > 2) review = { status: 'recusada', reason: 'Muitos links na publicação (parece spam). Reduza os links e publique de novo.', at, snippet };
    else if (!hasMedia && text.length < 20) review = { status: 'recusada', reason: 'Conteúdo muito curto para o programa. Escreva um pouco mais ou publique com foto/vídeo.', at, snippet };
    else if (approvedToday >= DAILY_CAP) review = { status: 'em_fila', reason: `Teto de ${DAILY_CAP} aprovações por dia do teste atingido. Envie de novo amanhã.`, at, snippet };
    else review = { status: 'aprovada', at, snippet };

    await persist({ ...program, reviews: { ...program.reviews, [postId]: review } });
    setMsgOk(review.status === 'aprovada');
    setMsg(review.status === 'aprovada'
      ? `Publicação aprovada na pré-checagem do teste: + ${fmtUSD(10)} na Carteira.`
      : review.reason ?? 'Publicação não aprovada.');
  };

  const submitDispute = async () => {
    if (!me || !disputePostId) return;
    if (disputeText.trim().length < 10) { setMsgOk(false); return setMsg('Conte em poucas palavras por que a recusa foi injusta (mínimo de 10 caracteres).'); }
    const dispute: Dispute = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      postId: disputePostId, message: disputeText.trim(),
      at: new Date().toISOString(), status: 'aberta',
    };
    await persist({ ...program, disputes: [dispute, ...program.disputes] });
    setDisputePostId(null); setDisputeText(''); setMsgOk(true);
    setMsg('Contestação registrada como aberta neste aparelho. No teste ainda não há equipe revisando pelo servidor.');
  };

  const requestTipsPayout = async () => {
    if (!signedIn) return router.push('/login' as any);
    setBusy(true);
    try {
      await requestPayout(brlBalance);
      await refresh(true);
      setMsgOk(true);
      setMsg('Repasse de gorjetas solicitado e registrado no servidor. No teste nenhum valor é transferido.');
    } catch (e: any) { setMsgOk(false); setMsg(e?.message ?? 'Não foi possível agora.'); }
    finally { setBusy(false); }
  };

  const card = { backgroundColor: theme.surface, borderRadius: 20, padding: spacing.lg, gap: 10 } as const;
  const whiteBtn = (label: string, onPress: () => void, disabled = false) => (
    <Pressable onPress={onPress} disabled={disabled || busy} accessibilityRole="button" accessibilityLabel={label}
      style={({ pressed }) => ({ backgroundColor: theme.publish, borderRadius: radius.pill, height: 50,
        alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.45 : pressed || busy ? 0.75 : 1 })}>
      {busy ? <ActivityIndicator color={theme.publishText} />
        : <Text style={{ color: theme.publishText, fontWeight: '600', fontSize: 15 }}>{label}</Text>}
    </Pressable>);
  const blueBtn = (label: string, onPress: () => void) => (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label}
      style={({ pressed }) => ({ backgroundColor: theme.verifiedBlue, borderRadius: radius.pill, height: 50,
        alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.75 : 1 })}>
      <Text style={{ color: '#FFFFFF', fontWeight: '600', fontSize: 15 }}>{label}</Text>
    </Pressable>);
  const statusLabel = (r?: Review) =>
    !r ? 'Não enviada para revisão'
    : r.status === 'aprovada' ? `Aprovada · + ${fmtUSD(10)}`
    : r.status === 'em_fila' ? 'Na fila · teto do dia atingido'
    : 'Não aprovada';

  if (!signedIn || !me) return <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: theme.bg }}>
    <ScreenHeader title="Monetização" subtitle="Programa de Criadores" />
    <View style={{ padding: spacing.lg, gap: 16, alignItems: 'center' }}>
      <EmptyState icon={<BadgeDollarSign size={34} strokeWidth={1.5} color={theme.muted} />}
        title="Entre para monetizar"
        body="Com Premium ativo, cada publicação aprovada credita US$ 0,10 na sua Carteira." />
      <GrayButton label="Entrar" primary onPress={() => router.push('/login' as any)} />
    </View>
  </SafeAreaView>;

  return <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: theme.bg }}>
    <ScreenHeader title="Monetização" subtitle="Programa de Criadores" />
    <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: 16, paddingBottom: 48, maxWidth: 560, width: '100%', alignSelf: 'center' }}
      keyboardShouldPersistTaps="handled">
      <View style={{ gap: 6 }}>
        <Text style={{ color: theme.text, fontWeight: '700', fontSize: 24, lineHeight: 30 }}>
          US$ 0,10 por publicação aprovada</Text>
        <Text style={{ color: theme.muted, lineHeight: 20 }}>
          1 aprovada = US$ 0,10 · 10 = US$ 1,00 · 100 = US$ 10,00. O saldo
          acumula na Carteira e o saque é solicitado via Pix.</Text>
      </View>

      {!premium ? <View style={{ ...card, alignItems: 'flex-start' }}>
        <Lock size={26} strokeWidth={1.7} color={theme.text} />
        <Text style={{ color: theme.text, fontWeight: '600', fontSize: 17 }}>Monetização é só para Premium</Text>
        <Text style={{ color: theme.muted, lineHeight: 20 }}>
          Sua conta ainda não tem Premium, então suas publicações não entram
          na revisão do programa. Ative com um código de acesso de 1 mês ou
          entre na fila gratuita de 30 dias.</Text>
        <View style={{ alignSelf: 'stretch' }}>{whiteBtn('Ver Premium', () => router.push('/premium' as any))}</View>
      </View> : <View style={{ ...card, gap: 6 }}>
        <Text style={{ color: theme.muted, fontSize: 13 }}>Ganho no programa (teste)</Text>
        <Text style={{ color: theme.text, fontWeight: '700', fontSize: 30 }}>{fmtUSD(approvedCount * 10)}</Text>
        <Text style={{ color: theme.muted, fontSize: 13.5, lineHeight: 19 }}>
          {approvedCount} publicação(ões) aprovada(s) · Premium ativo
          {me.premiumExpiresAt ? ` até ${new Date(me.premiumExpiresAt).toLocaleDateString('pt-BR')}` : ''}</Text>
        <View style={{ paddingTop: 6 }}>{blueBtn('Abrir Carteira', () => router.push('/carteira' as any))}</View>
      </View>}

      <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
        <ShieldCheck size={19} strokeWidth={1.8} color={theme.muted} />
        <Text style={{ flex: 1, color: theme.muted, lineHeight: 19, fontSize: 13.5 }}>
          Como a revisão funciona no teste: pré-checagem automática neste
          aparelho, com regras abertas — conteúdo próprio e original, sem texto
          duplicado, sem spam de links, um crédito por publicação e teto de{' '}
          {DAILY_CAP} aprovações por dia. Ainda não é a revisão da Scorp no
          servidor e nenhum dinheiro real é pago nesta fase.</Text>
      </View>

      {msg ? <Text style={{ color: msgOk ? theme.text : theme.danger, lineHeight: 20, textAlign: 'center' }}>{msg}</Text> : null}

      <View style={{ gap: 4 }}>
        <Text style={{ color: theme.text, fontWeight: '600', fontSize: 16 }}>Suas publicações</Text>
        {mine.length === 0
          ? <Text style={{ color: theme.muted, lineHeight: 19, paddingTop: 6 }}>
              Você ainda não publicou nada. Publique um post, artigo ou vídeo
              curto e ele aparece aqui para enviar à revisão.</Text>
          : mine.map(p => {
            const r = program.reviews[p.id];
            const dispute = program.disputes.find(d => d.postId === p.id);
            return <View key={p.id} style={{ ...card, marginTop: 10, gap: 6 }}>
              <Pressable onPress={() => router.push(`/post/${p.id}` as any)} accessibilityRole="button"
                accessibilityLabel="Abrir publicação"
                style={({ pressed }) => ({ opacity: pressed ? 0.65 : 1, gap: 3 })}>
                <Text style={{ color: theme.text, lineHeight: 20 }} numberOfLines={3}>
                  {p.articleTitle || p.text || '(mídia)'}</Text>
                <Text style={{ color: theme.faint, fontSize: 12.5 }}>
                  {p.createdAt ? new Date(p.createdAt).toLocaleDateString('pt-BR') : ''}
                  {p.videoUrl ? ' · vídeo curto' : p.isArticle ? ' · artigo' : ''}</Text>
              </Pressable>
              <Text style={{ color: r?.status === 'aprovada' ? theme.text : theme.muted, fontWeight: '600', fontSize: 13.5 }}>
                {statusLabel(r)}</Text>
              {r?.reason ? <Text style={{ color: theme.muted, fontSize: 13, lineHeight: 18 }}>{r.reason}</Text> : null}
              {dispute ? <Text style={{ color: theme.muted, fontSize: 13, lineHeight: 18 }}>
                Contestação aberta em {new Date(dispute.at).toLocaleDateString('pt-BR')}: “{dispute.message}”</Text> : null}
              {premium && (!r || r.status === 'em_fila')
                ? blueBtn(r ? 'Enviar de novo para revisão' : 'Enviar para revisão', () => submitForReview(p.id))
                : null}
              {premium && r?.status === 'recusada' && !dispute
                ? <Pressable onPress={() => { setMsg(null); setDisputePostId(p.id); }} accessibilityRole="button"
                    accessibilityLabel="Contestar recusa" hitSlop={8}
                    style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 6, opacity: pressed ? 0.55 : 1 })}>
                    <Flag size={15} strokeWidth={1.8} color={theme.verifiedBlue} />
                    <Text style={{ color: theme.verifiedBlue, fontWeight: '600', fontSize: 13.5 }}>Contestar recusa</Text>
                  </Pressable>
                : null}
            </View>;
          })}
      </View>

      <View style={{ gap: 4 }}>
        <Text style={{ color: theme.text, fontWeight: '600', fontSize: 16 }}>Histórico do programa</Text>
        {Object.keys(program.reviews).length === 0 && program.disputes.length === 0
          ? <Text style={{ color: theme.muted, lineHeight: 19, paddingTop: 6 }}>
              Nenhuma revisão ainda. Envie uma publicação e o resultado fica registrado aqui.</Text>
          : <>
            {Object.entries(program.reviews)
              .sort((a, b) => b[1].at.localeCompare(a[1].at))
              .map(([postId, r]) => (
                <View key={postId} style={{ flexDirection: 'row', gap: 12, paddingVertical: 10, alignItems: 'flex-start' }}>
                  <BadgeCheck size={19} strokeWidth={1.8} color={r.status === 'aprovada' ? theme.verifiedBlue : theme.faint} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={{ color: theme.text, fontWeight: '500', fontSize: 14.5 }}>{statusLabel(r)}</Text>
                    <Text style={{ color: theme.muted, fontSize: 13, lineHeight: 17 }} numberOfLines={2}>{r.snippet}</Text>
                    <Text style={{ color: theme.faint, fontSize: 12 }}>
                      {new Date(r.at).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</Text>
                  </View>
                </View>))}
            {program.disputes.map(d => (
              <View key={d.id} style={{ flexDirection: 'row', gap: 12, paddingVertical: 10, alignItems: 'flex-start' }}>
                <Flag size={19} strokeWidth={1.8} color={theme.faint} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={{ color: theme.text, fontWeight: '500', fontSize: 14.5 }}>Contestação aberta</Text>
                  <Text style={{ color: theme.muted, fontSize: 13, lineHeight: 17 }} numberOfLines={2}>{d.message}</Text>
                  <Text style={{ color: theme.faint, fontSize: 12 }}>
                    {new Date(d.at).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</Text>
                </View>
              </View>))}
          </>}
      </View>

      <View style={card}>
        <Text style={{ color: theme.text, fontWeight: '600', fontSize: 16 }}>Gorjetas e assinaturas</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Heart size={21} strokeWidth={1.8} color={theme.text} />
          <Text style={{ flex: 1, color: theme.muted, lineHeight: 19 }}>
            {tips.length} gorjeta(s) · {fmtBRL(tipsTotal)} no total · saldo {fmtBRL(brlBalance)}</Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Wallet size={21} strokeWidth={1.8} color={theme.text} />
          <Text style={{ flex: 1, color: theme.muted, lineHeight: 19 }}>
            {subs.length} assinatura(s) ativa(s) · {payouts.length} repasse(s) solicitado(s)</Text>
        </View>
        <Text style={{ color: theme.muted, fontSize: 13, lineHeight: 18 }}>
          Valores registrados no servidor. No teste nenhum valor é cobrado ou transferido.</Text>
        {whiteBtn('Solicitar repasse das gorjetas', requestTipsPayout, brlBalance <= 0)}
      </View>
    </ScrollView>

    {/* Contestação da recusa */}
    <Sheet visible={disputePostId !== null} onClose={() => setDisputePostId(null)}>
      <View style={{ gap: 14 }}>
        <Text style={{ color: theme.text, fontWeight: '700', fontSize: 19 }}>Contestar recusa</Text>
        <Text style={{ color: theme.muted, lineHeight: 20 }}>
          Conte por que sua publicação deveria ter sido aprovada. A contestação
          fica registrada como aberta neste aparelho; no teste ainda não há
          revisão da equipe pelo servidor.</Text>
        <TextInput value={disputeText} onChangeText={setDisputeText} multiline
          placeholder="Ex.: o texto é meu, publiquei primeiro aqui…"
          placeholderTextColor={theme.faint}
          style={{ backgroundColor: theme.input, color: theme.text, borderRadius: 16,
            paddingHorizontal: 16, paddingVertical: 12, minHeight: 96, fontSize: 15, textAlignVertical: 'top' }} />
        {msg && !msgOk ? <Text style={{ color: theme.danger, lineHeight: 19 }}>{msg}</Text> : null}
        {blueBtn('Enviar contestação', submitDispute)}
        <Pressable onPress={() => setDisputePostId(null)} accessibilityRole="button" accessibilityLabel="Cancelar"
          style={({ pressed }) => ({ backgroundColor: theme.button, borderRadius: radius.pill, height: 50,
            alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.75 : 1 })}>
          <Text style={{ color: theme.buttonText, fontWeight: '600', fontSize: 15 }}>Cancelar</Text>
        </Pressable>
      </View>
    </Sheet>
  </SafeAreaView>;
}
