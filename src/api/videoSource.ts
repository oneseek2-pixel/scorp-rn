import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';

/**
 * Vídeo salvo no estado como data:base64 (o site guarda assim posts
 * antigos) não toca direto no player nativo e pode derrubar o app.
 * Materializa uma vez num arquivo de cache e devolve o file://.
 * URL normal (https/file/content) passa direto.
 */
const cache = new Map<string, Promise<string>>();

function hashOf(s: string): string {
  let h1 = 5381; let h2 = 52711;
  for (let i = 0; i < s.length; i += 997) {
    const c = s.charCodeAt(i);
    h1 = ((h1 * 33) ^ c) >>> 0;
    h2 = ((h2 * 31) ^ c) >>> 0;
  }
  return `${s.length.toString(36)}-${h1.toString(36)}${h2.toString(36)}`;
}

export function playableVideoUri(uri: string): Promise<string> {
  if (!uri.startsWith('data:')) return Promise.resolve(uri);
  const hit = cache.get(uri);
  if (hit) return hit;
  const job = (async () => {
    if (Platform.OS === 'web' || !FileSystem.cacheDirectory) return uri;
    const comma = uri.indexOf(',');
    if (comma < 0) return uri;
    const meta = uri.slice(0, comma);
    const ext = meta.includes('quicktime') ? 'mov' : meta.includes('webm') ? 'webm' : 'mp4';
    const path = `${FileSystem.cacheDirectory}scorp-video-${hashOf(uri)}.${ext}`;
    try {
      const info = await FileSystem.getInfoAsync(path);
      if (!info.exists) {
        await FileSystem.writeAsStringAsync(path, uri.slice(comma + 1), {
          encoding: FileSystem.EncodingType.Base64,
        });
      }
      return path;
    } catch {
      return uri; // sem cache, tenta o data: mesmo (player mostra erro, não fecha)
    }
  })();
  cache.set(uri, job);
  return job;
}
