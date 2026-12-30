import React, { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Building2, Check, Clock, Gift, KeyRound, Landmark, LayoutDashboard, Megaphone, User, X } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ConfirmSheet, PremiumLogo, SEAL_CATALOG, SEAL_ORDER, SealIcon, Sheet, type SealKind } from '@/components/ui';
import { activatePremiumToken, joinPremiumWaitlist } from '@/api/client';
import { InviteModal } from '@/components/InviteModal';
import { useAppState } from '@/state/AppState';
import { radius, spacing, useTheme } from '@/theme';

/**
 * Premium com cards próprios (Verificação, Ads, Empresas, Creator
 * Studio) e dois planos: código de acesso de 1 mês ou fila gratuita
 * de 30 dias. Premium não se compra no app.
 *
 * Nenhum código é embutido aqui e nenhum código é queimado sem o
 * usuário digitar o dele e confirmar: com Premium já ativo, o resgate
 * fica bloqueado para não gastar um código à toa.
 */
// Selos vêm da fonte única (SEAL_CATALOG): azul Premium, dourado
// empresas, branco políticos. Aqui só o ícone de cada um.
const SEAL_ICONS:Record<SealKind,any> = { premium:User, empresa:Building2, politico:Landmark };
const SEALS = SEAL_ORDER.map(kind=>({ kind, Icon:SEAL_ICONS[kind], ...SEAL_CATALOG[kind] }));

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
  const [seg, setSeg] = useState<'codigo'|'fila'|'selos'|'beneficios'>('codigo');
  const [inviteOpen, setInviteOpen] = useState(false);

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
        : 'Premium ativado por 1 mês nesta conta. Verificação liberada.';
    });
  };

  const card = { backgroundColor: theme.surface, borderRadius: 24, padding: 16, gap: 12 } as const;
  const whiteBtn = (label: string, onPress: () => void, disabled = false) => (
    <Pressable onPress={onPress} disabled={disabled || busy} accessibilityRole="button" accessibilityLabel={label}
      style={({ pressed }) => ({ backgroundColor: theme.publish, borderRadius: radius.pill, height: 52,
        alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.45 : pressed || busy ? 0.75 : 1 })}>
      {busy ? <ActivityIndicator color={theme.publishText} />
        : <Text style={{ color: theme.publishText, fontWeight: '700', fontSize: 15 }}>{label}</Text>}
    </Pressable>);

  const benefit = (key: string, icon: React.ReactNode, title: string, body: string, onPress: () => void) => (
    <Pressable key={key} onPress={onPress} accessibilityRole="button" accessibilityLabel={title}
      style={({ pressed }) => ({ flexBasis: '47%', flexGrow: 1, backgroundColor: theme.surface,
        borderRadius: 16, padding: spacing.lg, gap: 8, minHeight: 132, opacity: pressed ? 0.7 : 1 })}>
      {icon}
      <Text style={{ color: theme.text, fontWeight: '700', fontSize: 16 }}>{title}</Text>
      <Text style={{ color: theme.muted, fontSize: 13.5, lineHeight: 19 }}>{body}</Text>
    </Pressable>);

  return <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: theme.bg }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 8 }}>
      <Pressable onPress={() => router.back()} hitSlop={8} accessibilityLabel="Fechar Premium"
        style={{ width: 36, height: 36, borderRadius: 999, backgroundColor: theme.surface,
          alignItems: 'center', justifyContent: 'center' }}>
        <X size={20} color={theme.text} /></Pressable>
    </View>
    <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: 16, paddingBottom: 48, maxWidth: 560, width: '100%', alignSelf: 'center' }}
      keyboardShouldPersistTaps="handled">
      <View style={{ gap: 8, paddingTop: 4 }}>
        {/* Sem coroa em lugar nenhum (nem aqui): o "S" com o selo de
            verificação, igual ao resto do app. */}
        <PremiumLogo size={56} />
        <Text style={{ color: theme.text, fontWeight: '800', fontSize: 26 }}>Scorp Premium</Text>
        <Text style={{ color: theme.muted, fontSize: 15, lineHeight: 21 }}>
          Ganhe de graça convidando: um ativa o código de 6 dígitos do
          outro e os dois ganham 30 dias. Ou entre com código de acesso.</Text>
        {premiumActive
          ? <Text style={{ color: theme.text, fontWeight: '600', lineHeight: 20 }}>
              Premium ativo nesta conta{me?.premiumExpiresAt
                ? ` até ${new Date(me.premiumExpiresAt).toLocaleDateString('pt-BR')}` : ''}.</Text>
          : null}
      </View>


      {/* Segmented pill h44 #202327, selecionado #3A3F44 (spec Premium) */}
      <View style={{ flexDirection: 'row', height: 44, borderRadius: 999,
        backgroundColor: theme.input, padding: 4 }}>
        {([['codigo','Código'],['fila','Fila grátis'],['selos','Selos'],['beneficios','Benefícios']] as const).map(([k,label]) => (
          <Pressable key={k} onPress={() => setSeg(k)} accessibilityRole="tab"
            accessibilityState={{ selected: seg === k }} accessibilityLabel={label}
            style={{ flex: 1, borderRadius: 999, alignItems: 'center', justifyContent: 'center',
              backgroundColor: seg === k ? (theme.dark ? '#3A3F44' : theme.surface) : 'transparent' }}>
            <Text numberOfLines={1} style={{ color: seg === k ? theme.text : theme.muted,
              fontSize: 13.5, fontWeight: seg === k ? '700' : '500' }}>{label}</Text>
          </Pressable>))}
      </View>
      {/* Dois cartões lado a lado; selecionado borda branca 2px (zero azul) */}
      <View style={{ flexDirection: 'row', gap: 12 }}>
        {([['codigo','Código de acesso','1 mês'],['fila','Fila gratuita','30 dias']] as const).map(([k,t,per]) => (
          <Pressable key={k} onPress={() => setSeg(k)} accessibilityRole="button" accessibilityLabel={`${t} ${per}`}
            style={{ flex: 1, minHeight: 72, borderRadius: 16, padding: 14, gap: 2, justifyContent: 'center',
              backgroundColor: theme.surface,
              borderWidth: seg === k ? 2 : 1,
              borderColor: seg === k ? theme.text : theme.border }}>
            <Text style={{ color: theme.text, fontWeight: '800', fontSize: 16 }}>{t}</Text>
            <Text style={{ color: theme.muted, fontSize: 13 }}>{per} de Premium</Text>
          </Pressable>))}
      </View>
      <View style={card}>
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <Gift size={19} strokeWidth={1.8} color={theme.text} />
          <Text style={{ color: theme.text, fontWeight: '700', fontSize: 17 }}>
            Convidar e ganhar Premium de graça</Text>
        </View>
        <Text style={{ color: theme.muted, lineHeight: 20 }}>
          Seu código tem 6 dígitos. Você ativa o código de outra pessoa,
          ela ativa o seu — os perfis aparecem e os dois ganham 30 dias.</Text>
        {whiteBtn('Convidar', () => setInviteOpen(true))}
      </View>
      {seg === 'beneficios' ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {benefit('selo', <SealIcon kind="premium" size={28} />, 'Verificação',
          'Selo ao lado do seu nome em todo o app.',
          () => setSealsOpen(true))}
        {benefit('ads', <Megaphone size={28} strokeWidth={1.7} color={theme.text} />, 'Ads',
          'Anuncie na Scorp para pessoas de verdade.',
          () => router.push('/ads' as any))}
        {benefit('empresas', <Building2 size={28} strokeWidth={1.7} color={theme.text} />, 'Empresas',
          'Selo dourado e afiliados para a sua empresa.',
          () => router.push('/empresas' as any))}
        {benefit('studio', <LayoutDashboard size={28} strokeWidth={1.7} color={theme.text} />, 'Creator Studio',
          'Seus números reais e posts em destaque.',
          () => router.push('/creator-studio' as any))}
      </View> : null}
      {seg === 'beneficios' ? <View style={card}>
        {['Selo azul de verificação ao lado do nome','Posts de até 1000 caracteres',
          'Sem anúncio na Pesquisa','Respostas Premium primeiro nos comentários',
          'Figurinha ao lado do nome e arco na foto de perfil',
          'Convite mútuo: +30 dias para os dois, por par novo'].map(b => (
          <View key={b} style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
            <Check size={18} color={theme.text} />
            <Text style={{ flex: 1, color: theme.text, fontSize: 15, lineHeight: 20 }}>{b}</Text>
          </View>))}
        <Text style={{ color: theme.muted, fontSize: 11.5, lineHeight: 16 }}>
          Premium não se compra no app. Código de acesso vale 1 mês, uso único;
          a fila gratuita libera 30 dias. Sem cobrança automática.</Text>
      </View> : null}
      {seg === 'selos' ? <View style={card}>
        {SEALS.map(x => (
          <View key={x.title} style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
            <View style={{ paddingTop: 2 }}><SealIcon kind={x.kind} size={22} /></View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={{ color: theme.text, fontWeight: '600', fontSize: 15 }}>{x.title}</Text>
              <Text style={{ color: theme.muted, fontSize: 13.5, lineHeight: 19 }}>{x.body}</Text>
            </View>
          </View>))}
        <Text style={{ color: theme.muted, fontSize: 13.5, lineHeight: 19 }}>
          Um selo por conta: empresa e político vencem o Premium. Humano real é tag de texto no perfil, sem selo.</Text>
      </View> : null}

      {seg === 'codigo' ? <View style={card}>
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <KeyRound size={19} strokeWidth={1.8} color={theme.text} />
          <Text style={{ color: theme.text, fontWeight: '700', fontSize: 17 }}>Código de acesso · 1 mês</Text>
        </View>
        <Text style={{ color: theme.muted, lineHeight: 20 }}>
          Cada código ativa 1 mês de Premium uma única vez. Digite o seu e ative:
          nada é usado sem a sua confirmação.</Text>
        <TextInput value={code} onChangeText={setCode} placeholder="Código de acesso"
          placeholderTextColor={theme.faint} autoCapitalize="characters" autoCorrect={false}
          editable={!premiumActive}
          style={{ backgroundColor: theme.input, color: theme.text, borderRadius: radius.pill,
            paddingHorizontal: 16, height: 50, fontSize: 15, opacity: premiumActive ? 0.5 : 1 }} />
        {whiteBtn('Atualizar', askRedeem, premiumActive)}
        {premiumActive
          ? <Text style={{ color: theme.muted, fontSize: 13, lineHeight: 18 }}>
              Premium já ativo: o resgate fica bloqueado para você não gastar um código à toa.</Text>
          : null}
      </View> : null}

      {seg === 'fila' ? <View style={card}>
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <Clock size={19} strokeWidth={1.8} color={theme.text} />
          <Text style={{ color: theme.text, fontWeight: '700', fontSize: 17 }}>Fila gratuita · 30 dias</Text>
        </View>
        <Text style={{ color: theme.muted, lineHeight: 20 }}>
          Sem código? Entre na fila de liberação gratuita e receba 30 dias de
          Premium com verificação.</Text>
        {whiteBtn('Entrar na fila gratuita', joinQueue, premiumActive)}
      </View> : null}

      <Text style={{ color: theme.muted, fontSize: 11.5, lineHeight: 16, textAlign: 'center' }}>
        Premium não se compra no app. Código de acesso é de uso único e ativa 1 mês;
        a fila gratuita libera 30 dias. Sem cobrança automática.</Text>
      {msg ? <Text style={{ color: ok ? theme.text : theme.danger, lineHeight: 20, textAlign: 'center' }}>{msg}</Text> : null}
    </ScrollView>

    <ConfirmSheet visible={confirmRedeem} title="Ativar Premium agora?"
      body="Seu código de acesso é de uso único e ativa 1 mês de Premium nesta conta. Depois de ativar, ele não pode ser usado de novo."
      confirmLabel="Ativa agora" busy={busy}
      onConfirm={redeem} onClose={() => setConfirmRedeem(false)} />

    <InviteModal visible={inviteOpen} onClose={() => setInviteOpen(false)} />
    <Sheet visible={sealsOpen} onClose={() => setSealsOpen(false)}>
      <View style={{ gap: 14 }}>
        <Text style={{ color: theme.text, fontWeight: '700', fontSize: 19 }}>Os selos da Scorp</Text>
        {SEALS.map(s => (
          <View key={s.title} style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
            <View style={{ paddingTop: 2 }}><SealIcon kind={s.kind} size={22} /></View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={{ color: theme.text, fontWeight: '600', fontSize: 15 }}>{s.title}</Text>
              <Text style={{ color: theme.muted, fontSize: 13.5, lineHeight: 19 }}>{s.body}</Text>
            </View>
            <s.Icon size={20} strokeWidth={1.7} color={theme.faint} />
          </View>))}
        <Text style={{ color: theme.muted, fontSize: 13.5, lineHeight: 19 }}>
          Um selo por conta: empresa e político vencem o Premium. Humano real é tag de texto no perfil, sem selo.</Text>
      </View>
    </Sheet>
  </SafeAreaView>;
}
