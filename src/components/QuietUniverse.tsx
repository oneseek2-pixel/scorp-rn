import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, AppState, StyleSheet, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import Svg, { Defs, Ellipse, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import Animated, {
  Easing, cancelAnimation, interpolate, useAnimatedStyle, useSharedValue,
  withDelay, withRepeat, withSequence, withTiming,
} from 'react-native-reanimated';
import { useTheme } from '@/theme';

/**
 * Quiet Universe — fundo fiel ao site: base #020203, nebulosa suave,
 * estrelas delicadas pulsando e descendo devagar, meteoros ocasionais
 * e vinheta. Só no tema Escuro; no Branco é só branco, sem desenho.
 *
 * Performance: ~72 estrelas estáticas agrupadas em 3 camadas animadas
 * (6 shared values no total, nenhuma animação por estrela), 2 meteoros.
 * Pausa fora de tela (foco da rota), com o app em segundo plano e
 * quando o sistema pede reduzir movimento. Não captura toque e fica
 * atrás do conteúdo — nunca ofusca botões/campos.
 */

interface Star { x: number; y: number; size: number; opacity: number; color: string; halo: boolean }

/** Gerador determinístico: mesmo céu a cada abertura, sem Math.random no render. */
function makeStars(count: number, seed: number): Star[] {
  let s = seed;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const colors = ['#FFFFFF', '#FFFFFF', '#FFFFFF', '#CDD8FF', '#FFE9C9'];
  return Array.from({ length: count }, (_, i) => ({
    x: rnd() * 100,
    y: rnd() * 100,
    size: 1 + rnd() * 1.5,
    opacity: 0.25 + rnd() * 0.65,
    color: colors[Math.floor(rnd() * colors.length)],
    halo: i % 11 === 0,
  }));
}

const LAYERS = [
  { count: 30, seed: 1234567, drift: 16, driftMs: 56000, pulseMs: 3800, minOpacity: 0.55 },
  { count: 26, seed: 7654321, drift: 24, driftMs: 72000, pulseMs: 4900, minOpacity: 0.45 },
  { count: 18, seed: 2468135, drift: 34, driftMs: 90000, pulseMs: 6100, minOpacity: 0.65 },
] as const;

function StarLayer({ config, active }: { config: (typeof LAYERS)[number]; active: boolean }) {
  const stars = useMemo(() => makeStars(config.count, config.seed), [config]);
  const drift = useSharedValue(0);
  const pulse = useSharedValue(0);
  useEffect(() => {
    if (!active) { cancelAnimation(drift); cancelAnimation(pulse); return; }
    drift.value = withRepeat(
      withTiming(1, { duration: config.driftMs, easing: Easing.inOut(Easing.quad) }), -1, true);
    pulse.value = withRepeat(
      withTiming(1, { duration: config.pulseMs, easing: Easing.inOut(Easing.quad) }), -1, true);
    return () => { cancelAnimation(drift); cancelAnimation(pulse); };
  }, [active, config, drift, pulse]);
  const anim = useAnimatedStyle(() => ({
    opacity: interpolate(pulse.value, [0, 1], [config.minOpacity, 1]),
    transform: [{ translateY: drift.value * config.drift }],
  }));
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { top: -40 }, anim]}>
      {stars.map((star, i) => (
        <View key={i} style={{
          position: 'absolute', left: `${star.x}%`, top: `${star.y}%`,
          width: star.size, height: star.size, borderRadius: star.size / 2,
          backgroundColor: star.color, opacity: star.opacity,
          ...(star.halo ? {
            shadowColor: star.color, shadowOpacity: 0.9, shadowRadius: 5,
            shadowOffset: { width: 0, height: 0 },
          } : null),
        }} />
      ))}
    </Animated.View>
  );
}

