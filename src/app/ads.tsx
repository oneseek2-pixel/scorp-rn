import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator, KeyboardAvoidingView, Platform, Pressable,
  ScrollView, Text, TextInput, View,
} from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { AlertTriangle, Check, ChevronDown, Globe, Infinity as InfinityIcon, MousePointerClick, Search, SlidersHorizontal, Trash2, User, Users, X } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  ApiError, createAd, deleteAd, fetchAds,
  type AdCredit, type ScorpAd,
} from '@/api/client';
import { AdCard } from '@/components/AdCard';
import { ConfirmSheet, Sheet } from '@/components/ui';
import { useAppState } from '@/state/AppState';
import { spacing, useTheme } from '@/theme';

const isHttps = (u: string) => /^https:\/\/[^\s]+\.[^\s]+/i.test(u.trim());

/** Scorp Ads: criar anúncio de verdade (placement Pesquisa), com crédito
 *  vindo do servidor — @italo tem crédito infinito; sem crédito não
 *  publica. Sem pagamento dentro do app. */
export default function Ads() {
  const { theme } = useTheme();
  const [credit, setCredit] = useState<AdCredit | null>(null);
  const [mine, setMine] = useState<ScorpAd[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [advertiser, setAdvertiser] = useState('');
  const [text, setText] = useState('');
  const [url, setUrl] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState(1);
  const [goal, setGoal] = useState<'cliques'|'alcance'>('cliques');
  // Destino (vídeo A 2:16): Site com link próprio ou perfil na Scorp;
  // chamada para ação escolhida vai no anúncio (cta do servidor).
  const [dest, setDest] = useState<'site'|'perfil'>('site');
  const [cta, setCta] = useState('Saiba mais');
  const { state } = useAppState();
  const profileUrl = state.me?.username
    ? `https://scorp-teste.pages.dev/#profile/${state.me.username}` : '';
  const destUrl = dest === 'perfil' ? profileUrl : url.trim();
  // Campanhas (vídeo A 2:56-3:04): busca + Filtros com badge, período
  // em pill e 3 cartões de métrica com números reais da conta.
  const [adQuery, setAdQuery] = useState('');
  const [adFilter, setAdFilter] = useState<'todos'|'imagem'|'sem-imagem'>('todos');
  const [period, setPeriod] = useState<'tudo'|'7d'|'30d'>('tudo');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<ScorpAd|null>(null);
  const [now] = useState(() => Date.now());
  const filterCount = (adFilter !== 'todos' ? 1 : 0) + (period !== 'tudo' ? 1 : 0);
  const shownMine = mine.filter((ad) => {
    const q = adQuery.trim().toLowerCase();
    if (q && !`${ad.title} ${ad.text} ${ad.advertiser}`.toLowerCase().includes(q)) return false;
    if (adFilter === 'imagem' && !ad.imageUrl) return false;
    if (adFilter === 'sem-imagem' && ad.imageUrl) return false;
    if (period !== 'tudo') {
      const t = Date.parse(ad.createdAt ?? '');
      if (!Number.isFinite(t) || now - t > (period === '7d' ? 7 : 30) * 86400000) return false;
    }
    return true;
  });

  const load = useCallback(async () => {
    try {
      const r = await fetchAds('search');
      setCredit(r.credit);
      setMine(r.mine);
      setLoadError(null);
    } catch (e: any) {
      setLoadError(e?.message ?? 'Não foi possível carregar seus anúncios agora.');
    } finally {
      setLoaded(true);
    }
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const canPost = !!credit?.canPost;
  const formOk = title.trim().length >= 2 && advertiser.trim().length >= 2
    && text.trim().length >= 2 && isHttps(destUrl)
    && (!imageUrl.trim() || isHttps(imageUrl));
  const missing = [
    title.trim().length < 2 ? 'Falta o título do anúncio.' : null,
    advertiser.trim().length < 2 ? 'Falta o nome do anunciante.' : null,
    text.trim().length < 2 ? 'Falta o texto do anúncio.' : null,
    !isHttps(destUrl) ? (dest === 'perfil'
      ? 'Entre na sua conta para usar o perfil como destino.'
      : 'O link de destino precisa começar com https://') : null,
    imageUrl.trim() && !isHttps(imageUrl) ? 'A imagem precisa ser uma URL https://' : null,
    loaded && !canPost ? 'Sua conta não tem crédito de anúncio agora.' : null,
  ].filter(Boolean) as string[];
  const publishEnabled = canPost && formOk && !busy;

  const preview: ScorpAd = {
    id: 'preview', title: title.trim() || 'Título do anúncio',
    text: text.trim() || 'Texto do anúncio aparece aqui.',
    advertiser: advertiser.trim() || 'Anunciante',
    url: isHttps(destUrl) ? destUrl : '',
    imageUrl: isHttps(imageUrl) ? imageUrl.trim() : undefined,
    placement: 'search', cta, label: 'Anúncio',
  };

  const publish = async () => {
    if (!publishEnabled) return;
    setBusy(true); setError(null); setNotice(null);
    try {
      const r = await createAd({
        title: title.trim(), text: text.trim(), advertiser: advertiser.trim(),
        url: destUrl, cta,
        ...(imageUrl.trim() ? { imageUrl: imageUrl.trim() } : {}),
        placement: 'search',
      });
      if (r.credit) setCredit(r.credit);
      setNotice('Anúncio publicado. Ele já aparece na Pesquisa, abaixo da barra de assuntos.');
      setTitle(''); setText(''); setUrl(''); setImageUrl('');
      await load();
    } catch (e: any) {
      if (e instanceof ApiError && e.status === 402) {
        setError('Sem crédito para anunciar. Sua conta não tem crédito de anúncio agora.');
        load();
      } else {
        setError(e?.message ?? 'Não foi possível publicar o anúncio agora.');
      }
    } finally {
      setBusy(false);
    }
  };

  const remove = async (ad: ScorpAd) => {
    if (deleting) return;
    setDeleting(ad.id); setError(null); setNotice(null);
    try {
      await deleteAd(ad.id);
      setMine((m) => m.filter((a) => a.id !== ad.id));
      setNotice('Anúncio apagado.');
      load();
    } catch (e: any) {
      setError(e?.message ?? 'Não foi possível apagar o anúncio agora.');
    } finally {
      setDeleting(null);
    }
  };

  const field = (
    label: string, value: string, set: (v: string) => void,
    opts: { placeholder: string; multiline?: boolean; keyboard?: 'url' | 'default'; max?: number },
  ) => (
    <View style={{ gap: 6 }}>
      <Text style={{ color: theme.muted, fontWeight: '700', fontSize: 13 }}>{label}</Text>
      <TextInput value={value} onChangeText={set} placeholder={opts.placeholder}
        placeholderTextColor={theme.faint} multiline={opts.multiline}
        keyboardType={opts.keyboard === 'url' ? 'url' : 'default'}
        autoCapitalize={opts.keyboard === 'url' ? 'none' : 'sentences'}
        autoCorrect={opts.keyboard !== 'url'} maxLength={opts.max}
        style={{ backgroundColor: theme.input, borderRadius: 14, paddingHorizontal: 14,
          paddingVertical: 12, color: theme.text, fontSize: 15,
          minHeight: opts.multiline ? 76 : undefined,
          textAlignVertical: opts.multiline ? 'top' : 'center' }} />
      {opts.max ? <Text style={{ color: theme.muted, fontSize: 13, textAlign: 'right' }}>
        {value.length}/{opts.max}</Text> : null}
    </View>
  );

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: theme.bg }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, height: 52 }}>
        <Pressable onPress={() => step > 1 ? setStep(step - 1) : router.back()} hitSlop={10}
          accessibilityLabel={step > 1 ? 'Voltar passo' : 'Fechar Ads'}>
          <X size={24} color={theme.text} /></Pressable>
        <Text style={{ flex: 1, textAlign: 'center', color: theme.muted, fontSize: 13, fontWeight: '600' }}>
          Campanha · Passo {step} de 4</Text>
        <View style={{ width: 24 }} />
      </View>
      <View style={{ flexDirection: 'row', gap: 6, paddingHorizontal: 16 }}>
        {[1,2,3,4].map(n => <View key={n} style={{ flex: 1, height: 3, borderRadius: 999,
          backgroundColor: n <= step ? theme.text : theme.surfaceMuted }} />)}
      </View>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ padding: spacing.lg, gap: 16, paddingBottom: 56, maxWidth: 560, width: '100%', alignSelf: 'center' }}>
          <View style={{ gap: 6 }}>
            <Text style={{ color: theme.text, fontWeight: '800', fontSize: 24 }}>
              {step === 1 ? 'Qual é o objetivo?' : step === 2 ? 'Monte o anúncio'
                : step === 3 ? 'Para onde ele leva?' : 'Revise e publique'}
            </Text>
            <Text style={{ color: theme.muted, fontSize: 14, lineHeight: 20 }}>
              {step === 1 ? 'Seu anúncio aparece na Pesquisa, com selo amarelo. Sem pagamento no app.'
                : step === 2 ? 'Título, anunciante e texto que as pessoas veem.'
                : step === 3 ? 'Link de destino e imagem do anúncio.'
                : 'Confira a prévia igual à Pesquisa antes de publicar.'}
            </Text>
          </View>
          {step === 1 ? <View style={{ gap: 12 }}>
            {([['cliques', MousePointerClick, 'Cliques', 'Levar pessoas para o seu link.'],
               ['alcance', Users, 'Alcance', 'Mostrar sua marca para mais pessoas na Pesquisa.']] as const).map(([k, Icon, title2, body]) => (
              <Pressable key={k} onPress={() => setGoal(k)} accessibilityRole="button"
                accessibilityState={{ selected: goal === k }} accessibilityLabel={title2}
                style={{ flexDirection: 'row', gap: 12, alignItems: 'center', borderRadius: 16, padding: 16,
                  backgroundColor: theme.surface, borderWidth: goal === k ? 2 : 1,
                  borderColor: goal === k ? theme.text : theme.border }}>
                <View style={{ width: 40, height: 40, borderRadius: 8, backgroundColor: theme.surfaceMuted,
                  alignItems: 'center', justifyContent: 'center' }}>
                  <Icon size={20} color={theme.text} /></View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={{ color: theme.text, fontWeight: '700', fontSize: 15 }}>{title2}</Text>
                  <Text style={{ color: theme.muted, fontSize: 13, lineHeight: 18 }}>{body}</Text>
                </View>
                {goal === k ? <Check size={20} color={theme.text} /> : null}
              </Pressable>))}
          </View> : null}
          {(step === 1 || step === 4) ? <View style={{ backgroundColor: theme.surface, borderRadius: 16, padding: spacing.lg, gap: 6 }}>
            <Text style={{ color: theme.muted, fontWeight: '700', fontSize: 13 }}>Seu crédito</Text>
            {!loaded ? (
              <ActivityIndicator color={theme.text} style={{ alignSelf: 'flex-start' }} />
            ) : loadError ? (
              <>
                <Text style={{ color: theme.text, fontSize: 14.5, lineHeight: 20 }}>{loadError}</Text>
                <Pressable onPress={load} accessibilityRole="button" accessibilityLabel="Tentar de novo"
                  style={{ alignSelf: 'flex-start', paddingVertical: 4 }}>
                  <Text style={{ color: theme.text, fontWeight: '700' }}>Tentar de novo</Text>
                </Pressable>
              </>
            ) : credit?.infinite ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <InfinityIcon size={22} color={theme.text} />
                <Text style={{ color: theme.text, fontWeight: '800', fontSize: 17 }}>
                  Crédito infinito{credit.username ? ` · @${credit.username}` : ''}
                </Text>
              </View>
            ) : credit && credit.balance > 0 ? (
              <Text style={{ color: theme.text, fontWeight: '800', fontSize: 17 }}>
                {credit.balance} {credit.balance === 1 ? 'crédito' : 'créditos'}
                {credit.username ? ` · @${credit.username}` : ''}
              </Text>
            ) : (
              <Text style={{ color: theme.text, fontWeight: '700', fontSize: 15.5, lineHeight: 21 }}>
                Sem crédito para anunciar
                {credit?.username ? ` (@${credit.username})` : ''}. Só contas com
                crédito publicam anúncio na Scorp.
              </Text>
            )}
          </View> : null}

          {notice ? (
            <Text style={{ color: theme.text, fontSize: 14.5, lineHeight: 20 }}>{notice}</Text>
          ) : null}
          {error ? (
            <Text style={{ color: theme.danger, fontSize: 14.5, lineHeight: 20 }}>{error}</Text>
          ) : null}

          {step === 2 ? <>
            {field('Título', title, setTitle, { placeholder: 'Ex.: Clash Royale', max: 80 })}
            {field('Anunciante', advertiser, setAdvertiser, { placeholder: 'Ex.: Supercell', max: 60 })}
            {field('Texto', text, setText, { placeholder: 'O que você quer anunciar?', multiline: true, max: 280 })}
          </> : null}
          {step === 3 ? <>
            <Text style={{ color: theme.muted, fontWeight: '700', fontSize: 13 }}>Destino</Text>
            {([['site', Globe, 'Site', 'Inclua uma chamada para ação para o seu site.'],
               ['perfil', User, 'Perfil na Scorp', 'Leva para o seu perfil na Scorp.']] as const).map(([k, Icon, t, body]) => (
              <Pressable key={k} onPress={() => setDest(k)} accessibilityRole="button"
                accessibilityState={{ selected: dest === k }} accessibilityLabel={t}
                style={{ flexDirection: 'row', gap: 12, alignItems: 'center', borderRadius: 12, padding: 14,
                  backgroundColor: theme.surface, borderWidth: dest === k ? 2 : 1,
                  borderColor: dest === k ? theme.text : theme.border }}>
                <Icon size={20} color={theme.text} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={{ color: theme.text, fontWeight: '700', fontSize: 15 }}>{t}</Text>
                  <Text style={{ color: theme.muted, fontSize: 13, lineHeight: 18 }}>{body}</Text>
                </View>
                <View style={{ width: 22, height: 22, borderRadius: 999, alignItems: 'center',
                  justifyContent: 'center', backgroundColor: dest === k ? theme.publish : 'transparent',
                  borderWidth: dest === k ? 0 : 1, borderColor: theme.border }}>
                  {dest === k ? <Check size={14} color={theme.publishText} /> : null}
                </View>
              </Pressable>))}
            {dest === 'site'
              ? field('Link (https)', url, setUrl, { placeholder: 'https://…', keyboard: 'url', max: 500 })
              : <Text style={{ color: theme.muted, fontSize: 13.5, lineHeight: 19 }}>
                  Destino: {profileUrl || 'entre na sua conta para usar seu perfil'}</Text>}
            <Text style={{ color: theme.muted, fontWeight: '700', fontSize: 13 }}>Chamada para ação</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {['Saiba mais','Comprar agora','Instalar','Inscrever-se'].map((c) => (
                <Pressable key={c} onPress={() => setCta(c)} accessibilityRole="button"
                  accessibilityState={{ selected: cta === c }} accessibilityLabel={c}
                  style={{ height: 40, borderRadius: 999, paddingHorizontal: 16, justifyContent: 'center',
                    backgroundColor: cta === c ? theme.publish : theme.surfaceMuted }}>
                  <Text style={{ color: cta === c ? theme.publishText : theme.text,
                    fontWeight: '700', fontSize: 13.5 }}>{c}</Text>
                </Pressable>))}
            </View>
            {field('URL da imagem (https, opcional)', imageUrl, setImageUrl, { placeholder: 'https://…/imagem.jpg', keyboard: 'url', max: 500 })}
          </> : null}
          {step === 3 && dest === 'site' && url.trim() && !isHttps(url) ? (
            <Text style={{ color: theme.danger, fontSize: 13 }}>O link precisa começar com https://</Text>
          ) : null}
          {step === 3 && imageUrl.trim() && !isHttps(imageUrl) ? (
            <Text style={{ color: theme.danger, fontSize: 13 }}>A imagem precisa ser uma URL https://</Text>
          ) : null}

          {step === 4 && missing.length ? <View style={{ gap: 8 }}>
            {missing.map((m) => (
              <View key={m} style={{ flexDirection: 'row', gap: 8, alignItems: 'center',
                backgroundColor: theme.surface, borderRadius: 12, padding: 12 }}>
                <AlertTriangle size={16} color={theme.danger} />
                <Text style={{ flex: 1, color: theme.danger, fontSize: 13, lineHeight: 18 }}>{m}</Text>
              </View>))}
          </View> : null}
          {step === 4 ? <View style={{ gap: 8 }}>
            <Text style={{ color: theme.muted, fontWeight: '700', fontSize: 13 }}>Prévia na Pesquisa</Text>
            <View style={{ backgroundColor: theme.bg, borderWidth: 1, borderColor: theme.border,
              borderRadius: 16, padding: 12, gap: 12 }}>
              <View style={{ flexDirection: 'row', gap: 24 }}>
                <View style={{ alignItems: 'center' }}>
                  <Text style={{ color: theme.text, fontWeight: '800', fontSize: 14 }}>Para você</Text>
                  <View style={{ marginTop: 8, width: '100%', minWidth: 28, height: 4,
                    borderRadius: 2, backgroundColor: theme.text }} />
                </View>
                <Text style={{ color: theme.muted, fontSize: 14 }}>Seguindo</Text>
              </View>
              <AdCard ad={preview} />
              {[0,1].map((i) => (
                <View key={i} style={{ flexDirection: 'row', gap: 12 }}>
                  <View style={{ width: 40, height: 40, borderRadius: 999, backgroundColor: theme.input }} />
                  <View style={{ flex: 1, gap: 6 }}>
                    <View style={{ height: 12, width: '52%', borderRadius: 8, backgroundColor: theme.input }} />
                    <View style={{ height: 12, width: '86%', borderRadius: 8, backgroundColor: theme.input }} />
                  </View>
                </View>))}
            </View>
          </View> : null}
          {step < 4 ? <Pressable onPress={() => setStep(step + 1)} accessibilityRole="button"
            accessibilityLabel="Continuar"
            style={({ pressed }) => ({ backgroundColor: theme.publish, borderRadius: 999, height: 50,
              alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.75 : 1 })}>
            <Text style={{ color: theme.publishText, fontWeight: '700', fontSize: 15 }}>Continuar</Text>
          </Pressable> : null}

          {step === 4 ? <Pressable onPress={publish} disabled={!publishEnabled}
            accessibilityRole="button" accessibilityLabel="Publicar anúncio"
            accessibilityState={{ disabled: !publishEnabled }}
            style={({ pressed }) => ({ backgroundColor: theme.publish, borderRadius: 999, height: 50,
              alignItems: 'center', justifyContent: 'center',
              opacity: !publishEnabled ? 0.35 : pressed ? 0.75 : 1 })}>
            {busy ? <ActivityIndicator color={theme.publishText} /> : (
              <Text style={{ color: theme.publishText, fontWeight: '700', fontSize: 15 }}>
                Publicar anúncio
              </Text>
            )}
          </Pressable> : null}
          {loaded && !loadError && !canPost ? (
            <Text style={{ color: theme.muted, fontSize: 13.5, lineHeight: 19, textAlign: 'center' }}>
              Publicar está desativado porque sua conta não tem crédito de anúncio.
            </Text>
          ) : null}

          {step === 1 && loaded && !loadError ? (
            <View style={{ gap: 12 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Text style={{ color: theme.text, fontWeight: '800', fontSize: 24 }}>Campanhas</Text>
                <ChevronDown size={20} color={theme.text} />
              </View>
              <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                <View style={{ flex: 1, height: 40, flexDirection: 'row', alignItems: 'center', gap: 8,
                  backgroundColor: theme.input, borderRadius: 999, paddingHorizontal: 14 }}>
                  <Search size={18} color={theme.muted} />
                  <TextInput value={adQuery} onChangeText={setAdQuery} placeholder="Pesquisar..."
                    placeholderTextColor={theme.faint} autoCapitalize="none" autoCorrect={false}
                    style={{ flex: 1, color: theme.text, fontSize: 15, paddingVertical: 8 }} />
                </View>
                <Pressable onPress={() => setFiltersOpen(true)} accessibilityRole="button"
                  accessibilityLabel={filterCount ? `Filtros, ${filterCount} ativos` : 'Filtros'}
                  style={({ pressed }) => ({ height: 40, borderRadius: 999, paddingHorizontal: 14,
                    flexDirection: 'row', alignItems: 'center', gap: 6,
                    backgroundColor: theme.surfaceMuted, opacity: pressed ? 0.7 : 1 })}>
                  <SlidersHorizontal size={16} color={theme.text} />
                  <Text style={{ color: theme.text, fontWeight: '700', fontSize: 13.5 }}>Filtros</Text>
                  {filterCount ? <View style={{ minWidth: 18, height: 18, borderRadius: 999,
                    backgroundColor: theme.publish, alignItems: 'center', justifyContent: 'center',
                    paddingHorizontal: 4 }}>
                    <Text style={{ color: theme.publishText, fontWeight: '800', fontSize: 11 }}>{filterCount}</Text>
                  </View> : null}
                </Pressable>
              </View>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {([['tudo','Tudo'],['7d','Últimos 7 dias'],['30d','Últimos 30 dias']] as const).map(([k,label]) => (
                  <Pressable key={k} onPress={() => setPeriod(k)} accessibilityRole="button"
                    accessibilityState={{ selected: period === k }} accessibilityLabel={label}
                    style={{ height: 36, borderRadius: 999, paddingHorizontal: 14, justifyContent: 'center',
                      backgroundColor: period === k ? theme.publish : theme.surfaceMuted }}>
                    <Text style={{ color: period === k ? theme.publishText : theme.text,
                      fontWeight: '700', fontSize: 13 }}>{label}</Text>
                  </Pressable>))}
              </View>
              <View style={{ flexDirection: 'row', gap: 12 }}>
                {([['Anúncios', String(shownMine.length)],
                   ['Com imagem', String(shownMine.filter((a) => a.imageUrl).length)],
                   ['Crédito', credit?.infinite ? '∞' : String(credit?.balance ?? 0)]] as const).map(([label, value]) => (
                  <View key={label} style={{ flex: 1, backgroundColor: theme.surface,
                    borderRadius: 16, padding: 14, gap: 4 }}>
                    <Text numberOfLines={1} style={{ color: theme.muted, fontSize: 12 }}>{label}</Text>
                    <Text style={{ color: theme.text, fontWeight: '800', fontSize: 20 }}>{value}</Text>
                  </View>))}
              </View>
              {shownMine.length ? shownMine.map((ad) => (
                <View key={ad.id} style={{ gap: 8 }}>
                  <AdCard ad={ad} />
                  <Pressable onPress={() => setConfirmDelete(ad)} disabled={deleting === ad.id}
                    accessibilityRole="button" accessibilityLabel={`Apagar anúncio ${ad.title}`}
                    style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
                      gap: 8, height: 42, borderRadius: 999, backgroundColor: theme.surfaceMuted,
                      opacity: deleting === ad.id ? 0.5 : pressed ? 0.75 : 1 })}>
                    {deleting === ad.id ? <ActivityIndicator color={theme.danger} size="small" /> : (
                      <>
                        <Trash2 size={16} color={theme.danger} />
                        <Text style={{ color: theme.danger, fontWeight: '700', fontSize: 14 }}>Apagar anúncio</Text>
                      </>
                    )}
                  </Pressable>
                </View>
              )) : (
                <View style={{ alignItems: 'center', gap: 8, paddingVertical: 24 }}>
                  <Search size={28} color={theme.muted} />
                  <Text style={{ color: theme.text, fontWeight: '700', fontSize: 15, textAlign: 'center' }}>
                    {mine.length ? 'Nenhum anúncio com esses filtros' : 'Você ainda não tem anúncios'}</Text>
                  <Text style={{ color: theme.muted, fontSize: 13, lineHeight: 18, textAlign: 'center' }}>
                    {mine.length ? 'Limpe a busca ou os filtros para ver todos.'
                      : 'Monte o primeiro anúncio nos passos acima.'}</Text>
                </View>
              )}
            </View>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
      <Sheet visible={filtersOpen} onClose={() => setFiltersOpen(false)}>
        <View style={{ gap: 14 }}>
          <Text style={{ color: theme.text, fontWeight: '800', fontSize: 19 }}>Filtros</Text>
          {([['todos','Todos os anúncios'],['imagem','Com imagem'],['sem-imagem','Sem imagem']] as const).map(([k,label]) => (
            <Pressable key={k} onPress={() => setAdFilter(k)} accessibilityRole="button"
              accessibilityState={{ selected: adFilter === k }} accessibilityLabel={label}
              style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Text style={{ flex: 1, color: theme.text, fontSize: 15,
                fontWeight: adFilter === k ? '700' : '500' }}>{label}</Text>
              {adFilter === k ? <Check size={18} color={theme.muted} /> : null}
            </Pressable>))}
          <Pressable onPress={() => { setAdFilter('todos'); setPeriod('tudo'); setAdQuery(''); }}
            style={{ alignItems: 'center', paddingVertical: 6 }}>
            <Text style={{ color: theme.muted, fontWeight: '700' }}>Limpar filtros</Text></Pressable>
          <Pressable onPress={() => setFiltersOpen(false)} accessibilityLabel="Ver anúncios filtrados"
            style={{ backgroundColor: theme.publish, borderRadius: 999, height: 50,
              alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: theme.publishText, fontWeight: '700', fontSize: 15 }}>
              Ver {shownMine.length} {shownMine.length === 1 ? 'anúncio' : 'anúncios'}</Text>
          </Pressable>
        </View>
      </Sheet>
      <ConfirmSheet visible={!!confirmDelete} danger
        title={confirmDelete ? `Apagar "${confirmDelete.title}"?` : ''}
        body="O anúncio sai da Pesquisa para todo mundo e não dá para desfazer."
        confirmLabel="Apagar anúncio" busy={!!deleting}
        onConfirm={() => { const ad = confirmDelete; setConfirmDelete(null);
          if (ad) remove(ad); }}
        onClose={() => setConfirmDelete(null)} />
    </SafeAreaView>
  );
}
