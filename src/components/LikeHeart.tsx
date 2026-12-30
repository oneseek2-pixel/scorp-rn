import React, { useState } from 'react';
import { Heart, Star } from 'lucide-react-native';
import { View } from 'react-native';
import Animated, {
  Easing, interpolate, useAnimatedStyle, useSharedValue, withSequence,
  withSpring, withTiming, type SharedValue,
} from 'react-native-reanimated';
import { HEART_PINK } from '@/theme';

/**
 * Coração do curtir: curtido = ROSA preenchido em toda superfície
 * (feed/detalhe, curtos, foto cheia), nos temas Preto e Branco.
 * Ao curtir (Ano Novo, imagem do Ítalo 29/12): pop com spring e
 * explosão de estrelas e círculos coloridos ao redor, fluida, UMA
 * vez só — nada de floquinho nem animação duplicada. Dois toques
 * no vídeo curto / foto cheia = coração grande rosa no ponto do
 * toque, com a mesma explosão maior, depois some.
 * Uma fonte só para cor e animação não divergirem entre telas.
 */

const BURST_COLORS = ['#f43f8e', '#ff9f2e', '#35d3e8', '#b8e62e', '#ffd93b'];
// 28 partículas determinísticas: estrela/círculo alternando, anéis e
// atrasos variados, igual à imagem (explosão, não floquinho).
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
    delay: rnd(4) * 0.09,
    rot: (rnd(5) - 0.5) * 260,
  };
});

function Particle({ p, progress, radius }: {
  p: (typeof PARTICLES)[number]; progress: SharedValue<number>; radius: number;
}) {
  const style = useAnimatedStyle(() => {
    const t = interpolate(progress.value, [p.delay, 1], [0, 1], 'clamp');
    const e = 1 - Math.pow(1 - t, 3);
    return {
      opacity: interpolate(t, [0, 0.18, 0.7, 1], [0, 1, 1, 0], 'clamp'),
      transform: [
        { translateX: p.dx * radius * e },
        { translateY: p.dy * radius * e },
        { scale: interpolate(t, [0, 0.25, 1], [0.3, 1, 0.55], 'clamp') },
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

/** Explosão centrada no coração (o pai posiciona o centro). */
function LikeExplosion({ progress, radius }: { progress: SharedValue<number>; radius: number }) {
  return (
    <View pointerEvents="none"
      style={{ position: 'absolute', left: '50%', top: '50%', width: 0, height: 0, zIndex: 3 }}>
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
      // Explosão uma vez só, junto do pop (antes repetia).
      burstProgress.value = 0;
      burstProgress.value = withTiming(1, { duration: 820, easing: Easing.out(Easing.cubic) });
      // eslint-disable-next-line react-hooks/immutability -- shared value do reanimated
      scale.value = 0.55;
      // eslint-disable-next-line react-hooks/immutability -- shared value do reanimated
      rot.value = -14;
      scale.value = withSequence(
        withSpring(1.45, { damping: 8, stiffness: 420 }),
        withSpring(1, { damping: 13, stiffness: 320 }),
      );
      rot.value = withSpring(0, { damping: 9, stiffness: 300 });
    } else {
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
 * Coração grande dos dois toques (curtos e foto cheia): nasce
 * pequeno no ponto do toque, pop/spring até passar do tamanho,
 * assenta, segura um instante e some. Não descurte: quem chama
 * só curte (onlyLike) e o coração aparece mesmo já curtido.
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
    // eslint-disable-next-line react-hooks/immutability -- shared value do reanimated
    scale.value = 0.4;
    // eslint-disable-next-line react-hooks/immutability -- shared value do reanimated
    rot.value = -10;
    // eslint-disable-next-line react-hooks/immutability -- shared value do reanimated
    opacity.value = 1;
    scale.value = withSequence(
      withSpring(1.22, { damping: 7, stiffness: 380 }),
      withSpring(1, { damping: 12, stiffness: 300 }),
    );
    rot.value = withSpring(0, { damping: 9, stiffness: 300 });
    opacity.value = withSequence(
      withTiming(1, { duration: 200 }),
      withTiming(1, { duration: 340 }),
      withTiming(0, { duration: 300 }),
    );
    burstProgress.value = 0;
    burstProgress.value = withTiming(1, { duration: 880, easing: Easing.out(Easing.cubic) });
  };
  const node = at
    ? <Animated.View pointerEvents="none"
        style={[{
          position: 'absolute', left: at.x - 52, top: at.y - 52,
          width: 104, height: 104, alignItems: 'center', justifyContent: 'center',
        }, style]}>
        <Heart size={88} color={HEART_PINK} fill={HEART_PINK} strokeWidth={1.2} />
        <LikeExplosion progress={burstProgress} radius={86} />
      </Animated.View>
    : null;
  return { burst, node };
}
