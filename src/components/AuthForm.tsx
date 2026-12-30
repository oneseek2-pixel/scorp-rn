import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator, BackHandler, KeyboardAvoidingView, Platform, Pressable,
  ScrollView, Text, TextInput, View,
} from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowLeft, Check, Eye, EyeOff } from 'lucide-react-native';
import { login, register } from '@/api/client';
import { Logo } from '@/components/ui';
import { useAppState } from '@/state/AppState';
import { useTheme } from '@/theme';

/**
 * Design A (escolha do Ítalo 28/12, mantido): preto de verdade #000,
 * botão branco texto preto, campos #1C1C1C sem contorno/linha, logo S
 * diagonal branca direto no preto (sem quadrado), sem azul,
 * sem Google/Apple, sem confete. Login/cadastro diferentes do site.
 *
 * Onda 1 (28/12 "página login cadastro melhor"): título grande e
 * espaçamento de página de verdade, rótulo + dica/erro inline em cada
 * campo (erro legível embaixo do campo que errou, some ao corrigir),
 * olho de mostrar senha, @ normalizado, nascimento 18+ com idade
 * exata, cadastro em passos claros com progresso (Passo X de 4),
 * botão principal fixo no rodapé acima do teclado nos dois sistemas
 * (KeyboardAvoiding iOS+Android + rolagem), voltar na tela e no botão
 * físico do Android passo a passo, Enter avança de campo/passo.
 */
const C = { bg: '#111214', field: '#1E2024', text: '#FFFFFF', muted: '#A3A3A3',
  faint: '#737373', btn: '#FFFFFF', btnText: '#000000', danger: '#FF6B74',
  track: '#262626' };

type FieldKey = 'name' | 'username' | 'identifier' | 'password' | 'birth' | 'terms';

function LogoA({ size = 72 }: { size?: number }) {
  // auth é sempre preta: logo branca mesmo no tema Branco
  return <Logo size={size} color="#FFFFFF" />;
}


function Field({ label, hint, error, busy, eye, showPass, onToggleEye, inputRef, ...props }: {
  label: string; hint?: string; error?: string; busy: boolean;
  eye?: boolean; showPass?: boolean; onToggleEye?: () => void;
  inputRef: (r: { focus: () => void } | null) => void;
} & React.ComponentProps<typeof TextInput>) {
  return (
    <View style={{ gap: 8 }}>
      <Text style={{ color: C.muted, fontSize: 13.5, fontWeight: '600' }}>{label}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: C.field,
        borderRadius: 16, paddingHorizontal: 16, minHeight: 56 }}>
        <TextInput ref={inputRef} {...props} editable={!busy}
          placeholderTextColor={C.faint} accessibilityLabel={label}
          style={{ flex: 1, color: C.text, fontSize: 16, height: 56, borderWidth: 0, padding: 0 }} />
        {eye ? <Pressable onPress={onToggleEye} hitSlop={10} accessibilityRole="button"
          accessibilityLabel={showPass ? 'Esconder senha' : 'Mostrar senha'}
          style={{ paddingLeft: 12, height: 56, justifyContent: 'center' }}>
          {showPass ? <EyeOff size={21} color={C.muted} /> : <Eye size={21} color={C.muted} />}
        </Pressable> : null}
      </View>
      {error
        ? <Text accessibilityLiveRegion="polite" style={{ color: C.danger, fontSize: 13.5, lineHeight: 18 }}>{error}</Text>
        : hint ? <Text style={{ color: C.faint, fontSize: 13.5, lineHeight: 18 }}>{hint}</Text> : null}
    </View>
  );
}

