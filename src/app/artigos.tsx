import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { PenLine } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScreenHeader } from '@/components/ScreenHeader';
import { ConfirmSheet } from '@/components/ui';
import { ArticleCard, articleBody, articleTitle, isArticle } from '@/components/ArticleCard';
import { deletePost } from '@/api/client';
import { useAppState } from '@/state/AppState';
import { radius, spacing, useTheme } from '@/theme';

/**
 * Artigos igual ao site: buscar, chips Todos/Meus, card com capa e
 * shade, Escrever na topbar, excluir nos meus. Tocar abre a leitura.
 */
export default function Artigos() {
  const { theme } = useTheme();
  const { state, signedIn, refresh } = useAppState();
  const [tab, setTab] = useState<'todos' | 'meus'>('todos');
  const [q, setQ] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [delId, setDelId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const articles = useMemo(
    () => state.allPosts.filter((p) => isArticle(p) && !p.replyToId), [state.allPosts]);
  const mine = useMemo(
    () => articles.filter((p) => state.me && p.author.id === state.me.id), [articles, state.me]);
  const query = q.trim().toLowerCase();
  const shown = (tab === 'meus' ? mine : articles).filter((p) => !query
    || articleTitle(p).toLowerCase().includes(query)
    || p.author.name.toLowerCase().includes(query)
    || p.author.username.toLowerCase().includes(query)
    || articleBody(p).toLowerCase().includes(query));

  const write = () => router.push((signedIn ? '/artigo-editor' : '/login') as any);

  const chip = (key: 'todos' | 'meus', label: string) => (
    <Pressable key={key} onPress={() => setTab(key)} accessibilityRole="button"
      accessibilityLabel={label} accessibilityState={{ selected: tab === key }}
      style={({ pressed }) => ({
        backgroundColor: tab === key ? theme.publish : theme.button,
        borderRadius: radius.pill, paddingVertical: 8, paddingHorizontal: 16,
        opacity: pressed ? 0.7 : 1,
      })}>
      <Text style={{ color: tab === key ? theme.publishText : theme.buttonText, fontWeight: '600', fontSize: 14 }}>
        {label}
      </Text>
    </Pressable>
  );

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: theme.bg }}>
      <ScreenHeader gradientBlur title="Artigos"
        right={
          <Pressable onPress={write} accessibilityRole="button" accessibilityLabel="Escrever artigo"
            style={({ pressed }) => ({
              flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: theme.publish,
              borderRadius: radius.pill, paddingVertical: 8, paddingHorizontal: 16, opacity: pressed ? 0.7 : 1,
            })}>
            <PenLine size={15} strokeWidth={1.8} color={theme.publishText} />
            <Text style={{ color: theme.publishText, fontWeight: '600', fontSize: 14 }}>Escrever</Text>
          </Pressable>
        } />
      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: 16, paddingBottom: 48, maxWidth: 600, width: '100%', alignSelf: 'center' }}
        keyboardShouldPersistTaps="handled">
        <View style={{ gap: 8 }}>
          <Text style={{ color: theme.muted, fontWeight: '600', fontSize: 13 }}>Buscar artigos</Text>
          <TextInput value={q} onChangeText={setQ} placeholder="Título ou texto"
            placeholderTextColor={theme.faint} returnKeyType="search"
            style={{ backgroundColor: theme.input, color: theme.text, borderRadius: radius.md, paddingHorizontal: 16, height: 48, fontSize: 15 }} />
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {chip('todos', `Todos (${articles.length})`)}
          {chip('meus', `Meus (${mine.length})`)}
        </View>
        {notice
          ? <Pressable onPress={() => setNotice(null)}>
              <Text style={{ color: theme.muted, lineHeight: 19 }}>{notice}</Text>
            </Pressable>
          : null}
        {shown.length
          ? shown.map((p) => (
              <ArticleCard key={p.id} post={p}
                onDelete={state.me && p.author.id === state.me.id ? () => setDelId(p.id) : undefined} />
            ))
          : <View style={{ alignItems: 'center', gap: 10, paddingVertical: 48, paddingHorizontal: 24 }}>
              <Text style={{ color: theme.text, fontWeight: '700', fontSize: 20, textAlign: 'center' }}>
                {query ? 'Nenhum artigo encontrado' : 'Nenhum artigo ainda'}
              </Text>
              <Text style={{ color: theme.muted, textAlign: 'center', lineHeight: 20, maxWidth: 320 }}>
                {query
                  ? 'Tente outro título ou autor.'
                  : 'Artigos são textos longos, com capa e tempo de leitura. Escreva o primeiro.'}
              </Text>
              {!query
                ? <Pressable onPress={write} accessibilityRole="button" accessibilityLabel="Escrever artigo"
                    style={({ pressed }) => ({
                      backgroundColor: theme.publish, borderRadius: radius.pill,
                      paddingVertical: 12, paddingHorizontal: 24, opacity: pressed ? 0.7 : 1,
                    })}>
                    <Text style={{ color: theme.publishText, fontWeight: '700', fontSize: 15 }}>Escrever artigo</Text>
                  </Pressable>
                : null}
            </View>}
      </ScrollView>
      <ConfirmSheet visible={!!delId} title="Excluir artigo?"
        body="Este artigo some para todo mundo. Não dá para desfazer."
        confirmLabel="Excluir" danger busy={busy}
        onClose={() => setDelId(null)}
        onConfirm={async () => {
          if (!delId) return;
          setBusy(true);
          try {
            await deletePost(delId);
            setDelId(null);
            setNotice('Artigo excluído.');
            await refresh(true);
          } catch (e: any) {
            setDelId(null);
            setNotice(e?.message ?? 'Não foi possível excluir.');
          } finally { setBusy(false); }
        }} />
    </SafeAreaView>
  );
}
