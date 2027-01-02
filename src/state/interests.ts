import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Post } from '@/api/types';

/**
 * Algoritmo de interesses LOCAL (espelho do site, Ítalo 02/01):
 * sinais DENTRO da Scorp — o que a pessoa PESQUISA aqui, tempo
 * assistido, curtir/comentar/salvar/repostar/abrir, quem segue e
 * "não tenho interesse" — por tema/categoria, palavra-chave, termo
 * pesquisado e autor. NÃO lê histórico fora da Scorp. Nada sai do
 * aparelho; limpar buscas recentes apaga o sinal de pesquisa.
 * Ver Política de Privacidade/LGPD no site.
 */
export interface Interests {
  categories: Record<string, number>;
  keywords: Record<string, number>;
  searches: Record<string, number>;
  authors: Record<string, number>;
}

const KEY = 'scorp.interests.v1';
const PERSONA_KEY = 'scorp.persona.v1';
const SEEN_KEY = 'scorp.seen.v1';
const STOP = new Set(('a o e de do da dos das em no na nos nas um uma uns umas que com por para pra ' +
  'se ao aos as os é ser foi são como mais muito já eu você ele ela isso esse essa este esta ' +
  'meu minha seu sua sobre entre depois antes também só não sim quando onde quem qual ' +
  'the and for with this that from').split(' '));

export const emptyInterests = (): Interests => ({ categories: {}, keywords: {}, searches: {}, authors: {} });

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
let persona = '';
let seen: Record<string, number> = {};

