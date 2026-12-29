import React from 'react';
import { Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BadgeCheck, Check, ChevronLeft, ChevronRight, Heart, Lock } from 'lucide-react-native';
import { useAppState } from '@/state/AppState';
import { safeBack } from '@/state/nav';
import { ACCENTS, HEART_COLORS, radius, spacing, themes, useTheme,
  type TextSizeName, type ThemeName } from '@/theme';

/**
 * Personalização no Design A (28/12): Preto de verdade com botão branco,
 * independente do tema do app — fundo #000, texto branco, campos/linhas
 * #1C1C1C sem contorno/linha divisória, primário branco texto preto,
 * sem azul no chrome, sem confete. A cor de destaque/coração escolhida
 * continua valendo onde ela é a função (prévia @/# e amostras).
 * Temas do app: Cinza escuro, Preto, Branco. Coração colorido só
 * Premium, tamanho do texto e reduzir animações.
 */
const A = { bg: '#000000', field: '#1C1C1C', chip: '#2A2A2A', text: '#FFFFFF',
  muted: '#A3A3A3', faint: '#737373', btn: '#FFFFFF', btnText: '#000000' };

const TEXT_SIZES: { key: TextSizeName; label: string }[] = [
  { key: 'pequeno', label: 'Pequeno' },
  { key: 'padrao', label: 'Padrão' },
  { key: 'grande', label: 'Grande' },
];
const THEME_OPTIONS: { key: ThemeName; label: string }[] = [
  { key: 'cinza', label: 'Cinza escuro' },
  { key: 'preto', label: 'Preto' },
  { key: 'branco', label: 'Branco' },
];

