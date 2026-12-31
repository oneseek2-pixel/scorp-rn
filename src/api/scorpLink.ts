/**
 * Link de vídeo da própria Scorp colado num post/resposta:
 * https://scorpx.pages.dev/#/curtos/<id> ou #/post/<id>
 * (domínio antigo scorp-teste.pages.dev também vale).
 * Ao publicar, o servidor anexa media + originalPostId +
 * originalAuthorId; aqui só detectamos p/ prévia e p/ esconder
 * a URL crua quando o original já está na tela.
 */
export interface ScorpVideoLink { id: string; kind: 'curtos' | 'post'; url: string; }

const RE = /(?:https?:\/\/)?(?:scorpx\.pages\.dev|scorp-teste\.pages\.dev)(?:\/#\/(curtos|post)|\/(p))\/([A-Za-z0-9_-]+)/i;

export function parseScorpVideoLink(text?: string | null): ScorpVideoLink | null {
  if (!text) return null;
  const m = text.match(RE);
  if (!m) return null;
  return { kind: (m[1]??'post').toLowerCase() as 'curtos' | 'post', id: m[3], url: m[0] };
}

/** Texto sem a URL crua do vídeo da Scorp (o chip/vídeo mostra o original). */
export function stripScorpVideoLink(text?: string | null): string {
  if (!text) return '';
  return text.replace(new RegExp(RE.source, 'gi'), '').replace(/\n{3,}/g, '\n\n').trim();
}

/** Link de Space colado em post/comentário/DM: vira card do Space. */
export interface ScorpSpaceLink { id: string; url: string; }
const SPACE_RE = /(?:https?:\/\/)?(?:scorpx\.pages\.dev|scorp-teste\.pages\.dev)\/#\/(?:space|spaces)\/([A-Za-z0-9_-]+)/i;
export function parseScorpSpaceLink(text?: string | null): ScorpSpaceLink | null {
  if (!text) return null;
  const m = text.match(SPACE_RE);
  return m ? { id: m[1], url: m[0] } : null;
}
export function stripScorpSpaceLink(text?: string | null): string {
  if (!text) return '';
  return text.replace(new RegExp(SPACE_RE.source, 'gi'), '').replace(/\n{3,}/g, '\n\n').trim();
}
export const spaceShareUrl = (id: string) => `https://scorpx.pages.dev/#/space/${id}`;
