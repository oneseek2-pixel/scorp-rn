import React from 'react';
import { Linking, Pressable, ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Building2, UsersRound } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScreenHeader } from '@/components/ScreenHeader';
import { SealIcon } from '@/components/ui';
import { spacing, useTheme } from '@/theme';

/** Empresas: selo dourado, afiliados e Ads. Sem pagamento no app. */
export default function Empresas() {
  const { theme } = useTheme();
  const openSite = () => { Linking.openURL('https://scorp-teste.pages.dev/').catch(() => {}); };
  const card = (icon: React.ReactNode, title: string, body: string, onPress: () => void) => (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={title}
      style={({ pressed }) => ({ backgroundColor: theme.surface, borderRadius: 16,
        padding: spacing.lg, gap: 8, opacity: pressed ? 0.75 : 1 })}>
      {icon}
      <Text style={{ color: theme.text, fontWeight: '700', fontSize: 16 }}>{title}</Text>
      <Text style={{ color: theme.muted, lineHeight: 21 }}>{body}</Text>
    </Pressable>);
  return <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: theme.bg }}>
    <ScreenHeader title="Empresas" subtitle="Selo dourado e afiliados" />
    <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: 16, paddingBottom: 48, maxWidth: 560, width: '100%', alignSelf: 'center' }}>
      <Building2 size={40} strokeWidth={1.6} color={theme.text} />
      <Text style={{ color: theme.text, fontWeight: '800', fontSize: 26, lineHeight: 32 }}>
        Sua empresa verificada na Scorp
      </Text>
      <Text style={{ color: theme.muted, fontSize: 15.5, lineHeight: 22 }}>
        Contas de empresas e organizações usam o selo dourado e podem
        vincular contas afiliadas. Sem pagamento dentro do app.
      </Text>
      {card(<SealIcon color="#E2B719" size={26} />, 'Selo dourado',
        'Verificação de empresa e organização, concedida pela equipe da Scorp.',
        openSite)}
      {card(<UsersRound size={26} strokeWidth={1.7} color={theme.text} />, 'Afiliados',
        'Vincule contas da sua equipe ao lado do selo da empresa.',
        () => router.push('/afiliados' as any))}
      {card(<Building2 size={26} strokeWidth={1.7} color={theme.text} />, 'Ads',
        'Anuncie para pessoas de verdade, com anúncio marcado como anúncio.',
        () => router.push('/ads' as any))}
      <Pressable onPress={() => router.push('/premium' as any)} accessibilityRole="button"
        accessibilityLabel="Ver Premium"
        style={({ pressed }) => ({ backgroundColor: theme.publish, borderRadius: 999, height: 50,
          alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.75 : 1 })}>
        <Text style={{ color: theme.publishText, fontWeight: '700', fontSize: 15 }}>Ver Premium</Text>
      </Pressable>
    </ScrollView>
  </SafeAreaView>;
}
