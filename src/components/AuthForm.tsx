import React, { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { login, register } from '@/api/client';
import { useAppState } from '@/state/AppState';
import { radius, spacing, useTheme } from '@/theme';
import { Logo } from './ui';
import { QuietUniverse } from './QuietUniverse';

/**
 * Entrada igual ao pedido: só logo grande minimalista, sem nome sob a logo,
 * sem Google/Apple e sem demonstração/pré-visualização.
 * Fundo Quiet Universe no Escuro; no Branco, só branco.
 * Botões padronizados: Entrar branco, Criar conta azul.
 * Sem spinner: o botão só muda o texto enquanto envia.
 */
export function AuthForm({ mode }: { mode: 'login' | 'cadastro' }) {
  const { theme } = useTheme(); const { refresh, setSignedIn } = useAppState();
  const [name, setName] = useState(''); const [username, setUsername] = useState('');
  const [identifier, setIdentifier] = useState(''); const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false); const [error, setError] = useState<string | null>(null);
  const o = useSharedValue(0); const y = useSharedValue(14);
  useEffect(() => { o.value = withTiming(1, { duration: 520 }); y.value = withTiming(0, { duration: 520 }); }, [o, y]);
  const anim = useAnimatedStyle(() => ({ opacity: o.value, transform: [{ translateY: y.value }] }));
  // Azul padronizado; se o tema ganhar accent, ele manda.
  const accent = (theme as { accent?: string }).accent
    ?? (theme as { verifiedBlue?: string }).verifiedBlue ?? '#1D9BF0';
  const submit = async () => {
    setError(null);
    if (mode === 'login' && (!identifier.trim() || !password)) return setError('Preencha usuário/e-mail e senha.');
    if (mode === 'cadastro' && (!name.trim() || !username.trim() || !identifier.trim() || !password)) return setError('Preencha todos os campos.');
    setBusy(true);
    try {
      if (mode === 'login') await login(identifier.trim(), password);
      else await register(name.trim(), username.trim().replace(/^@/, ''), identifier.trim(), password);
      setSignedIn(true); await refresh(); router.replace('/(tabs)' as any);
    } catch (e: any) { setError(e?.message ?? 'Não foi possível entrar agora.'); }
    finally { setBusy(false); }
  };
  const field = (props: React.ComponentProps<typeof TextInput>) => (
    <TextInput {...props} placeholderTextColor={theme.faint}
      style={{
        backgroundColor: theme.dark ? 'rgba(23,25,29,0.92)' : theme.input,
        color: theme.text, borderRadius: radius.md, paddingHorizontal: 16, height: 52, fontSize: 15,
        borderWidth: 0.5, borderColor: theme.border,
      }} />);
  const pill = (label: string, kind: 'white' | 'blue', onPress: () => void, disabled = false) => (
    <Pressable onPress={onPress} disabled={disabled} accessibilityLabel={label}
      style={({ pressed }) => ({
        backgroundColor: kind === 'white' ? '#FFFFFF' : accent,
        borderWidth: kind === 'white' && !theme.dark ? 0.5 : 0,
        borderColor: theme.border,
        borderRadius: radius.pill, height: 50, alignItems: 'center', justifyContent: 'center',
        opacity: pressed || disabled ? 0.7 : 1,
      })}>
      <Text style={{ color: kind === 'white' ? '#141619' : '#FFFFFF', fontWeight: '700', fontSize: 15 }}>{label}</Text>
    </Pressable>
  );
  return (
    <View style={{ flex: 1, backgroundColor: theme.dark ? '#020203' : '#FFFFFF' }}>
      <QuietUniverse />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1, padding: 24, justifyContent: 'center' }}>
        <Animated.View style={[{ alignItems: 'center', gap: spacing.xxl }, anim]}>
          <Logo size={92} />
          <View style={{ width: '100%', maxWidth: 380, gap: 12 }}>
            {mode === 'cadastro' ? <>
              {field({ placeholder: 'Nome', value: name, onChangeText: setName, autoCapitalize: 'words' })}
              {field({ placeholder: '@usuário', value: username, onChangeText: setUsername, autoCapitalize: 'none' })}
            </> : null}
            {field({ placeholder: mode === 'login' ? 'Usuário ou e-mail' : 'E-mail', value: identifier, onChangeText: setIdentifier, autoCapitalize: 'none', keyboardType: 'email-address' })}
            {field({ placeholder: 'Senha', value: password, onChangeText: setPassword, secureTextEntry: true })}
            {error ? <Text style={{ color: theme.danger, lineHeight: 19 }}>{error}</Text> : null}
            {mode === 'login'
              ? <>
                  {pill(busy ? 'Entrando…' : 'Entrar', 'white', submit, busy)}
                  {pill('Criar conta', 'blue', () => router.replace('/cadastro' as any), busy)}
                </>
              : <>
                  {pill(busy ? 'Criando conta…' : 'Criar conta', 'blue', submit, busy)}
                  {pill('Entrar', 'white', () => router.replace('/login' as any), busy)}
                </>}
          </View>
        </Animated.View>
      </KeyboardAvoidingView>
    </View>
  );
}