export function AuthForm({ mode }: { mode: 'login' | 'cadastro' }) {
  const { refresh, setSignedIn } = useAppState();
  const { setReceiveCategoryContent } = useTheme();
  const [step, setStep] = useState(0); // cadastro: 0 boas-vindas, 1..4 passos
  const [name, setName] = useState(''); const [username, setUsername] = useState('');
  const [identifier, setIdentifier] = useState(''); const [password, setPassword] = useState('');
  const [birth, setBirth] = useState(''); const [terms, setTerms] = useState(false);
  // Conteudos de categorias no feed: padrao LIGADO, da p/ desligar
  // aqui no cadastro e depois em Configuracoes.
  const [receiveCategory, setReceiveCategory] = useState(true);
  const [showPass, setShowPass] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<FieldKey, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [inputs] = useState<Partial<Record<FieldKey, { focus: () => void } | null>>>({});

  const cleanUser = username.trim().replace(/^@+/, '').toLowerCase();

  const setField = (key: FieldKey, setter: (v: string) => void) => (v: string) => {
    setter(v);
    setErrors(e => (e[key] ? { ...e, [key]: undefined } : e));
    setFormError(null);
  };

  /** Nascimento DD/MM/AAAA -> ISO, 'menor', 'invalida' ou null (incompleto). */
  const birthResult = (): string | 'menor' | 'invalida' | null => {
    const m = birth.replace(/\D/g, '');
    if (m.length < 8) return null;
    const d = +m.slice(0, 2), mo = +m.slice(2, 4), y = +m.slice(4);
    const dt = new Date(y, mo - 1, d);
    if (dt.getDate() !== d || dt.getMonth() !== mo - 1 || dt.getFullYear() !== y) return 'invalida';
    const now = new Date();
    if (dt > now || y < now.getFullYear() - 120) return 'invalida';
    let age = now.getFullYear() - y;
    if (now.getMonth() < mo - 1 || (now.getMonth() === mo - 1 && now.getDate() < d)) age--;
    if (age < 18) return 'menor';
    return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  };
  const maskBirth = (v: string) => {
    const m = v.replace(/\D/g, '').slice(0, 8);
    return m.length > 4 ? `${m.slice(0, 2)}/${m.slice(2, 4)}/${m.slice(4)}`
      : m.length > 2 ? `${m.slice(0, 2)}/${m.slice(2)}` : m;
  };

  const validateStep = (): boolean => {
    const e: Partial<Record<FieldKey, string>> = {};
    if (mode === 'login') {
      if (!identifier.trim()) e.identifier = 'Informe seu e-mail ou @.';
      if (!password) e.password = 'Informe sua senha.';
    } else if (step === 1) {
      if (name.trim().length < 2) e.name = 'Informe seu nome.';
      if (!/^[a-z0-9_]{3,30}$/.test(cleanUser))
        e.username = 'Use de 3 a 30 caracteres: letras, números ou _.';
    } else if (step === 2) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier.trim()))
        e.identifier = 'Informe um e-mail válido, tipo voce@email.com.';
      if (password.length < 6) e.password = 'A senha precisa de pelo menos 6 caracteres.';
    } else if (step === 3) {
      const b = birthResult();
      if (!b) e.birth = 'Informe sua data de nascimento completa (DD/MM/AAAA).';
      else if (b === 'invalida') e.birth = 'Essa data não existe. Confere dia, mês e ano.';
      else if (b === 'menor') e.birth = 'A Scorp é para maiores de 18 anos.';
    } else if (step === 4) {
      if (!terms) e.terms = 'Aceite os Termos e a Privacidade para continuar.';
    }
    setErrors(e);
    const first = Object.keys(e)[0] as FieldKey | undefined;
    if (first) inputs[first]?.focus();
    return !first;
  };

  const submit = async () => {
    if (busy) return;
    setFormError(null); setBusy(true);
    try {
      if (mode === 'login') await login(identifier.trim(), password);
      else {
        setReceiveCategoryContent(receiveCategory);
        await register(name.trim(), cleanUser, identifier.trim(), password,
          birthResult() as string, receiveCategory);
      }
      setSignedIn(true); await refresh(); router.replace('/(tabs)' as any);
    } catch (err: any) {
      // erro do servidor legível, sem sair do passo nem apagar o que digitou
      setFormError(err?.message ?? 'Não foi possível entrar agora. Tente de novo.');
      setBusy(false);
    }
  };

  const next = () => {
    if (busy) return;
    if (mode === 'cadastro' && step === 0) { setStep(1); return; }
    if (!validateStep()) return;
    if (mode === 'login' || step === 4) { submit(); return; }
    setErrors({}); setFormError(null); setStep(step + 1);
  };

  const goBack = () => {
    if (busy) return;
    setErrors({}); setFormError(null);
    if (mode === 'cadastro' && step > 0) setStep(step - 1);
    // login <-> cadastro trocam por replace: voltar nunca cai no
    // redirect da entrada nem sai do app de uma vez
    else router.replace((mode === 'cadastro' ? '/login' : '/cadastro') as any);
  };

  // Voltar físico do Android: passo anterior do cadastro, nunca sai de uma vez.
  useEffect(() => {
    if (mode !== 'cadastro' || step === 0) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!busy) { setErrors({}); setFormError(null); setStep(step - 1); }
      return true;
    });
    return () => sub.remove();
  }, [mode, step, busy]);

  const registerRef = (key: FieldKey) => (r: { focus: () => void } | null) => {
    inputs[key] = r;
  };
  const focusField = (key: FieldKey) => () => inputs[key]?.focus();

  const titles = ['Bem-vindo à Scorp', 'Como você se chama?', 'E-mail e senha',
    'Sua data de nascimento', 'Termos e privacidade'];
  const subs = ['Só vídeos curtos. Gente de verdade.', 'Nome e @ que as pessoas vão ver no seu perfil.',
    'É com eles que você entra depois.', 'A Scorp é para maiores de 18 anos. Confirme sua idade para continuar.',
    'Ao criar a conta você concorda com os Termos de Uso e a Política de Privacidade da Scorp.'];
  const title = mode === 'login' ? 'Bem-vindo de volta' : titles[step];
  const sub = mode === 'login' ? 'Entra com seu e-mail ou @ e sua senha.' : subs[step];
  const cta = busy ? (mode === 'login' ? 'Entrando…' : 'Criando conta…')
    : mode === 'login' ? 'Entrar'
    : step === 0 ? 'Criar conta' : step === 4 ? 'Criar minha conta' : 'Continuar';

  return (
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: C.bg }}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        {/* topo: voltar + progresso do cadastro */}
        <View style={{ height: 52, flexDirection: 'row', alignItems: 'center',
          paddingHorizontal: 16, gap: 12 }}>
          <Pressable onPress={goBack} disabled={busy} hitSlop={8} accessibilityRole="button"
            accessibilityLabel="Voltar"
            style={({ pressed }) => ({ width: 44, height: 44, marginLeft: -10, borderRadius: 22,
              alignItems: 'center', justifyContent: 'center',
              backgroundColor: pressed ? C.field : 'transparent', opacity: busy ? 0.4 : 1 })}>
            <ArrowLeft size={24} color={C.text} />
          </Pressable>
          {mode === 'cadastro' && step > 0 ? <>
            <View style={{ flex: 1, flexDirection: 'row', gap: 5, maxWidth: 180 }}>
              {[1, 2, 3, 4].map(i => (
                <View key={i} style={{ flex: 1, height: 3, borderRadius: 99,
                  backgroundColor: i <= step ? C.btn : C.track }} />))}
            </View>
            <Text style={{ color: C.faint, fontSize: 13, fontWeight: '600' }}>Passo {step} de 4</Text>
          </> : <View style={{ flex: 1 }} />}
        </View>

        <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
          contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 28, paddingTop: 12,
            paddingBottom: 24, width: '100%', maxWidth: 520, alignSelf: 'center' }}>
          {mode === 'cadastro' && step === 0
            ? <View style={{ marginTop: 36 }}><LogoA size={84} /></View>
            : <LogoA size={56} />}
          <Text style={{ color: C.text, fontSize: mode === 'cadastro' && step === 0 ? 38 : 31,
            lineHeight: mode === 'cadastro' && step === 0 ? 44 : 37, fontWeight: '800',
            letterSpacing: -0.6, marginTop: 26 }}>{title}</Text>
          <Text style={{ color: C.muted, fontSize: 16, lineHeight: 23, marginTop: 10 }}>{sub}</Text>

          <View style={{ gap: 20, marginTop: 32 }}>
            {mode === 'login' ? <>
              <Field label="E-mail ou @" error={errors.identifier} busy={busy}
                inputRef={registerRef('identifier')}
                placeholder="voce@email.com ou @voce" value={identifier}
                onChangeText={setField('identifier', setIdentifier)} autoCapitalize="none"
                autoCorrect={false} keyboardType="email-address" autoComplete="username"
                textContentType="username" returnKeyType="next"
                onSubmitEditing={focusField('password')} />
              <Field label="Senha" error={errors.password} busy={busy} eye showPass={showPass}
                onToggleEye={() => setShowPass(!showPass)} inputRef={registerRef('password')}
                placeholder="Sua senha" value={password}
                onChangeText={setField('password', setPassword)}
                secureTextEntry={!showPass} autoComplete="current-password"
                textContentType="password" returnKeyType="done" onSubmitEditing={next} />
            </> : step === 0 ? null : step === 1 ? <>
              <Field label="Nome" error={errors.name} busy={busy} inputRef={registerRef('name')}
                placeholder="Seu nome" value={name} onChangeText={setField('name', setName)}
                autoCapitalize="words" autoComplete="name" textContentType="name"
                returnKeyType="next" onSubmitEditing={focusField('username')} />
              <Field label="@ de usuário" error={errors.username} busy={busy}
                hint={cleanUser ? `Seu perfil vai ser @${cleanUser}` : 'Letras, números ou _. É o seu endereço na Scorp.'}
                inputRef={registerRef('username')}
                placeholder="@voce" value={username}
                onChangeText={setField('username', v => setUsername(v.replace(/\s/g, '')))}
                autoCapitalize="none" autoCorrect={false} autoComplete="username-new"
                textContentType="username" returnKeyType="done" onSubmitEditing={next} />
            </> : step === 2 ? <>
              <Field label="E-mail" error={errors.identifier} busy={busy}
                inputRef={registerRef('identifier')}
                placeholder="voce@email.com" value={identifier}
                onChangeText={setField('identifier', setIdentifier)} autoCapitalize="none"
                autoCorrect={false} keyboardType="email-address" autoComplete="email"
                textContentType="emailAddress" returnKeyType="next"
                onSubmitEditing={focusField('password')} />
              <Field label="Senha" hint="Pelo menos 6 caracteres." error={errors.password}
                busy={busy} eye showPass={showPass} onToggleEye={() => setShowPass(!showPass)}
                inputRef={registerRef('password')}
                placeholder="Crie uma senha" value={password}
                onChangeText={setField('password', setPassword)}
                secureTextEntry={!showPass} autoComplete="password-new"
                textContentType="newPassword" returnKeyType="done" onSubmitEditing={next} />
            </> : step === 3 ? <>
              <Field label="Data de nascimento" hint="Formato DD/MM/AAAA. Só maiores de 18 anos."
                error={errors.birth} busy={busy} inputRef={registerRef('birth')}
                placeholder="DD/MM/AAAA" value={birth}
                onChangeText={setField('birth', v => setBirth(maskBirth(v)))}
                keyboardType="number-pad" maxLength={10} autoComplete="birthdate-full"
                textContentType="birthdate" returnKeyType="done" onSubmitEditing={next} />
            </> : <>
              <View style={{ gap: 8 }}>
                <Pressable onPress={() => { setTerms(!terms); setErrors(e => ({ ...e, terms: undefined })); }}
                  disabled={busy} accessibilityRole="checkbox" accessibilityState={{ checked: terms }}
                  accessibilityLabel="Li e aceito os Termos e a Privacidade"
                  style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14,
                    backgroundColor: C.field, borderRadius: 16, padding: 18, opacity: pressed ? 0.8 : 1 })}>
                  <View style={{ width: 26, height: 26, borderRadius: 8,
                    backgroundColor: terms ? '#FFFFFF' : '#2A2A2A',
                    alignItems: 'center', justifyContent: 'center' }}>
                    {terms ? <Check size={17} color="#000" strokeWidth={3} /> : null}</View>
                  <Text style={{ color: C.text, fontSize: 15, lineHeight: 21, flex: 1 }}>
                    Li e aceito os Termos de Uso e a Política de Privacidade</Text>
                </Pressable>
                {errors.terms
                  ? <Text accessibilityLiveRegion="polite" style={{ color: C.danger, fontSize: 13.5, lineHeight: 18 }}>{errors.terms}</Text>
                  : null}
                <Pressable onPress={() => setReceiveCategory(!receiveCategory)}
                  disabled={busy} accessibilityRole="switch"
                  accessibilityState={{ checked: receiveCategory }}
                  accessibilityLabel="Receber conteúdos de categorias no feed"
                  style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14,
                    backgroundColor: C.field, borderRadius: 16, padding: 18, opacity: pressed ? 0.8 : 1 })}>
                  <View style={{ flex: 1, gap: 4 }}>
                    <Text style={{ color: C.text, fontSize: 15, lineHeight: 21, fontWeight: '600' }}>
                      Receber conteúdos de categorias</Text>
                    <Text style={{ color: C.muted, fontSize: 13.5, lineHeight: 18 }}>
                      Posts de temas como notícias, esportes e política misturados no seu feed,
                      no máximo 1 a cada 3 posts de pessoas. Dá para mudar depois em Configurações.</Text>
                  </View>
                  <View style={{ width: 52, height: 32, borderRadius: 999, padding: 3,
                    backgroundColor: receiveCategory ? '#FFFFFF' : '#2A2A2A',
                    alignItems: receiveCategory ? 'flex-end' : 'flex-start', justifyContent: 'center' }}>
                    <View style={{ width: 26, height: 26, borderRadius: 999,
                      backgroundColor: receiveCategory ? '#000000' : '#FFFFFF' }} />
                  </View>
                </Pressable>
                <Pressable onPress={() => router.push('/informacoes' as any)} hitSlop={6}
                  accessibilityRole="button" accessibilityLabel="Ler os Termos e a Privacidade"
                  style={{ alignSelf: 'flex-start', paddingVertical: 6 }}>
                  <Text style={{ color: C.muted, fontSize: 14, fontWeight: '600' }}>Ler os Termos e a Privacidade</Text>
                </Pressable>
              </View>
            </>}
          </View>
        </ScrollView>

        {/* rodapé fixo: botão sempre visível, acima do teclado */}
        <View style={{ paddingHorizontal: 28, paddingTop: 12, paddingBottom: 14,
          width: '100%', maxWidth: 520, alignSelf: 'center', gap: 6 }}>
          {formError
            ? <Text accessibilityLiveRegion="polite"
                style={{ color: C.danger, fontSize: 14, lineHeight: 19, textAlign: 'center', paddingBottom: 6 }}>
                {formError}</Text>
            : null}
          <Pressable onPress={next} disabled={busy} accessibilityRole="button" accessibilityLabel={cta}
            style={({ pressed }) => ({ backgroundColor: C.btn, borderRadius: 999, minHeight: 54,
              flexDirection: 'row', gap: 10, alignItems: 'center', justifyContent: 'center',
              opacity: pressed || busy ? 0.75 : 1 })}>
            {busy ? <ActivityIndicator size="small" color={C.btnText} /> : null}
            <Text style={{ color: C.btnText, fontWeight: '700', fontSize: 16.5 }}>{cta}</Text>
          </Pressable>
          {mode === 'login'
            ? <Pressable onPress={() => router.replace('/cadastro' as any)} disabled={busy} hitSlop={6}
                accessibilityRole="button" accessibilityLabel="Criar conta"
                style={{ alignItems: 'center', paddingVertical: 10 }}>
                <Text style={{ color: C.muted, fontSize: 14.5 }}>
                  Ainda não tem conta? <Text style={{ color: C.text, fontWeight: '700' }}>Criar conta</Text></Text>
              </Pressable>
            : step === 0
              ? <Pressable onPress={() => router.replace('/login' as any)} disabled={busy} hitSlop={6}
                  accessibilityRole="button" accessibilityLabel="Já tenho conta"
                  style={{ alignItems: 'center', paddingVertical: 10 }}>
                  <Text style={{ color: C.muted, fontSize: 14.5 }}>
                    Já tem conta? <Text style={{ color: C.text, fontWeight: '700' }}>Entrar</Text></Text>
                </Pressable>
              : null}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
