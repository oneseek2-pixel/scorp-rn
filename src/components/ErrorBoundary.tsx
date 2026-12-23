import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Logo } from './ui';
import { useTheme } from '@/theme';

/**
 * Rede de segurança: qualquer erro de renderização numa tela mostra esta
 * página com saída, em vez de fechar o app (release sem boundary = fecha).
 */
class Boundary extends React.Component<
  { children: React.ReactNode; fallback: (retry: () => void) => React.ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error: unknown) {
    // só registro local; nada sai do aparelho
    console.warn('[scorp] tela recuperada de erro:', error);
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
  return (
    <View style={{ flex: 1, backgroundColor: theme.bg, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 16 }}>
      <Logo size={56} />
      <Text style={{ color: theme.text, fontWeight: '700', fontSize: 20, textAlign: 'center' }}>
        Algo quebrou nesta tela
      </Text>
      <Text style={{ color: theme.muted, lineHeight: 20, textAlign: 'center' }}>
        O app não fechou: volte para a página inicial e continue de lá.
      </Text>
      <Pressable onPress={goHome} accessibilityRole="button" accessibilityLabel="Voltar para a página inicial"
        style={({ pressed }) => ({ backgroundColor: theme.publish, borderRadius: 999, paddingVertical: 12, paddingHorizontal: 28, opacity: pressed ? 0.7 : 1 })}>
        <Text style={{ color: theme.publishText, fontWeight: '700', fontSize: 15 }}>Página inicial</Text>
      </Pressable>
      <Pressable onPress={retry} accessibilityRole="button" accessibilityLabel="Tentar de novo"
        style={({ pressed }) => ({ backgroundColor: theme.button, borderRadius: 999, paddingVertical: 12, paddingHorizontal: 28, opacity: pressed ? 0.7 : 1 })}>
        <Text style={{ color: theme.buttonText, fontWeight: '600', fontSize: 15 }}>Tentar de novo</Text>
      </Pressable>
    </View>
  );
}

export function ErrorBoundary({ children }: { children: React.ReactNode }) {
  return <Boundary fallback={(retry) => <Fallback retry={retry} />}>{children}</Boundary>;
}
