import React, { useEffect, useState } from 'react';
import { Animated, Modal, PanResponder, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GlassSheetSurface, useModalMounted, ModalBackdrop } from './ui';
import { Check, Plus } from 'lucide-react-native';
import { useTheme } from '@/theme';
import type { Post } from '@/api/types';

/**
 * Modal da logo da home — igual ao site atual (dono1837 + leva-topbar,
 * SW v242): "Seu feed / Escolhe o que aparece na página inicial",
 * Feed/Política/Notícias/Esportes (+ abas extras escolhidas),
 * "Adicionar abas +" e "Voltar ao topo". Um modal só: "Adicionar abas"
 * troca o conteúdo da mesma folha, nunca empilha outra.
 * Folha de vidro transparente na cor do tema (Cinza/Preto/Branco):
 * leve desfoque, sem linhas/contornos, check branco nos escuros e
 * preto no Branco (nada de azul), fundo só escurecido de leve,
 * desliza com o dedo pela alça e fecha tocando fora / voltar do
 * Android. Um modal por vez; nenhum handler derruba o app.
 */
export type FeedCat = 'feed' | 'politica' | 'noticias' | 'esportes' | 'seguindo';
export type ExtraTabId = 'curtos' | 'comunidades' | 'listas' | 'espacos' | 'seguindo';

export const BASE_FEEDS: { id: FeedCat; label: string }[] = [
  { id: 'feed', label: 'Feed' },
  { id: 'politica', label: 'Política' },
  { id: 'noticias', label: 'Notícias' },
  { id: 'esportes', label: 'Esportes' },
];
/** Abas extras do site (leva-topbar EXTRA_TABS): rota = sai da home;
 *  'seguindo' é filtro da própria home. */
export const EXTRA_TABS: { id: ExtraTabId; label: string; route?: string }[] = [
  { id: 'curtos', label: 'Curtos', route: '/shorts' },
  { id: 'comunidades', label: 'Comunidades', route: '/comunidades' },
  { id: 'listas', label: 'Listas', route: '/listas' },
  { id: 'espacos', label: 'Espaços', route: '/spaces' },
  { id: 'seguindo', label: 'Seguindo' },
];

/** Classificação por texto, mesma do site (leva-topbar CAT_RE). */
const CAT_RE: Record<string, RegExp> = {
  politica: /pol[ií]tic|governo|presidente|elei[çc]|senado|c[âa]mara|congresso|lula|bolsonaro|stf|ministro/i,
  noticias: /not[ií]cia|urgente|agora:|acaba de|morreu|preso|acidente|chuva|enchente/i,
  esportes: /futebol|gol|jogo|campeonato|flamengo|corinthians|palmeiras|s[ãa]o paulo|sele[çc][ãa]o|copa|f[óo]rmula|ufc|luta/i,
};
const normCat = (v?: string) => (v ?? '').toLowerCase()
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
/** Categoria declarada do post (categoryFeed) -> aba, se houver. */
export function categoryTabOf(post: Post): FeedCat | null {
  const c = normCat(post?.category);
  if (!c) return null;
  if (/politic|governo|eleic/.test(c)) return 'politica';
  if (/noticia|jornal|urgente|mundo|brasil/.test(c)) return 'noticias';
  if (/esporte|futebol|jogo|campeonato/.test(c)) return 'esportes';
  return null;
}
export function postInFeed(post: Post, cat: FeedCat): boolean {
  if (cat === 'feed' || cat === 'seguindo') return true;
  if (!post) return false;
  // conteudo de categoria entra na aba da categoria declarada dele
  const declared = categoryTabOf(post);
  if (declared) return declared === cat;
  const text = `${post.text ?? ''} ${post.categoryFeed ? '' : post.author?.name ?? ''}`;
  for (const k of Object.keys(CAT_RE)) {
    if (CAT_RE[k].test(text)) return k === cat;
  }
  return false;
}
export const feedLabel = (cat: FeedCat) =>
  BASE_FEEDS.find(f => f.id === cat)?.label ??
  EXTRA_TABS.find(f => f.id === cat)?.label ?? 'Feed';


