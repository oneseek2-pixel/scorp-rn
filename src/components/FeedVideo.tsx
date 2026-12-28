import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import { Maximize2, Pause, Play, Volume2, VolumeX } from 'lucide-react-native';
import { playableVideoUri } from '@/api/videoSource';

/**
 * Vídeo no feed igual ao site: miniatura larga com mini play; tocar abre
 * os vídeos curtos em tela cheia (deslizando), no vídeo certo.
 * NENHUM player é criado no feed (player por post derrubava o app):
 * só a prévia do compositor (`inline`) toca aqui dentro, e só após o toque.
 */
export function FeedVideo({ url, poster, postId, inline = false }:
  { url: string; poster?: string; postId?: string; inline?: boolean }) {
  const [started, setStarted] = useState(false);
  const [aspect, setAspect] = useState(16 / 10);
  const [boxW, setBoxW] = useState(0);
  const safeAspect = Number.isFinite(aspect) && aspect > 0 ? aspect : 16 / 10;
  const w = boxW ? Math.min(boxW, 560 * safeAspect) : undefined;
  const hasUrl = typeof url === 'string' && url.length > 0;
  const open = () => {
    if (!hasUrl) return;
    if (inline) { setStarted(true); return; }
    try {
      router.push((postId ? `/shorts?postId=${encodeURIComponent(postId)}` : '/shorts') as any);
    } catch {}
  };
  return (
    <View onLayout={(e) => {
        const width = e?.nativeEvent?.layout?.width;
        if (typeof width === 'number' && Number.isFinite(width) && width > 0) setBoxW(width);
      }}
      style={{ width: '100%', marginTop: 10, alignItems: 'center' }}>
      <View style={{ width: w ?? '100%', aspectRatio: safeAspect, borderRadius: 16, backgroundColor: '#000', overflow: 'hidden' }}>
        {started && inline
          ? <InlinePlayer url={url} onAspect={setAspect} />
          : <>
              {poster
                ? <Image source={{ uri: poster }} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} contentFit="cover" />
                : null}
              <Pressable onPress={open} disabled={!hasUrl} accessibilityLabel="Abrir vídeo em tela cheia"
                style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
                <View style={{ width: 64, height: 64, backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: 999, alignItems: 'center', justifyContent: 'center' }}>
                  <Play size={31} color="#fff" fill="#fff" style={{ marginLeft: 4 }} />
                </View>
              </Pressable>
              <View pointerEvents="none" style={{ position: 'absolute', left: 10, bottom: 10, backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 4 }}>
                <Text style={{ color: '#fff', fontSize: 12, fontWeight: '700' }}>{hasUrl ? 'Vídeo curto' : 'Vídeo indisponível'}</Text>
              </View>
              {!inline
                ? <Pressable onPress={open} hitSlop={8} accessibilityLabel="Vídeo em tela cheia"
                    style={{ position: 'absolute', right: 10, bottom: 10, backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: 999, padding: 8 }}>
                    <Maximize2 size={17} color="#fff" />
                  </Pressable>
                : null}
            </>}
      </View>
    </View>
  );
}

/** Prévia inline (compositor): player só nasce depois do toque. */
function InlinePlayer({ url, onAspect }: { url: string; onAspect: (a: number) => void }) {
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
        // materializado, mostra erro em vez de tentar tocar.
        if (typeof u === 'string' && u && !u.startsWith('data:')) setSrc(u);
        else setFailed(true);
      })
      .catch(() => { if (alive) setFailed(true); });
    return () => { alive = false; };
  }, [url]);
  if (failed || typeof url !== 'string' || !url) {
    return (
      <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', padding: 16 }}>
        <Text style={{ color: '#fff', fontWeight: '700', textAlign: 'center' }}>Vídeo indisponível</Text>
      </View>
    );
  }
  if (!src) {
    return (
      <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color="#fff" size="large" />
      </View>
    );
  }
  return <InlinePlayerReady src={src} onAspect={onAspect} />;
}