/** Meteoro ocasional: risca na diagonal e some; espera longa entre um e outro. */
function Meteor({ active, top, left, waitMs, travelMs }: {
  active: boolean; top: string; left: string; waitMs: number; travelMs: number;
}) {
  const p = useSharedValue(0);
  useEffect(() => {
    if (!active) { cancelAnimation(p); p.value = 0; return; }
    p.value = withRepeat(withSequence(
      withDelay(waitMs, withTiming(1, { duration: travelMs, easing: Easing.out(Easing.quad) })),
      withTiming(0, { duration: 0 }),
    ), -1);
    return () => cancelAnimation(p);
  }, [active, p, waitMs, travelMs]);
  const anim = useAnimatedStyle(() => ({
    opacity: interpolate(p.value, [0, 0.12, 0.65, 1], [0, 0.9, 0.9, 0]),
    transform: [
      { translateX: interpolate(p.value, [0, 1], [0, -250]) },
      { translateY: interpolate(p.value, [0, 1], [0, 145]) },
      { rotate: '-30deg' },
    ],
  }));
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: top as any, left: left as any }, anim]}>
      <Svg width={120} height={8} viewBox="0 0 120 8">
        <Defs>
          <LinearGradient id="meteorTail" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity="1" />
            <Stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
          </LinearGradient>
        </Defs>
        <Rect x={4} y={3.25} width={116} height={1.5} rx={0.75} fill="url(#meteorTail)" />
        <Ellipse cx={4} cy={4} rx={3.4} ry={2.6} fill="#FFFFFF" />
      </Svg>
    </Animated.View>
  );
}

export function QuietUniverse({ active: activeProp = true }: { active?: boolean }) {
  const { theme } = useTheme();
  const [focused, setFocused] = useState(false);
  const [appActive, setAppActive] = useState(AppState.currentState === 'active');
  const [reduceMotion, setReduceMotion] = useState(false);

  useFocusEffect(useCallback(() => {
    setFocused(true);
    return () => setFocused(false);
  }, []));
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => setAppActive(s === 'active'));
    AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion).catch(() => {});
    const motion = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => { sub.remove(); motion.remove(); };
  }, []);

  if (!theme.dark) {
    // Branco: só branco, nenhum desenho.
    return <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: '#FFFFFF' }]} />;
  }
  const active = activeProp && focused && appActive && !reduceMotion;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: '#020203', overflow: 'hidden' }]}>
      {/* Nebulosa suave */}
      <Svg pointerEvents="none" style={StyleSheet.absoluteFill} viewBox="0 0 100 100" preserveAspectRatio="none">
        <Defs>
          <RadialGradient id="nebViolet" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor="#6366F1" stopOpacity="0.20" />
            <Stop offset="1" stopColor="#6366F1" stopOpacity="0" />
          </RadialGradient>
          <RadialGradient id="nebTeal" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor="#2DD4BF" stopOpacity="0.10" />
            <Stop offset="1" stopColor="#2DD4BF" stopOpacity="0" />
          </RadialGradient>
          <RadialGradient id="nebRose" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor="#EC4899" stopOpacity="0.08" />
            <Stop offset="1" stopColor="#EC4899" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Ellipse cx={80} cy={14} rx={58} ry={34} fill="url(#nebViolet)" />
        <Ellipse cx={12} cy={72} rx={52} ry={36} fill="url(#nebTeal)" />
        <Ellipse cx={88} cy={88} rx={44} ry={30} fill="url(#nebRose)" />
      </Svg>
      {LAYERS.map((config) => <StarLayer key={config.seed} config={config} active={active} />)}
      <Meteor active={active} top="10%" left="88%" waitMs={7000} travelMs={1150} />
      <Meteor active={active} top="34%" left="102%" waitMs={17000} travelMs={950} />
      {/* Vinheta por cima de tudo, fechando as bordas */}
      <Svg pointerEvents="none" style={StyleSheet.absoluteFill} viewBox="0 0 100 100" preserveAspectRatio="none">
        <Defs>
          <RadialGradient id="vignetteTop" cx="50%" cy="42%" r="78%">
            <Stop offset="0" stopColor="#000000" stopOpacity="0" />
            <Stop offset="0.62" stopColor="#000000" stopOpacity="0" />
            <Stop offset="1" stopColor="#000000" stopOpacity="0.58" />
          </RadialGradient>
        </Defs>
        <Rect x={0} y={0} width={100} height={100} fill="url(#vignetteTop)" />
      </Svg>
    </View>
  );
}
