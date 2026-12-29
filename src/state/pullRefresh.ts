import { useRef, useState } from 'react';
import type { GestureResponderEvent, NativeScrollEvent, NativeSyntheticEvent } from 'react-native';

/**
 * Pull-refresh do Ítalo (29/12 18:28): a logo fica FIXA na topbar, não
 * desce, sem spin e sem deslocar o conteúdo — só muda de cor de leve
 * conforme o puxão. Por isso nada de RefreshControl nativo (ele
 * desloca a lista e gira): o puxão é só OBSERVADO pelo toque na lista
 * (sem roubar o gesto de rolagem) e pelo offset negativo no iOS.
 * Soltou depois do limiar -> atualiza; a cor volta sozinha.
 */
export function usePullRefresh(onRefresh: () => void) {
  const [pull, setPull] = useState(0); // 0..1
  const startY = useRef<number | null>(null);
  const atTop = useRef(true);
  const pullRef = useRef(0);

  const set = (v: number) => {
    const next = Math.max(0, Math.min(1, v));
    // só re-renderiza quando a cor muda de fato (passos de ~2%)
    if (Math.abs(next - pullRef.current) < 0.02 && next !== 0 && next !== 1) return;
    pullRef.current = next;
    setPull(next);
  };

  const release = () => {
    const shouldRefresh = pullRef.current >= 0.75;
    startY.current = null;
    set(0);
    if (shouldRefresh) onRefresh();
  };

  return {
    /** 0 = sem puxão, 1 = puxão cheio. Quem chama mistura a cor da logo. */
    pull,
    /** Espalhar no FlatList: observa toque/rolagem sem deslocar nada. */
    listProps: {
      overScrollMode: 'never' as const,
      bounces: false,
      onTouchStart: (e: GestureResponderEvent) => {
        startY.current = atTop.current ? e.nativeEvent.pageY : null;
      },
      onTouchMove: (e: GestureResponderEvent) => {
        if (startY.current === null || !atTop.current) return;
        set((e.nativeEvent.pageY - startY.current) / 110);
      },
      onTouchEnd: release,
      onTouchCancel: release,
    },
    /** Chamar junto do onScroll da tela (mantém o "está no topo"). */
    onScrollY: (y: number) => {
      atTop.current = y <= 2;
      if (y < 0) set(-y / 110); // iOS: offset negativo é o puxão
      else if (y > 2 && pullRef.current) set(0);
    },
    onScrollEndDrag: (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (e.nativeEvent.contentOffset.y < -82) release();
    },
  };
}
