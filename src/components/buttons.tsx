import React from 'react';
import { ActivityIndicator, Platform, Pressable, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { radius, useTheme } from '@/theme';
import { Check } from 'lucide-react-native';
import { buttonSizes, disabledOpacity, minTarget, ripple, springs, stateLayer, useReducedMotion } from '@/theme/motion';
import type { ButtonSize } from '@/theme/motion';
import { GlassSurface } from './glass';

/**
 * Botões da Scørp nas guidelines oficiais (docs/GUIA-DESIGN-M3-HIG.md):
 * M3 Expressive: filled > tonal > elevated > outlined > text, tamanhos
 * XS 32 / S 40 / M 48 / L 56 / XL 64, forma round (50% da altura) ou square,
 * morph no pressed/selected, ripple + state layer, alvo 48dp sempre,
 * um filled por tela. HIG: prominent/borderless/capsule, role
 * normal/primary/cancel/destructive, press scale+bounce, alvo 44pt,
 * glass/glassProminent só com Liquid Glass ativado (desativado por padrão).
 * Identidade: cinza/preto/branco, sem azul.
 */
export type ButtonVariant = 'filled' | 'tonal' | 'elevated' | 'outlined' | 'text';
export type ButtonRole = 'normal' | 'primary' | 'cancel' | 'destructive';

export function ScorpButton({ label, onPress, variant = 'tonal', role = 'normal', size = 'm',
  shape = 'round', busy, disabled, icon, style }:
  { label: string; onPress: () => void; variant?: ButtonVariant; role?: ButtonRole;
    size?: ButtonSize; shape?: 'round' | 'square';
    busy?: boolean; disabled?: boolean; icon?: React.ReactNode; style?: any }) {
  const { theme, liquidGlass } = useTheme();
  const reduced = useReducedMotion();
  const press = useSharedValue(0);
  const spec = buttonSizes[size];
  const danger = role === 'destructive';
  const filled = variant === 'filled' || role === 'primary';
  const bg = danger ? theme.danger
    : filled ? theme.publish
    : variant === 'tonal' ? theme.button
    : variant === 'elevated' ? theme.surface
    : 'transparent';
  const fg = danger ? '#fff' : filled ? theme.publishText : theme.buttonText;
  const corner = shape === 'round' ? spec.cornerRound : spec.cornerSquare;
  const [hovered, setHovered] = React.useState(false);
  const [focused, setFocused] = React.useState(false);
  // Morph M3: canto relaxa ao pressionar; iOS: scale+bounce (spring rápido).
  // Morph pressed: round achata em direção ao square do tamanho (spring espacial).
  const anim = useAnimatedStyle(() => ({
    borderRadius: corner - press.value * Math.max(0, corner - spec.cornerSquare),
    transform: [{ scale: 1 - press.value * (Platform.OS === 'ios' ? 0.045 : 0.02) }],
    opacity: disabled ? disabledOpacity : 1,
  }));
  const layer = useAnimatedStyle(() => ({ opacity: press.value * stateLayer.pressed }));
  const setPress = (v: number) => { press.value = reduced ? v : withSpring(v, springs.spatialFast); };
  const slop = Math.max(0, (minTarget - spec.height) / 2);
  const inner = busy
    ? <ActivityIndicator color={fg} />
    : <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        {icon}<Text style={{ color: fg, fontWeight: filled || danger ? '800' : '700', fontSize: spec.font }}>{label}</Text>
      </View>;
  const pressable = (
    <Pressable onPress={onPress} disabled={busy || disabled} hitSlop={slop}
      accessibilityRole="button" accessibilityLabel={label}
      accessibilityState={{ disabled: !!(busy || disabled), busy: !!busy }}
      android_ripple={ripple(theme.dark ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.12)')}
      onPressIn={() => setPress(1)} onPressOut={() => setPress(0)}
      onHoverIn={() => setHovered(true)} onHoverOut={() => setHovered(false)}
      onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
      style={{ height: spec.height, paddingHorizontal: variant === 'text' ? 12 : spec.paddingH,
        alignItems: 'center', justifyContent: 'center' }}>
      {inner}
      {(hovered || focused) && !disabled ? <View pointerEvents="none"
        style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: fg,
          opacity: focused ? stateLayer.focus : stateLayer.hover }} /> : null}
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
        backgroundColor: fg }, layer]} />
    </Pressable>);
  if (liquidGlass && (variant === 'tonal' || filled) && !danger) {
    // glass (secundário) / glassProminent (principal com tint do tema)
    return <Animated.View style={[{ overflow: 'hidden' }, anim, style]}>
      <GlassSurface corner={corner} fallbackBg={filled ? theme.publish : undefined}
        style={{ alignItems: 'center' }}>{pressable}</GlassSurface>
    </Animated.View>;
  }
  return <Animated.View style={[{ backgroundColor: bg, overflow: 'hidden',
      ...(focused && !disabled ? { borderWidth: 2, borderColor: theme.text }
        : variant === 'outlined' ? { borderWidth: 1, borderColor: theme.border } : null),
      ...(variant === 'elevated' ? { elevation: 3, shadowColor: '#000', shadowOpacity: 0.25,
        shadowRadius: 8, shadowOffset: { width: 0, height: 3 } } : null) }, anim, style]}>
    {pressable}
  </Animated.View>;
}

