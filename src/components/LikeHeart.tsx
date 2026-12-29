import React, { useState } from 'react';
import { Heart } from 'lucide-react-native';
import Animated, {
  useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming,
} from 'react-native-reanimated';
import { HEART_PINK } from '@/theme';

/**
 * Coração do curtir (regra do Ítalo 29/12, vídeo de referência):
 * curtido = ROSA preenchido em toda superfície (feed/detalhe,
 * curtos, foto cheia), nos temas Preto e Branco. Ao curtir, pop
 * com spring: encolhe, gira um pouco, estoura acima do tamanho e
 * assenta. Dois toques no vídeo curto / foto cheia = coração
 * grande rosa no ponto do toque, mesmo pop/spring, depois some.
 * Uma fonte só para cor e animação não divergirem entre telas.
 */

/** Pop/spring do botão de curtir. `next=true` curtindo, `false` descurtindo. */
export function useLikePop() {
  const scale = useSharedValue(1);
  const rot = useSharedValue(0);
  const style = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }, { rotate: `${rot.value}deg` }],
  }));
  const pop = (next: boolean) => {
    if (next) {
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
  return { style, pop };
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
  };
  const node = at
    ? <Animated.View pointerEvents="none"
        style={[{
          position: 'absolute', left: at.x - 52, top: at.y - 52,
          width: 104, height: 104, alignItems: 'center', justifyContent: 'center',
        }, style]}>
        <Heart size={88} color={HEART_PINK} fill={HEART_PINK} strokeWidth={1.2} />
      </Animated.View>
    : null;
  return { burst, node };
}
