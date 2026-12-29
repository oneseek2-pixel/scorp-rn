import React, { useState } from 'react';
import { Linking, Pressable, Text, View } from 'react-native';
import { Image } from 'expo-image';
import type { ScorpAd } from '@/api/client';
import { spacing, useTheme } from '@/theme';

/** Anúncio da casa (fallback offline / sem anúncio ativo no servidor):
 *  mesmo Clash que o servidor devolve como ad_house_clash, imagem
 *  empacotada no app para nunca depender da rede. */
export const HOUSE_AD: ScorpAd = {
  id: 'ad_house_clash',
  title: 'Clash Royale',
  text: 'Batalhas em tempo real com cartas e torres, no site oficial da Supercell.',
  advertiser: 'Supercell',
  url: 'https://supercell.com/games/clashroyale',
  imageUrl: 'https://scorp-teste.pages.dev/assets/ads-clash-royale.jpg',
  placement: 'search',
  cta: 'Saiba mais',
  label: 'Anúncio',
};

/** Card horizontal de anúncio: imagem à esquerda, selo amarelo "Anúncio"
 *  inteiro (sem corte), e o botão Saiba mais FORA do card, largura total,
 *  branco com texto preto nos dois temas (ordem do Ítalo). */
export function AdCard({ ad }: { ad: ScorpAd }) {
  const { theme } = useTheme();
  const [imgFailed, setImgFailed] = useState(false);
  const isHouse = ad.id === HOUSE_AD.id;
  const remote = !isHouse && ad.imageUrl && /^https:\/\//i.test(ad.imageUrl) ? ad.imageUrl : undefined;
  const showImage = isHouse || (!!remote && !imgFailed);
  const canOpen = /^https:\/\//i.test(ad.url);
  const open = () => { if (canOpen) Linking.openURL(ad.url).catch(() => {}); };
  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', backgroundColor: theme.surface, borderRadius: 16, overflow: 'hidden', borderWidth: 1, borderColor: theme.border }}>
        {showImage ? (
          <Image
            key={`${ad.id}-${remote ?? 'bundled'}`}
            source={isHouse || imgFailed ? require('../../assets/clash-royale-ad.jpg') : { uri: remote }}
            contentFit="cover"
            onError={() => setImgFailed(true)}
            style={{ width: 132, alignSelf: 'stretch', minHeight: 118, backgroundColor: theme.surfaceMuted }}
            accessibilityLabel={`Imagem do anúncio ${ad.title}`}
          />
        ) : null}
        <View style={{ flex: 1, minWidth: 0, padding: 14, gap: 6, justifyContent: 'center' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={{ backgroundColor: '#F5C518', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, flexShrink: 0, alignSelf: 'flex-start' }}>
              <Text numberOfLines={1} style={{ color: '#000', fontWeight: '800', fontSize: 12, lineHeight: 16, includeFontPadding: false }}>
                {ad.label || 'Anúncio'}
              </Text>
            </View>
            {ad.advertiser ? (
              <Text numberOfLines={1} style={{ color: theme.muted, fontSize: 13, flexShrink: 1 }}>{ad.advertiser}</Text>
            ) : null}
          </View>
          <Text numberOfLines={2} style={{ color: theme.text, fontWeight: '800', fontSize: 18, lineHeight: 23 }}>{ad.title}</Text>
          {ad.text ? (
            <Text numberOfLines={3} style={{ color: theme.muted, lineHeight: 19, fontSize: 13.5 }}>{ad.text}</Text>
          ) : null}
        </View>
      </View>
      {canOpen ? (
        <Pressable onPress={open} accessibilityRole="button"
          accessibilityLabel={`${ad.cta || 'Saiba mais'} sobre ${ad.title}`}
          style={({ pressed }) => ({ backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: theme.border,
            borderRadius: 999, height: 44, width: '100%',
            alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.75 : 1 })}>
          <Text style={{ color: '#000000', fontWeight: '700', fontSize: 15 }}>{ad.cta || 'Saiba mais'}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export const adCardWrapStyle = { paddingHorizontal: spacing.lg, paddingTop: 12 } as const;
