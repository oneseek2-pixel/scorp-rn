import React from 'react';
import { Heart } from 'lucide-react-native';
import { HEART_PINK } from '@/theme';

/**
 * Coração do curtir SEM animação (ordem do Ítalo 02/01: "tira essa
 * animação na curtida tá feio"): curtido = rosa preenchido na hora,
 * descurtido = contorno neutro. Sem explosão, sem pop, sem coração
 * grande nos dois toques — o estado muda e pronto.
 */
export function useLikePop() {
  return { style: {}, pop: (_next: boolean) => {}, node: null };
}

export function LikeHeartIcon({ liked, size, idleColor }:
  { liked: boolean; size: number; idleColor: string }) {
  return (
    <Heart size={size}
      color={liked ? HEART_PINK : idleColor}
      fill={liked ? HEART_PINK : 'transparent'} />
  );
}

/** Dois toques: só curte (quem chama), sem coração grande animado. */
export function useBigHeart() {
  return { burst: (_x: number, _y: number) => {}, node: null };
}
