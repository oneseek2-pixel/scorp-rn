import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { Play } from 'lucide-react-native';
import { ScorpVideoPlayer } from './ScorpVideoPlayer';
import { useAppState } from '@/state/AppState';
import { safePush } from '@/state/nav';

/**
 * Vídeo no feed/detalhe/chat/prévia do compositor com o player
 * próprio da Scorp (ScorpVideoPlayer: toque pausa/toca, botão
 * central, progresso fino, tempo, mudo, tela cheia própria — sem
 * controle nativo do celular em nenhuma superfície).
 *
 * No feed (post com `postId`, sem `autoMount`) a prévia toca muda
 * em loop dentro do post (player próprio, sem controles) SÓ quando
 * visível (active, metade na tela igual ao site); fora da tela o
 * player nem monta — não baixa nem decodifica — e fica a miniatura.
 * O toque abre direto a versão de vídeos curtos (/shorts) já nesse vídeo. Se o post não está na
 * lista de curtos (resposta, oculto), cai para tocar ali dentro.
 * No chat nenhum player nasce antes do toque (player por post da
 * lista derrubava o app): a prévia é a miniatura com o botão
 * central e o toque monta o player já tocando ali dentro. No detalhe
 * do post e na prévia do compositor (`autoMount`) o player já nasce
 * montado e pausado, com progresso/tempo/mudo/tela cheia visíveis.
 * Borda quase quadrada, só levemente arredondada. Horizontal nunca
 * estica: caixa na proporção natural + contentFit contain sempre.
 */
export function FeedVideo({ url, poster, postId, autoMount = false, active = true, naturalAspect }:
  { url: string; poster?: string; postId?: string; inline?: boolean; autoMount?: boolean; active?: boolean;
    /** Proporção natural conhecida (media.width/height): a caixa já
     *  nasce no formato certo, horizontal sem esticar nem cortar. */
    naturalAspect?: number }) {
  const { state } = useAppState();
  const [started, setStarted] = useState(autoMount);
  const [aspect, setAspect] = useState(
    naturalAspect && Number.isFinite(naturalAspect) && naturalAspect > 0 ? naturalAspect : 16 / 10);
  const [boxW, setBoxW] = useState(0);
  const safeAspect = Number.isFinite(aspect) && aspect > 0 ? aspect : 16 / 10;
  const w = boxW ? Math.min(boxW, 560 * safeAspect) : undefined;
  const hasUrl = typeof url === 'string' && url.length > 0;
  const opensShorts = !autoMount && !!postId
    && (state.shorts ?? []).some((s) => s?.id === postId);
  const onPress = () => {
    if (!hasUrl) return;
    if (opensShorts) safePush(`/shorts?postId=${encodeURIComponent(postId as string)}`);
    else setStarted(true);
  };
  const isFeedPreview = opensShorts && !autoMount && active;
  return (
    <View onLayout={(e) => {
        const width = e?.nativeEvent?.layout?.width;
        if (typeof width === 'number' && Number.isFinite(width) && width > 0) setBoxW(width);
      }}
      style={{ width: '100%', marginTop: 10, alignItems: 'center' }}>
      <View style={{ width: w ?? '100%', aspectRatio: safeAspect, borderRadius: 6, backgroundColor: '#111214', overflow: 'hidden' }}>
        {(started || isFeedPreview) && hasUrl
          ? <>
              <ScorpVideoPlayer url={url} poster={poster}
                autoPlay={isFeedPreview || !autoMount} startMuted={isFeedPreview}
                preview={isFeedPreview} contentFit="contain"
                onAspect={setAspect} />
              {isFeedPreview
                ? <Pressable onPress={onPress} accessibilityLabel="Abrir vídeo curto"
                    style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
                : null}
            </>
          : <>
              {poster
                ? <Image source={{ uri: poster }} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} contentFit="contain" />
                : null}
              <Pressable onPress={onPress} disabled={!hasUrl}
                accessibilityLabel={opensShorts ? 'Abrir vídeo curto' : 'Tocar vídeo'}
                style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
                {opensShorts ? null
                  : <View style={{ width: 64, height: 64, backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: 999, alignItems: 'center', justifyContent: 'center' }}>
                      <Play size={31} color="#fff" fill="#fff" style={{ marginLeft: 4 }} />
                    </View>}
              </Pressable>
              <View pointerEvents="none" style={{ position: 'absolute', left: 10, bottom: 10, backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 4 }}>
                <Text style={{ color: '#fff', fontSize: 12, fontWeight: '700' }}>{hasUrl ? (safeAspect < 1 ? 'Vídeo curto' : 'Vídeo') : 'Vídeo indisponível'}</Text>
              </View>
            </>}
      </View>
    </View>
  );
}
