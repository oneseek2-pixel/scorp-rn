import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { useVideoPlayer, VideoView } from 'expo-video';
import { ChevronRight, Maximize2, Minimize2, MoreHorizontal, Pause, Play, Repeat, Volume2, VolumeX } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { playableVideoUri } from '@/api/videoSource';

/**
 * Player de vídeo próprio da Scorp (código-fonte, jeito do vídeo de
 * referência): toque no vídeo pausa/toca, botão central quando
 * pausado, progresso fino tocável (seek), tempo atual/total, mudo e
 * tela cheia PRÓPRIA (modal da Scorp com estes mesmos controles).
 *
 * NENHUM controle nativo do celular: `nativeControls={false}`,
 * `showsTimecodes={false}`, `controllerAutoShow={false}` e o
 * fullscreen nativo fica desligado (`fullscreenOptions.enable=false`
 * e nada de `enterFullscreen`) — no expo-video o fullscreen nativo
 * sempre traz os controles do sistema, que era a queixa do Ítalo na
 * pré-visualização. A tela cheia aqui é um Modal nosso com o mesmo
 * player (mesma instância: não reinicia nem perde o tempo).
 *
 * Usado em feed/detalhe (via FeedVideo), curtos, chat e prévia do
 * compositor. Só um vídeo toca por vez no app inteiro: ao dar play,
 * os outros pausam.
 */

const pauseOthers = new Set<() => void>();

function fmtTime(sec: number): string {
  const s = typeof sec === 'number' && Number.isFinite(sec) && sec > 0 ? Math.floor(sec) : 0;
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

export type ScorpVideoPlayerProps = {
  url: string;
  poster?: string;
  /** Toca sozinho ao montar/ficar ativo (curtos, toque no feed). */
  autoPlay?: boolean;
  startMuted?: boolean;
  loop?: boolean;
  contentFit?: 'contain' | 'cover';
  /** Curto fora da tela pausa; voltando, retoma se autoPlay. */
  active?: boolean;
  /** Folga embaixo dos controles (fileira de ações dos curtos). */
  controlsBottom?: number;
  onAspect?: (aspect: number) => void;
  /** Dois toques (curtos: coração + curtir). Com isto, o toque único
   *  espera ~280ms para não pausar no meio do toque duplo. */
  onDoubleTap?: (x: number, y: number) => void;
  /** Prévia muda do feed: sem controles/botão central (toque é do pai). */
  preview?: boolean;
  /** Tempo assistido acumulado (s) + duração, p/ o algoritmo. */
  onWatch?: (seconds: number, duration: number) => void;
  /** Curtos igual ao print (02/01): barra PRETA sólida embaixo —
   * play, -tempo, 1x, volume, expandir, repetir; progresso fino
   * colado acima da barra. Sem pílulas translúcidas nos controles. */
  shortsBar?: boolean;
};

export function ScorpVideoPlayer(props: ScorpVideoPlayerProps) {
  const { url } = props;
  const [src, setSrc] = useState<string | null>(
    typeof url === 'string' && url && !url.startsWith('data:') ? url : null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    if (typeof url !== 'string' || !url) return;
    playableVideoUri(url)
      .then((u) => {
        if (!alive) return;
        // data: cru no player nativo pode derrubar o app: sem arquivo
        // materializado, mostra indisponível em vez de tentar tocar.
        if (typeof u === 'string' && u && !u.startsWith('data:')) setSrc(u);
        else setFailed(true);
      })
      .catch(() => { if (alive) setFailed(true); });
    return () => { alive = false; };
  }, [url]);
  if (failed || typeof url !== 'string' || !url) {
    return (
      <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
        alignItems: 'center', justifyContent: 'center', padding: 16, backgroundColor: '#111214' }}>
        <Text style={{ color: '#fff', fontWeight: '700', textAlign: 'center' }}>Vídeo indisponível</Text>
      </View>
    );
  }
  if (!src) {
    return (
      <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
        alignItems: 'center', justifyContent: 'center', backgroundColor: '#111214' }}>
        {props.poster
          ? <Image source={{ uri: props.poster }} contentFit={props.contentFit ?? 'contain'}
              style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
          : null}
        <ActivityIndicator color="#fff" size="large" />
      </View>
    );
  }
  return <ScorpVideoPlayerReady {...props} src={src} />;
}

