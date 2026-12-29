import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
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
 * Card de artigo IGUAL ao site (funcoes.js .fn-article-card):
 * capa em tela do card, shade escuro subindo, selo da Scorp +
 * "Artigo · X min de leitura", título 21/800 branco, resumo,
 * autor com avatar 24 + @ · data. Sem capa: fundo cinza escuro.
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
        position: 'relative', width: '100%',
        borderRadius: 18, overflow: 'hidden', backgroundColor: cover?'#101317':theme.surface,
        opacity: pressed ? 0.85 : 1,
      })}>
      {cover
        ? <Image source={{ uri: cover }} contentFit="cover"
            style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
        : null}
      <Svg style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
        width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 100 100">
        <Defs>
          {cover
            ? <LinearGradient id="artShade" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor="#0A0C0E" stopOpacity={0.05} />
                <Stop offset="0.38" stopColor="#0A0C0E" stopOpacity={0.45} />
                <Stop offset="0.62" stopColor="#0D1013" stopOpacity={0.96} />
                <Stop offset="1" stopColor="#101317" stopOpacity={1} />
              </LinearGradient>
            : <LinearGradient id="artShade" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={theme.surface} stopOpacity={1} />
                <Stop offset="1" stopColor={theme.surface} stopOpacity={1} />
              </LinearGradient>}
        </Defs>
        <Rect x={0} y={0} width={100} height={100} fill="url(#artShade)" />
      </Svg>
      <View style={{ position: 'relative', gap: 6, padding: 16, paddingTop: cover ? 118 : 20 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Logo size={15} color={cover?'#FFF1E7':theme.logo} />
          <Text style={{ color: cover?'#D6DADE':theme.muted, fontSize: 13, fontWeight: '600' }}>
            Artigo · {readingMinutes(post)} min de leitura
          </Text>
        </View>
        <Text numberOfLines={3}
          style={{ color: cover?'#fff':theme.text, fontSize: 20, fontWeight: '800', lineHeight: 24 }}>
          {articleTitle(post)}
        </Text>
        {excerpt
          ? <Text numberOfLines={2} style={{ color: cover?'#B8BEC4':theme.muted, fontSize: 15.5, lineHeight: 21 }}>
              {excerpt}
            </Text>
          : null}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
          <Avatar user={post.author} size={24} />
          <Text style={{ color: cover?'#D6DADE':theme.text, fontSize: 14, fontWeight: '700' }}>{post.author.name}</Text>
          <Seals user={post.author} />
          <Text style={{ color: cover?'rgba(214,218,222,0.75)':theme.muted, fontSize: 14 }}>
            @{post.author.username}{articleDate(post) ? ` · ${articleDate(post)}` : ''}
          </Text>
        </View>
        {onDelete
          ? <Pressable onPress={onDelete} accessibilityRole="button" accessibilityLabel="Excluir artigo"
              style={({ pressed }) => ({
                alignSelf: 'flex-start', marginTop: 8,
                backgroundColor: 'rgba(255,255,255,0.16)', borderRadius: 999,
                paddingVertical: 6, paddingHorizontal: 14, opacity: pressed ? 0.6 : 1,
              })}>
              <Text style={{ color: '#fff', fontSize: 13, fontWeight: '600' }}>Excluir</Text>
            </Pressable>
          : null}
      </View>
    </Pressable>
  );
}
