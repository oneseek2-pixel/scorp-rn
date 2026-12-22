/**
 * Motion da Scørp — guidelines oficiais aplicadas:
 * Android Material 3 Expressive: springs no lugar de duração fixa.
 *   · Spatial (posição/tamanho/forma): pode passar do alvo e quicar de leve.
 *   · Effects (cor/opacidade): sem overshoot.
 *   · Expressive = momentos hero; Standard = utilitário recorrente.
 *   · Velocidades: fast (botões/switches), default, slow (elementos grandes).
 * iOS HIG + Liquid Glass: springs, interatividade contínua, press com
 * scale + bounce suave, motion breve/proposital/cancelável, Reduce Motion.
 * Regra da casa: saídas mais rápidas que entradas; só transform/opacity
 * (exceção: morph de canto em botão pequeno, que é o pedido do M3).
 */
import { Platform } from 'react-native';
import { useReducedMotion, withSpring, withTiming } from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';

export const springs = {
  /** Spatial expressive — hero (sheet, FAB, logo, fullscreen). Quica de leve. */
  spatialExpressive: { damping: 20, stiffness: 260, mass: 0.9 },
  /** Spatial standard — utilitário (barra ao rolar, indicador de aba). */
  spatialStandard: { damping: 26, stiffness: 300, mass: 0.9 },
  /** Spatial fast — botões/toggles/switches pequenos. */
  spatialFast: { damping: 17, stiffness: 420, mass: 0.7 },
  /** Spatial slow — tela cheia/container transform (400–500ms percebidos). */
  spatialSlow: { damping: 24, stiffness: 170, mass: 1 },
  /** Effects — cor/opacidade, sem overshoot (damping alto = sem quique). */
  effects: { damping: 34, stiffness: 320, mass: 0.9 },
  /** Effects fast — state layer de botão/switch. */
  effectsFast: { damping: 36, stiffness: 460, mass: 0.8 },
  /** Effects slow — fade de tela cheia. */
  effectsSlow: { damping: 32, stiffness: 200, mass: 1 },
} as const;

/** Durações legadas M3 (transitions): saída sempre mais rápida que entrada. */
export const durations = {
  emphasized: 500, emphasizedIn: 400, emphasizedOut: 200,
  standard: 300, standardIn: 250, standardOut: 200,
} as const;

/** Tamanhos de botão M3 Expressive: altura/ícone/padding horizontal (dp). */
/** cornerRound = metade da altura (full); cornerSquare por tamanho (M3). */
export const buttonSizes = {
  xs: { height: 32, icon: 16, paddingH: 14, font: 13, cornerRound: 16, cornerSquare: 6 },
  s:  { height: 40, icon: 19, paddingH: 16, font: 14.5, cornerRound: 20, cornerSquare: 10 },
  m:  { height: 48, icon: 20, paddingH: 20, font: 15, cornerRound: 24, cornerSquare: 12 },
  l:  { height: 56, icon: 24, paddingH: 24, font: 16, cornerRound: 28, cornerSquare: 16 },
  xl: { height: 64, icon: 28, paddingH: 28, font: 17, cornerRound: 32, cornerSquare: 20 },
} as const;
export type ButtonSize = keyof typeof buttonSizes;

/** FAB M3: small 40, standard 56, large 96, extended 56 + texto. */
export const fabSizes = { small: 40, standard: 56, large: 96, extended: 56 } as const;

/** State layer M3: hover/focus 8–12%, pressed mais forte. */
export const stateLayer = { hover: 0.08, focus: 0.12, pressed: 0.12, dragged: 0.16 } as const;

/** Disabled M3/HIG: opacidade ~38%, sem ripple, não interativo. */
export const disabledOpacity = 0.38;

/** Touch target mínimo: 48dp Android (M3) / 44pt iOS (HIG). */
export const minTarget = Platform.OS === 'android' ? 48 : 44;

/** Ripple do Android (M3); no iOS o feedback é scale+bounce (HIG). */
export const ripple = (color: string, borderless = false) =>
  Platform.OS === 'android' ? { color, borderless, foreground: true } : undefined;

/** Reduce Motion do sistema (HIG/M3): animação vira corte seco ou fade curto. */
export { useReducedMotion };

/** Spring espacial respeitando Reduce Motion (vira salto direto ao alvo). */
export function springTo(sv: SharedValue<number>, to: number, cfg: object, reduced: boolean) {
  'worklet';
  sv.value = reduced ? to : withSpring(to, cfg as any);
}

/** Saída rápida (emphasized accelerate) respeitando Reduce Motion. */
export function exitTo(sv: SharedValue<number>, to: number, reduced: boolean, done?: () => void) {
  'worklet';
  sv.value = reduced ? to : withTiming(to, { duration: durations.emphasizedOut }, (finished) => {
    if (finished && done) done();
  });
  if (reduced && done) done();
}