function ScorpVideoPlayerReady({
  src, poster, autoPlay = false, startMuted = false, loop = true,
  contentFit = 'contain', active = true, controlsBottom = 0, onAspect, onDoubleTap, preview = false, onWatch, shortsBar = false,
}: ScorpVideoPlayerProps & { src: string }) {
  const insets = useSafeAreaInsets();
  const [playing, setPlaying] = useState(autoPlay && active);
  const [muted, setMuted] = useState(startMuted);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(0);
  const watchRef = useRef<{ sec: number; last: number | null }>({ sec: 0, last: null });
  const onWatchRef = useRef(onWatch); onWatchRef.current = onWatch;
  const [fullscreen, setFullscreen] = useState(false);
  const [rate, setRate] = useState(1);
  const [repeat, setRepeat] = useState(loop);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [barW, setBarW] = useState(0);
  const lastTap = useRef(0);
  const tapTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const player = useVideoPlayer(src, (p) => {
    try {
      p.loop = loop;
      p.muted = startMuted;
      p.timeUpdateEventInterval = 0.25;
      if (autoPlay && active) {
        pauseOthers.forEach((fn) => { try { fn(); } catch {} });
        p.play();
      }
    } catch {}
  });

  // Só um vídeo tocando por vez no app inteiro.
  useEffect(() => {
    const pauseMe = () => { try { player.pause(); } catch {} };
    pauseOthers.add(pauseMe);
    return () => { pauseOthers.delete(pauseMe); };
  }, [player]);

  useEffect(() => {
    const applySize = (w?: number, h?: number) => {
      if (w && h && Number.isFinite(w) && Number.isFinite(h) && w > 0 && h > 0) {
        try { onAspect?.(Math.min(3.6, Math.max(0.35, w / h))); } catch {}
      }
    };
    try {
      applySize(player.videoTrack?.size?.width, player.videoTrack?.size?.height);
    } catch {}
    const subs: { remove: () => void }[] = [];
    try {
      subs.push(
        player.addListener('playingChange', ({ isPlaying }) => setPlaying(!!isPlaying)),
        player.addListener('statusChange', ({ status }) => {
          setLoading(status === 'loading');
          setFailed(status === 'error');
          try { if (player.duration > 0) setDuration(player.duration); } catch {}
        }),
        player.addListener('sourceLoad', ({ duration: d }) => {
          if (typeof d === 'number' && d > 0) setDuration(d);
        }),
        player.addListener('timeUpdate', ({ currentTime }) => {
          if (typeof currentTime === 'number' && Number.isFinite(currentTime)) {
            setCurrent(currentTime);
            // tempo assistido de verdade (seek nao conta)
            const last = watchRef.current.last;
            if (last !== null) {
              const d = currentTime - last;
              if (d > 0 && d < 2) watchRef.current.sec += d;
            }
            watchRef.current.last = currentTime;
            if (watchRef.current.sec >= 6)
              onWatchRef.current?.(watchRef.current.sec, player.duration || 0);
          }
          try { if (player.duration > 0) setDuration(player.duration); } catch {}
        }),
        player.addListener('mutedChange', ({ muted: m }) => setMuted(!!m)),
        player.addListener('videoTrackChange', ({ videoTrack }) =>
          applySize(videoTrack?.size?.width, videoTrack?.size?.height)),
      );
    } catch {}
    return () => {
      subs.forEach((sub) => { try { sub?.remove(); } catch {} });
      if (watchRef.current.sec > 0)
        onWatchRef.current?.(watchRef.current.sec, player.duration || 0);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [player]);

  // Curto que sai da tela pausa; o que entra toca (se autoPlay).
  const firstActive = useRef(true);
  useEffect(() => {
    if (firstActive.current) { firstActive.current = false; return; }
    try {
      if (!active) player.pause();
      else if (autoPlay) { pauseOthers.forEach((fn) => { try { fn(); } catch {} }); player.play(); }
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  useEffect(() => () => { if (tapTimer.current) clearTimeout(tapTimer.current); }, []);

  const play = () => {
    try {
      pauseOthers.forEach((fn) => { try { fn(); } catch {} });
      player.play();
    } catch {}
  };
  const toggle = () => {
    try { if (player.playing) player.pause(); else play(); } catch {}
  };
  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    // eslint-disable-next-line react-hooks/immutability -- player do expo-video é mutável
    try { player.muted = next; } catch {}
  };
  const seekTo = (ratio: number) => {
    try {
      const d = player.duration > 0 ? player.duration : duration;
      if (!(d > 0)) return;
      const t = Math.min(d, Math.max(0, ratio * d));
      // eslint-disable-next-line react-hooks/immutability -- seek do expo-video é setar currentTime
      player.currentTime = t;
      setCurrent(t);
    } catch {}
  };

  const onTapSurface = (e: any) => {
    if (preview) return;
    if (failed) { try { player.replay(); } catch {} return; }
    if (!onDoubleTap) { toggle(); return; }
    const now = Date.now();
    const x = typeof e?.nativeEvent?.locationX === 'number' ? e.nativeEvent.locationX : 0;
    const y = typeof e?.nativeEvent?.locationY === 'number' ? e.nativeEvent.locationY : 0;
    if (now - lastTap.current < 300) {
      lastTap.current = 0;
      if (tapTimer.current) { clearTimeout(tapTimer.current); tapTimer.current = null; }
      try { onDoubleTap(x, y); } catch {}
      return;
    }
    lastTap.current = now;
    if (tapTimer.current) clearTimeout(tapTimer.current);
    tapTimer.current = setTimeout(() => { tapTimer.current = null; toggle(); }, 300);
  };

  const ratio = duration > 0 ? Math.min(1, Math.max(0, current / duration)) : 0;
  const RATES = [1, 1.25, 1.5, 2, 0.5];
  const cycleRate = () => {
    const next = RATES[(RATES.indexOf(rate) + 1) % RATES.length];
    setRate(next);
    // eslint-disable-next-line react-hooks/immutability -- player do expo-video é mutável
    try { player.playbackRate = next; } catch {}
  };
  const toggleRepeat = () => {
    const next = !repeat; setRepeat(next);
    // eslint-disable-next-line react-hooks/immutability -- player do expo-video é mutável
    try { player.loop = next; } catch {}
  };
  const toggleRow = (label: string, on: boolean, onPress: () => void) => (
    <Pressable onPress={onPress} accessibilityRole="switch" accessibilityLabel={label}
      accessibilityState={{ checked: on }}
      style={{ height: 40, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12 }}>
      <Text style={{ flex: 1, color: '#E7E9EA', fontSize: 14 }}>{label}</Text>
      <View style={{ width: 44, height: 26, borderRadius: 999, padding: 2,
        backgroundColor: on ? '#FFFFFF' : '#3A3F44',
        alignItems: on ? 'flex-end' : 'flex-start', justifyContent: 'center' }}>
        <View style={{ width: 22, height: 22, borderRadius: 999,
          backgroundColor: on ? '#000000' : '#E7E9EA' }} />
      </View>
    </Pressable>);

  const surface = (inFullscreen: boolean) => (
    <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: '#111214' }}>
      {poster && !inFullscreen
        ? <Image source={{ uri: poster }} contentFit={contentFit}
            style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
        : null}
      <VideoView player={player}
        style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
        contentFit={inFullscreen ? 'contain' : contentFit}
        nativeControls={false} showsTimecodes={false} controllerAutoShow={false}
        fullscreenOptions={{ enable: false }} surfaceType="textureView" />
      {/* Toque no vídeo: pausa/toca (dois toques nos curtos = curtir) */}
      <Pressable onPress={onTapSurface}
        accessibilityLabel={playing ? 'Pausar vídeo' : 'Tocar vídeo'}
        style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
          alignItems: 'center', justifyContent: 'center' }}>
        {loading && !failed && !preview ? <ActivityIndicator color="#fff" size="large" /> : null}
        {!playing && !loading && !failed && !preview
          ? <View style={{ width: 64, height: 64, backgroundColor: 'rgba(0,0,0,0.55)',
              borderRadius: 999, alignItems: 'center', justifyContent: 'center' }}>
              <Play size={31} color="#fff" fill="#fff" style={{ marginLeft: 4 }} />
            </View>
          : null}
        {failed
          ? <View style={{ alignItems: 'center', gap: 8, padding: 16 }}>
              <Text style={{ color: '#fff', fontWeight: '700', textAlign: 'center' }}>
                Não deu para carregar o vídeo
              </Text>
              <Text style={{ color: 'rgba(255,255,255,0.75)', fontSize: 13 }}>Toque para tentar de novo</Text>
            </View>
          : null}
      </Pressable>
      {inFullscreen
        ? <Pressable onPress={() => setFullscreen(false)} hitSlop={10}
            accessibilityLabel="Sair da tela cheia"
            style={{ position: 'absolute', top: insets.top + 10, right: 16,
              backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: 999, padding: 8 }}>
            <Minimize2 size={20} color="#fff" />
          </Pressable>
        : null}
      {/* Controles próprios: progresso fino tocável + tempo/mudo/tela cheia (fora na prévia do feed) */}
      {!preview ? <>
      <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0,
        bottom: inFullscreen ? insets.bottom : shortsBar ? 0 : controlsBottom,
        ...(shortsBar && !inFullscreen
          ? { backgroundColor: '#000000', paddingBottom: Math.max(insets.bottom, 8) }
          : null) }}>
        <Pressable
          accessibilityLabel="Progresso do vídeo"
          onLayout={(e) => {
            const w = e?.nativeEvent?.layout?.width;
            if (typeof w === 'number' && w > 0) setBarW(w);
          }}
          onPressIn={(e) => {
            const x = e?.nativeEvent?.locationX;
            if (barW > 0 && typeof x === 'number') seekTo(x / barW);
          }}
           style={{ height: shortsBar && !inFullscreen ? 16 : 18,
            justifyContent: shortsBar && !inFullscreen ? 'flex-start' : 'center',
            paddingHorizontal: shortsBar && !inFullscreen ? 0 : 12 }}>
          {/* Curtos: linha de progresso COLADA no topo da barra preta,
              de ponta a ponta, alinhada com ela (sem respiro). */}
          <View style={{ height: 3, borderRadius: shortsBar ? 0 : 999, backgroundColor: 'rgba(255,255,255,0.3)' }}>
            <View style={{ width: `${Math.round(ratio * 100)}%`, height: 3,
              borderRadius: shortsBar ? 0 : 999, backgroundColor: '#fff' }} />
          </View>
          {shortsBar && !inFullscreen ? null
          : <View pointerEvents="none" style={{ position: 'absolute',
            left: 12 + Math.max(0, (barW - 24) * ratio) - 5, width: 10, height: 10,
            borderRadius: 999, backgroundColor: '#fff' }} />}
        </Pressable>
        <View pointerEvents="box-none" style={{ flexDirection: 'row', alignItems: 'center',
          gap: shortsBar && !inFullscreen ? 20 : 6,
          paddingHorizontal: shortsBar && !inFullscreen ? 16 : 8,
          paddingTop: shortsBar && !inFullscreen ? 2 : 0,
          paddingBottom: shortsBar && !inFullscreen ? 6 : 6 }}>
          <Pressable onPress={toggle} hitSlop={8}
            accessibilityLabel={playing ? 'Pausar vídeo' : 'Tocar vídeo'}
            style={shortsBar && !inFullscreen
              ? { padding: 4 }
              : { backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: 999, padding: 7 }}>
            {playing
              ? <Pause size={shortsBar && !inFullscreen ? 22 : 16} color="#fff" fill="#fff" />
              : <Play size={shortsBar && !inFullscreen ? 22 : 16} color="#fff" fill="#fff" style={{ marginLeft: 2 }} />}
          </Pressable>
          <Text style={{ color: '#fff', fontSize: 12, fontWeight: '700',
            fontVariant: ['tabular-nums'],
            textShadowColor: 'rgba(0,0,0,0.65)', textShadowOffset: { width: 0, height: 1 },
            textShadowRadius: 3 }}>
            -{fmtTime(Math.max(0, duration - current))}
          </Text>
          <View style={{ flex: 1 }} />
          <Pressable onPress={cycleRate} hitSlop={8}
            accessibilityLabel={`Velocidade ${rate}x. Toque para mudar`}
            style={shortsBar && !inFullscreen
              ? { paddingHorizontal: 4, height: 30, alignItems: 'center', justifyContent: 'center' }
              : { backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: 999,
                  paddingHorizontal: 8, height: 30, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: '#fff', fontSize: 12, fontWeight: '700' }}>
              {String(rate).replace('.', ',')}x</Text>
          </Pressable>
          <Pressable onPress={toggleMute} hitSlop={8}
            accessibilityLabel={muted ? 'Ativar som' : 'Silenciar'}
            style={shortsBar && !inFullscreen
              ? { padding: 4 }
              : { backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: 999, padding: 7 }}>
            {muted ? <VolumeX size={shortsBar && !inFullscreen ? 21 : 16} color="#fff" /> : <Volume2 size={shortsBar && !inFullscreen ? 21 : 16} color="#fff" />}
          </Pressable>
          {shortsBar && !inFullscreen
          ? <Pressable onPress={toggleRepeat} hitSlop={8}
              accessibilityLabel={repeat ? 'Repetição ligada. Toque para desligar' : 'Repetir vídeo'}
              accessibilityState={{ selected: repeat }}
              style={{ padding: 4 }}>
              <Repeat size={20} color={repeat ? '#fff' : 'rgba(255,255,255,0.45)'} />
            </Pressable>
          : <Pressable onPress={() => setSettingsOpen(!settingsOpen)} hitSlop={8}
            accessibilityLabel="Configurações do vídeo"
            accessibilityState={{ expanded: settingsOpen }}
            style={shortsBar && !inFullscreen
              ? { padding: 4 }
              : { backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: 999, padding: 7 }}>
            <MoreHorizontal size={16} color="#fff" />
          </Pressable>}
          <Pressable onPress={() => setFullscreen(!inFullscreen)} hitSlop={8}
            accessibilityLabel={inFullscreen ? 'Sair da tela cheia' : 'Vídeo em tela cheia'}
            style={shortsBar && !inFullscreen
              ? { padding: 4 }
              : { backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: 999, padding: 7 }}>
            {inFullscreen
              ? <Minimize2 size={16} color="#fff" />
              : <Maximize2 size={shortsBar ? 20 : 16} color="#fff" />}
          </Pressable>
        </View>
      </View></> : null}
      {settingsOpen && !preview ? <View style={{ position: 'absolute', right: 8,
          bottom: (inFullscreen ? insets.bottom : controlsBottom) + 64,
          width: '92%', maxWidth: 340, backgroundColor: '#1E2024', borderRadius: 24,
          borderWidth: 0, elevation: 0, shadowOpacity: 0, paddingVertical: 8 }}>
        <Pressable onPress={cycleRate} accessibilityRole="button"
          accessibilityLabel={`Velocidade de reprodução ${rate}x`}
          style={{ height: 40, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12 }}>
          <Text style={{ flex: 1, color: '#E7E9EA', fontSize: 14 }}>Velocidade</Text>
          <Text style={{ color: '#71767B', fontSize: 14 }}>
            {String(rate).replace('.', ',')}x</Text>
          <ChevronRight size={16} color="#71767B" />
        </Pressable>
        {toggleRow('Repetir vídeo', repeat, toggleRepeat)}
        {toggleRow('Som ligado', !muted, toggleMute)}
      </View> : null}
    </View>
  );

  return (
    <>
      {fullscreen
        ? <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: '#111214' }}>
            {poster
              ? <Image source={{ uri: poster }} contentFit="contain"
                  style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
              : null}
          </View>
        : surface(false)}
      <Modal visible={fullscreen} transparent={false} animationType="fade"
        onRequestClose={() => setFullscreen(false)} statusBarTranslucent>
        <View style={{ flex: 1, backgroundColor: '#111214' }}>
          {fullscreen ? surface(true) : null}
        </View>
      </Modal>
    </>
  );
}
