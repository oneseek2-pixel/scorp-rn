import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { ArrowLeft, Check } from 'lucide-react-native';
import { login, register } from '@/api/client';
import { useAppState } from '@/state/AppState';

/**
 * Design A (escolha do Italo 28/12): Preto de verdade com botao branco,
 * login/cadastro diferentes do site. Fundo #000, logo S branca quadrada
 * de bordas arredondadas, campos #1C1C1C sem contorno/linha, botao
 * primario branco texto preto, sem azul, sem Google/Apple, sem confete.
 * Cadastro em passos como o site: boas-vindas, nome+@, e-mail+senha,
 * nascimento 18+, termos, sucesso.
 */
const C = { bg: '#000000', field: '#1C1C1C', text: '#FFFFFF', muted: '#A3A3A3',
  faint: '#737373', btn: '#FFFFFF', btnText: '#000000', danger: '#F4212E' };

function LogoA({ size = 64 }: { size?: number }) {
  return <View style={{ width: size, height: size, borderRadius: size * 0.28, backgroundColor: '#FFFFFF',
    alignItems: 'center', justifyContent: 'center' }}>
    <Text style={{ color: '#000', fontSize: size * 0.52, fontWeight: '800' }}>S</Text></View>;
}

export function AuthForm({ mode }: { mode: 'login' | 'cadastro' }) {
  const { refresh, setSignedIn } = useAppState();
  const [step, setStep] = useState(0);
  const [name, setName] = useState(''); const [username, setUsername] = useState('');
  const [identifier, setIdentifier] = useState(''); const [password, setPassword] = useState('');
  const [birth, setBirth] = useState(''); const [terms, setTerms] = useState(false);
  const [busy, setBusy] = useState(false); const [error, setError] = useState<string | null>(null);

  const birthISO = () => {
    const m = birth.replace(/\D/g, '');
    if (m.length !== 8) return null;
    const d = m.slice(0, 2), mo = m.slice(2, 4), y = m.slice(4);
    const dt = new Date(`${y}-${mo}-${d}T12:00:00`);
    if (isNaN(dt.getTime()) || dt.getDate() !== +d || dt.getMonth() + 1 !== +mo) return null;
    const age = (Date.now() - dt.getTime()) / (365.25 * 24 * 3600 * 1000);
    if (age < 18) return 'menor';
    return `${y}-${mo}-${d}`;
  };
  const maskBirth = (v: string) => {
    const m = v.replace(/\D/g, '').slice(0, 8);
    return m.length > 4 ? `${m.slice(0, 2)}/${m.slice(2, 4)}/${m.slice(4)}`
      : m.length > 2 ? `${m.slice(0, 2)}/${m.slice(2)}` : m;
  };

  const submit = async () => {
    setError(null); setBusy(true);
    try {
      if (mode === 'login') await login(identifier.trim(), password);
      else await register(name.trim(), username.trim().replace(/^@/, ''), identifier.trim(), password, birthISO() as string);
      setSignedIn(true); await refresh(); router.replace('/(tabs)' as any);
    } catch (e: any) { setError(e?.message ?? 'Não foi possível entrar agora.'); setBusy(false); }
  };

  const next = () => {
    setError(null);
    if (mode === 'login') {
      if (!identifier.trim() || !password) return setError('Preencha usuário/e-mail e senha.');
      return submit();
    }
    if (step === 1 && (!name.trim() || username.trim().replace(/^@/, '').length < 3))
      return setError('Informe seu nome e um @ com pelo menos 3 caracteres.');
    if (step === 2 && (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier.trim()) || password.length < 6))
      return setError('E-mail válido e senha com pelo menos 6 caracteres.');
    if (step === 3) {
      const b = birthISO();
      if (!b) return setError('Informe sua data de nascimento (DD/MM/AAAA).');
      if (b === 'menor') return setError('A Scorp é para maiores de 18 anos.');
    }
    if (step === 4) {
      if (!terms) return setError('Aceite os Termos e a Privacidade para continuar.');
      return submit();
    }
    setStep(step + 1);
  };

  const field = (props: React.ComponentProps<typeof TextInput>) => (
    <TextInput {...props} placeholderTextColor={C.faint}
      style={{ backgroundColor: C.field, color: C.text, borderRadius: 14,
        paddingHorizontal: 16, height: 54, fontSize: 15, borderWidth: 0 }} />);
  const primary = (label: string, onPress: () => void, disabled = false) => (
    <Pressable onPress={onPress} disabled={disabled} accessibilityLabel={label}
      style={({ pressed }) => ({ backgroundColor: C.btn, borderRadius: 999, height: 52,
        alignItems: 'center', justifyContent: 'center', opacity: pressed || disabled ? 0.7 : 1 })}>
      <Text style={{ color: C.btnText, fontWeight: '700', fontSize: 15 }}>{label}</Text>
    </Pressable>);
  const alt = (label: string, onPress: () => void) => (
    <Pressable onPress={onPress} accessibilityLabel={label} style={{ alignItems: 'center', paddingVertical: 10 }}>
      <Text style={{ color: C.muted, fontSize: 14 }}>{label}</Text></Pressable>);

  const titles = ['Bem-vindo à Scorp', 'Como você se chama?', 'E-mail e senha',
    'Sua data de nascimento', 'Termos e privacidade'];
  const subs = ['Só vídeos curtos. Gente de verdade.', 'Nome e @ que as pessoas vão ver.',
    'É com eles que você entra depois.', 'A Scorp é para maiores de 18 anos. Só guardamos o ano.',
    'Ao criar a conta você concorda com os Termos de Uso e a Política de Privacidade da Scorp.'];

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ flexGrow: 1, padding: 24, justifyContent: 'center' }}
          keyboardShouldPersistTaps="handled">
          {mode === 'cadastro' && step > 0 ? (
            <Pressable onPress={() => setStep(step - 1)} accessibilityLabel="Voltar"
              style={{ position: 'absolute', top: 8, left: 0, padding: 8 }}>
              <ArrowLeft size={24} color={C.text} /></Pressable>) : null}
          <View style={{ alignItems: 'center', gap: 14 }}>
            <LogoA />
            <Text style={{ color: C.text, fontSize: 24, fontWeight: '800', textAlign: 'center' }}>
              {mode === 'login' ? 'Bem-vindo à Scorp' : titles[step]}</Text>
            <Text style={{ color: C.muted, fontSize: 14, textAlign: 'center', lineHeight: 20, maxWidth: 320 }}>
              {mode === 'login' ? 'Só vídeos curtos. Gente de verdade.' : subs[step]}</Text>
          </View>
          <View style={{ width: '100%', maxWidth: 380, alignSelf: 'center', gap: 12, marginTop: 28 }}>
            {mode === 'login' ? <>
              {field({ placeholder: 'E-mail ou @', value: identifier, onChangeText: setIdentifier, autoCapitalize: 'none', keyboardType: 'email-address' })}
              {field({ placeholder: 'Senha', value: password, onChangeText: setPassword, secureTextEntry: true })}
            </> : step === 0 ? null : step === 1 ? <>
              {field({ placeholder: 'Nome', value: name, onChangeText: setName, autoCapitalize: 'words' })}
              {field({ placeholder: '@usuário', value: username, onChangeText: setUsername, autoCapitalize: 'none' })}
            </> : step === 2 ? <>
              {field({ placeholder: 'E-mail', value: identifier, onChangeText: setIdentifier, autoCapitalize: 'none', keyboardType: 'email-address' })}
              {field({ placeholder: 'Senha (mínimo 6)', value: password, onChangeText: setPassword, secureTextEntry: true })}
            </> : step === 3 ? <>
              {field({ placeholder: 'DD/MM/AAAA', value: birth, onChangeText: v => setBirth(maskBirth(v)), keyboardType: 'number-pad', maxLength: 10 })}
            </> : <>
              <Pressable onPress={() => setTerms(!terms)} accessibilityLabel="Aceitar termos"
                style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.field,
                  borderRadius: 14, padding: 16 }}>
                <View style={{ width: 24, height: 24, borderRadius: 8,
                  backgroundColor: terms ? '#FFFFFF' : '#2A2A2A', alignItems: 'center', justifyContent: 'center' }}>
                  {terms ? <Check size={16} color="#000" strokeWidth={3} /> : null}</View>
                <Text style={{ color: C.text, fontSize: 14, flex: 1 }}>Li e aceito os Termos e a Privacidade</Text>
              </Pressable>
            </>}
            {error ? <Text style={{ color: C.danger, lineHeight: 19 }}>{error}</Text> : null}
            {primary(busy ? (mode === 'login' ? 'Entrando…' : 'Criando conta…')
              : mode === 'login' ? 'Entrar'
              : step === 0 ? 'Criar conta' : step === 4 ? 'Criar minha conta' : 'Continuar', next, busy)}
            {mode === 'login'
              ? alt('Criar conta', () => router.replace('/cadastro' as any))
              : step === 0 ? alt('Já tenho conta', () => router.replace('/login' as any)) : null}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