/** Icon button M3/HIG: alvo 48dp/44pt de verdade, press state, ripple no Android. */
export function IconButton({ label, onPress, children, style }:
  { label: string; onPress: () => void; children: React.ReactNode; style?: any }) {
  const { theme } = useTheme();
  const reduced = useReducedMotion();
  const press = useSharedValue(0);
  const anim = useAnimatedStyle(() => ({
    transform: [{ scale: 1 - press.value * 0.12 }],
    opacity: 1 - press.value * 0.25,
  }));
  const setPress = (v: number) => { press.value = reduced ? v : withSpring(v, springs.spatialFast); };
  return <Animated.View style={anim}>
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label}
      android_ripple={ripple(theme.dark ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.12)', true)}
      onPressIn={() => setPress(1)} onPressOut={() => setPress(0)}
      style={[{ width: minTarget, height: minTarget, borderRadius: minTarget / 2,
        alignItems: 'center', justifyContent: 'center' }, style]}>
      {children}
    </Pressable>
  </Animated.View>;
}

/**
 * Grupo conectado (M3 Connected Button Group / segmented iOS): o selecionado
 * é filled e muda de forma (morph); só a forma do pressionado muda.
 */
export function SegmentedGroup<T extends string>({ items, value, set }:
  { items: { key: T; label: string }[]; value: T; set: (v: T) => void }) {
  const { theme } = useTheme();
  return <View accessibilityRole="tablist"
    style={{ flexDirection: 'row', backgroundColor: theme.surfaceMuted, borderRadius: radius.pill, padding: 4, gap: 4 }}>
    {items.map(it => {
      const active = value === it.key;
      return <View key={it.key} style={{ flex: 1 }}>
        <Pressable onPress={() => set(it.key)} accessibilityRole="tab"
          accessibilityState={{ selected: active }} accessibilityLabel={it.label}
          android_ripple={ripple(theme.dark ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.12)')}
          style={({ pressed }) => ({ height: buttonSizes.s.height, borderRadius: active ? radius.pill - 8 : radius.pill,
            backgroundColor: active ? theme.publish : 'transparent',
            alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12,
            opacity: pressed ? 0.75 : 1, overflow: 'hidden',
            transform: [{ scale: pressed ? 0.96 : 1 }] })}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            {active && Platform.OS === 'ios'
              ? <Check size={16} color={theme.publishText} strokeWidth={3} /> : null}
            <Text style={{ color: active ? theme.publishText : theme.muted,
              fontWeight: active ? '800' : '600', fontSize: 14.5 }}>{it.label}</Text>
          </View>
        </Pressable>
      </View>;
    })}
  </View>;
}

/**
 * Grupo standard (M3 Standard Button Group): o pressionado/selecionado
 * cresce em largura e forma, e os vizinhos se ajustam (se empurram).
 */
export function ButtonGroup<T extends string>({ items, value, set }:
  { items: { key: T; label: string }[]; value: T; set: (v: T) => void }) {
  const { theme } = useTheme();
  const reduced = useReducedMotion();
  const grow = useSharedValue(0);
  const [pressedKey, setPressedKey] = React.useState<T | null>(null);
  return <View accessibilityRole="tablist" style={{ flexDirection: 'row', gap: 8 }}>
    {items.map(it => {
      const active = value === it.key;
      const isPressed = pressedKey === it.key;
      return <GroupItem key={it.key} label={it.label} active={active} pressed={isPressed}
        grow={grow} reduced={reduced} theme={theme}
        onPressIn={() => { setPressedKey(it.key);
          grow.value = reduced ? 1 : withSpring(1, springs.spatialFast); }}
        onPressOut={() => { setPressedKey(null);
          grow.value = reduced ? 0 : withSpring(0, springs.spatialFast); }}
        onPress={() => set(it.key)} />;
    })}
  </View>;
}
function GroupItem({ label, active, pressed, grow, reduced, theme, onPress, onPressIn, onPressOut }: any) {
  const anim = useAnimatedStyle(() => ({
    flexGrow: pressed ? 1 + grow.value * 0.45 : active ? 1.18 : 0.94,
    borderRadius: buttonSizes.s.height / 2 - (pressed ? grow.value * 8 : active ? 6 : 0),
  }));
  return <Animated.View style={[{ flexBasis: 0, overflow: 'hidden',
      backgroundColor: active ? theme.publish : theme.button }, anim]}>
    <Pressable onPress={onPress} onPressIn={onPressIn} onPressOut={onPressOut}
      accessibilityRole="tab" accessibilityState={{ selected: active }} accessibilityLabel={label}
      android_ripple={ripple(theme.dark ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.12)')}
      style={{ height: buttonSizes.s.height, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 }}>
      <Text style={{ color: active ? theme.publishText : theme.buttonText,
        fontWeight: active ? '800' : '700', fontSize: 14.5 }}>{label}</Text>
    </Pressable>
  </Animated.View>;
}
