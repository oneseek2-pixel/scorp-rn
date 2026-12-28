import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { safeBack } from '@/state/nav';
import { ChevronLeft } from 'lucide-react-native';
import { spacing, useTheme } from '@/theme';
import { GradientBlurHeader } from './GradientBlurHeader';

/**
 * Header interno do site: 52px, título 17/800, subtítulo cinza opcional.
 * Com `gradientBlur` (detalhes do post e Artigos), ganha o Gradient Blur
 * progressivo com fade inferior, sem borda dura. Android sem BlurView
 * nativo: fica translúcido + fade; iOS borra de verdade.
 */
export function ScreenHeader({ title, subtitle, right, gradientBlur = false, blurTarget, fadeColor }: {
  title: string; subtitle?: string; right?: React.ReactNode;
  gradientBlur?: boolean;
  blurTarget?: React.RefObject<React.ComponentRef<typeof View> | null>;
  fadeColor?: string;
}) {
  const { theme } = useTheme();
  const row = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, height: 60, paddingHorizontal: spacing.lg }}>
      <Pressable onPress={() => safeBack()} hitSlop={10} accessibilityLabel="Voltar"
        style={({pressed})=>({width:44,height:44,borderRadius:22,backgroundColor:theme.surface,
          alignItems:'center',justifyContent:'center',opacity:pressed?0.65:1})}>
        <ChevronLeft size={24} color={theme.text} />
      </Pressable>
      <View style={{ flex: 1 }}>
        <Text style={{ color: theme.text, fontWeight: '800', fontSize: 19 }}>{title}</Text>
        {subtitle ? <Text style={{ color: theme.muted, fontSize: 14 }}>{subtitle}</Text> : null}
      </View>
      {right}
    </View>
  );
  if (!gradientBlur) return row;
  return (
    <GradientBlurHeader blurTarget={blurTarget} fadeColor={fadeColor}>
      {row}
    </GradientBlurHeader>
  );
}
