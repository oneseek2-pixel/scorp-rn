import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { Eye, Heart, MessageCircle, Play, Repeat2 } from 'lucide-react-native';
import { parseScorpVideoLink } from '@/api/scorpLink';
import type { Post } from '@/api/types';
import { useAppState } from '@/state/AppState';
import { safePush } from '@/state/nav';
import { HEART_PINK, numericText, useTheme } from '@/theme';
import { Avatar, Seals } from './ui';
import { FeedVideo } from './FeedVideo';

const fmt = (n?: number) => {
  const v = typeof n === 'number' && Number.isFinite(n) ? n : 0;
  return v >= 1000 ? `${(v / 1000).toFixed(1).replace('.', ',')} mil` : String(v);
};

/** Chip do autor original + números do original; tocar abre nos curtos. */
export function OriginalVideoChip({ original }: { original: Post }) {
  const { theme } = useTheme();
  const author = original.author;
  const stat = (icon: React.ReactNode, n?: number) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      {icon}
      <Text style={{ color: theme.muted, fontSize: 12.5, ...numericText }}>{fmt(n)}</Text>
    </View>
  );
  return (
    <Pressable
      onPress={() => { if (original.id) safePush(`/shorts?postId=${encodeURIComponent(original.id)}`); }}
      accessibilityLabel={`Vídeo original de @${author?.username ?? ''}`}
      style={({ pressed }) => ({
        flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10,
        backgroundColor: theme.surface, borderRadius: 999,
        paddingVertical: 7, paddingLeft: 7, paddingRight: 14,
        opacity: pressed ? 0.65 : 1,
      })}>
      <Avatar user={author ?? null} size={26} />
      <View style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 4 }}>
        <Text numberOfLines={1} style={{ color: theme.text, fontWeight: '700', fontSize: 13, flexShrink: 1 }}>
          @{author?.username ?? ''}
        </Text>
        {author ? <Seals user={author} /> : null}
        <Text numberOfLines={1} style={{ color: theme.muted, fontSize: 13, flexShrink: 1 }}>· vídeo original</Text>
      </View>
      {stat(<Heart size={14} color={HEART_PINK} fill={HEART_PINK} />, original.likes)}
      {stat(<MessageCircle size={14} color={theme.muted} />, original.comments)}
      {stat(<Repeat2 size={15} color={theme.muted} />, original.reposts)}
      {stat(<Eye size={15} color={theme.muted} />, original.views)}
    </Pressable>
  );
}

/**
 * Prévia no composer/resposta quando o texto tem link de vídeo da
 * Scorp: mostra o vídeo original de @autor antes de publicar
 * (o servidor anexa media + originalPostId ao postar).
 */
export function OriginalVideoPreview({ text }: { text: string }) {
  const { theme } = useTheme();
  const { state } = useAppState();
  const link = parseScorpVideoLink(text);
  if (!link) return null;
  const original = (state.allPosts ?? []).find((p) => p?.id === link.id);
  if (!original?.videoUrl) {
    return (
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10,
        backgroundColor: theme.surface, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 10 }}>
        <Play size={16} color={theme.text} fill={theme.text} />
        <Text style={{ flex: 1, color: theme.muted, fontSize: 13, lineHeight: 17 }}>
          {original
            ? `Vídeo original de @${original.author?.username ?? ''} entra no post ao publicar.`
            : 'Link de vídeo da Scorp detectado — ele entra no post ao publicar.'}
        </Text>
      </View>
    );
  }
  return (
    <View style={{ marginTop: 10 }}>
      {/* sem postId: tocar toca aqui mesmo, sem sair do composer */}
      <FeedVideo url={original.videoUrl} poster={original.posterUrl??original.imageUrl} inline autoMount />
      <OriginalVideoChip original={original} />
    </View>
  );
}
