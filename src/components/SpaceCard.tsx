import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { AudioLines } from 'lucide-react-native';
import type { SpaceRoom, User } from '@/api/types';
import { numericText, useTheme } from '@/theme';
import { Avatar, Seals } from './ui';

/** Ouvintes reais: participantes + anônimos (campo defensivo). */
export const spaceListenerCount = (s: SpaceRoom) =>
  typeof s.listenerCount === 'number'
    ? s.listenerCount
    : (s.participantIds?.length ?? 0) +
      (typeof s.anonymousCount === 'number' ? s.anonymousCount : (s.anonymousParticipantIds?.length ?? 0));

/** Card do Space dentro de post/comentário: ao vivo, título, host e
 * outros, pill "Ouça ao vivo". Toque abre a folha prévia. */
export function SpaceCard({ space, host, onPress }:
  { space: SpaceRoom; host?: User; onPress: () => void }) {
  const { theme } = useTheme();
  const live = space.status === 'live';
  const n = spaceListenerCount(space);
  const others = Math.max(0, (space.participantIds?.length ?? 0) - 1);
  return (
    <Pressable onPress={onPress} accessibilityRole="button"
      accessibilityLabel={`Space ${space.title}, ${live ? 'ao vivo' : 'encerrado'}, ${n} ouvindo`}
      style={({ pressed }) => ({ backgroundColor: theme.surface, borderRadius: 16,
        padding: 16, marginTop: 10, gap: 8, opacity: pressed ? 0.75 : 1 })}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        {live ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: '#E5484D' }} /> : null}
        <Text style={{ color: live ? '#E5484D' : theme.muted, fontWeight: '800', fontSize: 13 }}>
          {live ? 'Ao vivo' : 'Encerrado'} · <Text style={numericText}>{n}</Text> ouvindo
        </Text>
        <View style={{ flex: 1 }} />
        <AudioLines size={18} color={theme.muted} />
      </View>
      <Text style={{ color: theme.text, fontWeight: '800', fontSize: 17, lineHeight: 22 }}>{space.title}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Avatar user={host ?? null} size={26} />
        <Text numberOfLines={1} style={{ color: theme.muted, fontSize: 13.5, flexShrink: 1 }}>
          {host ? host.name : 'Anfitrião'}{others > 0 ? ` e ${others} ${others === 1 ? 'outro' : 'outros'}` : ''}
        </Text>
        {host ? <Seals user={host} /> : null}
        <View style={{ flex: 1 }} />
        <View style={{ backgroundColor: theme.publish, borderRadius: 999,
          paddingHorizontal: 14, height: 32, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: theme.publishText, fontWeight: '800', fontSize: 13 }}>
            {live ? 'Ouça ao vivo' : 'Abrir'}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}
