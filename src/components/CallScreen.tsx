/**
 * Reunião real da DM (WebRTC) — igual ao site: signaling por polling
 * em POST/GET /api/call/signal com room=dm:<conversationId>.
 *
 * Protocolo (tolerante dos dois lados, site e app):
 *  POST {room, type:'join'|'offer'|'answer'|'ice'|'hangup',
 *        from:<peerId da sessão>, callId, media:'video'|'audio',
 *        sdp?:{type,sdp}, candidate?:{candidate,sdpMid,sdpMLineIndex}}
 *  GET  ?room=dm:<id>[&since=<cursor>]
 *       -> {signals:[...], cursor} (aceita também messages/items/array,
 *          sdp como string, candidate em payload/data, from/senderId)
 *
 * Quem oferece: se já há oferta do outro lado ao abrir, responde.
 * Se os dois abrem juntos, o menor peerId oferece (anti-glare);
 * sem sinal do outro em ~2,5s, oferece (o outro lado pode estar
 * só esperando, como no site). Oferta simultânea que perder o
 * desempate recria o PeerConnection e responde à do vencedor.
 *
 * Requer react-native-webrtc + permissões de câmera/microfone
 * (deps/app.json são do parent). Sem o módulo nativo (Expo Go),
 * getUserMedia falha e a tela mostra o erro em português.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Mic, MicOff, PhoneOff, SwitchCamera, Video, VideoOff } from 'lucide-react-native';
import {
  mediaDevices, MediaStream, RTCIceCandidate, RTCPeerConnection, RTCView,
  type MediaStreamTrack,
} from 'react-native-webrtc';
import { apiFetch } from '@/api/client';
import type { User } from '@/api/types';
import { Avatar, Seals } from '@/components/ui';

export type CallKind = 'video' | 'audio';
type Phase = 'preparing' | 'ringing' | 'connecting' | 'connected' | 'ended' | 'error';

const ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
];
const rand = () => Math.random().toString(36).slice(2, 9);
const fmtElapsed = (s: number) =>
  `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

interface Signal {
  type: string; from?: string; to?: string; callId?: string;
  sdp?: { type: string; sdp: string };
  candidate?: { candidate: string; sdpMid?: string | null; sdpMLineIndex?: number | null };
  id?: string; at?: number;
}

/** Normaliza um sinal cru do servidor (formatos do site/app). */
function parseSignal(raw: any): Signal | null {
  if (!raw || typeof raw !== 'object') return null;
  const body = raw.payload && typeof raw.payload === 'object' ? { ...raw, ...raw.payload }
    : raw.data && typeof raw.data === 'object' ? { ...raw, ...raw.data } : raw;
  const type = String(body.type ?? body.kind ?? body.event ?? '').toLowerCase();
  if (!type) return null;
  let sdp: Signal['sdp'];
  const rawSdp = body.sdp ?? body.description;
  if (rawSdp && typeof rawSdp === 'object' && typeof rawSdp.sdp === 'string')
    sdp = { type: String(rawSdp.type ?? type), sdp: rawSdp.sdp };
  else if (typeof rawSdp === 'string' && rawSdp)
    sdp = { type, sdp: rawSdp };
  let candidate: Signal['candidate'];
  const rawCand = body.candidate ?? body.iceCandidate ?? body.ice;
  if (rawCand && typeof rawCand === 'object' && typeof rawCand.candidate === 'string' && rawCand.candidate)
    candidate = { candidate: rawCand.candidate, sdpMid: rawCand.sdpMid ?? null,
      sdpMLineIndex: rawCand.sdpMLineIndex ?? null };
  else if (typeof rawCand === 'string' && rawCand)
    candidate = { candidate: rawCand };
  const atRaw = body.createdAt ?? body.at ?? body.ts ?? body.timestamp;
  const at = typeof atRaw === 'number' ? atRaw
    : typeof atRaw === 'string' ? Date.parse(atRaw) : NaN;
  return {
    type,
    from: body.from ?? body.senderId ?? body.fromId ?? body.peerId ?? undefined,
    to: body.to ?? body.targetId ?? body.toId ?? undefined,
    callId: body.callId ?? undefined,
    sdp, candidate,
    id: body.id != null ? String(body.id) : body.seq != null ? String(body.seq) : undefined,
    at: Number.isFinite(at) ? at : undefined,
  };
}

