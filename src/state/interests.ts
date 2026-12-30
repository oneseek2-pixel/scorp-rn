import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Post } from '@/api/types';

/**
 * Algoritmo de interesses LOCAL (espelho do site): aprende das
 * interações neste aparelho — curtir/repostar/salvar/abrir somam,
 * "não tenho interesse"/não gostei subtraem — por categoria do post
 * e palavras-chave do texto (hashtags valem mais). Nada sai do
 * aparelho. O feed usa isto para ordenar os conteúdos de categoria
 * e intercalar no máximo 1 de categoria a cada 3 posts reais.
 */
export interface Interests {
  categories: Record<string, number>;
  keywords: Record<string, number>;
}

const KEY = 'scorp.interests.v1';
const STOP = new Set(('a o e de do da dos das em no na nos nas um uma uns umas que com por para pra ' +
  'se ao aos as os é ser foi são como mais muito já eu você ele ela isso esse essa este esta ' +
  'meu minha seu sua sobre entre depois antes também só não sim quando onde quem qual ' +
  'the and for with this that from').split(' '));

export const emptyInterests = (): Interests => ({ categories: {}, keywords: {} });

/** Normaliza p/ comparar categoria/palavra: minúsculo, sem acento. */
export const normKey = (v?: string | null) =>
  (v ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();

export function keywordsOf(text?: string | null): string[] {
  const out: string[] = [];
  for (const raw of (text ?? '').split(/[^\p{L}0-9#]+/u)) {
    const tag = raw.startsWith('#');
    const w = normKey(raw.replace(/^#/, ''));
    if (w.length < 3 || STOP.has(w) || /^\d+$/.test(w)) continue;
    out.push(tag ? `#${w}` : w);
    if (out.length >= 24) break;
  }
  return [...new Set(out)];
}

let cache: Interests | null = null;
let loading: Promise<Interests> | null = null;

export function loadInterests(): Promise<Interests> {
  if (cache) return Promise.resolve(cache);
  if (!loading) {
    loading = AsyncStorage.getItem(KEY)
      .then((v) => {
        try {
          const j = v ? JSON.parse(v) : null;
          cache = {
            categories: j?.categories && typeof j.categories === 'object' ? j.categories : {},
            keywords: j?.keywords && typeof j.keywords === 'object' ? j.keywords : {},
          };
        } catch { cache = emptyInterests(); }
        return cache;
      })
      .catch(() => { cache = emptyInterests(); return cache; });
  }
  return loading;
}

const prune = (m: Record<string, number>, max: number) => {
  const entries = Object.entries(m)
    .filter(([, v]) => Number.isFinite(v) && v !== 0)
    .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))
    .slice(0, max);
  return Object.fromEntries(entries.map(([k, v]) => [k, Math.max(-30, Math.min(30, v))]));
};

/** Registra uma interação (peso +1 curtir, +2 repostar/salvar,
 *  +0.3 abrir, negativo p/ não gostei/ocultar). Fire-and-forget. */
export function recordInterest(post: Post | null | undefined, weight: number) {
  if (!post || !weight) return;
  loadInterests().then((cur) => {
    const next: Interests = {
      categories: { ...cur.categories },
      keywords: { ...cur.keywords },
    };
    // decaimento leve: interesse velho perde força aos poucos
    for (const k of Object.keys(next.categories)) next.categories[k] *= 0.995;
    for (const k of Object.keys(next.keywords)) next.keywords[k] *= 0.995;
    const cat = normKey(post.category);
    if (cat) next.categories[cat] = (next.categories[cat] ?? 0) + weight * 2;
    for (const w of keywordsOf(post.text)) {
      next.keywords[w] = (next.keywords[w] ?? 0) + weight * (w.startsWith('#') ? 1.5 : 0.6);
    }
    cache = { categories: prune(next.categories, 40), keywords: prune(next.keywords, 120) };
    AsyncStorage.setItem(KEY, JSON.stringify(cache)).catch(() => {});
  }).catch(() => {});
}

export function scorePost(post: Post, interests: Interests): number {
  let score = 0;
  const cat = normKey(post.category);
  if (cat) score += (interests.categories[cat] ?? 0) * 3;
  for (const w of keywordsOf(post.text)) score += interests.keywords[w] ?? 0;
  // sinais já existentes na conta: o que a pessoa curtiu/repostou/
  // salvou puxa conteúdo parecido para cima
  if (post.liked) score += 2;
  if (post.reposted) score += 2;
  if (post.bookmarked) score += 2;
  if (post.disliked) score -= 6;
  // frescor desempata sem atropelar o interesse
  const t = Date.parse(post.createdAt ?? '');
  if (Number.isFinite(t)) score += Math.max(0, 1 - (Date.now() - t) / (7 * 86400e3));
  return score;
}

export const isCategoryPost = (p: Post) => !!p?.categoryFeed;

/**
 * Intercala categoria no feed: no máximo 1 post de categoria a cada
 * 3 posts reais (RRR C RRR C…), categoria ordenada pelo interesse
 * local. Post real mantém a ordem do servidor. Sem nenhum post real
 * (conta nova), mostra só categoria ordenada — feed vazio não ajuda
 * ninguém; com 1–2 reais, entra 1 de categoria depois deles.
 */
export const isBrasilPost = (p: Post) =>
  normKey(p?.category) === 'brasil' ||
  (p?.author?.username ?? '').replace(/^@/, '').toLowerCase() === 'scorpbrasil';

export function interleaveFeed(posts: Post[], interests: Interests,
  opts: { loggedOut?: boolean } = {}): Post[] {
  const real = posts.filter((p) => !isCategoryPost(p));
  const ranked = posts.filter(isCategoryPost)
    .map((p, i) => ({ p, i, s: scorePost(p, interests) }))
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .map((x) => x.p);
  // Brasil com mais peso: 2 do Brasil p/ cada 1 de outro pais/tema
  // dentro dos slots de categoria (cada lista por interesse).
  const br = ranked.filter(isBrasilPost);
  const other = ranked.filter((p) => !isBrasilPost(p));
  const category: Post[] = [];
  if (!br.length || !other.length) category.push(...ranked);
  else {
    let bi = 0, oi = 0;
    while (bi < br.length || oi < other.length) {
      for (let k = 0; k < 2 && bi < br.length; k++) category.push(br[bi++]);
      if (oi < other.length) category.push(other[oi++]);
      if (bi >= br.length) while (oi < other.length) category.push(other[oi++]);
    }
  }
  if (!category.length) return real;
  if (!real.length) return category;
  // Deslogado ve mais categoria: 1 a cada 2 reais (logado: 1/3).
  const every = opts.loggedOut ? 2 : 3;
  const slots = Math.max(1, Math.floor(real.length / every));
  const chosen = category.slice(0, slots);
  const out: Post[] = [];
  let ci = 0;
  real.forEach((p, i) => {
    out.push(p);
    if ((i + 1) % every === 0 && ci < chosen.length) out.push(chosen[ci++]);
  });
  // 1–2 reais: o único de categoria entra no fim
  while (ci < chosen.length) out.push(chosen[ci++]);
  return out;
}
