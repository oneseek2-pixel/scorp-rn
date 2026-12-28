import React, { useState } from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useTheme } from '@/theme';

/**
 * Gradient Blur progressivo das topbars (IA, detalhes do post, Artigos):
 * backdrop blur mais forte no topo, enfraquecendo em faixas até sumir,
 * com fade inferior na cor do fundo — sem borda dura.
 *
 * Uso: envolva a linha da topbar. O blur/fade se estende `fadeHeight`
 * abaixo do conteúdo, por cima do que rola embaixo (não captura toque).
 * Para o conteúdo rolar por baixo, posicione o header absoluto no topo
 * e dê paddingTop equivalente à lista.
 *
 * Android: SEM BlurView nativo (o dimezisBlurViewSdk31Plus derrubava
 * o app) — fica só a camada translúcida + fade na cor do tema.
 * iOS mantém as faixas de BlurView.
 */

function withAlpha(color: string, alpha: number): string {
  const hex = color.trim();
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex);
  if (!m) return color;
  const h = m[1].length === 3 ? m[1].split('').map((c) => c + c).join('') : m[1];
  const n = parseInt(h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

/** Faixas do blur progressivo: [início, fim] em fração da altura total × força. */
const BANDS: { from: number; to: number; strength: number }[] = [
  { from: 0, to: 0.46, strength: 1 },
  { from: 0.46, to: 0.7, strength: 0.68 },
  { from: 0.7, to: 0.88, strength: 0.4 },
  { from: 0.88, to: 1, strength: 0.16 },
];

export function GradientBlurHeader({
  children, fadeHeight = 30, intensity = 44, fadeColor, blurTarget, style,
}: {
  children: React.ReactNode;
  /** Quanto o fade avança abaixo da topbar. */
  fadeHeight?: number;
  intensity?: number;
  /** Cor do fade; padrão: fundo do tema. Na IA/login: #020203 ou #FFFFFF. */
  fadeColor?: string;
  /** Ref do BlurTargetView com o conteúdo (só iOS usa; Android é fade). */
  blurTarget?: React.RefObject<React.ComponentRef<typeof View> | null>;
  style?: StyleProp<ViewStyle>;
}) {
  const { theme } = useTheme();
  const [contentH, setContentH] = useState(52);
  const total = contentH + fadeHeight;
  const fade = fadeColor ?? theme.bg;
  return (
    <View pointerEvents="box-none" style={[{ position: 'relative', zIndex: 20 }, style]}>
      <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: total }}>
        {Platform.OS === 'android' ? null : BANDS.map((band) => (
          <BlurView
            key={band.from}
            intensity={Math.max(1, Math.round(intensity * band.strength))}
            tint={theme.dark ? 'dark' : 'light'}
            blurMethod="dimezisBlurViewSdk31Plus"
            blurTarget={blurTarget}
            style={{
              position: 'absolute', left: 0, right: 0,
              top: band.from * total,
              height: (band.to - band.from) * total + 1,
            }}
          />
        ))}
        {/* Fade inferior: cor do fundo forte no topo, sumindo embaixo. */}
        <Svg style={StyleSheet.absoluteFill} viewBox="0 0 100 100" preserveAspectRatio="none">
          <Defs>
            <LinearGradient id="headerFade" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={withAlpha(fade, 0.66)} />
              <Stop offset="0.55" stopColor={withAlpha(fade, 0.34)} />
              <Stop offset="1" stopColor={withAlpha(fade, 0)} />
            </LinearGradient>
          </Defs>
          <Rect x={0} y={0} width={100} height={100} fill="url(#headerFade)" />
        </Svg>
      </View>
      <View onLayout={(e) => setContentH(e.nativeEvent.layout.height)}>{children}</View>
    </View>
  );
}