export function CallScreen({ visible, conversationId, peer, kind, onClose }: {
  visible: boolean;
  conversationId: string;
  peer?: User | null;
  kind: CallKind;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const [phase, setPhase] = useState<Phase>('preparing');
  const [status, setStatus] = useState('Preparando a reunião…');
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(kind === 'video');
  const [elapsed, setElapsed] = useState(0);

  const room = `dm:${conversationId}`;
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localRef = useRef<MediaStream | null>(null);
  const peerIdRef = useRef('');
  const callIdRef = useRef('');
  const cursorRef = useRef<string | null>(null);
  const seenRef = useRef<Set<string>>(new Set());
  const sentSdpRef = useRef<Set<string>>(new Set());
  const sentIceRef = useRef<Set<string>>(new Set());
  const pendingIceRef = useRef<NonNullable<Signal['candidate']>[]>([]);
  const remoteDescRef = useRef(false);
  const offeredRef = useRef(false);
  const otherPeerRef = useRef<string | null>(null);
  const closedRef = useRef(true);
  const hangupSentRef = useRef(false);
  const pollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const offerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const iceRestartedRef = useRef(false);
  const phaseRef = useRef<Phase>('preparing');
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const setPhaseBoth = useCallback((p: Phase, text?: string) => {
    phaseRef.current = p; setPhase(p);
    if (text) setStatus(text);
  }, []);

  const send = useCallback(async (type: string, extra: Record<string, unknown> = {}) => {
    try {
      await apiFetch('/api/call/signal', {
        method: 'POST',
        body: JSON.stringify({
          room, type: type === 'hangup' ? 'leave' : type,
          to: String((extra as any).to ?? ''),
          payload: { from: peerIdRef.current, callId: callIdRef.current, media: kind, ...extra },
        }),
      });
    } catch { /* signaling é best-effort: o polling/oferta seguinte tenta de novo */ }
  }, [room, kind]);

  /** Encerra tudo localmente (tracks, pc, timers). Idempotente. */
  const cleanup = useCallback(() => {
    if (pollTimerRef.current) { clearTimeout(pollTimerRef.current); pollTimerRef.current = null; }
    if (offerTimerRef.current) { clearTimeout(offerTimerRef.current); offerTimerRef.current = null; }
    if (closeTimerRef.current) { clearTimeout(closeTimerRef.current); closeTimerRef.current = null; }
    try { pcRef.current?.close(); } catch { /* já fechado */ }
    pcRef.current = null;
    localRef.current?.getTracks().forEach(t => { try { t.stop(); } catch { /* ok */ } });
    localRef.current = null;
    setLocalStream(null); setRemoteStream(null);
  }, []);

  const hangup = useCallback((notify = true) => {
    if (closedRef.current) { onCloseRef.current(); return; }
    closedRef.current = true;
    if (notify && !hangupSentRef.current) {
      hangupSentRef.current = true;
      void send('hangup');
    }
    cleanup();
    onCloseRef.current();
  }, [cleanup, send]);

  const flushIce = useCallback(async () => {
    const pc = pcRef.current;
    if (!pc || !remoteDescRef.current) return;
    const queued = pendingIceRef.current.splice(0);
    for (const c of queued) {
      try { await pc.addIceCandidate(new RTCIceCandidate(c)); } catch { /* candidato velho */ }
    }
  }, []);

  const makeOffer = useCallback(async (iceRestart = false) => {
    const pc = pcRef.current;
    if (!pc || closedRef.current) return;
    if (offeredRef.current && !iceRestart) return;
    if (pc.signalingState !== 'stable' && !iceRestart) return;
    offeredRef.current = true;
    try {
      const offer = await pc.createOffer({
        offerToReceiveAudio: true, offerToReceiveVideo: true,
        ...(iceRestart ? { iceRestart: true } : {}),
      });
      await pc.setLocalDescription(offer);
      const local = pc.localDescription;
      if (local?.sdp) sentSdpRef.current.add(local.sdp);
      await send('offer', { sdp: { type: 'offer', sdp: local?.sdp ?? offer.sdp } });
      if (phaseRef.current !== 'connected')
        setPhaseBoth('ringing', `Chamando ${peer?.name ?? 'a outra pessoa'}…`);
    } catch {
      offeredRef.current = false;
      if (!closedRef.current)
        setPhaseBoth('error', 'Não foi possível iniciar a chamada. Toque em desligar e tente de novo.');
    }
  }, [peer?.name, send, setPhaseBoth]);

  /** (Re)cria o PeerConnection com os tracks locais atuais. */
  const createPc = useCallback(() => {
    try { pcRef.current?.close(); } catch { /* ok */ }
    const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
    pcRef.current = pc;
    remoteDescRef.current = false;
    pendingIceRef.current = [];
    const local = localRef.current;
    local?.getTracks().forEach(track => { try { pc.addTrack(track, local); } catch { /* ok */ } });

    pc.onicecandidate = (event: any) => {
      const c = event.candidate;
      if (!c?.candidate || closedRef.current) return;
      sentIceRef.current.add(c.candidate);
      void send('ice', {
        candidate: {
          candidate: c.candidate, sdpMid: c.sdpMid ?? null,
          sdpMLineIndex: c.sdpMLineIndex ?? null,
        },
      });
    };
    pc.ontrack = (event: any) => {
      const stream = event.streams?.[0];
      if (stream) setRemoteStream(stream);
      else if (event.track) {
        // sem stream associado: monta um só com o track recebido
        setRemoteStream(prev => {
          if (prev) { try { prev.addTrack(event.track); return prev; } catch { return prev; } }
          try { return new MediaStream([event.track]); } catch { return prev; }
        });
      }
    };
    pc.onconnectionstatechange = () => {
      if (closedRef.current) return;
      const s = pc.connectionState;
      if (s === 'connected') setPhaseBoth('connected', 'Conectado');
      else if (s === 'connecting' && phaseRef.current !== 'connected')
        setPhaseBoth('connecting', 'Conectando…');
      else if (s === 'disconnected')
        setStatus('Conexão instável, tentando reconectar…');
      else if (s === 'failed') {
        if (!iceRestartedRef.current && offeredRef.current) {
          iceRestartedRef.current = true;
          setStatus('Reconectando…');
          void makeOffer(true);
        } else {
          setPhaseBoth('error', 'A chamada caiu. Toque em desligar e tente de novo.');
        }
      } else if (s === 'closed' && phaseRef.current === 'connected') {
        setPhaseBoth('ended', 'Reunião encerrada.');
      }
    };
    return pc;
  }, [makeOffer, send, setPhaseBoth]);

  const handleSignal = useCallback(async (sig: Signal, startedAt: number) => {
    if (closedRef.current) return;
    if (sig.from && sig.from === peerIdRef.current) return; // eco meu
    if (sig.to && sig.to !== peerIdRef.current) return; // p/ outro peer
    if (sig.id) {
      if (seenRef.current.has(sig.id)) return;
      seenRef.current.add(sig.id);
    }
    // sinal velho de reunião anterior na mesma sala: ignora
    if (sig.at && sig.at < startedAt - 120_000) return;
    if (sig.from) otherPeerRef.current = sig.from;

    switch (sig.type) {
      case 'join': {
        // os dois abriram: menor peerId oferece, o outro espera a oferta
        if (offeredRef.current || remoteDescRef.current) return;
        const mine = peerIdRef.current;
        if (!sig.from || mine < sig.from) void makeOffer();
        else if (offerTimerRef.current) {
          // sou o que responde: se a oferta não vier, ofereço eu
          clearTimeout(offerTimerRef.current);
          offerTimerRef.current = setTimeout(() => {
            if (!remoteDescRef.current && !closedRef.current) void makeOffer();
          }, 6000);
        }
        return;
      }
      case 'offer': {
        if (!sig.sdp?.sdp || sentSdpRef.current.has(sig.sdp.sdp)) return;
        let pc = pcRef.current;
        if (!pc) return;
        if (pc.signalingState === 'have-local-offer') {
          // glare: os dois ofereceram — menor peerId vence
          const mine = peerIdRef.current;
          if (sig.from && mine < sig.from) return; // minha oferta fica
          offeredRef.current = false;
          pc = createPc(); // abandono a minha e respondo à dele
        } else if (pc.signalingState !== 'stable') return;
        try {
          setPhaseBoth('connecting', 'Conectando…');
          await pc.setRemoteDescription({ type: 'offer', sdp: sig.sdp.sdp });
          remoteDescRef.current = true;
          await flushIce();
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          const local = pc.localDescription;
          if (local?.sdp) sentSdpRef.current.add(local.sdp);
          await send('answer', { sdp: { type: 'answer', sdp: local?.sdp ?? answer.sdp } });
        } catch {
          if (!closedRef.current)
            setPhaseBoth('error', 'Não foi possível atender a chamada. Toque em desligar e tente de novo.');
        }
        return;
      }
      case 'answer': {
        const pc = pcRef.current;
        if (!pc || !sig.sdp?.sdp || sentSdpRef.current.has(sig.sdp.sdp)) return;
        if (pc.signalingState !== 'have-local-offer') return;
        try {
          setPhaseBoth('connecting', 'Conectando…');
          await pc.setRemoteDescription({ type: 'answer', sdp: sig.sdp.sdp });
          remoteDescRef.current = true;
          await flushIce();
        } catch { /* answer duplicada/velha */ }
        return;
      }
      case 'ice': {
        if (!sig.candidate?.candidate) return;
        if (sentIceRef.current.has(sig.candidate.candidate)) return;
        if (!remoteDescRef.current) { pendingIceRef.current.push(sig.candidate); return; }
        try { await pcRef.current?.addIceCandidate(new RTCIceCandidate(sig.candidate)); }
        catch { /* candidato velho */ }
        return;
      }
      case 'hangup':
      case 'bye':
      case 'end':
      case 'reject':
      case 'decline': {
        if (phaseRef.current === 'ended') return;
        closedRef.current = true;
        setPhaseBoth('ended',
          phaseRef.current === 'connected' ? 'A outra pessoa saiu da reunião.'
            : 'A outra pessoa encerrou a reunião.');
        cleanup();
        closeTimerRef.current = setTimeout(() => onCloseRef.current(), 1600);
        return;
      }
      default:
        return;
    }
  }, [cleanup, createPc, flushIce, makeOffer, send, setPhaseBoth]);

  // ---- ciclo de vida da chamada ----
  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    const startedAt = Date.now();
    closedRef.current = false;
    hangupSentRef.current = false;
    offeredRef.current = false;
    remoteDescRef.current = false;
    iceRestartedRef.current = false;
    otherPeerRef.current = null;
    cursorRef.current = null;
    seenRef.current = new Set();
    sentSdpRef.current = new Set();
    sentIceRef.current = new Set();
    pendingIceRef.current = [];
    peerIdRef.current = `app-${Date.now().toString(36)}-${rand()}`;
    callIdRef.current = `call-${Date.now().toString(36)}-${rand()}`;
    setElapsed(0); setMicOn(true); setCamOn(kind === 'video');
    setPhaseBoth('preparing', 'Preparando a reunião…');

    const poll = async () => {
      if (cancelled || closedRef.current) return;
      try {
        const since = cursorRef.current
          ? `&after=${encodeURIComponent(cursorRef.current)}` : '';
        const data: any = await apiFetch(
          `/api/call/signal?room=${encodeURIComponent(room)}${since}`);
        const list: any[] = Array.isArray(data) ? data
          : data?.data?.items ?? data?.signals ?? data?.messages ?? data?.items ?? data?.events ?? [];
        const cursor = data?.cursor ?? data?.nextCursor ?? data?.since
          ?? (list.length ? list[list.length - 1]?.id ?? list[list.length - 1]?.seq : null);
        if (cursor != null) cursorRef.current = String(cursor);
        for (const raw of list) {
          const sig = parseSignal(raw);
          if (sig) await handleSignal(sig, startedAt);
          if (cancelled || closedRef.current) return;
        }
      } catch { /* rede: tenta no próximo ciclo */ }
      if (cancelled || closedRef.current) return;
      pollTimerRef.current = setTimeout(poll, phaseRef.current === 'connected' ? 2500 : 1000);
    };

    (async () => {
      let stream: MediaStream;
      try {
        stream = await mediaDevices.getUserMedia({
          audio: true,
          video: kind === 'video'
            ? { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } }
            : false,
        });
      } catch (e: any) {
        // câmera negada/ausente numa reunião de vídeo: cai p/ voz
        if (kind === 'video' && !cancelled) {
          try {
            stream = await mediaDevices.getUserMedia({ audio: true, video: false });
            setCamOn(false);
            setStatus('Sem câmera liberada: entrando só com voz…');
          } catch {
            if (!cancelled) setPhaseBoth('error',
              'Permita o microfone para entrar na reunião (Configurações do aparelho).');
            return;
          }
        } else {
          if (!cancelled) setPhaseBoth('error',
            e?.name === 'NotAllowedError'
              ? 'Permita o microfone para entrar na reunião (Configurações do aparelho).'
              : 'Não foi possível abrir o microfone neste aparelho.');
          return;
        }
      }
      if (cancelled || closedRef.current) {
        stream.getTracks().forEach(t => { try { t.stop(); } catch { /* ok */ } });
        return;
      }
      localRef.current = stream;
      setLocalStream(stream);
      createPc();
      setPhaseBoth('ringing', `Chamando ${peer?.name ?? 'a outra pessoa'}…`);
      await send('join');
      void poll();
      // ninguém sinalizou: ofereço (o outro lado pode só estar esperando)
      offerTimerRef.current = setTimeout(() => {
        if (!cancelled && !closedRef.current && !remoteDescRef.current) void makeOffer();
      }, 2500);
    })();

    return () => {
      cancelled = true;
      if (!closedRef.current && !hangupSentRef.current) {
        hangupSentRef.current = true;
        void send('hangup');
      }
      closedRef.current = true;
      cleanup();
    };
    // peer?.name/send/makeOffer estáveis o bastante p/ uma sessão de chamada
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, conversationId, kind]);

  // cronômetro da chamada conectada
  useEffect(() => {
    if (phase !== 'connected') return;
    const t = setInterval(() => setElapsed(s => s + 1), 1000);
    return () => clearInterval(t);
  }, [phase]);

  const toggleMic = () => {
    const track = localRef.current?.getAudioTracks()[0];
    if (!track) return;
    track.enabled = !track.enabled;
    setMicOn(track.enabled);
  };

  const toggleCam = async () => {
    const existing = localRef.current?.getVideoTracks()[0];
    if (existing) {
      existing.enabled = !existing.enabled;
      setCamOn(existing.enabled);
      return;
    }
    // reunião de voz virando vídeo: abre a câmera e renegocia
    try {
      const cam = await mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } },
      });
      const track: MediaStreamTrack | undefined = cam.getVideoTracks()[0];
      const local = localRef.current;
      if (!track || !local || closedRef.current) {
        cam.getTracks().forEach(t => { try { t.stop(); } catch { /* ok */ } });
        return;
      }
      local.addTrack(track);
      setLocalStream(local);
      setCamOn(true);
      const pc = pcRef.current;
      if (pc) {
        try { pc.addTrack(track, local); } catch { /* ok */ }
        offeredRef.current = false;
        await makeOffer();
      }
    } catch {
      setStatus('Permita a câmera para ligar o vídeo.');
    }
  };

  const switchCamera = () => {
    const track: any = localRef.current?.getVideoTracks()[0];
    try { track?._switchCamera?.(); } catch { /* aparelho sem outra câmera */ }
  };

  if (!visible) return null;

  const remoteHasVideo = !!remoteStream?.getVideoTracks().some(t => t.enabled !== false);
  const localHasVideo = camOn && !!localStream?.getVideoTracks().length;
  const statusText = phase === 'connected' ? `Conectado · ${fmtElapsed(elapsed)}` : status;

  const control = (
    label: string, icon: React.ReactNode, onPress: () => void,
    opts: { active?: boolean; danger?: boolean } = {},
  ) => (
    <View style={{ alignItems: 'center', gap: 6, width: 72 }}>
      <Pressable
        accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
        style={({ pressed }) => ({
          width: 58, height: 58, borderRadius: 999, alignItems: 'center', justifyContent: 'center',
          backgroundColor: opts.danger ? '#F4212E' : opts.active ? '#FFFFFF' : 'rgba(255,255,255,0.16)',
          opacity: pressed ? 0.75 : 1,
        })}>
        {icon}
      </Pressable>
      <Text style={{ color: 'rgba(255,255,255,0.75)', fontSize: 12, fontWeight: '600' }}>{label}</Text>
    </View>
  );

  return (
    <Modal visible transparent={false} animationType="slide" statusBarTranslucent
      onRequestClose={() => hangup()}>
      <View style={{ flex: 1, backgroundColor: '#111214' }}>
        {/* vídeo do outro lado em tela cheia; sem vídeo, avatar + status */}
        {remoteStream && remoteHasVideo ? (
          <RTCView streamURL={remoteStream.toURL()} objectFit="cover" zOrder={0}
            style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
        ) : (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14, paddingHorizontal: 32 }}>
            <Avatar user={peer} size={104} />
            <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
              <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 22 }}>
                {peer?.name ?? 'Reunião'}
              </Text>
              {peer ? <Seals user={peer} size={18} /> : null}
            </View>
            {peer?.username
              ? <Text style={{ color: 'rgba(255,255,255,0.6)', fontSize: 15 }}>@{peer.username}</Text>
              : null}
            <Text style={{ color: 'rgba(255,255,255,0.75)', fontSize: 15, textAlign: 'center', lineHeight: 21 }}>
              {statusText}
            </Text>
          </View>
        )}

        {/* topo: nome + status sobre o vídeo */}
        {remoteStream && remoteHasVideo ? (
          <View style={{
            position: 'absolute', top: insets.top + 12, left: 16, right: 120,
            backgroundColor: 'rgba(17,18,20,0.55)', borderRadius: 999,
            paddingHorizontal: 16, paddingVertical: 9, alignSelf: 'flex-start',
          }}>
            <Text numberOfLines={1} style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 15 }}>
              {peer?.name ?? 'Reunião'}
            </Text>
            <Text numberOfLines={1} style={{ color: 'rgba(255,255,255,0.75)', fontSize: 13 }}>
              {statusText}
            </Text>
          </View>
        ) : null}

        {/* meu vídeo (PiP) */}
        {localStream && localHasVideo ? (
          <View style={{
            position: 'absolute', top: insets.top + 12, right: 16,
            width: 104, height: 148, borderRadius: 18, overflow: 'hidden',
            backgroundColor: '#24272C',
          }}>
            <RTCView streamURL={localStream.toURL()} objectFit="cover" mirror zOrder={1}
              style={{ flex: 1 }} />
            {!micOn ? (
              <View style={{
                position: 'absolute', left: 8, bottom: 8, width: 28, height: 28,
                borderRadius: 999, backgroundColor: 'rgba(17,18,20,0.7)',
                alignItems: 'center', justifyContent: 'center',
              }}>
                <MicOff size={15} color="#FFFFFF" />
              </View>
            ) : null}
          </View>
        ) : null}

        {/* controles */}
        <View style={{
          position: 'absolute', left: 0, right: 0, bottom: insets.bottom + 20,
          flexDirection: 'row', justifyContent: 'center', alignItems: 'flex-start', gap: 8,
          paddingHorizontal: 16,
        }}>
          {control(micOn ? 'Silenciar' : 'Ativar som',
            micOn ? <Mic size={24} color="#FFFFFF" /> : <MicOff size={24} color="#111214" />,
            toggleMic, { active: !micOn })}
          {control(camOn ? 'Desligar câmera' : 'Ligar câmera',
            camOn ? <Video size={24} color="#FFFFFF" /> : <VideoOff size={24} color="#111214" />,
            () => { void toggleCam(); }, { active: !camOn })}
          {localHasVideo
            ? control('Virar câmera', <SwitchCamera size={24} color="#FFFFFF" />, switchCamera)
            : null}
          {control(phase === 'error' || phase === 'ended' ? 'Fechar' : 'Desligar',
            <PhoneOff size={24} color="#FFFFFF" />, () => hangup(), { danger: true })}
        </View>
      </View>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Sala (Space): áudio WebRTC em malha, sem UI.                        */
