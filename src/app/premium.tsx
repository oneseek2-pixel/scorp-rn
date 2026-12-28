import React, { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { safePushAfterClose } from '@/state/nav';
import { BadgeDollarSign, Building2, Clock, KeyRound, Landmark, LayoutDashboard, Sparkles, User } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScreenHeader } from '@/components/ScreenHeader';
import { ConfirmSheet, Logo, SealIcon, Sheet } from '@/components/ui';
import { activatePremiumToken, joinPremiumWaitlist } from '@/api/client';
import { useAppState } from '@/state/AppState';
import { radius, spacing, useTheme } from '@/theme';

/**
 * Premium no espírito do Empresarial do site, mas com cards próprios
 * (Selo azul, Monetização, Oscix, Creator Studio) e dois planos:
 * código de acesso de 1 mês ou fila gratuita de 30 dias. Premium não
 * se compra no app; Ads e Empresas ficam no site.
 *
 * Nenhum código é embutido aqui e nenhum código é queimado sem o
 * usuário digitar o dele e confirmar: com Premium já ativo, o resgate
 * fica bloqueado para não gastar um código à toa.
 */
const SEALS = [
  { color: '#1D9BF0', Icon: User, title: 'Azul · pessoal',
    body: 'Conta pessoal verificada. É o selo que o Premium ativa na sua conta.' },
  { color: '#E2B719', Icon: Building2, title: 'Dourado · oficial e empresas',
    body: 'Contas oficiais da Scorp e organizações no Empresarial Premium, que fica no site.' },
  { color: '#829AAB', Icon: Landmark, title: 'Cinza · governo e organizações',
    body: 'Órgãos de governo e organizações oficiais reconhecidas.' },
];

