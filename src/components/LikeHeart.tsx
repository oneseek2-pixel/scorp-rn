import React, { useState } from 'react';
import { Heart, Star } from 'lucide-react-native';
import { View } from 'react-native';
import Animated, {
  Easing, interpolate, useAnimatedStyle, useSharedValue, withDelay,
  withSequence, withSpring, withTiming, type SharedValue,
} from 'react-native-reanimated';
import { HEART_PINK } from '@/theme';

/**
 * Coração do curtir: curtido = ROSA preenchido em toda superfície
 * (feed/detalhe, curtos, foto cheia), nos temas Preto e Branco.
 * Coreografia pedida pelo Ítalo (29/12): "começa do meio do
 * coração, aí explode e o coração aparece" — as partículas
 * (estrelas e círculos coloridos) NASCEM visíveis no centro exato
 * do coração, juntam por um instante, EXPLODEM para fora e só
 * então o coração rosa APARECE com pop/spring. Uma vez só, fluida,
 * nada de floquinho nem animação duplicada. Dois toques no vídeo
 * curto / foto cheia = mesma coreografia maior no ponto do toque,
 * coração grande rosa aparece e depois some.
 * Uma fonte só para cor e animação não divergirem entre telas.
 */

const BURST_COLORS = ['#f43f8e', '#ff9f2e', '#35d3e8', '#b8e62e', '#ffd93b'];
// Fração inicial da explosão em que as partículas ficam juntinhas
// no meio do coração antes de voar para fora.
const GATHER = 0.14;
// Atraso do coração: ele aparece quando a explosão dispara
// (GATHER de ~850ms ≈ 120ms), não junto do toque.
const HEART_DELAY_MS = 130;
// 28 partículas determinísticas: estrela/círculo alternando, anéis e
// atrasos curtos variados (explosão a partir do centro, não floquinho).
const PARTICLES = Array.from({ length: 28 }, (_, i) => {
  const seed = ((i + 1) * 16807) % 2147483647;
  const rnd = (n: number) => ((seed * (n + 3)) % 997) / 997;
  const ang = (i / 28) * Math.PI * 2 + (rnd(1) - 0.5) * 0.5;
  const dist = 0.55 + rnd(2) * 0.85;
  return {
    star: i % 2 === 0,
    color: BURST_COLORS[i % BURST_COLORS.length],
    dx: Math.cos(ang) * dist,
    dy: Math.sin(ang) * dist,
    size: (i % 2 === 0 ? 0.24 : 0.15) + rnd(3) * 0.14,
    delay: rnd(4) * 0.05,
    rot: (rnd(5) - 0.5) * 260,
  };
});

function Particle({ p, progress, radius }: {
  p: (typeof PARTICLES)[number]; progress: SharedValue<number>; radius: number;
}) {
  const style = useAnimatedStyle(() => {
    const t = interpolate(progress.value, [p.delay, 1], [0, 1], 'clamp');
    // Nasce no centro (deslocamento zero) e só depois de GATHER
    // voa para fora com ease-out cúbico: explosão, não deslize.
    const u = interpolate(t, [GATHER, 1], [0, 1], 'clamp');
    const e = 1 - Math.pow(1 - u, 3);
    return {
      // Visível já no meio do coração, some no fim do voo.
      opacity: interpolate(t, [0, 0.05, 0.72, 1], [0, 1, 1, 0], 'clamp'),
      transform: [
        { translateX: p.dx * radius * e },
        { translateY: p.dy * radius * e },
        // Cresce juntinha no centro, mantém no voo, encolhe sumindo.
        { scale: interpolate(t, [0, GATHER, 0.32, 1], [0.15, 1, 1.08, 0.5], 'clamp') },
        { rotate: `${p.rot * e}deg` },
      ],
    };
  });
  const size = Math.max(4, p.size * radius);
  return (
    <Animated.View pointerEvents="none"
      style={[{ position: 'absolute', left: -size / 2, top: -size / 2 }, style]}>
      {p.star
        ? <Star size={size} color={p.color} fill={p.color} strokeWidth={1} />
        : <View style={{ width: size, height: size, borderRadius: 999, backgroundColor: p.color }} />}
    </Animated.View>
  );
}

/** Brilho rosa no centro: marca o meio do coração de onde tudo nasce. */
function BurstCore({ progress, radius }: { progress: SharedValue<number>; radius: number }) {
  const size = Math.max(10, radius * 0.42);
  const style = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 0.06, GATHER, 0.42], [0, 0.85, 0.5, 0], 'clamp'),
    transform: [{
      scale: interpolate(progress.value, [0, GATHER, 0.42], [0.25, 1, 1.7], 'clamp'),
    }],
  }));
  return (
    <Animated.View pointerEvents="none"
      style={[{
        position: 'absolute', left: -size / 2, top: -size / 2,
        width: size, height: size, borderRadius: 999, backgroundColor: HEART_PINK,
      }, style]} />
  );
}