export function FeedPickerSheet({ visible, active, extraTabs, onClose, onPick, onToggleExtra, onOpenRoute, onTop }: {
  visible: boolean;
  active: FeedCat;
  extraTabs: ExtraTabId[];
  onClose: () => void;
  onPick: (cat: FeedCat) => void;
  onToggleExtra: (id: ExtraTabId) => void;
  onOpenRoute: (route: string) => void;
  onTop: () => void;
}) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const [mode, setMode] = useState<'feed' | 'add'>('feed');
  const [y] = useState(() => new Animated.Value(240));

  const safe = (fn: () => void) => { try { fn(); } catch {} };
  const extras = Array.isArray(extraTabs) ? extraTabs : [];

  // remontado a cada abertura (key na home): mode nasce em 'feed' e a
  // folha sobe uma vez. Ao fechar, volta para 'feed' para a próxima
  // abertura nunca nascer na tela de adicionar.
  useEffect(() => {
    if (visible) {
      const anim = Animated.spring(y, { toValue: 0, damping: 26, stiffness: 260, mass: 0.9, useNativeDriver: true });
      anim.start(); const t=setTimeout(()=>y.setValue(0),220);
      return () => { anim.stop(); clearTimeout(t); };
    }
    y.setValue(240);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reseta ao fechar
    setMode('feed');
    return undefined;
  }, [visible, y]);

  const [closeRef] = useState(() => ({ current: onClose }));
  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose, closeRef]);

  // Deslizar a alça para baixo fecha, seguindo o dedo (igual ao site).
  // eslint-disable-next-line react-hooks/refs -- callbacks do gesto, não render
  const [drag] = useState(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: (_e, g) => Number.isFinite(g?.dy) && Math.abs(g.dy) > 4,
    onPanResponderMove: (_e, g) => { if (Number.isFinite(g?.dy) && g.dy > 0) y.setValue(g.dy); },
    onPanResponderRelease: (_e, g) => {
      if ((Number.isFinite(g?.dy) && g.dy > 90) || (Number.isFinite(g?.vy) && g.vy > 0.9)) { try { closeRef.current(); } catch {} }
      else Animated.spring(y, { toValue: 0, damping: 24, stiffness: 280, useNativeDriver: true }).start();
    },
    onPanResponderTerminate: () => {
      Animated.spring(y, { toValue: 0, damping: 24, stiffness: 280, useNativeDriver: true }).start();
    },
  }));
  const check = (on: boolean) => (
    <View style={{ marginLeft: 'auto', width: 26, height: 26, borderRadius: 13,
      backgroundColor: on ? theme.button : (theme.dark ? 'rgba(255,255,255,0.14)' : 'rgba(15,20,25,0.08)'),
      alignItems: 'center', justifyContent: 'center' }}>
      {on ? <Check size={15} color={theme.buttonText} strokeWidth={3} /> : null}
    </View>
  );
  const opt = (key: string, label: string, on: boolean, onPress: () => void) => (
    <Pressable key={key} onPress={() => safe(onPress)} accessibilityRole="button"
      accessibilityState={{ selected: on }} accessibilityLabel={label}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12,
        minHeight: 54, paddingHorizontal: 4, opacity: pressed ? 0.6 : 1 })}>
      <Text style={{ color: theme.text, fontSize: 16, fontWeight: on ? '700' : '600' }}>{label}</Text>
      {check(on)}
    </Pressable>
  );

  const chosenExtras = EXTRA_TABS.filter(t => extras.includes(t.id));
  const mounted=useModalMounted(visible); if(!mounted) return null;

  return (
    <Modal visible={visible} transparent animationType="fade"
      onRequestClose={() => safe(onClose)} statusBarTranslucent>
      <View style={{ flex: 1, justifyContent: 'flex-end' }}>
        <ModalBackdrop/><Pressable style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
          backgroundColor: theme.overlay }} onPress={() => safe(onClose)} accessibilityLabel="Fechar" />
        <Animated.View style={{ transform: [{ translateY: y }], maxHeight: '80%',
          marginHorizontal: 8, marginBottom: insets.bottom + 8,
          borderRadius: 24, overflow: 'hidden', backgroundColor: theme.modal, borderWidth: 0, elevation: 0, shadowOpacity: 0 }}>
          <GlassSheetSurface
            style={{ backgroundColor: theme.modal,
              paddingHorizontal: 16, paddingTop: 10, paddingBottom: 16 }}>
          <View {...drag.panHandlers} accessibilityLabel="Arraste para fechar"
            style={{ alignSelf: 'stretch', alignItems: 'center', paddingVertical: 8, marginTop: -4 }}>
          </View>
          <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            {mode === 'feed' ? <>
              <Text style={{ color: theme.text, fontSize: 19, fontWeight: '800', marginTop: 2 }}>Seu feed</Text>
              <Text style={{ color: theme.muted, fontSize: 14, lineHeight: 20, marginTop: 4, marginBottom: 10 }}>
                Escolhe o que aparece na página inicial.</Text>
              {BASE_FEEDS.map(f => opt(f.id, f.label, active === f.id, () => onPick(f.id)))}
              {chosenExtras.map(t => opt(t.id, t.label, active === t.id, () =>
                t.route ? onOpenRoute(t.route) : onPick('seguindo')))}
              <Pressable onPress={() => safe(() => setMode('add'))} accessibilityRole="button" accessibilityLabel="Adicionar abas"
                style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12,
                  minHeight: 54, paddingHorizontal: 4, opacity: pressed ? 0.6 : 1 })}>
                <Text style={{ color: theme.text, fontSize: 16, fontWeight: '600' }}>Adicionar abas</Text>
                <Plus size={20} color={theme.muted} style={{ marginLeft: 'auto' }} />
              </Pressable>
              <Pressable onPress={() => safe(onTop)} accessibilityRole="button" accessibilityLabel="Voltar ao topo"
                style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center',
                  minHeight: 54, paddingHorizontal: 4, opacity: pressed ? 0.6 : 1 })}>
                <Text style={{ color: theme.text, fontSize: 16, fontWeight: '600' }}>Voltar ao topo</Text>
              </Pressable>
            </> : <>
              <Text style={{ color: theme.text, fontSize: 19, fontWeight: '800', marginTop: 2 }}>Adicionar às abas</Text>
              <Text style={{ color: theme.muted, fontSize: 14, lineHeight: 20, marginTop: 4, marginBottom: 10 }}>
                Escolhe o que aparece ao lado de Feed, Política, Notícias e Esportes. Fica salvo neste aparelho.</Text>
              {EXTRA_TABS.map(t => opt(t.id, t.label, extras.includes(t.id), () => onToggleExtra(t.id)))}
              <Pressable onPress={() => safe(() => setMode('feed'))} accessibilityRole="button" accessibilityLabel="Voltar"
                style={({ pressed }) => ({ alignItems: 'center', minHeight: 50, justifyContent: 'center',
                  opacity: pressed ? 0.6 : 1 })}>
                <Text style={{ color: theme.muted, fontSize: 15, fontWeight: '600' }}>Voltar</Text>
              </Pressable>
            </>}
          </ScrollView>
          </GlassSheetSurface>
        </Animated.View>
      </View>
    </Modal>
  );
}
