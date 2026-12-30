import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Avatar, EmptyState, Logo, Seals } from '@/components/ui';
import {
  articleBody, articleCover, articleDate, articleTitle, readingMinutes,
} from '@/components/ArticleCard';
import { postShareUrl, registerView } from '@/api/client';
import { ShareSheet } from '@/components/ShareSheet';
import { Share as ShareIcon } from 'lucide-react-native';
import { useAppState } from '@/state/AppState';
import { radius, spacing, useTheme } from '@/theme';

/**
 * Leitura de artigo em página, igual ao site: capa 16/9, selo +
 * tempo de leitura, título 28, autor 40 com @ · data, corpo 17/1.6
 * em parágrafos e "Abrir post original" no fim.
 */
export default function ArtigoLeitura() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { theme } = useTheme();
  const { state, loading, error, refresh, signedIn } = useAppState();
  useEffect(() => { refresh(true); if (id) registerView(id); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  const post = state.allPosts.find((p) => p.id === id); const [shareOpen, setShareOpen] = useState(false);

  if (!post) {
    return (
      <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: theme.bg }}>
        <ScreenHeader title="Artigo" />
        <EmptyState
          title={loading ? 'Carregando artigo…' : 'Artigo não encontrado'}
          body={error ?? 'Ele pode ter sido apagado. Volte e atualize a lista.'} />
      </SafeAreaView>
    );
  }

  const cover = articleCover(post);
  const paragraphs = articleBody(post).split(/\n+/).map((s) => s.trim()).filter(Boolean);
  const write = () => router.push((signedIn ? '/artigo-editor' : '/login') as any);

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: theme.bg }}>
      <ScreenHeader title="Artigo"
        right={
          <Pressable onPress={write} accessibilityRole="button" accessibilityLabel="Escrever artigo"
            style={({ pressed }) => ({
              backgroundColor: theme.publish, borderRadius: radius.pill,
              paddingVertical: 8, paddingHorizontal: 16, opacity: pressed ? 0.7 : 1,
            })}>
            <Text style={{ color: theme.publishText, fontWeight: '600', fontSize: 14 }}>Escrever</Text>
          </Pressable>
        } />
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 56, maxWidth: 600, width: '100%', alignSelf: 'center' }}>
        {cover
          ? <Image source={{ uri: cover }} contentFit="cover"
              style={{ width: '100%', aspectRatio: 16 / 9, borderRadius: 16, backgroundColor: '#111214', marginBottom: 16 }} />
          : null}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Logo size={15} />
          <Text style={{ color: theme.muted, fontSize: 13, fontWeight: '600' }}>
            Artigo · {readingMinutes(post)} min de leitura
          </Text>
        </View>
        <Text style={{ color: theme.text, fontSize: 30, fontWeight: '800', lineHeight: 36, marginTop: 6, marginBottom: 12 }}>
          {articleTitle(post)}
        </Text>
        {post.articleSubtitle?.trim()
          ? <Text style={{ color: theme.muted, fontSize: 17, lineHeight: 24, marginBottom: 16 }}>
              {post.articleSubtitle.trim()}
            </Text>
          : null}
        <Pressable onPress={() => router.push(`/perfil/${post.author.username}` as any)}
          accessibilityRole="button" accessibilityLabel={`Perfil de ${post.author.name}`}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Avatar user={post.author} size={40} />
          <View style={{ gap: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              <Text style={{ color: theme.text, fontWeight: '700', fontSize: 15 }}>{post.author.name}</Text>
              <Seals user={post.author} />
            </View>
            <Text style={{ color: theme.muted, fontSize: 13.5 }}>
              @{post.author.username}{articleDate(post) ? ` · ${articleDate(post)}` : ''}
            </Text>
          </View>
        </Pressable>
        <View style={{ marginTop: 20 }}>
          {paragraphs.map((para, i) => (
            <Text key={i} style={{ color: theme.text, fontSize: 17.5, lineHeight: 28, marginBottom: 16 }}>
              {para}
            </Text>
          ))}
        </View>
        <View style={{ flexDirection: 'row', gap: 12 }}>
        <Pressable onPress={() => setShareOpen(true)} accessibilityRole="button" accessibilityLabel="Compartilhar artigo"
          style={({ pressed }) => ({ flexDirection: 'row', gap: 8, alignItems: 'center',
            backgroundColor: theme.publish, borderRadius: radius.pill,
            paddingVertical: 11, paddingHorizontal: 20, opacity: pressed ? 0.7 : 1 })}>
          <ShareIcon size={17} color={theme.publishText} />
          <Text style={{ color: theme.publishText, fontWeight: '700', fontSize: 14.5 }}>Compartilhar</Text>
        </Pressable>
        <Pressable onPress={() => router.push(`/post/${post.id}` as any)}
          accessibilityRole="button" accessibilityLabel="Abrir post original"
          style={({ pressed }) => ({
            alignSelf: 'flex-start', backgroundColor: theme.surfaceMuted, borderRadius: radius.pill,
            paddingVertical: 11, paddingHorizontal: 20, opacity: pressed ? 0.7 : 1,
          })}>
          <Text style={{ color: theme.text, fontWeight: '600', fontSize: 14.5 }}>Abrir post original</Text>
        </Pressable>
        </View>
      </ScrollView>
      <ShareSheet visible={shareOpen} onClose={() => setShareOpen(false)} post={post}
        url={postShareUrl(post.id)} title="Compartilhar artigo" />
    </SafeAreaView>
  );
}