function InlinePlayerReady({ src, onAspect }: { src: string; onAspect: (a: number) => void }) {
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const viewRef = useRef<VideoView>(null);
  const player = useVideoPlayer(src, (p) => { try { p.loop = true; p.muted = true; p.play(); } catch {} });
  useEffect(() => {
    const applySize = (w?: number, h?: number) => {
      if (w && h && Number.isFinite(w) && Number.isFinite(h) && w > 0 && h > 0) { try { onAspect(Math.min(2.4, Math.max(0.4, w / h))); } catch {} }
    };
    try { applySize(player.videoTrack?.size?.width, player.videoTrack?.size?.height); } catch {}
    const subs: { remove: () => void }[] = [];
    try {
      subs.push(
        player.addListener('playingChange', ({ isPlaying }) => setPlaying(!!isPlaying)),
        player.addListener('statusChange', ({ status }) => {
          setLoading(status === 'loading');
          setFailed(status === 'error');
        }),
        player.addListener('videoTrackChange', ({ videoTrack }) =>
          applySize(videoTrack?.size?.width, videoTrack?.size?.height)),
      );
    } catch {}
    return () => subs.forEach((sub) => { try { sub?.remove(); } catch {} });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [player]);
  const toggle = () => { try { if (player.playing) player.pause(); else player.play(); } catch {} };
  const toggleMute = () => {
    const next = !muted; setMuted(next);
    // eslint-disable-next-line react-hooks/immutability -- player do expo-video é mutável
    try { player.muted = next; } catch {}
  };
  return (
    <>
      <VideoView ref={viewRef} player={player}
        style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
        contentFit="contain" nativeControls={false} surfaceType="textureView"
        fullscreenOptions={{ enable: true }} />
      <Pressable onPress={toggle} accessibilityLabel={playing ? 'Pausar vídeo' : 'Tocar vídeo'}
        style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
        {loading && !failed ? <ActivityIndicator color="#fff" size="large" /> : null}
        {!playing && !loading && !failed
          ? <View style={{ width: 62, height: 62, backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: 999, alignItems: 'center', justifyContent: 'center' }}>
              <Play size={30} color="#fff" fill="#fff" style={{ marginLeft: 4 }} />
            </View>
          : null}
        {failed
          ? <View style={{ alignItems: 'center', gap: 8, padding: 16 }}>
              <Text style={{ color: '#fff', fontWeight: '700', textAlign: 'center' }}>Não deu para carregar o vídeo</Text>
              <Text style={{ color: 'rgba(255,255,255,0.75)', fontSize: 13 }}>Toque para tentar de novo</Text>
            </View>
          : null}
      </Pressable>
      <View pointerEvents="none" style={{ position: 'absolute', left: 10, bottom: 10, backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 4, flexDirection: 'row', gap: 4, alignItems: 'center' }}>
        {playing ? <Pause size={13} color="#fff" fill="#fff" /> : null}
        <Text style={{ color: '#fff', fontSize: 12, fontWeight: '700' }}>Vídeo</Text>
      </View>
      <View style={{ position: 'absolute', right: 10, bottom: 10, flexDirection: 'row', gap: 8 }}>
        <Pressable onPress={toggleMute} hitSlop={8} accessibilityLabel={muted ? 'Ativar som' : 'Silenciar'}
          style={{ backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: 999, padding: 8 }}>
          {muted ? <VolumeX size={17} color="#fff" /> : <Volume2 size={17} color="#fff" />}
        </Pressable>
        <Pressable onPress={() => {
            try { viewRef.current?.enterFullscreen()?.catch(() => {}); } catch {}
          }} hitSlop={8}
          accessibilityLabel="Vídeo em tela cheia"
          style={{ backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: 999, padding: 8 }}>
          <Maximize2 size={17} color="#fff" />
        </Pressable>
      </View>
    </>
  );
}
