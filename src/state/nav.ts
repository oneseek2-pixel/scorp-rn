import { router } from 'expo-router';

/**
 * Voltar sem fechar o app: se não há tela anterior (deep link, primeira
 * tela, modal aberto direto), vai para a home em vez de chamar back()
 * numa pilha vazia — que no Android fecha o app.
 */
export function safeBack() {
  try {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)' as any);
  } catch {
    try { router.replace('/(tabs)' as any); } catch {}
  }
}
