import React, { useEffect, useState } from 'react';
import { Animated, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme';

/**
 * Toast igual ao site (print do Ítalo): barrinha em CIMA, menor,
 * fundo translúcido quase opaco, pílula, some sozinha (2,6s; com
 * ação 4,2s, igual toast/toastAction do site). Uma fonte só:
 * showToast() de qualquer tela, ToastHost montado na raiz.
 */
export interface ToastAction { label: string; onAction: () => void }
interface ToastMsg { id: number; text: string; action?: ToastAction }

let seq = 0;
const listeners = new Set<(m: ToastMsg) => void>();

export function showToast(text: string, action?: ToastAction) {
  const msg = String(text ?? '').trim();
  if (!msg) return;
  const m: ToastMsg = { id: ++seq, text: msg, action };
  listeners.forEach(fn => { try { fn(m); } catch {} });
}

export function ToastHost() {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const [msg, setMsg] = useState<ToastMsg | null>(null);
  const [anim] = useState(() => new Animated.Value(0));
  const [timer] = useState<{ id: ReturnType<typeof setTimeout> | null }>({ id: null });

  useEffect(() => {
    const onMsg = (m: ToastMsg) => {
      if (timer.id) clearTimeout(timer.id);
      setMsg(m);
      Animated.timing(anim, { toValue: 1, duration: 220, useNativeDriver: true }).start();
      timer.id = setTimeout(() => {
        Animated.timing(anim, { toValue: 0, duration: 200, useNativeDriver: true })
          .start(({ finished }) => { if (finished) setMsg(cur => (cur?.id === m.id ? null : cur)); });
      }, m.action ? 4200 : 2600);
    };
    listeners.add(onMsg);
    return () => {
      listeners.delete(onMsg);
      if (timer.id) clearTimeout(timer.id);
    };
  }, [anim, timer]);

  if (!msg) return null;
  const dismiss = () => {
    if (timer.id) clearTimeout(timer.id);
    Animated.timing(anim, { toValue: 0, duration: 160, useNativeDriver: true })
      .start(({ finished }) => { if (finished) setMsg(null); });
  };
  return (
    <View pointerEvents="box-none"
      style={{ position: 'absolute', top: insets.top + 10, left: 16, right: 16,
        alignItems: 'center', zIndex: 9999, elevation: 12 }}>
      <Animated.View style={{
        opacity: anim,
        transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [-10, 0] }) }],
        maxWidth: '100%', minHeight: 34, borderRadius: 999,
        paddingVertical: 7, paddingHorizontal: 13,
        // primary-bg 84% do site: branco translúcido no Preto,
        // preto translúcido no Branco, texto invertido legível.
        backgroundColor: theme.dark ? 'rgba(255,255,255,0.88)' : 'rgba(15,20,25,0.88)',
        shadowColor: '#000', shadowOpacity: theme.dark ? 0.65 : 0.18,
        shadowRadius: 16, shadowOffset: { width: 0, height: 4 },
        flexDirection: 'row', alignItems: 'center', gap: 10,
      }}>
        <Pressable onPress={dismiss} accessibilityRole="button" accessibilityLabel={msg.text}
          style={{ flexShrink: 1 }}>
          <Text numberOfLines={2}
            style={{ color: theme.dark ? '#000000' : '#FFFFFF', fontSize: 13,
              lineHeight: 17, fontWeight: '600', textAlign: 'center' }}>{msg.text}</Text>
        </Pressable>
        {msg.action ? (
          <Pressable accessibilityRole="button" accessibilityLabel={msg.action.label}
            onPress={() => { const a = msg.action; dismiss(); try { a?.onAction(); } catch {} }}
            hitSlop={8}>
            <Text style={{ color: theme.dark ? '#000000' : '#FFFFFF', fontSize: 13,
              lineHeight: 17, fontWeight: '800', textDecorationLine: 'underline' }}>
              {msg.action.label}</Text>
          </Pressable>) : null}
      </Animated.View>
    </View>);
}
