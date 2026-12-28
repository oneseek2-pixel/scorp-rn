import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useTheme } from '@/theme';
import { safeBack } from '@/state/nav';

/**
 * Rede de segurança: qualquer erro de renderização numa tela mostra esta
 * página com saída, em vez de fechar o app (release sem boundary = fecha).
 * O fallback é propositalmente leve — só View/Text/Pressable, sem importar
 * ui.tsx (blur/reanimated/svg): se o que quebrou foi um desses, o fallback
 * não pode quebrar junto. useTheme tem contexto padrão, então funciona
 * mesmo se o ThemeProvider for o que falhou.
 * `resetKey`: quando muda (ex.: outro @ de perfil), tenta renderizar de novo.
 */
class Boundary extends React.Component<
  { children: React.ReactNode; resetKey?: string;
    fallback: (retry: () => void) => React.ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error: unknown) {
    // só registro local; nada sai do aparelho
    console.warn('[scorp] tela recuperada de erro:', error);
  }
  componentDidUpdate(prev: { resetKey?: string }) {
    if (this.state.failed && prev.resetKey !== this.props.resetKey) {
      this.setState({ failed: false });
    }
  }
  render() {
    if (this.state.failed) return this.props.fallback(() => this.setState({ failed: false }));
    return this.props.children;
  }
}

function Fallback({ retry }: { retry: () => void }) {
  const { theme } = useTheme();
  const goHome = () => {
    retry();
    try { router.replace('/(tabs)' as any); } catch {}
  };
  const goBack = () => {
    retry();
    safeBack();
  };
  return (
    <View style={{ flex: 1, backgroundColor: theme.bg, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 16 }}>
      <Text style={{ color: theme.text, fontWeight: '700', fontSize: 20, textAlign: 'center' }}>
        Algo quebrou nesta tela
      </Text>
      <Text style={{ color: theme.muted, lineHeight: 20, textAlign: 'center' }}>
        O app não fechou: volte ou vá para a página inicial e continue de lá.
      </Text>
      <Pressable onPress={goHome} accessibilityRole="button" accessibilityLabel="Voltar para a página inicial"
        style={({ pressed }) => ({ backgroundColor: theme.publish, borderRadius: 999, paddingVertical: 12, paddingHorizontal: 28, opacity: pressed ? 0.7 : 1 })}>
        <Text style={{ color: theme.publishText, fontWeight: '700', fontSize: 15 }}>Página inicial</Text>
      </Pressable>
      <Pressable onPress={goBack} accessibilityRole="button" accessibilityLabel="Voltar"
        style={({ pressed }) => ({ backgroundColor: theme.button, borderRadius: 999, paddingVertical: 12, paddingHorizontal: 28, opacity: pressed ? 0.7 : 1 })}>
        <Text style={{ color: theme.buttonText, fontWeight: '600', fontSize: 15 }}>Voltar</Text>
      </Pressable>
      <Pressable onPress={retry} accessibilityRole="button" accessibilityLabel="Tentar de novo"
        style={({ pressed }) => ({ paddingVertical: 12, paddingHorizontal: 28, opacity: pressed ? 0.7 : 1 })}>
        <Text style={{ color: theme.muted, fontWeight: '600', fontSize: 15 }}>Tentar de novo</Text>
      </Pressable>
    </View>
  );
}

export function ErrorBoundary({ children, resetKey }:
  { children: React.ReactNode; resetKey?: string }) {
  return <Boundary resetKey={resetKey} fallback={(retry) => <Fallback retry={retry} />}>{children}</Boundary>;
}
