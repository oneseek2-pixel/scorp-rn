import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Pastas de salvos igual ao site: ficam NESTE aparelho
 * ({ nome: [postId] }); o salvo em si fica na conta (servidor).
 */
const KEY = 'scorp.bookmarkFolders';
export type Folders = Record<string, string[]>;

const clean = (v: unknown): Folders => {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return {};
  const out: Folders = {};
  for (const [name, ids] of Object.entries(v as Record<string, unknown>)) {
    const n = String(name).trim().slice(0, 40);
    if (!n || !Array.isArray(ids)) continue;
    out[n] = [...new Set(ids.map(String).filter(Boolean))];
  }
  return out;
};

export async function loadFolders(): Promise<Folders> {
  try { return clean(JSON.parse((await AsyncStorage.getItem(KEY)) ?? '{}')); }
  catch { return {}; }
}

async function saveFolders(f: Folders): Promise<Folders> {
  const next = clean(f);
  try { await AsyncStorage.setItem(KEY, JSON.stringify(next)); } catch {}
  return next;
}

/** Adiciona o post à pasta (cria se não existir). Devolve o mapa novo. */
export async function addToFolder(name: string, postId: string): Promise<Folders> {
  const n = name.trim().slice(0, 40);
  const cur = await loadFolders();
  if (!n || !postId) return cur;
  cur[n] = [...new Set([...(cur[n] ?? []), postId])];
  return saveFolders(cur);
}
