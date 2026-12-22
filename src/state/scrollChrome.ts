import { makeMutable, withSpring, withTiming } from 'react-native-reanimated';
import { durations, springs } from '@/theme/motion';

/**
 * Estado compartilhado da barra de navegação ao rolar o feed:
 * 0 = barra inteira visível · 1 = escondida (normal) / encolhida (Liquid Glass).
 * Motion M3/HIG: some com saída rápida (emphasized accelerate), volta com
 * spring espacial standard. Só transform/opacity/width na barra.
 */
export const chromeHidden = makeMutable(0);
let lastY = 0;
export function reportFeedScroll(y: number) {
  const dy = y - lastY;
  if (y < 60) chromeHidden.value = withSpring(0, springs.spatialStandard);
  else if (dy > 6) chromeHidden.value = withTiming(1, { duration: durations.emphasizedOut });
  else if (dy < -6) chromeHidden.value = withSpring(0, springs.spatialStandard);
  lastY = y;
}
export function resetChrome() {
  lastY = 0;
  chromeHidden.value = withSpring(0, springs.spatialStandard);
}
