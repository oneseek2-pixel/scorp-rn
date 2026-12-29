import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import type { Post } from '@/api/types';
import { Avatar, Logo, Seals } from './ui';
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
 * Card de artigo compacto (print 29/12): nada de bloco cinza gigante.
 * Texto à esquerda, capa real pequena à direita; sem capa, superfície
 * discreta do tema. Título/resumo/autor em 2 linhas no máximo.
 */
export function ArticleCard({ post, onDelete }: { post: Post; onDelete?: () => void }) {
  const {theme}=useTheme(); const cover = articleCover(post);
  const excerpt = articleExcerpt(post);
  return (
    <Pressable
      onPress={() => router.push(`/artigo/${post.id}` as any)}
      accessibilityRole="button"
      accessibilityLabel={`Ler artigo: ${articleTitle(post)}`}
      style={({ pressed }) => ({
        flexDirection: 'row', gap: 12, width: '100%',
        borderRadius: 16, overflow: 'hidden', backgroundColor: theme.surface,
        padding: 14, opacity: pressed ? 0.85 : 1,
      })}>
      <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Logo size={13} />
          <Text style={{ color: theme.muted, fontSize: 12.5, fontWeight: '600' }}>
            Artigo · {readingMinutes(post)} min de leitura
          </Text>
        </View>
        <Text numberOfLines={2}
          style={{ color: theme.text, fontSize: 16.5, fontWeight: '800', lineHeight: 21 }}>
          {articleTitle(post)}
        </Text>
        {excerpt
          ? <Text numberOfLines={2} style={{ color: theme.muted, fontSize: 13.5, lineHeight: 18 }}>
              {excerpt}
            </Text>
          : null}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 }}>
          <Avatar user={post.author} size={20} />
          <Text numberOfLines={1} style={{ color: theme.text, fontSize: 13, fontWeight: '700', flexShrink: 1 }}>{post.author.name}</Text>
          <Seals user={post.author} />
          <Text numberOfLines={1} style={{ color: theme.muted, fontSize: 13, flexShrink: 1 }}>
            @{post.author.username}{articleDate(post) ? ` · ${articleDate(post)}` : ''}
          </Text>
        </View>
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
      {cover
        ? <Image source={{ uri: cover }} contentFit="cover"
            style={{ width: 84, height: 84, borderRadius: 12, backgroundColor: theme.surfaceMuted }} />
        : null}
    </Pressable>
  );
}
