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
let lastPushPath=''; let lastPushAt=0;
export function safePush(path: string) {
  // Toque duplo / transição fantasma: mesma tela em <700ms não empilha
  // uma segunda cópia (perfil/post duplicado, voltar confuso).
  const now=Date.now();
  if(path===lastPushPath&&now-lastPushAt<700) return;
  lastPushPath=path; lastPushAt=now;
  try {
    // Rota de aba nunca empilha uma segunda cópia das abas (barra
    // duplicada, voltar confuso, toque parecendo morto): navega nela.
    if (path.startsWith('/(tabs)')) router.navigate(path as any);
    else router.push(path as any);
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
let lastNavPath = '';
let lastNavAt = 0;
function scheduleAfterClose(path: string, replace: boolean) {
  const now = Date.now();
  // Só ignora o MESMO toque repetido em <350ms. Toque diferente nunca
  // é descartado (era a sensação de "clico e não funciona"): o último
  // toque vence e substitui a navegação pendente.
  if (path === lastNavPath && now - lastNavAt < 350) return;
  lastNavPath = path; lastNavAt = now;
  if (pendingNav) clearTimeout(pendingNav);
  pendingNav = setTimeout(() => {
    pendingNav = null;
    if (replace) safeReplace(path); else safePush(path);
  }, 160);
}
export function safePushAfterClose(path: string) { scheduleAfterClose(path, false); }
export function safeReplaceAfterClose(path: string) { scheduleAfterClose(path, true); }

/**
 * Push por objeto {pathname, params}: rota dinâmica (ex.:
 * /seguidores/[username]) sem depender de montar string com query —
 * era o clique em Seguidores/Seguindo que não ia. Mesmo dedupe.
 */
export function safePushHref(href: { pathname: string; params?: Record<string, string> }) {
  const key = JSON.stringify(href);
  const now = Date.now();
  if (key === lastPushPath && now - lastPushAt < 700) return;
  lastPushPath = key; lastPushAt = now;
  try { router.push(href as any); }
  catch { try { router.replace('/(tabs)' as any); } catch {} }
}
