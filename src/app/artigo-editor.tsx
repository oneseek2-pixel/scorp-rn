import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator, KeyboardAvoidingView, Platform, Pressable,
  ScrollView, Text, TextInput, View,
} from 'react-native';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { Eye, EyeOff, ImagePlus, X } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createPost, uploadMedia } from '@/api/client';
import { useAppState } from '@/state/AppState';
import { Avatar, Logo, Seals } from '@/components/ui';
import { safeBack } from '@/state/nav';
import { radius, spacing, useTheme } from '@/theme';

const DRAFT_KEY = 'scorp_article_draft'; // mesmo rascunho do site (neste aparelho)

/**
 * Editor de artigo igual ao site: modal cinza com Capa (URL opcional),
 * Título (120), Texto, Salvar rascunho / Publicar. Rascunho fica neste
 * aparelho e volta ao abrir. No app também dá para escolher a capa da
 * galeria (sobe para o servidor e vira a URL da capa).
 */
export default function ArtigoEditor() {
  const { theme } = useTheme();
  const { state, refresh, signedIn } = useAppState(); const [preview, setPreview] = useState(false);
  const [cover, setCover] = useState('');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    AsyncStorage.getItem(DRAFT_KEY).then((raw) => {
      if (!alive || !raw) return;
      try {
        const d = JSON.parse(raw);
        if (d && typeof d === 'object') {
          setCover(typeof d.cover === 'string' ? d.cover : '');
          setTitle(typeof d.title === 'string' ? d.title : '');
          setBody(typeof d.body === 'string' ? d.body : '');
        }
      } catch {}
    }).catch(() => {});
    return () => { alive = false; };
  }, []);

  const saveDraft = async () => {
    try {
      await AsyncStorage.setItem(DRAFT_KEY, JSON.stringify({
        cover: cover.trim(), title: title.trim(), body: body.trim(),
      }));
      setNotice('Rascunho salvo neste aparelho.');
    } catch {
      setNotice('Não foi possível salvar o rascunho neste aparelho.');
    }
  };

  const pickCover = async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) { setNotice('Permita o acesso às fotos para escolher a capa.'); return; }
      const r = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'], quality: 0.85, allowsEditing: true, aspect: [16, 9],
      });
      if (r.canceled || !r.assets?.[0]) return;
      const a = r.assets[0];
      setBusy(true); setNotice('Enviando capa…');
      const url = await uploadMedia(a.uri, a.mimeType ?? 'image/jpeg', a.fileName ?? `capa-${Date.now()}.jpg`);
      setCover(url);
      setNotice('Capa pronta.');
    } catch (e: any) {
      setNotice(e?.message ?? 'Não foi possível enviar a capa agora.');
    } finally { setBusy(false); }
  };

  const publish = async () => {
    const t = title.trim(); const b = body.trim(); const c = cover.trim();
    if (!signedIn) { setNotice('Faça login para escrever.'); return; }
    if (!t || !b) { setNotice('Preencha título e texto.'); return; }
    if (c && !/^https?:\/\//.test(c)) { setNotice('Capa precisa ser uma URL válida.'); return; }
    setBusy(true); setNotice(null);
    try {
      await createPost(b, {
        isArticle: true, articleTitle: t, articleBody: b,
        articleCover: c || undefined,
        media: c ? [{ type: 'image', url: c }] : undefined,
      });
      await AsyncStorage.removeItem(DRAFT_KEY).catch(() => {});
      await refresh(true);
      safeBack();
    } catch (e: any) {
      setNotice(e?.message ?? 'Não foi possível publicar. Seu texto continua aqui.');
    } finally { setBusy(false); }
  };

  const label = (text: string) => (
    <Text style={{ color: theme.muted, fontWeight: '600', fontSize: 13 }}>{text}</Text>
  );
  const input = {
    backgroundColor: theme.input, color: theme.text, borderRadius: radius.md,
    paddingHorizontal: 16, fontSize: 15,
  } as const;

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: theme.bg }}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 16, height: 52 }}>
          <Pressable onPress={safeBack} hitSlop={10} accessibilityLabel="Fechar editor">
            <X size={24} color={theme.text} />
          </Pressable>
          <Text style={{ flex: 1, color: theme.text, fontWeight: '800', fontSize: 17 }}>Escrever artigo</Text>
          <Pressable onPress={() => setPreview(!preview)} hitSlop={10}
            accessibilityLabel={preview ? 'Esconder prévia' : 'Ver prévia do artigo'}>
            {preview ? <EyeOff size={22} color={theme.text} /> : <Eye size={22} color={theme.text} />}
          </Pressable>
          <Pressable onPress={publish} disabled={busy} accessibilityLabel="Publicar artigo"
            style={{ backgroundColor: theme.publish, borderRadius: radius.pill, height: 32,
              paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center', opacity: busy ? 0.6 : 1 }}>
            {busy ? <ActivityIndicator color={theme.publishText} />
              : <Text style={{ color: theme.publishText, fontWeight: '800', fontSize: 14 }}>Publicar</Text>}
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: 16, paddingBottom: 40 }}
          keyboardShouldPersistTaps="handled">
          {preview ? <View style={{ gap: 10 }}>
            {/^https?:\/\//.test(cover.trim())
              ? <Image source={{ uri: cover.trim() }} contentFit="cover"
                  style={{ width: '100%', aspectRatio: 16 / 9, borderRadius: 16, backgroundColor: theme.surface }} />
              : null}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Logo size={15} />
              <Text style={{ color: theme.muted, fontSize: 13, fontWeight: '600' }}>
                Artigo · {Math.max(1, Math.ceil(body.split(/\s+/).filter(Boolean).length / 200))} min de leitura</Text>
            </View>
            <Text style={{ color: theme.text, fontSize: 30, fontWeight: '800', lineHeight: 36 }}>
              {title.trim() || 'Título do artigo'}</Text>
            {state.me ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Avatar user={state.me} size={40} />
              <View>
                <View style={{ flexDirection: 'row', gap: 5, alignItems: 'center' }}>
                  <Text style={{ color: theme.text, fontWeight: '700', fontSize: 15 }}>{state.me.name}</Text>
                  <Seals user={state.me} /></View>
                <Text style={{ color: theme.muted, fontSize: 13.5 }}>@{state.me.username}</Text>
              </View></View> : null}
            {body.split(/\n+/).map(t => t.trim()).filter(Boolean).map((para, i) => (
              <Text key={i} style={{ color: theme.text, fontSize: 17.5, lineHeight: 28 }}>{para}</Text>))}
            {!body.trim() ? <Text style={{ color: theme.muted, fontSize: 15 }}>O texto do artigo aparece aqui.</Text> : null}
          </View> : null}
          <View style={{ gap: 8 }}>
            {label('Capa (URL da imagem, opcional)')}
            <TextInput value={cover} onChangeText={setCover} placeholder="https://…"
              placeholderTextColor={theme.faint} autoCapitalize="none" keyboardType="url"
              style={[input, { height: 48, backgroundColor: theme.input, color: theme.text }]} />
            <Pressable onPress={pickCover} disabled={busy} accessibilityRole="button"
              accessibilityLabel="Escolher capa da galeria"
              style={({ pressed }) => ({
                flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start',
                backgroundColor: theme.surfaceMuted, borderRadius: radius.pill,
                paddingVertical: 9, paddingHorizontal: 16, opacity: pressed || busy ? 0.6 : 1,
              })}>
              <ImagePlus size={17} color={theme.text} />
              <Text style={{ color: theme.text, fontWeight: '600', fontSize: 13.5 }}>Escolher da galeria</Text>
            </Pressable>
            {/^https?:\/\//.test(cover.trim())
              ? <Image source={{ uri: cover.trim() }} contentFit="cover"
                  style={{ width: '100%', aspectRatio: 16 / 9, borderRadius: 16, backgroundColor: '#111214' }} />
              : null}
          </View>
          <View style={{ gap: 8 }}>
            {label(`Título · ${title.length}/120`)}
            <TextInput value={title} onChangeText={setTitle} maxLength={120}
              placeholderTextColor={theme.faint}
              style={{ color: theme.text, fontSize: 24, fontWeight: '800', lineHeight: 30, paddingVertical: 6 }} />
          </View>
          <View style={{ gap: 8 }}>
            {label(`Texto · ${body.trim() ? body.trim().split(/\s+/).length : 0} palavras`)}
            <TextInput value={body} onChangeText={setBody} multiline
              placeholderTextColor={theme.faint} textAlignVertical="top"
              style={[input, { minHeight: 200, paddingVertical: 14, lineHeight: 22, backgroundColor: theme.input, color: theme.text }]} />
          </View>
          {notice
            ? <Pressable onPress={() => setNotice(null)}>
                <Text style={{ color: theme.muted, lineHeight: 19 }}>{notice}</Text>
              </Pressable>
            : null}
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <Pressable onPress={saveDraft} disabled={busy} accessibilityRole="button"
              accessibilityLabel="Salvar rascunho"
              style={({ pressed }) => ({
                flex: 1, backgroundColor: theme.surfaceMuted, borderRadius: radius.pill, height: 50,
                alignItems: 'center', justifyContent: 'center', opacity: pressed || busy ? 0.6 : 1,
              })}>
              <Text style={{ color: theme.text, fontWeight: '600', fontSize: 15 }}>Salvar rascunho</Text>
            </Pressable>
            <Pressable onPress={publish} disabled={busy} accessibilityRole="button"
              accessibilityLabel="Publicar artigo"
              style={({ pressed }) => ({
                flex: 1, backgroundColor: theme.publish, borderRadius: radius.pill, height: 50,
                alignItems: 'center', justifyContent: 'center', opacity: pressed || busy ? 0.6 : 1,
              })}>
              {busy
                ? <ActivityIndicator color={theme.publishText} />
                : <Text style={{ color: theme.publishText, fontWeight: '700', fontSize: 15 }}>Publicar</Text>}
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
