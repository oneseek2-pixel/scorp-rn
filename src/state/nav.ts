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

/**
 * Navegar sem fechar o app: erro em handler de toque NÃO é pego por
 * ErrorBoundary e, em release, fecha o app. Toda navegação a partir de
 * botão passa por aqui; se a rota falhar, cai na home em vez de fechar.
 */
export function safePush(path: string) {
  try {
    router.push(path as any);
  } catch {
    try { router.replace('/(tabs)' as any); } catch {}
  }
}

export function safeReplace(path: string) {
  try {
    router.replace(path as any);
  } catch {
    try { router.replace('/(tabs)' as any); } catch {}
  }
}

/**
 * Fechar modal e navegar no mesmo frame derrubava o app no Android
 * (Modal nativo desmontando enquanto a pilha muda). Quem fecha um
 * modal/sheet e navega usa estas: um único timer de ~300ms, com trava
 * anti toque-duplo — segundo toque enquanto a navegação está pendente
 * (ou logo após disparar) é ignorado, e timer anterior é limpo antes
 * de agendar outro. O timer é do módulo (não da tela) porque a tela
 * que fechou pode desmontar antes de ele disparar (ex.: menu).
 */
let pendingNav: ReturnType<typeof setTimeout> | null = null;
let navLockedUntil = 0;
function scheduleAfterClose(path: string, replace: boolean) {
  const now = Date.now();
  if (pendingNav || now < navLockedUntil) return;
  navLockedUntil = now + 500;
  if (pendingNav) clearTimeout(pendingNav);
  pendingNav = setTimeout(() => {
    pendingNav = null;
    if (replace) safeReplace(path); else safePush(path);
  }, 180);
}
export function safePushAfterClose(path: string) { scheduleAfterClose(path, false); }
export function safeReplaceAfterClose(path: string) { scheduleAfterClose(path, true); }
