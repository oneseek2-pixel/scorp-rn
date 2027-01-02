import { useEffect, useState } from 'react';

/** Sala em segundo plano (ordem do Ítalo 02/01): descer/minimizar a
 * Sala NÃO sai dela — o áudio continua tocando fora da tela e o
 * ícone da Sala ao vivo fica na DM (Bate-papo > Agora) pra voltar.
 * Nada de faixa abaixo do topbar do feed. */
export interface BackgroundSpace { spaceId: string; canSpeak: boolean; muted: boolean; }

let current: BackgroundSpace | null = null;
const listeners = new Set<(v: BackgroundSpace | null) => void>();

export function setBackgroundSpace(v: BackgroundSpace | null) {
  current = v;
  listeners.forEach(fn => { try { fn(v); } catch {} });
}
export function getBackgroundSpace() { return current; }

export function useBackgroundSpace(): BackgroundSpace | null {
  const [v, setV] = useState<BackgroundSpace | null>(current);
  useEffect(() => {
    listeners.add(setV);
    return () => { listeners.delete(setV); };
  }, []);
  return v;
}
