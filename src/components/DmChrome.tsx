import React from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { ArrowUp, Menu, Mic, Plus } from 'lucide-react-native';
import { spacing, useTheme } from '@/theme';

/**
 * Chrome da área de mensagens (conversa 1:1 e grupo/canal), redesenhado
 * pelo vídeo de referência (29/12 noite, frame a frame):
 * - SEM barra sólida no topo: foto de perfil no centro com o nome numa
 *   pílula translúcida sobreposta embaixo da foto; voltar é um círculo
 *   translúcido flutuando à esquerda e as ações, círculos à direita.
 * - Tudo translúcido de verdade (dá pra ver o fundo/mensagens atrás):
 *   iOS com BlurView leve; Android SEM BlurView nativo (derrubava o
 *   app) — só a cor translúcida. `dark` segue o fundo da conversa
 *   (tema Preto/Branco ou fundo personalizado), não só o tema do app.
 * - Barras bem arredondadas: fixada raio 24, composer pílula raio 26
 *   separada do botão + (círculo próprio), bolhas raio 22.
 */
export const dmOn = (dark: boolean) => dark ? '#E7E9EA' : '#0F1419';
export const dmOnMuted = (dark: boolean) =>
  dark ? 'rgba(231,233,234,0.68)' : 'rgba(15,20,25,0.62)';
/** Vidro das barras flutuantes: translúcido, sem contorno forte. */
export const dmGlassBg = (dark: boolean) =>
  dark ? '#1E2024' : '#FFFFFF';
export const dmHairline = (dark: boolean) =>
  dark ? '#2A2D33' : '#E4E8EB';

/** Superfície da DM SÓLIDA (ordem 02/01: sem efeito geleia/vidro,
 * sem BlurView nem translúcido): cor fechada do tema da conversa. */
export function DmGlass({ children, style, dark, corner = 999 }:
  { children?: React.ReactNode; style?: any; dark: boolean; corner?: number }) {
  return <View style={[{ borderRadius: corner, overflow: 'hidden',
    backgroundColor: dmGlassBg(dark), borderWidth: 1,
    borderColor: dmHairline(dark) }, style]}>{children}</View>;
}

/** Círculo flutuante translúcido (voltar, ações do topo, + do composer). */
export function DmCircle({ label, dark, size = 42, disabled, onPress, children }:
  { label: string; dark: boolean; size?: number; disabled?: boolean;
    onPress: () => void; children: React.ReactNode }) {
  return <DmGlass dark={dark} corner={999}>
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => ({ width: size, height: size, alignItems: 'center',
        justifyContent: 'center', opacity: disabled ? 0.45 : pressed ? 0.65 : 1 })}>
      {children}</Pressable></DmGlass>;
}

/**
 * Topo da conversa igual ao vídeo: foto no centro, nome em pílula
 * translúcida sobreposta na parte de baixo da foto (toque abre os
 * detalhes), voltar à esquerda, ações à direita — nada de barra.
 */
export function DmTopBar({ dark, top, avatar, name, seal, subtitle, onCenter, left, right }:
  { dark: boolean; top: number; avatar: React.ReactNode; name: string;
    seal?: React.ReactNode; subtitle?: string; onCenter: () => void;
    left: React.ReactNode; right?: React.ReactNode }) {
  return <View pointerEvents="box-none"
    style={{ position: 'absolute', top, left: spacing.md, right: spacing.md,
      flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
    <View style={{ paddingTop: 2 }}>{left}</View>
    <Pressable onPress={onCenter} accessibilityRole="button"
      accessibilityLabel={`Detalhes de ${name}`}
      style={({ pressed }) => ({ flex: 1, alignItems: 'center',
        opacity: pressed ? 0.8 : 1 })}>
      {avatar}
      <DmGlass dark={dark} corner={999} style={{ marginTop: -9, maxWidth: '92%' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4,
          paddingHorizontal: 12, height: 24 }}>
          <Text numberOfLines={1}
            style={{ color: dmOn(dark), fontWeight: '700', fontSize: 13.5,
              flexShrink: 1 }}>{name}</Text>
          {seal}
        </View>
      </DmGlass>
      {subtitle ? <DmGlass dark={dark} corner={999}
          style={{ marginTop: 5, maxWidth: '92%' }}>
          <Text numberOfLines={1} style={{ color: '#A78BFA', fontWeight: '700',
            fontSize: 12, paddingHorizontal: 10, paddingVertical: 3 }}>{subtitle}</Text>
        </DmGlass> : null}
    </Pressable>
    <View style={{ flexDirection: 'row', gap: 8, paddingTop: 2 }}>{right}</View>
  </View>;
}

/** Barra de mensagem fixada do vídeo: pílula larga translúcida raio 24,
 * título + prévia em 2 linhas, pontinhos à esquerda, menu à direita. */
export function DmPinnedBar({ dark, title, preview, onPress }:
  { dark: boolean; title: string; preview: string; onPress: () => void }) {
  return <DmGlass dark={dark} corner={24}
    style={{ marginHorizontal: spacing.md, marginTop: 8 }}>
    <Pressable onPress={onPress} accessibilityRole="button"
      accessibilityLabel="Ver mensagens fixadas"
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center',
        gap: 10, paddingHorizontal: 14, paddingVertical: 10,
        opacity: pressed ? 0.75 : 1 })}>
      <View style={{ gap: 3, alignItems: 'center' }}>
        {[0, 1, 2].map(i => <View key={i} style={{ width: 4, height: 4,
          borderRadius: 2, backgroundColor: dmOnMuted(dark) }} />)}
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text numberOfLines={1} style={{ color: dmOn(dark), fontWeight: '800',
          fontSize: 13.5 }}>{title}</Text>
        <Text numberOfLines={1} style={{ color: dmOnMuted(dark), fontSize: 13,
          paddingTop: 1 }}>{preview}</Text>
      </View>
      <Menu size={19} color={dmOn(dark)} />
    </Pressable>
  </DmGlass>;
}

