import { makeMutable, withTiming } from 'react-native-reanimated';

/**
 * Estado compartilhado da barra de navegação ao rolar o feed:
 * 0 = barra inteira visível · 1 = escondida (normal) / encolhida (Liquid Glass).
 * Só transform/opacity/width na barra — a rolagem nunca trava por isso.
 * Toda escrita é protegida: resetChrome roda em TODO toque na barra de
 * abas (perfil incluso) e erro em handler fecha o app em release; se o
 * worklet falhar, a barra só fica onde está. E se já está no alvo, não
 * chama animação nenhuma.
 */
export const chromeHidden = makeMutable(0);
let lastY = 0;
let target = 0;
function setChrome(v: number, duration: number) {
  if (target === v) return;
  target = v;
  try {
    chromeHidden.value = withTiming(v, { duration });
  } catch {
    try { chromeHidden.value = v; } catch {}
  }
}
export function reportFeedScroll(y: number) {
  const dy = y - lastY;
  if (y < 60) setChrome(0, 220);
  else if (dy > 6) setChrome(1, 240);
  else if (dy < -6) setChrome(0, 220);
  lastY = y;
}
export function resetChrome() {
  lastY = 0;
  setChrome(0, 200);
}
