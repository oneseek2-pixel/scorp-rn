import React from 'react';
import { Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BadgeCheck, Check, ChevronRight, Heart, Lock } from 'lucide-react-native';
import { ScreenHeader } from '@/components/ScreenHeader';
import { useAppState } from '@/state/AppState';
import { ACCENTS, HEART_COLORS, radius, spacing, themes, useTheme,
  type TextSizeName, type ThemeName } from '@/theme';

/**
 * Personalização (regras do Italo): tema só Branco/Escuro, cor de destaque
 * grátis (@/#/links/linha das abas), coração colorido só Premium, tamanho
 * do texto e reduzir animações. Sem divisórias.
 */
const TEXT_SIZES: { key: TextSizeName; label: string }[] = [
  { key: 'pequeno', label: 'Pequeno' },
  { key: 'padrao', label: 'Padrão' },
  { key: 'grande', label: 'Grande' },
];

export default function Personalizacao() {
  const { theme, themeName, setThemeName, accent, accentName, setAccentName,
    heartColorName, setHeartColorName, textSize, textScale, setTextSize,
    reduceAnimations, setReduceAnimations } = useTheme();
  const { state } = useAppState();
  const premium = !!state.me?.premium;
  const fs = (n: number) => Math.round(n * textScale * 2) / 2;

  const label = (t: string) => (
    <Text style={{ color: theme.muted, fontWeight: '500', fontSize: 12, letterSpacing: 0.8 }}>{t}</Text>);
  const swatch = (color: string, selected: boolean, onPress: () => void, name: string) => (
    <Pressable key={name} onPress={onPress} accessibilityRole="button"
      accessibilityLabel={name} accessibilityState={{ selected }}
      style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, backgroundColor: color,
        alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.7 : 1 })}>
      {selected ? <Check size={20} strokeWidth={3} color="#FFFFFF" /> : null}
    </Pressable>);
  const pill = (selected: boolean, text: string, onPress: () => void) => (
    <Pressable key={text} onPress={onPress} accessibilityRole="button"
      accessibilityLabel={text} accessibilityState={{ selected }}
      style={({ pressed }) => ({ backgroundColor: selected ? theme.publish : theme.button,
        borderRadius: radius.pill, height: 38, paddingHorizontal: 16, justifyContent: 'center',
        opacity: pressed ? 0.7 : 1 })}>
      <Text style={{ color: selected ? theme.publishText : theme.buttonText,
        fontWeight: '700', fontSize: 13.5 }}>{text}</Text>
    </Pressable>);
  const themeCard = (key: ThemeName, name: string) => {
    const t = themes[key]; const selected = themeName === key;
    return (
      <Pressable key={key} onPress={() => setThemeName(key)} accessibilityRole="button"
        accessibilityLabel={`Tema ${name}`} accessibilityState={{ selected }}
        style={({ pressed }) => ({ flex: 1, backgroundColor: t.bg, borderRadius: 16, padding: 14,
          gap: 10, opacity: pressed ? 0.8 : 1,
          borderWidth: selected ? 2 : 1, borderColor: selected ? accent : theme.border })}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text style={{ color: t.text, fontWeight: '700', fontSize: 14 }}>{name}</Text>
          {selected ? <Check size={18} strokeWidth={3} color={accent} /> : null}
        </View>
        <View style={{ gap: 6 }}>
          <View style={{ height: 8, borderRadius: 4, width: '85%', backgroundColor: t.surfaceMuted }} />
          <View style={{ height: 8, borderRadius: 4, width: '60%', backgroundColor: t.surfaceMuted }} />
        </View>
        <View style={{ backgroundColor: t.publish, borderRadius: radius.pill, height: 30,
          alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: t.publishText, fontWeight: '700', fontSize: 12.5 }}>Publicar</Text>
        </View>
      </Pressable>);
  };

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: theme.bg }}>
      <ScreenHeader title="Personalização" subtitle="Tema, cores e texto do seu jeito" />
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 60, gap: 28 }}>

        {/* Prévia viva: @/#/linha das abas na cor de destaque, corpo ~14 */}
        <View style={{ backgroundColor: theme.surface, borderRadius: 16, padding: 14, gap: 8 }}>
          <Text style={{ color: theme.text, fontSize: fs(14), lineHeight: fs(20) }}>
            Assim fica seu feed, <Text style={{ color: accent, fontWeight: '700' }}>@voce</Text>
            {' '}<Text style={{ color: accent, fontWeight: '700' }}>#scorp</Text>
          </Text>
          <View style={{ flexDirection: 'row', gap: 20 }}>
            <View style={{ alignItems: 'center', gap: 5 }}>
              <Text style={{ color: theme.text, fontWeight: '700', fontSize: fs(13.5) }}>Seu feed</Text>
              <View style={{ height: 3, width: 56, borderRadius: 2, backgroundColor: accent }} />
            </View>
            <Text style={{ color: theme.muted, fontSize: fs(13.5) }}>Seguindo</Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 8, paddingTop: 2 }}>
            <View style={{ backgroundColor: theme.publish, borderRadius: radius.pill,
              paddingHorizontal: 16, height: 34, justifyContent: 'center' }}>
              <Text style={{ color: theme.publishText, fontWeight: '700', fontSize: 13 }}>Seguir</Text>
            </View>
            <View style={{ backgroundColor: theme.button, borderRadius: radius.pill,
              paddingHorizontal: 16, height: 34, justifyContent: 'center' }}>
              <Text style={{ color: theme.buttonText, fontWeight: '700', fontSize: 13 }}>Mensagem</Text>
            </View>
          </View>
        </View>

        <View style={{ gap: 12 }}>
          {label('TEMA')}
          <View style={{ flexDirection: 'row', gap: 12 }}>
            {themeCard('branco', 'Branco')}
            {themeCard('escuro', 'Escuro')}
          </View>
        </View>

        <View style={{ gap: 12 }}>
          {label('COR DE DESTAQUE · GRÁTIS')}
          <Text style={{ color: theme.muted, fontSize: 13, lineHeight: 18 }}>
            Vale para @, #, links e a linha das abas.</Text>
          <View style={{ flexDirection: 'row', gap: 12, flexWrap: 'wrap' }}>
            {ACCENTS.map(a => swatch(a.color, accentName === a.key,
              () => setAccentName(a.key), `Cor de destaque ${a.label}`))}
          </View>
        </View>

        <View style={{ gap: 12 }}>
          {label('CORAÇÃO DO CURTIR · PREMIUM')}
          {premium ? (
            <>
              <Text style={{ color: theme.muted, fontSize: 13, lineHeight: 18 }}>
                Premium ativo: escolha a cor do coração ao curtir.</Text>
              <View style={{ flexDirection: 'row', gap: 12, flexWrap: 'wrap' }}>
                {HEART_COLORS.map(c => (
                  <Pressable key={c.key} onPress={() => setHeartColorName(c.key)}
                    accessibilityRole="button" accessibilityLabel={`Coração ${c.label}`}
                    accessibilityState={{ selected: heartColorName === c.key }}
                    style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22,
                      backgroundColor: theme.surface, alignItems: 'center',
                      justifyContent: 'center', opacity: pressed ? 0.7 : 1,
                      borderWidth: heartColorName === c.key ? 2 : 0,
                      borderColor: c.color })}>
                    <Heart size={21} color={c.color} fill={c.color} />
                  </Pressable>))}
              </View>
            </>
          ) : (
            <Pressable onPress={() => router.push('/premium' as any)} accessibilityRole="button"
              accessibilityLabel="Coração colorido é Premium, ver planos"
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12,
                backgroundColor: theme.surface, borderRadius: 16, padding: 14,
                opacity: pressed ? 0.7 : 1 })}>
              <Heart size={22} color="#E5484D" fill="#E5484D" />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ color: theme.text, fontWeight: '600', fontSize: 14 }}>
                  Coração colorido é Premium</Text>
                <Text style={{ color: theme.muted, fontSize: 13, lineHeight: 17 }}>
                  Sem Premium o coração fica no padrão. Toque para conhecer.</Text>
              </View>
              <Lock size={17} color={theme.faint} />
              <ChevronRight size={18} color={theme.faint} />
            </Pressable>
          )}
        </View>

        <View style={{ gap: 12 }}>
          {label('TAMANHO DO TEXTO')}
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {TEXT_SIZES.map(s => pill(textSize === s.key, s.label, () => setTextSize(s.key)))}
          </View>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={{ color: theme.text, fontWeight: '600', fontSize: 14 }}>
              Reduzir animações</Text>
            <Text style={{ color: theme.muted, fontSize: 13, lineHeight: 17 }}>
              Menos movimento nas transições e interações do app.</Text>
          </View>
          <Switch value={reduceAnimations} onValueChange={setReduceAnimations}
            trackColor={{ false: theme.surfaceMuted, true: accent }} thumbColor="#FFFFFF" />
        </View>

        {premium ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <BadgeCheck size={17} color={accent} />
            <Text style={{ color: theme.muted, fontSize: 13 }}>Premium ativo nesta conta.</Text>
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}