/** Explosão centrada no coração (o pai posiciona o centro). */
function LikeExplosion({ progress, radius }: { progress: SharedValue<number>; radius: number }) {
  return (
    <View pointerEvents="none"
      style={{ position: 'absolute', left: '50%', top: '50%', width: 0, height: 0, zIndex: 3 }}>
      <BurstCore progress={progress} radius={radius} />
      {PARTICLES.map((p, i) => <Particle key={i} p={p} progress={progress} radius={radius} />)}
    </View>
  );
}

/** Pop/spring do botão de curtir. `next=true` curtindo, `false` descurtindo. */
export function useLikePop() {
  const scale = useSharedValue(1);
  const rot = useSharedValue(0);
  const burstProgress = useSharedValue(0);
  const style = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }, { rotate: `${rot.value}deg` }],
  }));
  const pop = (next: boolean) => {
    if (next) {
      // 1) Partículas nascem no meio e explodem, uma vez só.
      //    Relógio linear: quem suaviza é o voo da partícula, senão
      //    a fase juntinha no centro duraria só ~40ms.
      burstProgress.value = 0;
      burstProgress.value = withTiming(1, { duration: 840, easing: Easing.linear });
      // 2) Coração some por um instante e APARECE com pop quando
      //    a explosão dispara (não nasce junto do toque).
      // eslint-disable-next-line react-hooks/immutability -- shared value do reanimated
      scale.value = 0;
      // eslint-disable-next-line react-hooks/immutability -- shared value do reanimated
      rot.value = -14;
      scale.value = withDelay(HEART_DELAY_MS, withSequence(
        withSpring(1.45, { damping: 8, stiffness: 420 }),
        withSpring(1, { damping: 13, stiffness: 320 }),
      ));
      rot.value = withDelay(HEART_DELAY_MS, withSpring(0, { damping: 9, stiffness: 300 }));
    } else {
      burstProgress.value = 0;
      scale.value = withSequence(
        withTiming(0.82, { duration: 90 }),
        withTiming(1, { duration: 140 }),
      );
      rot.value = withTiming(0, { duration: 140 });
    }
  };
  const node = <LikeExplosion progress={burstProgress} radius={36} />;
  return { style, pop, node };
}

/** Ícone do botão: rosa preenchido quando curtido, contorno neutro quando não. */
export function LikeHeartIcon({ liked, size, idleColor }:
  { liked: boolean; size: number; idleColor: string }) {
  return (
    <Heart size={size}
      color={liked ? HEART_PINK : idleColor}
      fill={liked ? HEART_PINK : 'transparent'} />
  );
}

/**
 * Coração grande dos dois toques (curtos e foto cheia): mesma
 * coreografia no ponto do toque — partículas nascem no centro,
 * explodem para fora e o coração rosa aparece com pop/spring,
 * segura um instante e some. A explosão é irmã do coração (não
 * filha), para não herdar a escala/opacidade dele. Não descurte:
 * quem chama só curte (onlyLike) e o coração aparece mesmo já curtido.
 */
export function useBigHeart() {
  const [at, setAt] = useState<{ x: number; y: number } | null>(null);
  const scale = useSharedValue(0);
  const rot = useSharedValue(0);
  const opacity = useSharedValue(0);
  const burstProgress = useSharedValue(0);
  const style = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ scale: scale.value }, { rotate: `${rot.value}deg` }],
  }));
  const burst = (x: number, y: number) => {
    setAt({ x, y });
    // 1) Explosão a partir do centro do toque, uma vez só.
    burstProgress.value = 0;
    burstProgress.value = withTiming(1, { duration: 900, easing: Easing.linear });
    // 2) Coração invisível até a explosão disparar; aí aparece
    //    com pop, assenta, segura e some.
    // eslint-disable-next-line react-hooks/immutability -- shared value do reanimated
    scale.value = 0;
    // eslint-disable-next-line react-hooks/immutability -- shared value do reanimated
    rot.value = -10;
    // eslint-disable-next-line react-hooks/immutability -- shared value do reanimated
    opacity.value = 0;
    scale.value = withDelay(HEART_DELAY_MS + 20, withSequence(
      withSpring(1.22, { damping: 7, stiffness: 380 }),
      withSpring(1, { damping: 12, stiffness: 300 }),
    ));
    rot.value = withDelay(HEART_DELAY_MS + 20, withSpring(0, { damping: 9, stiffness: 300 }));
    opacity.value = withDelay(HEART_DELAY_MS + 20, withSequence(
      withTiming(1, { duration: 70 }),
      withTiming(1, { duration: 430 }),
      withTiming(0, { duration: 320 }),
    ));
  };
  const node = at
    ? <View pointerEvents="none"
        style={{
          position: 'absolute', left: at.x - 52, top: at.y - 52,
          width: 104, height: 104, alignItems: 'center', justifyContent: 'center',
        }}>
        <Animated.View style={style}>
          <Heart size={88} color={HEART_PINK} fill={HEART_PINK} strokeWidth={1.2} />
        </Animated.View>
        <LikeExplosion progress={burstProgress} radius={86} />
      </View>
    : null;
  return { burst, node };
}