/**
 * Composer do vídeo: botão + em círculo translúcido SEPARADO e campo
 * em pílula translúcida raio 26 com microfone dentro; com texto, o
 * enviar é um círculo dentro da pílula, na ponta direita.
 */
export function DmComposer({ dark, value, onChangeText, onPlus, plusDisabled,
  onSend, onMic, onFocus }:
  { dark: boolean; value: string; onChangeText: (v: string) => void;
    onPlus: () => void; plusDisabled?: boolean; onSend: () => void;
    onMic: () => void; onFocus?: () => void }) {
  const { theme } = useTheme();
  return <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
    <DmCircle label="Mais opções de envio" dark={dark} size={44}
      disabled={plusDisabled} onPress={onPlus}>
      <Plus size={22} color={dmOn(dark)} />
    </DmCircle>
    <DmGlass dark={dark} corner={26} style={{ flex: 1 }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end',
        paddingLeft: 16, paddingRight: 5, paddingVertical: 5, minHeight: 44 }}>
        <TextInput value={value} onChangeText={onChangeText}
          placeholder="Mensagem" placeholderTextColor={dmOnMuted(dark)}
          onFocus={onFocus} onSubmitEditing={onSend} returnKeyType="send"
          multiline accessibilityLabel="Mensagem"
          style={{ flex: 1, color: dmOn(dark), fontSize: 15, lineHeight: 20,
            paddingVertical: 7, maxHeight: 110 }} />
        {value.trim()
          ? <Pressable onPress={onSend} hitSlop={6} accessibilityRole="button"
              accessibilityLabel="Enviar"
              style={({ pressed }) => ({ width: 34, height: 34, borderRadius: 999,
                backgroundColor: theme.publish, alignItems: 'center',
                justifyContent: 'center', opacity: pressed ? 0.75 : 1 })}>
              <ArrowUp size={18} color={theme.publishText} /></Pressable>
          : <Pressable onPress={onMic} hitSlop={6} accessibilityRole="button"
              accessibilityLabel="Mensagem de voz"
              style={({ pressed }) => ({ width: 34, height: 34, borderRadius: 999,
                alignItems: 'center', justifyContent: 'center',
                opacity: pressed ? 0.65 : 1 })}>
              <Mic size={20} color={dmOn(dark)} /></Pressable>}
      </View>
    </DmGlass>
  </View>;
}

/** Bolha translúcida do vídeo (raio 22, fio de luz na borda): a minha
 * um pouco mais fechada que a da outra pessoa, texto sempre legível
 * sobre o fundo da conversa (Preto, Branco ou fundo personalizado). */
export function dmBubble(dark: boolean, mine: boolean, deleted = false) {
  if (deleted) return { bg: dark ? '#1A1C1F' : '#F0F2F3',
    border: dmHairline(dark), text: dmOnMuted(dark), muted: dmOnMuted(dark) };
  if (dark) return mine
    ? { bg: '#2A2D33', border: '#34383F',
        text: '#FFFFFF', muted: 'rgba(255,255,255,0.68)' }
    : { bg: '#17191C', border: '#26292E',
        text: '#E7E9EA', muted: 'rgba(231,233,234,0.65)' };
  return mine
    ? { bg: '#0F1419', border: '#0F1419',
        text: '#FFFFFF', muted: 'rgba(255,255,255,0.68)' }
    : { bg: '#FFFFFF', border: '#E4E8EB',
        text: '#0F1419', muted: 'rgba(15,20,25,0.58)' };
}

/** Pílula de dia flutuando no meio da conversa ("Hoje 22:35" do vídeo). */
export function DmDayPill({ dark, label }: { dark: boolean; label: string }) {
  return <View style={{ alignItems: 'center', paddingVertical: 2 }}>
    <DmGlass dark={dark} corner={999}>
      <Text style={{ color: dmOn(dark), fontSize: 12, fontWeight: '600',
        paddingHorizontal: 12, paddingVertical: 5 }}>{label}</Text>
    </DmGlass>
  </View>;
}

const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago',
  'set', 'out', 'nov', 'dez'];
/** Rótulo do separador de dia: Hoje/Ontem + hora da 1ª mensagem do dia. */
export function dmDayLabel(iso?: string): string | null {
  if (!iso) return null;
  const d = new Date(iso); if (Number.isNaN(d.getTime())) return null;
  const now = new Date();
  const day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((day(now) - day(d)) / 86400000);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  if (diff === 0) return `Hoje ${hh}:${mm}`;
  if (diff === 1) return `Ontem ${hh}:${mm}`;
  const year = d.getFullYear() === now.getFullYear() ? '' : ` de ${d.getFullYear()}`;
  return `${d.getDate()} de ${MONTHS[d.getMonth()]}${year} · ${hh}:${mm}`;
}
export const dmDayKey = (iso?: string) => {
  if (!iso) return '';
  const d = new Date(iso); if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
};
