import { makeMutable, withTiming } from 'react-native-reanimated';

/**
 * Estado compartilhado da barra de navegação ao rolar o feed:
 * 0 = barra inteira visível · 1 = escondida (normal) / encolhida (Liquid Glass).
 * Só transform/opacity/width na barra — a rolagem nunca trava por isso.
 */
export const chromeHidden = makeMutable(0);
let lastY = 0;
export function reportFeedScroll(y: number) {
  const dy = y - lastY;
  if (y < 60) chromeHidden.value = withTiming(0, { duration: 220 });
  else if (dy > 6) chromeHidden.value = withTiming(1, { duration: 240 });
  else if (dy < -6) chromeHidden.value = withTiming(0, { duration: 220 });
  lastY = y;
}
export function resetChrome() {
  lastY = 0;
  chromeHidden.value = withTiming(0, { duration: 200 });
}
