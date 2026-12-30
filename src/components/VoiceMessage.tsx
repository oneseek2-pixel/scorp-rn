import React, { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useVideoPlayer, VideoView } from 'expo-video';
import { Pause, Play } from 'lucide-react-native';
import { numericText, useTheme } from '@/theme';

const fmt = (s: number) => {
  const v = Math.max(0, Math.round(s || 0));
  return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}`;
};

/** Mensagem de voz recebida: waveform (real se o servidor mandar,
 * senão barras de progresso) + duração, tocando pelo expo-video já
 * instalado. Gravar voz precisa de lib de áudio (não instalada). */
export function VoiceMessage({ url, durationSec, waveform, mine }:
  { url: string; durationSec?: number; waveform?: number[]; mine?: boolean }) {
  const { theme } = useTheme();
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(durationSec ?? 0);
  const [failed, setFailed] = useState(false);
  const player = useVideoPlayer(url, (p) => {
    try { p.loop = false; p.timeUpdateEventInterval = 0.2; } catch {}
  });
  useEffect(() => {
    const subs: { remove: () => void }[] = [];
    try {
      subs.push(
        player.addListener('playingChange', ({ isPlaying }) => setPlaying(!!isPlaying)),
        player.addListener('statusChange', ({ status }) => {
          setFailed(status === 'error');
          try { if (player.duration > 0) setDuration(player.duration); } catch {}
        }),
        player.addListener('sourceLoad', ({ duration: d }) => {
          if (typeof d === 'number' && d > 0) setDuration(d);
        }),
        player.addListener('timeUpdate', ({ currentTime }) => {
          if (typeof currentTime === 'number' && Number.isFinite(currentTime)) setCurrent(currentTime);
        }),
        player.addListener('playToEnd', () => { setPlaying(false); setCurrent(0); }),
      );
    } catch {}
    return () => subs.forEach((s) => { try { s?.remove(); } catch {} });
  }, [player]);
  const toggle = () => {
    try {
      if (player.playing) player.pause();
      else {
        // eslint-disable-next-line react-hooks/immutability -- player do expo-video e mutavel
        if (duration > 0 && current >= duration - 0.2) player.currentTime = 0;
        player.play();
      }
    } catch { setFailed(true); }
  };
  const bars = waveform && waveform.length >= 4
    ? waveform.slice(0, 28).map((n) => Math.max(0.15, Math.min(1, Math.abs(n) > 1 ? Math.abs(n) / 100 : Math.abs(n))))
    : Array.from({ length: 24 }, () => 0.45);
  const ratio = duration > 0 ? Math.min(1, current / duration) : 0;
  const fg = mine ? theme.bg : theme.text;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minWidth: 210 }}>
      <VideoView player={player} style={{ width: 1, height: 1, opacity: 0, position: 'absolute' }}
        nativeControls={false} contentFit="contain" />
      <Pressable onPress={toggle} hitSlop={6}
        accessibilityRole="button" accessibilityLabel={playing ? 'Pausar mensagem de voz' : 'Ouvir mensagem de voz'}
        style={{ width: 38, height: 38, borderRadius: 999, alignItems: 'center', justifyContent: 'center',
          backgroundColor: mine ? theme.bg : theme.surfaceMuted }}>
        {playing
          ? <Pause size={17} color={mine ? theme.text : theme.text} fill={theme.text} />
          : <Play size={17} color={theme.text} fill={theme.text} style={{ marginLeft: 2 }} />}
      </Pressable>
      <View style={{ flex: 1, gap: 4 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2.5, height: 26 }}>
          {bars.map((h, i) => (
            <View key={i} style={{ width: 3, borderRadius: 2, height: 6 + h * 18,
              backgroundColor: fg, opacity: i / bars.length <= ratio ? 1 : 0.35 }} />
          ))}
        </View>
        <Text style={{ color: fg, opacity: 0.75, fontSize: 12.5, ...numericText }}>
          {failed ? 'Áudio indisponível' : `${fmt(playing || current > 0 ? current : duration)}${duration > 0 && (playing || current > 0) ? ` / ${fmt(duration)}` : ''}`}
        </Text>
      </View>
    </View>
  );
}