/* ------------------------------------------------------------------ */

interface SpacePeer {
  pc: RTCPeerConnection;
  remoteDesc: boolean;
  pendingIce: NonNullable<Signal['candidate']>[];
  makingOffer: boolean;
  renegotiate: boolean;
  lastOfferAt: number;
}

/**
 * Áudio da Sala, headless: monta = entra na sala, desmonta = sai.
 * Signaling igual ao da Reunião (POST/GET /api/call/signal), na
 * `room` recebida (ex.: space:<id>), com `to` p/ endereçar cada
 * peer da malha. Quem fala (canSpeak) abre o microfone; quem só
 * ouve entra recvonly, sem pedir permissão de microfone. `muted`
 * só desliga o track local. Os RTCView ocultos são o que faz o
 * áudio remoto tocar. Sem UI: erro de microfone cai p/ só ouvir
 * (e avisa via onError, se o pai quiser mostrar).
 */
export function SpaceAudio({ room, canSpeak, muted, onError }: {
  room: string;
  canSpeak: boolean;
  muted: boolean;
  onError?: (message: string) => void;
}) {
  const [remoteStreams, setRemoteStreams] =
    useState<Record<string, MediaStream>>({});
  const myIdRef = useRef('');
  const peersRef = useRef<Map<string, SpacePeer>>(new Map());
  const localRef = useRef<MediaStream | null>(null);
  const micRef = useRef<MediaStreamTrack | null>(null);
  const cursorRef = useRef<string | null>(null);
  const seenRef = useRef<Set<string>>(new Set());
  const sentSdpRef = useRef<Set<string>>(new Set());
  const sentIceRef = useRef<Set<string>>(new Set());
  const closedRef = useRef(true);
  const sessionRef = useRef(0);
  const micPromiseRef = useRef<Promise<void> | null>(null);
  const propsRef = useRef({ canSpeak, muted });
  propsRef.current = { canSpeak, muted };
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;

  const send = useCallback(async (
    type: string, to?: string, extra: Record<string, unknown> = {},
  ) => {
    try {
      await apiFetch('/api/call/signal', {
        method: 'POST',
        body: JSON.stringify({
          room, type: type === 'hangup' ? 'leave' : type, to: to ?? '',
          payload: { from: myIdRef.current, media: 'audio', ...extra },
        }),
      });
    } catch { /* best-effort: heartbeat/polling seguinte tenta de novo */ }
  }, [room]);

  const removePeer = useCallback((remoteId: string) => {
    const entry = peersRef.current.get(remoteId);
    if (!entry) return;
    peersRef.current.delete(remoteId);
    try { entry.pc.close(); } catch { /* já fechado */ }
    setRemoteStreams(prev => {
      if (!(remoteId in prev)) return prev;
      const next = { ...prev }; delete next[remoteId]; return next;
    });
  }, []);

  const offerTo = useCallback(async (remoteId: string) => {
    const entry = peersRef.current.get(remoteId);
    if (!entry || closedRef.current || entry.makingOffer) return;
    if (entry.pc.signalingState !== 'stable') { entry.renegotiate = true; return; }
    entry.makingOffer = true;
    entry.lastOfferAt = Date.now();
    try {
      const offer = await entry.pc.createOffer({
        offerToReceiveAudio: true, offerToReceiveVideo: false,
      });
      await entry.pc.setLocalDescription(offer);
      const local = entry.pc.localDescription;
      if (local?.sdp) sentSdpRef.current.add(local.sdp);
      await send('offer', remoteId, { sdp: { type: 'offer', sdp: local?.sdp ?? offer.sdp } });
    } catch { /* peer caiu no meio: heartbeat recria */ }
    finally { entry.makingOffer = false; }
  }, [send]);

  const createPeer = useCallback((remoteId: string): SpacePeer => {
    removePeer(remoteId);
    const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
    const entry: SpacePeer = {
      pc, remoteDesc: false, pendingIce: [],
      makingOffer: false, renegotiate: false, lastOfferAt: 0,
    };
    peersRef.current.set(remoteId, entry);
    const mic = micRef.current;
    const local = localRef.current;
    if (mic && local && propsRef.current.canSpeak) {
      try { pc.addTrack(mic, local); } catch { /* ok */ }
    } else {
      // só ouvindo: nenhum microfone aberto, transceiver recvonly
      try { pc.addTransceiver('audio', { direction: 'recvonly' }); } catch { /* ok */ }
    }
    pc.onicecandidate = (event: any) => {
      const c = event.candidate;
      if (!c?.candidate || closedRef.current) return;
      sentIceRef.current.add(c.candidate);
      void send('ice', remoteId, {
        candidate: {
          candidate: c.candidate, sdpMid: c.sdpMid ?? null,
          sdpMLineIndex: c.sdpMLineIndex ?? null,
        },
      });
    };
    pc.ontrack = (event: any) => {
      const stream: MediaStream | undefined = event.streams?.[0]
        ?? (event.track ? new MediaStream([event.track]) : undefined);
      if (stream) setRemoteStreams(prev => ({ ...prev, [remoteId]: stream }));
    };
    pc.onconnectionstatechange = () => {
      if (closedRef.current) return;
      // caiu de vez: fecha este peer; o heartbeat dele recria a ligação
      if (pc.connectionState === 'failed') removePeer(remoteId);
    };
    pc.onsignalingstatechange = () => {
      if (pc.signalingState === 'stable' && entry.renegotiate && !closedRef.current) {
        entry.renegotiate = false;
        void offerTo(remoteId);
      }
    };
    return entry;
  }, [offerTo, removePeer, send]);

  const flushIce = useCallback(async (entry: SpacePeer) => {
    if (!entry.remoteDesc) return;
    for (const c of entry.pendingIce.splice(0)) {
      try { await entry.pc.addIceCandidate(new RTCIceCandidate(c)); }
      catch { /* candidato velho */ }
    }
  }, []);

  const handleSignal = useCallback(async (sig: Signal, startedAt: number) => {
    if (closedRef.current || !sig.from) return;
    if (sig.from === myIdRef.current) return;
    if (sig.to && sig.to !== myIdRef.current) return;
    if (sig.id) {
      if (seenRef.current.has(sig.id)) return;
      seenRef.current.add(sig.id);
    }
    if (sig.at && sig.at < startedAt - 120_000) return;
    const remoteId = sig.from;

    switch (sig.type) {
      case 'join': {
        const existing = peersRef.current.get(remoteId);
        if (!existing) {
          createPeer(remoteId);
          // menor peerId oferece; o outro espera (e recebe no heartbeat)
          if (myIdRef.current < remoteId) void offerTo(remoteId);
        } else if (!existing.remoteDesc && myIdRef.current < remoteId
          && existing.pc.signalingState === 'stable'
          && Date.now() - existing.lastOfferAt > 6000) {
          void offerTo(remoteId); // oferta anterior se perdeu
        }
        return;
      }
      case 'offer': {
        if (!sig.sdp?.sdp || sentSdpRef.current.has(sig.sdp.sdp)) return;
        let entry = peersRef.current.get(remoteId) ?? createPeer(remoteId);
        if (entry.pc.signalingState === 'have-local-offer') {
          if (myIdRef.current < remoteId) return; // minha oferta vence
          entry = createPeer(remoteId); // abandono a minha, respondo à dele
        } else if (entry.pc.signalingState !== 'stable') return;
        try {
          await entry.pc.setRemoteDescription({ type: 'offer', sdp: sig.sdp.sdp });
          entry.remoteDesc = true;
          await flushIce(entry);
          const answer = await entry.pc.createAnswer();
          await entry.pc.setLocalDescription(answer);
          const local = entry.pc.localDescription;
          if (local?.sdp) sentSdpRef.current.add(local.sdp);
          await send('answer', remoteId,
            { sdp: { type: 'answer', sdp: local?.sdp ?? answer.sdp } });
        } catch { removePeer(remoteId); }
        return;
      }
      case 'answer': {
        const entry = peersRef.current.get(remoteId);
        if (!entry || !sig.sdp?.sdp || sentSdpRef.current.has(sig.sdp.sdp)) return;
        if (entry.pc.signalingState !== 'have-local-offer') return;
        try {
          await entry.pc.setRemoteDescription({ type: 'answer', sdp: sig.sdp.sdp });
          entry.remoteDesc = true;
          await flushIce(entry);
        } catch { /* answer duplicada/velha */ }
        return;
      }
      case 'ice': {
        if (!sig.candidate?.candidate) return;
        if (sentIceRef.current.has(sig.candidate.candidate)) return;
        const entry = peersRef.current.get(remoteId) ?? createPeer(remoteId);
        if (!entry.remoteDesc) { entry.pendingIce.push(sig.candidate); return; }
        try { await entry.pc.addIceCandidate(new RTCIceCandidate(sig.candidate)); }
        catch { /* candidato velho */ }
        return;
      }
      case 'leave':
      case 'hangup':
      case 'bye':
        removePeer(remoteId);
        return;
      default:
        return;
    }
  }, [createPeer, flushIce, offerTo, removePeer, send]);

  /** Abre o microfone (só quem pode falar) e liga nos peers. */
  const ensureMic = useCallback(async (session: number) => {
    if (micRef.current || closedRef.current) return;
    if (micPromiseRef.current) return micPromiseRef.current;
    const run = (async () => {
    let stream: MediaStream;
    try {
      stream = await mediaDevices.getUserMedia({ audio: true, video: false });
    } catch {
      onErrorRef.current?.('Permita o microfone para falar na Sala. Você continua ouvindo.');
      return;
    }
    const track = stream.getAudioTracks()[0];
    if (!track || closedRef.current || session !== sessionRef.current
      || !propsRef.current.canSpeak) {
      stream.getTracks().forEach(t => { try { t.stop(); } catch { /* ok */ } });
      return;
    }
    track.enabled = !propsRef.current.muted;
    micRef.current = track;
    localRef.current = stream;
    for (const [remoteId, entry] of peersRef.current) {
      const already = entry.pc.getSenders().some(s => s.track === track);
      if (!already) {
        try { entry.pc.addTrack(track, stream); } catch { /* ok */ }
        void offerTo(remoteId); // renegocia p/ o outro ouvir
      }
    }
    })();
    micPromiseRef.current = run;
    try { await run; } finally {
      if (micPromiseRef.current === run) micPromiseRef.current = null;
    }
  }, [offerTo]);

  /** Perdeu a palavra: fecha o microfone de verdade e renegocia. */
  const dropMic = useCallback(() => {
    const mic = micRef.current;
    if (!mic) return;
    micRef.current = null;
    for (const [remoteId, entry] of peersRef.current) {
      const sender = entry.pc.getSenders().find(s => s.track === mic);
      if (sender) {
        try { entry.pc.removeTrack(sender); } catch { /* ok */ }
        void offerTo(remoteId);
      }
    }
    try { mic.stop(); } catch { /* ok */ }
    localRef.current?.getTracks().forEach(t => { try { t.stop(); } catch { /* ok */ } });
    localRef.current = null;
  }, [offerTo]);

  // entra/sai da sala (room muda = sessão nova)
  useEffect(() => {
    const session = ++sessionRef.current;
    const startedAt = Date.now();
    closedRef.current = false;
    myIdRef.current = `app-${Date.now().toString(36)}-${rand()}`;
    cursorRef.current = null;
    seenRef.current = new Set();
    sentSdpRef.current = new Set();
    sentIceRef.current = new Set();
    let pollTimer: ReturnType<typeof setTimeout> | null = null;
    let heartbeat: ReturnType<typeof setInterval> | null = null;

    const poll = async () => {
      if (closedRef.current || session !== sessionRef.current) return;
      try {
        const since = cursorRef.current
          ? `&after=${encodeURIComponent(cursorRef.current)}` : '';
        const data: any = await apiFetch(
          `/api/call/signal?room=${encodeURIComponent(room)}${since}`);
        const list: any[] = Array.isArray(data) ? data
          : data?.data?.items ?? data?.signals ?? data?.messages ?? data?.items ?? data?.events ?? [];
        const cursor = data?.cursor ?? data?.nextCursor ?? data?.since
          ?? (list.length ? list[list.length - 1]?.id ?? list[list.length - 1]?.seq : null);
        if (cursor != null) cursorRef.current = String(cursor);
        for (const raw of list) {
          const sig = parseSignal(raw);
          if (sig) await handleSignal(sig, startedAt);
          if (closedRef.current || session !== sessionRef.current) return;
        }
      } catch { /* rede: próximo ciclo */ }
      if (closedRef.current || session !== sessionRef.current) return;
      pollTimer = setTimeout(poll, 1200);
    };

    void (async () => {
      if (propsRef.current.canSpeak && !propsRef.current.muted) await ensureMic(session);
      if (closedRef.current || session !== sessionRef.current) return;
      await send('join');
      void poll();
      // presença: quem entrar depois descobre quem já estava
      heartbeat = setInterval(() => { void send('join'); }, 8000);
    })();

    return () => {
      closedRef.current = true;
      if (pollTimer) clearTimeout(pollTimer);
      if (heartbeat) clearInterval(heartbeat);
      void send('leave');
      for (const remoteId of [...peersRef.current.keys()]) removePeer(remoteId);
      dropMic();
      setRemoteStreams({});
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room]);

  // ganhou/perdeu a palavra sem sair da sala
  useEffect(() => {
    if (closedRef.current) return;
    // Microfone só abre ao DESMUTAR: pedir permissão ao entrar
    // fazia o áudio/sala sair. Mudo = só ouve, sem prompt.
    if (canSpeak && !muted) void ensureMic(sessionRef.current);
    else if (!canSpeak) dropMic();
  }, [canSpeak, muted, dropMic, ensureMic]);

  useEffect(() => {
    if (micRef.current) micRef.current.enabled = canSpeak && !muted;
  }, [canSpeak, muted]);

  return (
    <>
      {Object.entries(remoteStreams).map(([remoteId, stream]) => (
        <RTCView key={remoteId} streamURL={stream.toURL()} zOrder={0}
          style={{ position: 'absolute', width: 1, height: 1, opacity: 0 }} />
      ))}
    </>
  );
}