export default function Personalizacao() {
  const { themeName, setThemeName, accent, accentName, setAccentName,
    heartColorName, setHeartColorName, textSize, textScale, setTextSize,
    reduceAnimations, setReduceAnimations } = useTheme();
  const { state } = useAppState();
  const premium = !!state.me?.premium;
  const fs = (n: number) => Math.round(n * textScale * 2) / 2;

  const label = (t: string) => (
    <Text style={{ color: A.muted, fontWeight: '500', fontSize: 12, letterSpacing: 0.8 }}>{t}</Text>);
  const swatch = (color: string, selected: boolean, onPress: () => void, name: string) => (
    <Pressable key={name} onPress={onPress} accessibilityRole="button"
      accessibilityLabel={name} accessibilityState={{ selected }}
      style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, backgroundColor: color,
        alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.7 : 1 })}>
      {selected ? <Check size={20} strokeWidth={3} color={color==='#F5F5F5'?'#000000':'#FFFFFF'} /> : null}
    </Pressable>);
  const pill = (selected: boolean, text: string, onPress: () => void) => (
    <Pressable key={text} onPress={onPress} accessibilityRole="button"
      accessibilityLabel={text} accessibilityState={{ selected }}
      style={({ pressed }) => ({ backgroundColor: selected ? A.btn : A.field,
        borderRadius: radius.pill, borderWidth: 0, height: 38, paddingHorizontal: 16,
        justifyContent: 'center', opacity: pressed ? 0.7 : 1 })}>
      <Text style={{ color: selected ? A.btnText : A.text,
        fontWeight: '700', fontSize: 13.5 }}>{text}</Text>
    </Pressable>);
  const themeCard = (key: ThemeName, name: string) => {
    const t = themes[key];
    const selected = themeName === key || (key === 'cinza' && themeName === 'escuro');
    return (
      <Pressable key={key} onPress={() => setThemeName(key)} accessibilityRole="button"
        accessibilityLabel={`Tema ${name}`} accessibilityState={{ selected }}
        style={({ pressed }) => ({ flex: 1, backgroundColor: t.bg, borderRadius: 16, padding: 12,
          gap: 10, borderWidth: 0, opacity: pressed ? 0.8 : 1 })}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 4 }}>
          <Text style={{ color: t.text, fontWeight: '700', fontSize: 13, flex: 1 }}>{name}</Text>
          {selected ? <Check size={18} strokeWidth={3} color={t.text} /> : null}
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
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: A.bg }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, height: 52, paddingHorizontal: spacing.lg }}>
        <Pressable onPress={() => safeBack()} hitSlop={10} accessibilityLabel="Voltar">
          <ChevronLeft size={24} color={A.text} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={{ color: A.text, fontWeight: '800', fontSize: 17 }}>Personalização</Text>
          <Text style={{ color: A.muted, fontSize: 13 }}>Tema, cores e texto do seu jeito</Text>
        </View>
      </View>
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 60, gap: 28 }}>

        {/* Prévia viva: @/# na cor de destaque, aba em pílula, corpo ~14 */}
        <View style={{ backgroundColor: A.field, borderRadius: 16, borderWidth: 0, padding: 14, gap: 8 }}>
          <Text style={{ color: A.text, fontSize: fs(14), lineHeight: fs(20) }}>
            Assim fica seu feed, <Text style={{ color: accent, fontWeight: '700' }}>@voce</Text>
            {' '}<Text style={{ color: accent, fontWeight: '700' }}>#scorp</Text>
          </Text>
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
            <View style={{ backgroundColor: A.chip, borderRadius: radius.pill, paddingHorizontal: 14, height: 32, justifyContent: 'center' }}>
              <Text style={{ color: A.text, fontWeight: '700', fontSize: fs(13.5) }}>Seu feed</Text>
            </View>
            <Text style={{ color: A.muted, fontSize: fs(13.5) }}>Seguindo</Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 8, paddingTop: 2 }}>
            <View style={{ backgroundColor: A.btn, borderRadius: radius.pill,
              paddingHorizontal: 16, height: 34, justifyContent: 'center' }}>
              <Text style={{ color: A.btnText, fontWeight: '700', fontSize: 13 }}>Seguir</Text>
            </View>
            <View style={{ backgroundColor: A.chip, borderRadius: radius.pill,
              paddingHorizontal: 16, height: 34, justifyContent: 'center' }}>
              <Text style={{ color: A.text, fontWeight: '700', fontSize: 13 }}>Mensagem</Text>
            </View>
          </View>
        </View>

        <View style={{ gap: 12 }}>
          {label('TEMA')}
          <View style={{ flexDirection: 'row', gap: 12 }}>
            {THEME_OPTIONS.map(t => themeCard(t.key, t.label))}
          </View>
        </View>

        <View style={{ gap: 12 }}>
          {label('COR DE DESTAQUE · GRÁTIS')}
          <Text style={{ color: A.muted, fontSize: 13, lineHeight: 18 }}>
            Vale para @, # e links. Padrão: branco/preto, sem azul.</Text>
          <View style={{ flexDirection: 'row', gap: 12, flexWrap: 'wrap' }}>
            {ACCENTS.map(a => swatch(a.key==='neutro'?'#F5F5F5':a.color, accentName === a.key,
              () => setAccentName(a.key), `Cor de destaque ${a.label}`))}
          </View>
        </View>

        <View style={{ gap: 12 }}>
          {label('CORAÇÃO DO CURTIR · PREMIUM')}
          {premium ? (
            <>
              <Text style={{ color: A.muted, fontSize: 13, lineHeight: 18 }}>
                Premium ativo: escolha a cor do coração ao curtir.</Text>
              <View style={{ flexDirection: 'row', gap: 12, flexWrap: 'wrap' }}>
                {HEART_COLORS.map(c => (
                  <Pressable key={c.key} onPress={() => setHeartColorName(c.key)}
                    accessibilityRole="button" accessibilityLabel={`Coração ${c.label}`}
                    accessibilityState={{ selected: heartColorName === c.key }}
                    style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22,
                      backgroundColor: heartColorName === c.key ? A.chip : A.field,
                      borderWidth: 0, alignItems: 'center',
                      justifyContent: 'center', opacity: pressed ? 0.7 : 1 })}>
                    <Heart size={21} color={c.color} fill={c.color} />
                  </Pressable>))}
              </View>
            </>
          ) : (
            <Pressable onPress={() => router.push('/premium' as any)} accessibilityRole="button"
              accessibilityLabel="Coração colorido é Premium, ver planos"
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12,
                backgroundColor: A.field, borderRadius: 16, borderWidth: 0, padding: 14,
                opacity: pressed ? 0.7 : 1 })}>
              <Heart size={22} color="#E5484D" fill="#E5484D" />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ color: A.text, fontWeight: '600', fontSize: 14 }}>
                  Coração colorido é Premium</Text>
                <Text style={{ color: A.muted, fontSize: 13, lineHeight: 17 }}>
                  Sem Premium o coração fica no padrão. Toque para conhecer.</Text>
              </View>
              <Lock size={17} color={A.faint} />
              <ChevronRight size={18} color={A.faint} />
            </Pressable>
          )}
        </View>

        <View style={{ gap: 12 }}>
          {label('TAMANHO DO TEXTO')}
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {TEXT_SIZES.map(s => pill(textSize === s.key, s.label, () => setTextSize(s.key)))}
          </View>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: A.field,
          borderRadius: 14, borderWidth: 0, padding: 14 }}>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={{ color: A.text, fontWeight: '600', fontSize: 14 }}>
              Reduzir animações</Text>
            <Text style={{ color: A.muted, fontSize: 13, lineHeight: 17 }}>
              Menos movimento nas transições e interações do app.</Text>
          </View>
          <Switch value={reduceAnimations} onValueChange={setReduceAnimations}
            trackColor={{ false: A.chip, true: A.btn }}
            thumbColor={reduceAnimations ? A.btnText : A.text} />
        </View>

        {premium ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <BadgeCheck size={17} color={A.text} />
            <Text style={{ color: A.muted, fontSize: 13 }}>Premium ativo nesta conta.</Text>
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}