export function loadInterests(): Promise<Interests> {
  if (cache) return Promise.resolve(cache);
  if (!loading) {
    loading = Promise.all([
      AsyncStorage.getItem(KEY),
      AsyncStorage.getItem(PERSONA_KEY),
      AsyncStorage.getItem(SEEN_KEY),
    ]).then(([v, personaV, seenV]) => {
        persona = personaV || Math.random().toString(36).slice(2) + Date.now().toString(36);
        if (!personaV) AsyncStorage.setItem(PERSONA_KEY, persona).catch(() => {});
        try { const j = seenV ? JSON.parse(seenV) : null;
          seen = j && typeof j === 'object' ? j : {}; } catch { seen = {}; }
        try {
          const j = v ? JSON.parse(v) : null;
          const days = Math.max(0, (Date.now() - (Number(j?.updatedAt) || Date.now())) / 86400e3);
          const f = Math.pow(0.97, Math.min(days, 90)); // gosto velho perde força
          const decay = (m: any) => Object.fromEntries(Object.entries(
            m && typeof m === 'object' ? m : {})
            .map(([k, v]) => [k, (Number(v) || 0) * f])
            .filter(([, v]) => Math.abs(v as number) > 0.05));
          cache = {
            categories: decay(j?.categories), keywords: decay(j?.keywords),
            searches: decay(j?.searches), authors: decay(j?.authors),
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
      categories: { ...cur.categories }, keywords: { ...cur.keywords },
      searches: { ...cur.searches }, authors: { ...cur.authors },
    };
    // decaimento leve: interesse velho perde força aos poucos
    for (const k of Object.keys(next.categories)) next.categories[k] *= 0.995;
    for (const k of Object.keys(next.keywords)) next.keywords[k] *= 0.995;
    const cat = normKey(post.category);
    if (cat) next.categories[cat] = (next.categories[cat] ?? 0) + weight * 2;
    for (const w of keywordsOf(post.text)) {
      next.keywords[w] = (next.keywords[w] ?? 0) + weight * (w.startsWith('#') ? 1.5 : 0.6);
    }
    if (post.author?.id && !post.categoryFeed)
      next.authors[post.author.id] = Math.max(-18, Math.min(24,
        (next.authors[post.author.id] ?? 0) + weight * 1.6));
    cache = { categories: prune(next.categories, 40),
      keywords: prune(next.keywords, 120),
      searches: prune(next.searches, 60), authors: prune(next.authors, 80) };
    AsyncStorage.setItem(KEY, JSON.stringify({ ...cache, updatedAt: Date.now() })).catch(() => {});
  }).catch(() => {});
}

export const searchTermsOf = (q: string): string[] => [...new Set(
  normKey(q).replace(/^[@#]/, '').split(/[^a-z0-9#]+/)
    .map(t => t.replace(/^#/, ''))
    .filter(t => t.length >= 3 && !STOP.has(t) && !/^\d+$/.test(t)))].slice(0, 6);
/** Pesquisa feita NA Scorp: sinal mais explícito do que a pessoa
 *  quer ver. Termo + palavras sobem forte no feed/Curtos. */
export function recordSearchInterest(q: string) {
  const terms = searchTermsOf(q ?? '');
  if (!terms.length) return;
  loadInterests().then((cur) => {
    const next: Interests = { categories: { ...cur.categories },
      keywords: { ...cur.keywords }, searches: { ...cur.searches },
      authors: { ...cur.authors } };
    const phrase = terms.join(' ');
    next.searches[phrase] = Math.min(48, (next.searches[phrase] ?? 0) + 14);
    for (const t of terms) {
      next.searches[t] = Math.min(48, (next.searches[t] ?? 0) + 12);
      next.keywords[t] = Math.min(30, (next.keywords[t] ?? 0) + 4);
    }
    cache = { categories: prune(next.categories, 40),
      keywords: prune(next.keywords, 120),
      searches: prune(next.searches, 60), authors: prune(next.authors, 80) };
    AsyncStorage.setItem(KEY, JSON.stringify({ ...cache, updatedAt: Date.now() })).catch(() => {});
  }).catch(() => {});
}
export function clearSearchInterests() {
  loadInterests().then((cur) => {
    cache = { ...cur, searches: {} };
    AsyncStorage.setItem(KEY, JSON.stringify({ ...cache, updatedAt: Date.now() })).catch(() => {});
  }).catch(() => {});
}

export function scorePost(post: Post, interests: Interests): number {
  let score = 0;
  const cat = normKey(post.category);
  if (cat) score += (interests.categories[cat] ?? 0) * 3;
  for (const w of keywordsOf(post.text)) score += interests.keywords[w] ?? 0;
  const hay = ` ${normKey(post.text)} ${normKey(post.category)} ${normKey(post.author?.username)} ${normKey(post.author?.name)} `;
  for (const [term, v] of Object.entries(interests.searches ?? {})) {
    if (!v) continue;
    const parts = term.split(' ');
    if (parts.length > 1) { if (parts.every(t => hay.includes(t))) score += v * 0.55; }
    else if (hay.includes(term)) score += v * 0.8;
  }
  if (post.author?.id && !post.categoryFeed)
    score += Math.max(-12, Math.min(16, interests.authors?.[post.author.id] ?? 0));
  // sinais já existentes na conta: o que a pessoa curtiu/repostou/
  // salvou puxa conteúdo parecido para cima
  if (post.liked) score += 2;
  if (post.reposted) score += 2;
  if (post.bookmarked) score += 2;
  if (post.disliked) score -= 6;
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
// País da pessoa (Ítalo 02/01): cada país no seu quadrado, feed
// entrega primeiro o país detectado (idioma/fuso, sem localização).
export const COUNTRIES = ['brasil','china','russia','argentina','mexico',
  'colombia','chile','peru','uruguai','paraguai'];
export const countryOfPost = (p: any): string => {
  const cat = normKey(p?.category);
  if (COUNTRIES.includes(cat)) return cat;
  const uname = (p?.author?.username ?? '').replace(/^@/, '').toLowerCase();
  const m = uname.match(/^scorp(.+)$/);
  return m && COUNTRIES.includes(m[1]) ? m[1] : '';
};
let _country = '';
export function detectedCountry(): string {
  if (_country) return _country;
  const codes: Record<string,string> = { BR:'brasil', CN:'china', RU:'russia',
    AR:'argentina', MX:'mexico', CO:'colombia', CL:'chile', PE:'peru',
    UY:'uruguai', PY:'paraguai' };
  try {
    const region = (Intl as any).Locale
      ? new (Intl as any).Locale(Intl.DateTimeFormat().resolvedOptions().locale || '').region
      : '';
    if (codes[region]) return (_country = codes[region]);
  } catch {}
  let tz = '';
  try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch {}
  const byTz: [RegExp,string][] = [
    [/Sao_Paulo|Fortaleza|Manaus|Belem|Recife|Bahia|Cuiaba|Campo_Grande|Noronha/, 'brasil'],
    [/Shanghai|Urumqi|Harbin|Chongqing/, 'china'],
    [/Moscow|Kaliningrad|Samara|Yekaterinburg|Novosibirsk|Vladivostok/, 'russia'],
    [/Argentina|Buenos_Aires|Cordoba|Mendoza|Salta|Tucuman/, 'argentina'],
    [/Mexico_City|Cancun|Merida|Monterrey|Tijuana/, 'mexico'],
    [/Bogota/, 'colombia'], [/Santiago|Punta_Arenas/, 'chile'],
    [/Lima/, 'peru'], [/Montevideo/, 'uruguai'], [/Asuncion/, 'paraguai'],
  ];
  const hit = byTz.find(([re]) => re.test(tz));
  return (_country = hit ? hit[1] : 'brasil');
}
export const isHomeCountryPost = (p: any) =>
  countryOfPost(p) === detectedCountry();
export const isBrasilPost = (p: Post) =>
  normKey(p?.category) === 'brasil' ||
  (p?.author?.username ?? '').replace(/^@/, '').toLowerCase() === 'scorpbrasil';

/* ---------- entrega diferente por pessoa (espelho do site) ----------
 * O Para você NÃO é igual para todo mundo, nem no primeiro uso:
 * semente própria por aparelho embaralha ordem/subconjunto
 * (exploração, roda por dia) e os sinais da pessoa (tempo
 * assistido > curtida > abertura; pulo rápido contra) moldam a
 * entrega dela. Post recém-publicado NÃO cai de cara no feed de
 * todos: liberação escalonada de até 6h por semente+post (autor,
 * Seguindo e link direto veem na hora). */
const hash01 = (str: string) => {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return ((h >>> 0) % 100000) / 100000;
};
const FRESH_HOLD_MS = 6 * 3600e3;
type Deliverable = { id: string; createdAt?: string; categoryFeed?: boolean;
  category?: string; text?: string; caption?: string;
  author?: { id?: string; username?: string } };
export function freshHeldForMe(post: Deliverable, meId = '', now = Date.now()): boolean {
  if (!post || (meId && post.author?.id === meId)) return false;
  const t = Date.parse(post.createdAt ?? '');
  if (!Number.isFinite(t) || now - t >= FRESH_HOLD_MS) return false;
  const releaseAt = t + hash01(`${meId || 'anon'}:${persona}|${post.id}`) * FRESH_HOLD_MS;
  return now < releaseAt;
}
export function deliveryScore(post: Deliverable, interests: Interests,
  meId = '', now = Date.now()): number {
  const day = Math.floor(now / 86400e3);
  const jitter = hash01(`${meId || 'anon'}:${persona}|${post.id}|${day}`) * 18;
  const t = Date.parse(post.createdAt ?? '');
  const ageH = Number.isFinite(t) ? Math.max(0, (now - t) / 3600e3) : 999;
  const ageScore = ageH < 6 ? ageH * 0.5 : ageH < 48 ? 3
    : Math.max(0, 3 - (ageH - 48) / 72);
  const rawAff = scorePost(
    { ...post, text: post.text ?? post.caption } as Post, interests);
  const affinity = Math.max(-10, rawAff / (1 + Math.abs(rawAff) / 25)) * 2;
  const eng = ((post as any).likes ?? 0) * 3 + ((post as any).comments ?? 0) * 4 +
    ((post as any).reposts ?? 0) * 3 + ((post as any).views ?? 0) / 50;
  const quality = Math.min(6, Math.log10(1 + Math.max(0, eng)) * 1.6);
  const pc = countryOfPost(post);
  const countryBoost = !pc ? 0
    : pc === detectedCountry() ? 16
    : pc === 'brasil' ? 2 : -14;
  return affinity + quality + jitter + ageScore + countryBoost
    - (seen[post.id] ?? 0) * 30;
}
/** Tempo assistido: sinal mais forte (metade/15s+ soma até o teto;
 *  pulo <2s e <10% subtrai). Uma vez por post por sessão. */
const watchSession = new Map<string, number>();
export function recordWatch(post: Deliverable | null | undefined,
  seconds: number, duration: number) {
  if (!post?.id || !(seconds > 0)) return;
  const ratio = duration > 0 ? Math.min(1, seconds / duration) : 0;
  const level = ratio >= 0.5 || seconds >= 15 ? 3
    : ratio >= 0.25 || seconds >= 6 ? 2
    : seconds < 2 && ratio < 0.1 ? -1 : 1;
  const prev = watchSession.get(post.id) ?? 0;
  if (level <= prev) return;
  watchSession.set(post.id, level);
  const weights: Record<number, number> = { '-1': -1, 1: 0.6, 2: 1.8, 3: 3 };
  const w = weights[level] - (weights[prev] ?? 0);
  if (w) recordInterest({ ...post, text: post.text ?? post.caption } as Post, w);
  if (ratio >= 0.5 || seconds >= 15) {
    seen = { ...seen, [post.id]: Math.max(seen[post.id] ?? 0, Math.max(ratio, 0.5)) };
    const keys = Object.keys(seen);
    if (keys.length > 400) for (const k of keys.slice(0, keys.length - 400)) delete seen[k];
    AsyncStorage.setItem(SEEN_KEY, JSON.stringify(seen)).catch(() => {});
  }
}
const brasilWeighted = <T extends Deliverable>(ranked: T[]): T[] => {
  // Brasil com mais peso sem calar os outros temas: no máximo 2
  // do Brasil seguidos; interesse forte de outro tema fura a fila.
  const out: T[] = []; let run = 0;
  const queue = [...ranked];
  while (queue.length) {
    let idx = 0;
    if (run >= 2) {
      const otherIdx = queue.findIndex((p) => !isHomeCountryPost(p));
      if (otherIdx > 0) idx = otherIdx;
    }
    const [item] = queue.splice(idx, 1);
    run = isHomeCountryPost(item) ? run + 1 : 0;
    out.push(item);
  }
  return out;
};
const rankedCats = <T extends Deliverable>(posts: T[], interests: Interests,
  meId: string, includeHeld = false): T[] => {
  const now = Date.now();
  return brasilWeighted(posts
    .filter((p) => p.categoryFeed && (includeHeld || !freshHeldForMe(p, meId, now)))
    .sort((a, b) => deliveryScore(b, interests, meId, now)
      - deliveryScore(a, interests, meId, now)));
};
const rankedReal = <T extends Deliverable>(posts: T[], interests: Interests,
  meId: string): T[] => {
  const now = Date.now();
  return posts.filter((p) => !p.categoryFeed).sort((a, b) => {
    const ownA = meId && a.author?.id === meId ? 1 : 0;
    const ownB = meId && b.author?.id === meId ? 1 : 0;
    return ownB - ownA
      || deliveryScore(b, interests, meId, now) - deliveryScore(a, interests, meId, now);
  });
};

export function interleaveFeed(posts: Post[], interests: Interests,
  opts: { loggedOut?: boolean; meId?: string } = {}): Post[] {
  const meId = opts.meId ?? '';
  const real = rankedReal(posts, interests, meId);
  let category = rankedCats(posts, interests, meId);
  if (!category.length && !real.length)
    category = rankedCats(posts, interests, meId, true);
  if (!category.length) return real;
  if (!real.length) return category;
  const every = opts.loggedOut ? 2 : 3;
  const slots = Math.max(1, Math.floor(real.length / every));
  const chosen = category.slice(0, slots);
  const out: Post[] = [];
  let ci = 0;
  real.forEach((p, i) => {
    out.push(p);
    if ((i + 1) % every === 0 && ci < chosen.length) out.push(chosen[ci++]);
  });
  while (ci < chosen.length) out.push(chosen[ci++]);
  return out;
}

/** Curtos na entrega desta pessoa; vídeo aberto direto (startId)
 *  sempre presente, mesmo recém-publicado. */
export function orderShorts<T extends Deliverable>(items: T[],
  interests: Interests, opts: { loggedOut?: boolean; meId?: string; startId?: string } = {}): T[] {
  const meId = opts.meId ?? '';
  const real = rankedReal(items, interests, meId);
  let cats = rankedCats(items, interests, meId);
  if (!cats.length && !real.length) cats = rankedCats(items, interests, meId, true);
  if (!cats.length) return real;
  if (!real.length) return cats;
  const every = opts.loggedOut ? 1 : 2;
  const out: T[] = []; let ci = 0;
  real.forEach((p, i) => {
    out.push(p);
    if ((i + 1) % every === 0 && ci < cats.length) out.push(cats[ci++]);
  });
  while (ci < cats.length) out.push(cats[ci++]);
  if (opts.startId && !out.some((p) => p.id === opts.startId)) {
    const start = items.find((p) => p.id === opts.startId);
    if (start) out.unshift(start);
  }
  return out;
}
