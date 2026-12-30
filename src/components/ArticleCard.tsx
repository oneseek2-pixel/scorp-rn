import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import type { Post } from '@/api/types';
import { Avatar, Seals } from './ui';
import { useTheme } from '@/theme';

/** Artigo = post.article do site ou texto longo (>280, como no site). */
export const isArticle = (p: Post) =>
  !!p.isArticle || !!p.articleTitle || p.text.trim().length > 280;
export const articleTitle = (p: Post) =>
  p.articleTitle?.trim() || p.text.trim().split('\n')[0].slice(0, 90) || 'Artigo sem título';
export const articleBody = (p: Post) => {
  if (p.articleBody?.trim()) return p.articleBody.trim();
  const t = p.text.trim();
  const rest = t.split('\n').slice(1).join('\n').trim();
  return p.articleTitle ? t : (rest || t);
};
export const articleExcerpt = (p: Post) =>
  (p.articleSubtitle?.trim() || articleBody(p).replace(/\s+/g, ' ')).slice(0, 180);
export const articleCover = (p: Post) => p.articleCover || p.imageUrl;
export const readingMinutes = (p: Post) =>
  Math.max(1, Math.ceil(articleBody(p).split(/\s+/).filter(Boolean).length / 200));
export const articleDate = (p: Post) => p.createdAt
  ? new Date(p.createdAt).toLocaleDateString('pt-BR') : '';

/**
 * Card de artigo no mesmo design do site: capa grande 16/9 no topo
 * (sem capa, sem bloco cinza), "Artigo · X min de leitura", título
 * grande, resumo e autor embaixo. Preto/branco, sem contorno.
 */
export function ArticleCard({ post, onDelete, hideAuthor }: { post: Post; onDelete?: () => void; hideAuthor?: boolean }) {
  const {theme}=useTheme(); const cover = articleCover(post);
  const excerpt = articleExcerpt(post);
  return (
    <Pressable
      onPress={() => router.push(`/artigo/${post.id}` as any)}
      accessibilityRole="button"
      accessibilityLabel={`Ler artigo: ${articleTitle(post)}`}
      style={({ pressed }) => ({
        width: '100%', borderRadius: 16, overflow: 'hidden',
        backgroundColor: theme.surface, opacity: pressed ? 0.85 : 1,
      })}>
      {cover
        ? <Image source={{ uri: cover }} contentFit="cover"
            style={{ width: '100%', aspectRatio: 16 / 9, backgroundColor: theme.surfaceMuted }} />
        : null}
      <View style={{ gap: 6, padding: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Text style={{ color: theme.muted, fontSize: 12.5, fontWeight: '600' }}>
            Artigo · {readingMinutes(post)} min de leitura
          </Text>
        </View>
        <Text numberOfLines={2}
          style={{ color: theme.text, fontSize: 20, fontWeight: '800', lineHeight: 25 }}>
          {articleTitle(post)}
        </Text>
        {excerpt
          ? <Text numberOfLines={2} style={{ color: theme.muted, fontSize: 14.5, lineHeight: 20 }}>
              {excerpt}
            </Text>
          : null}
        {!hideAuthor ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 }}>
          <Avatar user={post.author} size={24} />
          <Text numberOfLines={1} style={{ color: theme.text, fontSize: 13.5, fontWeight: '700', flexShrink: 1 }}>{post.author.name}</Text>
          <Seals user={post.author} />
          <Text numberOfLines={1} style={{ color: theme.muted, fontSize: 13.5, flexShrink: 1 }}>
            @{post.author.username}{articleDate(post) ? ` · ${articleDate(post)}` : ''}
          </Text>
        </View> : null}
        {onDelete
          ? <Pressable onPress={onDelete} accessibilityRole="button" accessibilityLabel="Excluir artigo"
              style={({ pressed }) => ({
                alignSelf: 'flex-start', marginTop: 6,
                backgroundColor: theme.surfaceMuted, borderRadius: 999,
                paddingVertical: 5, paddingHorizontal: 12, opacity: pressed ? 0.6 : 1,
              })}>
              <Text style={{ color: theme.text, fontSize: 12.5, fontWeight: '600' }}>Excluir</Text>
            </Pressable>
          : null}
      </View>
    </Pressable>
  );
}
