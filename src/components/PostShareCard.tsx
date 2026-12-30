import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, Share, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { File, Paths } from 'expo-file-system';
import Svg, { Circle, ClipPath, Defs, G, Image as SvgImage, Path, Rect, Text as SvgText } from 'react-native-svg';
import { ImageDown } from 'lucide-react-native';
import type { Post } from '@/api/types';
import { useTheme } from '@/theme';
import { Avatar, LOGO_PATH, Logo, SEAL_CATALOG, Seals, sealKind } from './ui';

/**
 * Card de salvar/compartilhar (Ítalo 29/12): a marca/selo da Scorp NÃO
 * fica fixa no post (rodapé removido) — ela só aparece aqui, no card
 * que a pessoa salva/compartilha: autor + selo da conta, texto, mídia
 * e rodapé do card com logo + scorpx.pages.dev.
 *
 * Imagem sem lib nova: o mesmo card é desenhado em SVG
 * (react-native-svg, já no app), rasterizado com Svg.toDataURL e
 * gravado no cache com expo-file-system (já no app). Avatar/mídia são
 * baixados e embutidos como data URI; se o download falhar, o card sai
 * sem eles em vez de quebrar. Sem expo-sharing/media-library (lib
 * nativa nova exigiria build novo, travado no limite grátis): o
 * compartilhamento usa o Share do sistema — iOS leva a imagem, no
 * Android o Share só leva texto/link, então a mensagem vai junto.
 */

const W = 720; const PAD = 48;
const SEAL_PATH = 'M12 1.7l2.5 2 3.1-.5 1.1 3 3 1.1-.5 3.1 2 2.5-2 2.5.5 3.1-3 1.1-1.1 3-3.1-.5-2.5 2-2.5-2-3.1.5-1.1-3-3-1.1.5-3.1-2-2.5 2-2.5-.5-3.1 3-1.1 1.1-3 3.1.5z';

/** Quebra o texto em linhas p/ o SVG (sem medir fonte: ~30px, largura útil). */
function wrapText(text: string, maxChars = 40, maxLines = 9): string[] {
  const clean = (text ?? '').replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const lines: string[] = []; let line = '';
  for (const word of clean.split(' ')) {
    const w = word.length > maxChars ? `${word.slice(0, maxChars - 1)}…` : word;
    if (line && line.length + 1 + w.length > maxChars) { lines.push(line); line = w; }
    else line = line ? `${line} ${w}` : w;
    if (lines.length === maxLines) break;
  }
  if (lines.length < maxLines && line) lines.push(line);
  if (lines.length === maxLines && clean.length > lines.join(' ').length)
    lines[maxLines - 1] = `${lines[maxLines - 1].replace(/…?$/, '')}…`;
  return lines;
}

const mimeOf = (url: string) =>
  /\.png(\?|$)/i.test(url) ? 'image/png' : /\.webp(\?|$)/i.test(url) ? 'image/webp' : 'image/jpeg';

