import React from 'react';
import { Linking, Pressable, ScrollView, Text, View } from 'react-native';
import { Megaphone } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScreenHeader } from '@/components/ScreenHeader';
import { spacing, useTheme } from '@/theme';

/** Scorp Ads: anunciar na Scorp. Sem pagamento dentro do app —
 *  a contratação fica no site. */
export default function Ads() {
  const { theme } = useTheme();
  const openSite = () => { Linking.openURL('https://scorp-teste.pages.dev/').catch(() => {}); };
  return <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: theme.bg }}>
    <ScreenHeader title="Ads" subtitle="Anuncie na Scorp" />
    <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: 16, paddingBottom: 48, maxWidth: 560, width: '100%', alignSelf: 'center' }}>
      <Megaphone size={40} strokeWidth={1.6} color={theme.text} />
      <Text style={{ color: theme.text, fontWeight: '800', fontSize: 26, lineHeight: 32 }}>
        Sua marca no feed, sem robô fingindo ser gente
      </Text>
      <Text style={{ color: theme.muted, fontSize: 15.5, lineHeight: 22 }}>
        Anúncios na Scorp aparecem marcados como anúncio, para pessoas de
        verdade. Nada de pagamento dentro do app: a contratação e os
        detalhes ficam no site da Scorp.
      </Text>
      <View style={{ backgroundColor: theme.surface, borderRadius: 16, padding: spacing.lg, gap: 8 }}>
        <Text style={{ color: theme.text, fontWeight: '700', fontSize: 16 }}>Como funciona</Text>
        <Text style={{ color: theme.muted, lineHeight: 21 }}>
          Você cria a campanha no site, escolhe o público e acompanha os
          números reais de visualizações e cliques.
        </Text>
      </View>
      <Pressable onPress={openSite} accessibilityRole="button" accessibilityLabel="Abrir o site da Scorp"
        style={({ pressed }) => ({ backgroundColor: theme.publish, borderRadius: 999, height: 50,
          alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.75 : 1 })}>
        <Text style={{ color: theme.publishText, fontWeight: '700', fontSize: 15 }}>Anunciar pelo site</Text>
      </Pressable>
    </ScrollView>
  </SafeAreaView>;
}
