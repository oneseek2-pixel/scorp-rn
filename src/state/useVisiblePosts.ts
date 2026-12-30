import { useState } from 'react';

/**
 * Prévia viva do feed igual ao site (IntersectionObserver 0.5):
 * só o post com metade na tela toca a prévia muda em loop; fora
 * da tela pausa e nem carrega o arquivo. As listas de posts
 * reportam os ids visíveis e o PostCard recebe previewActive.
 * Callback/config estáveis via useState: FlatList não aceita
 * trocar onViewableItemsChanged depois de montar.
 */
export function useVisiblePosts() {
  const [visible, setVisible] = useState<ReadonlySet<string>>(new Set());
  const [onViewableItemsChanged] = useState(
    () => ({ viewableItems }: { viewableItems: { item?: { id?: string } }[] }) => {
      setVisible(prev => {
        const next = new Set<string>();
        for (const v of viewableItems ?? []) {
          const id = v?.item?.id;
          if (typeof id === 'string' && id) next.add(id);
        }
        if (next.size === prev.size && [...next].every(id => prev.has(id))) return prev;
        return next;
      });
    });
  const [viewabilityConfig] = useState(() => ({
    itemVisiblePercentThreshold: 50,
    minimumViewTime: 120,
  }));
  return { visible, onViewableItemsChanged, viewabilityConfig };
}