/** Baixa a imagem e devolve data URI p/ embutir no SVG; null se falhar. */
async function dataUriOf(url?: string | null): Promise<string | null> {
  if (!url || !/^https?:\/\//i.test(url)) return null;
  try {
    const dest = new File(Paths.cache, `scorp-card-src-${Date.now()}-${Math.round(Math.random() * 1e6)}`);
    const file = await File.downloadFileAsync(url, dest, { idempotent: true });
    const b64 = await file.base64();
    try { file.delete(); } catch {}
    return b64 ? `data:${mimeOf(url)};base64,${b64}` : null;
  } catch { return null; }
}

export function PostShareCard({ post, url, onDone }:
  { post: Post; url: string; onDone?: (msg: string) => void }) {
  const { theme } = useTheme();
  const svgRef = useRef<Svg | null>(null);
  const [busy, setBusy] = useState(false);
  const [avatarUri, setAvatarUri] = useState<string | null>(null);
  const [mediaUri, setMediaUri] = useState<string | null>(null);

  const mediaUrl = (post.media ?? []).find(m => m?.type === 'image' && m.url)?.url
    ?? post.imageUrl ?? post.articleCover ?? null;
  const shownText = post.isArticle || post.articleTitle
    ? [post.articleTitle, post.text].filter(Boolean).join('\n')
    : (post.text ?? '');
  const lines = useMemo(() => wrapText(shownText), [shownText]);
  const kind = sealKind(post.author);
  const name = post.author?.name || post.author?.username || 'Scorp';
  const handle = post.author?.username ? `@${post.author.username}` : '';

  // Pré-carrega avatar/mídia embutidos enquanto a folha está aberta.
  useEffect(() => {
    let alive = true;
    dataUriOf(post.author?.avatarUrl).then(u => { if (alive) setAvatarUri(u); });
    dataUriOf(mediaUrl).then(u => { if (alive) setMediaUri(u); });
    return () => { alive = false; };
  }, [post.author?.avatarUrl, mediaUrl]);

  const textTop = PAD + 72 + 44;
  const mediaH = mediaUri ? 340 : 0;
  const footerY = textTop + lines.length * 42 + (lines.length ? 28 : 0) + mediaH + (mediaH ? 36 : 8);
  const H = footerY + 64;
  // Posição aproximada do selo ao lado do nome no SVG.
  const sealX = PAD + 88 + Math.min(name.length, 24) * 17 + 10;

  const shareCard = async () => {
    if (busy) return; setBusy(true);
    const message = `${shownText.trim() ? `${shownText.trim().slice(0, 240)}\n` : ''}${url}`;
    try {
      const base64 = await new Promise<string | null>(resolve => {
        const svg = svgRef.current;
        if (!svg?.toDataURL) { resolve(null); return; }
        const timer = setTimeout(() => resolve(null), 6000);
        try {
          svg.toDataURL(b64 => { clearTimeout(timer); resolve(b64 || null); },
            { width: W, height: H });
        } catch { clearTimeout(timer); resolve(null); }
      });
      if (!base64) throw new Error('sem imagem');
      const file = new File(Paths.cache, `scorp-post-${post.id}.png`);
      file.create({ overwrite: true });
      await file.write(base64, { encoding: 'base64' });
      await Share.share(Platform.OS === 'ios'
        ? { url: file.uri, message }
        : { message, title: 'Post da Scorp' });
      onDone?.(Platform.OS === 'ios'
        ? 'Card com selo pronto — salve ou envie pelo menu.'
        : 'Link compartilhado. O card com selo ficou gerado no app.');
    } catch {
      // Reserva honesta: texto/link, nunca fingir que a imagem foi.
      try { await Share.share({ message }); } catch {}
      onDone?.('Não deu para gerar a imagem do card; compartilhei texto e link.');
    } finally { setBusy(false); }
  };

  return <View style={{ gap: 12, marginBottom: 8 }}>
    {/* Card visual da folha: é aqui (salvar/compartilhar) que a marca mora. */}
    <View style={{ backgroundColor: theme.bg, borderRadius: 20, padding: 18, gap: 10,
      borderWidth: 1, borderColor: theme.border }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Avatar user={post.author ?? null} size={40} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Text numberOfLines={1} style={{ color: theme.text, fontWeight: '800', fontSize: 15.5, flexShrink: 1 }}>{name}</Text>
            {post.author ? <Seals user={post.author} /> : null}
          </View>
          {handle ? <Text numberOfLines={1} style={{ color: theme.muted, fontSize: 13.5 }}>{handle}</Text> : null}
        </View>
        <Logo size={22} />
      </View>
      {shownText.trim() ? <Text numberOfLines={5}
        style={{ color: theme.text, fontSize: 15, lineHeight: 21 }}>{shownText.trim()}</Text> : null}
      {mediaUrl ? <Image source={{ uri: mediaUrl }} contentFit="cover"
        style={{ width: '100%', height: 170, borderRadius: 14, backgroundColor: theme.surface }} /> : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: 2 }}>
        <Logo size={14} />
        <Text style={{ color: theme.muted, fontSize: 12.5, fontWeight: '700', letterSpacing: 0.2 }}>
          Scorp · scorpx.pages.dev</Text>
      </View>
    </View>
    <Pressable onPress={shareCard} disabled={busy} accessibilityRole="button"
      accessibilityLabel="Salvar ou compartilhar card com selo"
      style={({ pressed }) => ({ backgroundColor: theme.publish, borderRadius: 999, minHeight: 48,
        flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
        opacity: pressed || busy ? 0.7 : 1 })}>
      {busy ? <ActivityIndicator color={theme.publishText} />
        : <ImageDown size={18} color={theme.publishText} />}
      <Text style={{ color: theme.publishText, fontWeight: '700', fontSize: 15 }}>
        {busy ? 'Gerando card…' : 'Salvar / compartilhar card com selo'}</Text>
    </Pressable>

    {/* SVG do card fora da tela, só p/ rasterizar o PNG. */}
    <View pointerEvents="none" style={{ position: 'absolute', left: -2000, top: 0, opacity: 0 }}>
      <Svg ref={svgRef} width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
        <Defs>
          <ClipPath id="avatarClip"><Circle cx={PAD + 36} cy={PAD + 36} r={36} /></ClipPath>
          <ClipPath id="mediaClip">
            <Rect x={PAD} y={textTop + lines.length * 42 + (lines.length ? 28 : 0)}
              width={W - PAD * 2} height={mediaH} rx={24} />
          </ClipPath>
        </Defs>
        <Rect x={0} y={0} width={W} height={H} rx={36} fill={theme.bg} />
        {avatarUri
          ? <SvgImage href={avatarUri} x={PAD} y={PAD} width={72} height={72}
              preserveAspectRatio="xMidYMid slice" clipPath="url(#avatarClip)" />
          : <>
              <Circle cx={PAD + 36} cy={PAD + 36} r={36} fill={theme.surfaceMuted} />
              <SvgText x={PAD + 36} y={PAD + 48} fontSize={32} fontWeight="700"
                fill={theme.text} textAnchor="middle">{name.trim().charAt(0).toUpperCase() || 'S'}</SvgText>
            </>}
        <SvgText x={PAD + 88} y={PAD + 34} fontSize={30} fontWeight="800" fill={theme.text}>
          {name.length > 24 ? `${name.slice(0, 23)}…` : name}</SvgText>
        {kind ? <G transform={`translate(${sealX} ${PAD + 8}) scale(1.25)`}>
          <Path fill={SEAL_CATALOG[kind].color} stroke={SEAL_CATALOG[kind].outline}
            strokeWidth={SEAL_CATALOG[kind].outline ? 1.1 : 0} d={SEAL_PATH} />
          <Path fill="none" stroke={SEAL_CATALOG[kind].check} strokeWidth={2.4}
            strokeLinecap="round" strokeLinejoin="round" d="m8.6 12.4 2.3 2.3 4.5-4.9" />
        </G> : null}
        {handle ? <SvgText x={PAD + 88} y={PAD + 66} fontSize={25} fill={theme.muted}>{handle}</SvgText> : null}
        <G transform={`translate(${W - PAD - 44} ${PAD}) scale(${44 / 512})`}>
          <G transform="translate(25 24) scale(0.96)"><Path fill={theme.logo} d={LOGO_PATH} /></G>
        </G>
        {lines.map((line, i) => (
          <SvgText key={i} x={PAD} y={textTop + i * 42} fontSize={30} fill={theme.text}>{line}</SvgText>
        ))}
        {mediaUri ? <SvgImage href={mediaUri} x={PAD}
          y={textTop + lines.length * 42 + (lines.length ? 28 : 0)}
          width={W - PAD * 2} height={mediaH}
          preserveAspectRatio="xMidYMid slice" clipPath="url(#mediaClip)" /> : null}
        <G transform={`translate(${PAD} ${footerY}) scale(${30 / 512})`}>
          <G transform="translate(25 24) scale(0.96)"><Path fill={theme.logo} d={LOGO_PATH} /></G>
        </G>
        <SvgText x={PAD + 42} y={footerY + 23} fontSize={24} fontWeight="700" fill={theme.muted}>
          Scorp · scorpx.pages.dev</SvgText>
      </Svg>
    </View>
  </View>;
}