export default function Premium() {
  const { theme } = useTheme();
  const { state, refresh, signedIn } = useAppState();
  const me = state.me;
  const premiumActive = !!me?.premium;
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [ok, setOk] = useState(false);
  const [confirmRedeem, setConfirmRedeem] = useState(false);
  const [sealsOpen, setSealsOpen] = useState(false);
  const [oscixOpen, setOscixOpen] = useState(false);

  const run = async (fn: () => Promise<string>) => {
    setBusy(true); setMsg(null);
    try { setMsg(await fn()); setOk(true); }
    catch (e: any) { setOk(false); setMsg(e?.message ?? 'Não foi possível agora. Tente de novo em instantes.'); }
    finally { setBusy(false); }
  };
  const joinQueue = () => run(async () => {
    if (!signedIn) throw new Error('Entre na sua conta para entrar na fila.');
    const r: any = await joinPremiumWaitlist();
    return r?.position
      ? `Você entrou na fila gratuita de 30 dias (posição ${r.position}).`
      : 'Você entrou na fila gratuita de 30 dias.';
  });
  const askRedeem = () => {
    if (premiumActive) { setOk(false); return setMsg('Premium já está ativo nesta conta. Guarde seu código: ele não foi usado.'); }
    if (!code.trim()) { setOk(false); return setMsg('Digite seu código de acesso para ativar.'); }
    if (!signedIn) { setOk(false); return setMsg('Entre na sua conta para ativar o código.'); }
    setMsg(null); setConfirmRedeem(true);
  };
  const redeem = () => {
    setConfirmRedeem(false);
    run(async () => {
      const r: any = await activatePremiumToken(code.trim());
      setCode('');
      await refresh();
      return r?.codeStatus === 'already_redeemed'
        ? 'Esse código já estava ativo nesta conta.'
        : 'Premium ativado por 1 mês nesta conta. Selo azul e monetização liberados.';
    });
  };

  const card = { backgroundColor: theme.surface, borderRadius: 20, padding: spacing.lg, gap: 10 } as const;
  const whiteBtn = (label: string, onPress: () => void, disabled = false) => (
    <Pressable onPress={onPress} disabled={disabled || busy} accessibilityRole="button" accessibilityLabel={label}
      style={({ pressed }) => ({ backgroundColor: theme.publish, borderRadius: radius.pill, height: 50,
        alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.45 : pressed || busy ? 0.75 : 1 })}>
      {busy ? <ActivityIndicator color={theme.publishText} />
        : <Text style={{ color: theme.publishText, fontWeight: '600', fontSize: 15 }}>{label}</Text>}
    </Pressable>);

  const benefit = (key: string, icon: React.ReactNode, title: string, body: string, onPress: () => void) => (
    <Pressable key={key} onPress={onPress} accessibilityRole="button" accessibilityLabel={title}
      style={({ pressed }) => ({ flexBasis: '47%', flexGrow: 1, backgroundColor: theme.surface,
        borderRadius: 20, padding: spacing.lg, gap: 8, opacity: pressed ? 0.7 : 1 })}>
      {icon}
      <Text style={{ color: theme.text, fontWeight: '600', fontSize: 15.5 }}>{title}</Text>
      <Text style={{ color: theme.muted, fontSize: 13, lineHeight: 18 }}>{body}</Text>
    </Pressable>);

  return <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: theme.bg }}>
    <ScreenHeader title="Premium" subtitle="Selo azul e monetização" />
    <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: 16, paddingBottom: 48, maxWidth: 560, width: '100%', alignSelf: 'center' }}
      keyboardShouldPersistTaps="handled">
      <View style={{ gap: 8, paddingTop: 4 }}>
        <Logo size={34} />
        <Text style={{ color: theme.text, fontWeight: '700', fontSize: 24 }}>Scorp Premium</Text>
        <Text style={{ color: theme.muted, lineHeight: 21 }}>
          Premium não se compra no app: entra com um código de acesso de 1 mês
          ou pela fila gratuita de 30 dias.</Text>
        {premiumActive
          ? <Text style={{ color: theme.text, fontWeight: '600', lineHeight: 20 }}>
              Premium ativo nesta conta{me?.premiumExpiresAt
                ? ` até ${new Date(me.premiumExpiresAt).toLocaleDateString('pt-BR')}` : ''}.</Text>
          : null}
      </View>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {benefit('selo', <SealIcon color="#1D9BF0" size={26} />, 'Selo azul',
          'Verificação pessoal ao lado do seu nome em todo o app.',
          () => { setOscixOpen(false); setSealsOpen(true); })}
        {benefit('monetizacao', <BadgeDollarSign size={26} strokeWidth={1.7} color={theme.text} />, 'Monetização',
          'R$ 0,54 por publicação aprovada no Programa de Criadores.',
          () => router.push('/monetizacao' as any))}
        {benefit('oscix', <Sparkles size={26} strokeWidth={1.7} color={theme.text} />, 'Oscix',
          'A IA da Scorp para pesquisar, criar agentes e responder menções.',
          () => { setSealsOpen(false); setOscixOpen(true); })}
        {benefit('studio', <LayoutDashboard size={26} strokeWidth={1.7} color={theme.text} />, 'Creator Studio',
          'Seus números, posts em destaque, gorjetas e assinantes.',
          () => router.push('/creator-studio' as any))}
      </View>

      <View style={card}>
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <KeyRound size={19} strokeWidth={1.8} color={theme.text} />
          <Text style={{ color: theme.text, fontWeight: '600', fontSize: 16 }}>Código de acesso · 1 mês</Text>
        </View>
        <Text style={{ color: theme.muted, lineHeight: 20 }}>
          Cada código ativa 1 mês de Premium uma única vez. Digite o seu e ative:
          nada é usado sem a sua confirmação.</Text>
        <TextInput value={code} onChangeText={setCode} placeholder="Código de acesso"
          placeholderTextColor={theme.faint} autoCapitalize="characters" autoCorrect={false}
          editable={!premiumActive}
          style={{ backgroundColor: theme.input, color: theme.text, borderRadius: radius.pill,
            paddingHorizontal: 16, height: 50, fontSize: 15, opacity: premiumActive ? 0.5 : 1 }} />
        {whiteBtn('Ativa agora', askRedeem, premiumActive)}
        {premiumActive
          ? <Text style={{ color: theme.muted, fontSize: 13, lineHeight: 18 }}>
              Premium já ativo: o resgate fica bloqueado para você não gastar um código à toa.</Text>
          : null}
      </View>

      <View style={card}>
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <Clock size={19} strokeWidth={1.8} color={theme.text} />
          <Text style={{ color: theme.text, fontWeight: '600', fontSize: 16 }}>Fila gratuita · 30 dias</Text>
        </View>
        <Text style={{ color: theme.muted, lineHeight: 20 }}>
          Sem código? Entre na fila de liberação gratuita e receba 30 dias de
          Premium com selo azul e monetização.</Text>
        {whiteBtn('Entrar na fila gratuita', joinQueue, premiumActive)}
      </View>

      <Text style={{ color: theme.muted, fontSize: 13, lineHeight: 18, textAlign: 'center' }}>
        Empresarial Premium e Ads ficam no site da Scorp, fora do app.</Text>
      {msg ? <Text style={{ color: ok ? theme.text : theme.danger, lineHeight: 20, textAlign: 'center' }}>{msg}</Text> : null}
    </ScrollView>

    <ConfirmSheet visible={confirmRedeem} title="Ativar Premium agora?"
      body="Seu código de acesso é de uso único e ativa 1 mês de Premium nesta conta. Depois de ativar, ele não pode ser usado de novo."
      confirmLabel="Ativa agora" busy={busy}
      onConfirm={redeem} onClose={() => setConfirmRedeem(false)} />

    <Sheet visible={sealsOpen} onClose={() => setSealsOpen(false)}>
      <View style={{ gap: 14 }}>
        <Text style={{ color: theme.text, fontWeight: '700', fontSize: 19 }}>Os selos da Scorp</Text>
        {SEALS.map(s => (
          <View key={s.title} style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
            <View style={{ paddingTop: 2 }}><SealIcon color={s.color} size={22} /></View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={{ color: theme.text, fontWeight: '600', fontSize: 15 }}>{s.title}</Text>
              <Text style={{ color: theme.muted, fontSize: 13.5, lineHeight: 19 }}>{s.body}</Text>
            </View>
            <s.Icon size={20} strokeWidth={1.7} color={theme.faint} />
          </View>))}
        <Text style={{ color: theme.muted, fontSize: 13.5, lineHeight: 19 }}>
          Separado deles, o selo roxo simples marca contas de humano real.</Text>
      </View>
    </Sheet>

    <Sheet visible={oscixOpen} onClose={() => setOscixOpen(false)}>
      <View style={{ gap: 12 }}>
        <Text style={{ color: theme.text, fontWeight: '700', fontSize: 19 }}>Oscix</Text>
        <Text style={{ color: theme.muted, lineHeight: 20 }}>
          A IA da Scorp: chat que pesquisa na internet, agentes e Skills de
          pesquisa e respostas a menções como @oscix. Você abre pelo menu
          ou mencionando @oscix num post.</Text>
        <Pressable onPress={() => { setOscixOpen(false); safePushAfterClose('/oscix'); }}
          accessibilityRole="button" accessibilityLabel="Abrir o Oscix"
          style={({ pressed }) => ({ backgroundColor: theme.publish, borderRadius: radius.pill, height: 50,
            alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.75 : 1 })}>
          <Text style={{ color: theme.publishText, fontWeight: '600', fontSize: 15 }}>Abrir o Oscix</Text>
        </Pressable>
      </View>
    </Sheet>
  </SafeAreaView>;
}
