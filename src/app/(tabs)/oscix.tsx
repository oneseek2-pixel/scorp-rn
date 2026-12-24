import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList, Keyboard, KeyboardAvoidingView, Linking, Modal, Platform,
  Pressable, ScrollView, Text, TextInput, View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { BlurTargetView, BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ArrowUp, Bot, Check, ChevronDown, EllipsisVertical, Globe, KeyRound, MessagesSquare,
  Plus, Search, Sparkles, SquarePen, Trash2, WandSparkles, Zap,
} from 'lucide-react-native';
import Svg, { Circle, Line } from 'react-native-svg';
import Animated, {
  useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming,
} from 'react-native-reanimated';
import { radius, spacing, useTheme } from '@/theme';
import { useAppState } from '@/state/AppState';
import type { ScorpState } from '@/api/types';
import { QuietUniverse } from '@/components/QuietUniverse';
import { GradientBlurHeader } from '@/components/GradientBlurHeader';

/**
 * Oscix — IA oficial da Scorp (aba no centro da barra).
 * Fundo Quiet Universe no Escuro (branco puro no Branco) e topbar com
 * Gradient Blur progressivo sobre a conversa.
 * Sem chave no caminho: padrão é a rota grátis do Kilo (sem chave); se cair,
 * responde no modo Pesquisa (Wikipedia, com fonte declarada). Gemini/ChatGPT
 * só com a chave do próprio usuário, guardada só neste aparelho.
 * Nunca embutir chave de terceiro aqui.
 */

type ModelId = 'kilo' | 'pesquisa' | 'pollinations' | 'gemini' | 'chatgpt';
interface Source { title: string; url: string; }
interface ChatMsg {
  id: string; role: 'user' | 'assistant'; text: string;
  modelId?: ModelId; modelLabel?: string; note?: string; sources?: Source[];
}
interface AgentDef { id: string; name: string; instruction: string; }

const MODELS: { id: ModelId; label: string; sub: string; Icon: any }[] = [
  { id: 'kilo', label: 'Kilo grátis', sub: 'Sem chave · padrão', Icon: Zap },
  { id: 'pesquisa', label: 'Pesquisa', sub: 'Wikipedia, com fontes', Icon: Search },
  { id: 'pollinations', label: 'Pollinations', sub: 'Grátis, sem chave', Icon: Sparkles },
  { id: 'gemini', label: 'Gemini', sub: 'Com a sua chave, no aparelho', Icon: WandSparkles },
  { id: 'chatgpt', label: 'ChatGPT', sub: 'Opcional · com a sua chave', Icon: MessagesSquare },
];
const modelOf = (id: ModelId) => MODELS.find((m) => m.id === id) ?? MODELS[0];

const K = {
  agents: 'scorp.oscix.agents', skills: 'scorp.oscix.skills',
  geminiKey: 'scorp.oscix.geminiKey', chatgptKey: 'scorp.oscix.chatgptKey',
  model: 'scorp.oscix.model', history: 'scorp.oscix.history',
};
const uid = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

/** Desenho do Oscix, mesmo da barra: círculo com corte diagonal e dois
 *  pontinhos, sem fundo, na cor do tema. */
function OscixMark({ size = 27, color, strokeWidth = 1.9 }: { size?: number; color: string; strokeWidth?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityLabel="Oscix">
      <Circle cx={12} cy={12} r={8.6} fill="none" stroke={color} strokeWidth={strokeWidth} />
      <Line x1={7.6} y1={16.4} x2={16.4} y2={7.6} stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
      <Circle cx={8.3} cy={8.3} r={1.15} fill={color} />
      <Circle cx={15.7} cy={15.7} r={1.15} fill={color} />
    </Svg>
  );
}

/** Resumo público do estado para o Oscix "ver" os posts recentes. */
function postsSummary(state: ScorpState): string {
  const posts = (state.allPosts.length ? state.allPosts : state.posts).slice(0, 12);
  if (!posts.length) return '(nenhum post carregado neste aparelho agora)';
  return posts.map((p) => {
    const media = p.media?.length || p.imageUrl || p.videoUrl ? ' [com mídia]' : '';
    const text = (p.text || '').replace(/\s+/g, ' ').slice(0, 220);
    return `- @${p.author?.username ?? '?'}: "${text}"${media} (${p.likes ?? 0} curtidas, ${p.comments ?? 0} comentários, ${p.reposts ?? 0} reposts)`;
  }).join('\n');
}

function systemPrompt(state: ScorpState, agent: AgentDef | null, skills: AgentDef[]): string {
  const lines = [
    'Você é o Oscix, a IA oficial da Scorp, rede social criada pelo Italo Silva.',
    'Responda em português brasileiro, direto, humano e minimalista: frases curtas, sem enrolação, sem emoji em excesso e sem negrito desnecessário.',
    'O que a Scorp tem: feed "Seu feed" e "Seguindo", só vídeos curtos, Spaces (áudio ao vivo), comunidades, mensagens diretas, Premium só por código (não se compra), selo dourado só das contas oficiais @scorp e @oscix, e o @muforce é o bot oficial de notícias e memes.',
    'Não invente função que a Scorp não tem, nem conteúdo de foto ou vídeo que você não viu: se um post tiver mídia, diga apenas que tem mídia. Se não souber, diga que não sabe.',
    'Posts recentes públicos da Scorp (autor, texto e contadores). Use quando perguntarem o que está rolando e cite o @ do autor:',
    postsSummary(state),
  ];
  if (agent) lines.push(`Você está atuando como o agente "${agent.name}", criado pelo usuário. Instrução do agente: ${agent.instruction}`);
  if (skills.length) lines.push('Skills de pesquisa ativas (siga ao responder):\n' + skills.map((s) => `- ${s.name}: ${s.instruction}`).join('\n'));
  return lines.join('\n');
}

async function fetchJson(url: string, init: RequestInit, timeoutMs: number): Promise<any> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...init, signal: ctrl.signal });
    const data = await res.json().catch(() => null);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return data;
  } finally { clearTimeout(timer); }
}
const chatText = (data: any): string => {
  const c = data?.choices?.[0]?.message?.content;
  return typeof c === 'string' ? c.trim() : '';
};

type Turn = { role: 'system' | 'user' | 'assistant'; content: string };

/** Rota grátis sem chave (padrão). Modelo de raciocínio: max_tokens generoso,
 *  senão o conteúdo volta vazio. */
async function askKilo(turns: Turn[]): Promise<string> {
  const data = await fetchJson('https://api.kilo.ai/api/gateway/v1/chat/completions', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: 'kilo-auto/free', messages: turns, max_tokens: 2000 }),
  }, 90000);
  const text = chatText(data);
  if (!text) throw new Error('resposta vazia');
  return text;
}

async function askPollinations(turns: Turn[]): Promise<string> {
  const data = await fetchJson('https://text.pollinations.ai/openai', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: 'openai-fast', messages: turns }),
  }, 60000);
  const text = chatText(data) || (typeof data === 'string' ? data.trim() : '');
  if (!text) throw new Error('resposta vazia');
  return text;
}

/** Gemini só com a chave do próprio usuário (guardada no aparelho). */
async function askGemini(key: string, system: string, turns: Turn[]): Promise<string> {
  const data = await fetchJson(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(key)}`,
    {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: turns.filter((t) => t.role !== 'system')
          .map((t) => ({ role: t.role === 'assistant' ? 'model' : 'user', parts: [{ text: t.content }] })),
      }),
    }, 60000);
  const text = (data?.candidates?.[0]?.content?.parts ?? []).map((p: any) => p?.text ?? '').join('').trim();
  if (!text) throw new Error('resposta vazia');
  return text;
}

/** ChatGPT opcional, só com a chave do próprio usuário. */
async function askChatGPT(key: string, turns: Turn[]): Promise<string> {
  const data = await fetchJson('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
    body: JSON.stringify({ model: 'gpt-4o-mini', messages: turns }),
  }, 60000);
  const text = chatText(data);
  if (!text) throw new Error('resposta vazia');
  return text;
}

/** Modo Pesquisa: honesto, com fonte declarada (Wikipedia / posts locais). */
async function askPesquisa(question: string, state: ScorpState): Promise<{ text: string; sources: Source[] }> {
  if (/sc[øo]rp|oscix|muforce|premium|feed|posts?\b|publica/i.test(question)) {
    return {
      text: 'Pelo que está carregado neste aparelho, os posts recentes da Scorp são:\n\n'
        + postsSummary(state)
        + '\n\nFonte: posts recentes da Scorp neste aparelho.',
      sources: [],
    };
  }
  const search = await fetchJson(
    `https://pt.wikipedia.org/w/api.php?action=query&list=search&srlimit=3&format=json&srsearch=${encodeURIComponent(question)}`,
    { headers: { 'Api-User-Agent': 'ScorpApp/Oscix' } }, 20000);
  const hits: { title: string }[] = search?.query?.search ?? [];
  if (!hits.length) {
    return { text: 'Não achei nada sobre isso na Wikipedia. Tenta perguntar de outro jeito, ou troca para o Kilo grátis.', sources: [] };
  }
  const sources = hits.map((h) => ({
    title: h.title,
    url: `https://pt.wikipedia.org/wiki/${encodeURIComponent(h.title.replace(/ /g, '_'))}`,
  }));
  const summary = await fetchJson(
    `https://pt.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(hits[0].title.replace(/ /g, '_'))}`,
    { headers: { 'Api-User-Agent': 'ScorpApp/Oscix' } }, 20000).catch(() => null);
  const extract = typeof summary?.extract === 'string' ? summary.extract.trim() : '';
  return {
    text: (extract || `Achei "${hits[0].title}" na Wikipedia — abre a fonte para ler.`)
      + '\n\nFonte: Wikipedia (toque na fonte abaixo para abrir).',
    sources,
  };
}

/**
 * Sheet cinza opaco, arredondado e DESCOLADO de baixo (margens em volta),
 * subindo com spring, fundo escurecido + blur. Botões limpos, sem caixa.
 */
function DetachedSheet({ visible, onClose, children }: {
  visible: boolean; onClose: () => void; children: React.ReactNode;
}) {
  const { theme } = useTheme(); const insets = useSafeAreaInsets();
  const y = useSharedValue(560);
  useEffect(() => { if (visible) { y.value = 560; y.value = withSpring(0, { damping: 26, stiffness: 260, mass: 0.9 }); } }, [visible, y]);
  const anim = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1, justifyContent: 'flex-end' }}>
        <BlurView intensity={theme.dark ? 36 : 28} tint={theme.dark ? 'dark' : 'light'}
          style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
        <Pressable style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: theme.overlay }}
          onPress={onClose} accessibilityLabel="Fechar" />
        <Animated.View style={[{
          maxHeight: '84%', marginHorizontal: 12, marginBottom: insets.bottom + 12,
          borderRadius: 26, backgroundColor: theme.modal, paddingTop: 10, overflow: 'hidden',
        }, anim]}>
          <View style={{
            alignSelf: 'center', width: 42, height: 5, borderRadius: 3,
            backgroundColor: theme.dark ? 'rgba(255,255,255,0.28)' : 'rgba(0,0,0,0.22)', marginBottom: 6,
          }} />
          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: spacing.xl, paddingBottom: spacing.xl }}>
            {children}
          </ScrollView>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** Linha limpa de sheet: ícone + título/sub, sem caixa em volta. */
function SheetRow({ Icon, title, sub, right, danger, onPress }: {
  Icon?: any; title: string; sub?: string; right?: React.ReactNode; danger?: boolean; onPress: () => void;
}) {
  const { theme } = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityLabel={title}
      style={({ pressed }) => ({
        flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 13,
        opacity: pressed ? 0.6 : 1,
      })}>
      {Icon ? <Icon size={22} color={danger ? theme.danger : theme.text} strokeWidth={1.9} /> : null}
      <View style={{ flex: 1 }}>
        <Text style={{ color: danger ? theme.danger : theme.text, fontSize: 16 }}>{title}</Text>
        {sub ? <Text style={{ color: theme.muted, fontSize: 13, marginTop: 1 }}>{sub}</Text> : null}
      </View>
      {right}
    </Pressable>
  );
}

function SheetTitle({ children }: { children: string }) {
  const { theme } = useTheme();
  return <Text style={{ color: theme.text, fontSize: 18, fontWeight: '600', paddingVertical: 8 }}>{children}</Text>;
}

/** Mensagem entrando: fade + subida suave, sem travar a lista. */
function MsgRow({ msg }: { msg: ChatMsg }) {
  const { theme } = useTheme();
  const o = useSharedValue(0); const ty = useSharedValue(10);
  useEffect(() => {
    o.value = withTiming(1, { duration: 280 });
    ty.value = withTiming(0, { duration: 280 });
  }, [o, ty]);
  const anim = useAnimatedStyle(() => ({ opacity: o.value, transform: [{ translateY: ty.value }] }));

  if (msg.role === 'user') {
    return (
      <Animated.View style={[{ alignItems: 'flex-end', paddingHorizontal: spacing.lg, paddingVertical: 5 }, anim]}>
        <View style={{
          maxWidth: '84%', backgroundColor: theme.dark ? 'rgba(43,46,52,0.85)' : theme.button, borderRadius: 20, borderBottomRightRadius: 6,
          paddingHorizontal: 14, paddingVertical: 10,
        }}>
          <Text style={{ color: theme.text, fontSize: 15.5, lineHeight: 22 }}>{msg.text}</Text>
        </View>
      </Animated.View>
    );
  }
  const M = msg.modelId ? modelOf(msg.modelId) : null;
  return (
    <Animated.View style={[{ paddingHorizontal: spacing.lg, paddingVertical: 7 }, anim]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 5 }}>
        <View style={{
          width: 26, height: 26, borderRadius: 13, backgroundColor: theme.button,
          alignItems: 'center', justifyContent: 'center',
        }}>
          <OscixMark size={16} color={theme.text} strokeWidth={2} />
        </View>
        <Text style={{ color: theme.text, fontSize: 14, fontWeight: '600' }}>Oscix</Text>
        {M ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <M.Icon size={13} color={theme.muted} strokeWidth={1.9} />
            <Text style={{ color: theme.muted, fontSize: 12.5 }}>{msg.modelLabel ?? M.label}</Text>
          </View>
        ) : null}
      </View>
      {msg.note ? <Text style={{ color: theme.faint, fontSize: 12.5, marginBottom: 4 }}>{msg.note}</Text> : null}
      <Text style={{ color: theme.text, fontSize: 15.5, lineHeight: 23,
        ...(theme.dark ? { textShadowColor: 'rgba(0,0,0,0.65)', textShadowRadius: 6, textShadowOffset: { width: 0, height: 1 } } : null) }}>{msg.text}</Text>
      {msg.sources?.length ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
          {msg.sources.map((s) => (
            <Pressable key={s.url} onPress={() => Linking.openURL(s.url).catch(() => {})}
              accessibilityLabel={`Fonte: ${s.title}`}
              style={({ pressed }) => ({
                flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: theme.button,
                borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 7, opacity: pressed ? 0.7 : 1,
              })}>
              <Globe size={14} color={theme.muted} strokeWidth={1.9} />
              <Text numberOfLines={1} style={{ color: theme.buttonText, fontSize: 13, maxWidth: 180 }}>{s.title}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </Animated.View>
  );
}

function TypingDot({ delay }: { delay: number }) {
  const { theme } = useTheme();
  const o = useSharedValue(0.25);
  useEffect(() => {
    o.value = withDelay(delay, withRepeat(
      withSequence(withTiming(1, { duration: 380 }), withTiming(0.25, { duration: 380 })), -1));
  }, [o, delay]);
  const anim = useAnimatedStyle(() => ({ opacity: o.value }));
  return <Animated.View style={[{ width: 7, height: 7, borderRadius: 4, backgroundColor: theme.muted }, anim]} />;
}
function TypingDots() {
  const { theme } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: spacing.lg, paddingVertical: 10 }}>
      <View style={{
        width: 26, height: 26, borderRadius: 13, backgroundColor: theme.button,
        alignItems: 'center', justifyContent: 'center',
      }}>
        <OscixMark size={16} color={theme.text} strokeWidth={2} />
      </View>
      <View style={{ flexDirection: 'row', gap: 5 }}>
        <TypingDot delay={0} /><TypingDot delay={160} /><TypingDot delay={320} />
      </View>
    </View>
  );
}

type SheetKind = 'none' | 'menu' | 'plus' | 'model' | 'createAgent' | 'createSkill' | 'keyGemini' | 'keyChatgpt';

const SUGGESTIONS = [
  'O que está rolando na Scorp agora?',
  'Resume os posts recentes',
  'Como funciona o Premium da Scorp?',
  'Quem foi Santos Dumont?',
];

export default function OscixScreen() {
  const { theme, liquidGlass } = useTheme();
  const insets = useSafeAreaInsets();
  const { state } = useAppState();
  const listRef = useRef<FlatList<ChatMsg>>(null);
  const blurTarget = useRef<React.ComponentRef<typeof View> | null>(null);

  const [msgs, setMsgs] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [model, setModel] = useState<ModelId>('kilo');
  const [agents, setAgents] = useState<AgentDef[]>([]);
  const [skills, setSkills] = useState<AgentDef[]>([]);
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null);
  const [activeSkillIds, setActiveSkillIds] = useState<string[]>([]);
  const [geminiKey, setGeminiKey] = useState('');
  const [chatgptKey, setChatgptKey] = useState('');
  const [sheet, setSheet] = useState<SheetKind>('none');
  const [kbOpen, setKbOpen] = useState(false);
  const [draftName, setDraftName] = useState('');
  const [draftInstruction, setDraftInstruction] = useState('');
  const [draftKey, setDraftKey] = useState('');

  const activeAgent = agents.find((a) => a.id === activeAgentId) ?? null;
  const activeSkills = useMemo(() => skills.filter((s) => activeSkillIds.includes(s.id)), [skills, activeSkillIds]);

  useEffect(() => {
    (async () => {
      try {
        const [a, s, g, c, m, h] = await Promise.all([
          AsyncStorage.getItem(K.agents), AsyncStorage.getItem(K.skills),
          AsyncStorage.getItem(K.geminiKey), AsyncStorage.getItem(K.chatgptKey),
          AsyncStorage.getItem(K.model), AsyncStorage.getItem(K.history),
        ]);
        const parseList = (raw: string | null) => {
          if (!raw) return [];
          try { const v = JSON.parse(raw); return Array.isArray(v)
            ? v.filter((x) => x && typeof x.name === 'string' && typeof x.instruction === 'string')
            : []; } catch { return []; }
        };
        setAgents(parseList(a));
        setSkills(parseList(s));
        if (g) setGeminiKey(g);
        if (c) setChatgptKey(c);
        if (m && MODELS.some((x) => x.id === m)) setModel(m as ModelId);
        if (h) { try { const v = JSON.parse(h);
          if (Array.isArray(v)) setMsgs(v.filter((m) => m && typeof m.text === 'string')); } catch {} }
      } catch {}
    })();
    const show = Keyboard.addListener('keyboardDidShow', () => setKbOpen(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKbOpen(false));
    return () => { show.remove(); hide.remove(); };
  }, []);

  const persistMsgs = useCallback((next: ChatMsg[]) => {
    setMsgs(next);
    AsyncStorage.setItem(K.history, JSON.stringify(next.slice(-60))).catch(() => {});
  }, []);

  const pickModel = (id: ModelId) => {
    if (id === 'gemini' && !geminiKey) { setDraftKey(''); setSheet('keyGemini'); return; }
    if (id === 'chatgpt' && !chatgptKey) { setDraftKey(''); setSheet('keyChatgpt'); return; }
    setModel(id); setSheet('none');
    AsyncStorage.setItem(K.model, id).catch(() => {});
  };

  const saveKey = (which: 'gemini' | 'chatgpt') => {
    const key = draftKey.trim();
    if (!key) return;
    if (which === 'gemini') { setGeminiKey(key); AsyncStorage.setItem(K.geminiKey, key).catch(() => {}); }
    else { setChatgptKey(key); AsyncStorage.setItem(K.chatgptKey, key).catch(() => {}); }
    setDraftKey(''); setModel(which);
    AsyncStorage.setItem(K.model, which).catch(() => {});
    setSheet('none');
  };
  const removeKey = (which: 'gemini' | 'chatgpt') => {
    if (which === 'gemini') { setGeminiKey(''); AsyncStorage.removeItem(K.geminiKey).catch(() => {}); }
    else { setChatgptKey(''); AsyncStorage.removeItem(K.chatgptKey).catch(() => {}); }
    if (model === which) { setModel('kilo'); AsyncStorage.setItem(K.model, 'kilo').catch(() => {}); }
    setSheet('none');
  };

  const saveDef = (kind: 'agent' | 'skill') => {
    const name = draftName.trim(); const instruction = draftInstruction.trim();
    if (!name || !instruction) return;
    const def: AgentDef = { id: uid(), name, instruction };
    if (kind === 'agent') {
      const next = [...agents, def]; setAgents(next); setActiveAgentId(def.id);
      AsyncStorage.setItem(K.agents, JSON.stringify(next)).catch(() => {});
    } else {
      const next = [...skills, def]; setSkills(next); setActiveSkillIds((ids) => [...ids, def.id]);
      AsyncStorage.setItem(K.skills, JSON.stringify(next)).catch(() => {});
    }
    setDraftName(''); setDraftInstruction(''); setSheet('none');
  };
  const deleteDef = (kind: 'agent' | 'skill', id: string) => {
    if (kind === 'agent') {
      const next = agents.filter((a) => a.id !== id); setAgents(next);
      if (activeAgentId === id) setActiveAgentId(null);
      AsyncStorage.setItem(K.agents, JSON.stringify(next)).catch(() => {});
    } else {
      const next = skills.filter((s) => s.id !== id); setSkills(next);
      setActiveSkillIds((ids) => ids.filter((x) => x !== id));
      AsyncStorage.setItem(K.skills, JSON.stringify(next)).catch(() => {});
    }
  };

  const clearChat = () => { persistMsgs([]); setSheet('none'); };

  const send = async (raw?: string) => {
    const question = (raw ?? input).trim();
    if (!question || busy) return;
    setInput(''); setBusy(true);
    const userMsg: ChatMsg = { id: uid(), role: 'user', text: question };
    const history = [...msgs, userMsg];
    persistMsgs(history);

    const system = systemPrompt(state, activeAgent, activeSkills);
    const turns: Turn[] = [
      { role: 'system', content: system },
      ...history.slice(-10).map((m): Turn => ({ role: m.role, content: m.text })),
    ];

    const run = async (id: ModelId): Promise<{ text: string; sources?: Source[] }> => {
      switch (id) {
        case 'kilo': return { text: await askKilo(turns) };
        case 'pollinations': return { text: await askPollinations(turns) };
        case 'gemini': return { text: await askGemini(geminiKey, system, turns) };
        case 'chatgpt': return { text: await askChatGPT(chatgptKey, turns) };
        case 'pesquisa': return askPesquisa(question, state);
      }
    };

    // Cadeia honesta: modelo escolhido → Kilo grátis → Pesquisa com fonte.
    const chain: ModelId[] = [model];
    if (model !== 'kilo' && model !== 'pesquisa') chain.push('kilo');
    if (model !== 'pesquisa') chain.push('pesquisa');

    let answer: ChatMsg | null = null;
    for (const id of chain) {
      try {
        const r = await run(id);
        answer = {
          id: uid(), role: 'assistant', text: r.text, modelId: id,
          modelLabel: modelOf(id).label, sources: r.sources,
          note: id !== model ? `${modelOf(model).label} não respondeu agora — respondi via ${modelOf(id).label}.` : undefined,
        };
        break;
      } catch {}
    }
    if (!answer) {
      answer = {
        id: uid(), role: 'assistant', modelId: 'pesquisa', modelLabel: 'Pesquisa',
        text: 'Não consegui responder agora: a rota grátis e a pesquisa falharam. Confere a conexão e tenta de novo.',
      };
    }
    persistMsgs([...history, answer]);
    setBusy(false);
  };

  const tabBarH = liquidGlass ? 64 + insets.bottom + 12 : 64 + insets.bottom;
  const pageBg = theme.dark ? '#020203' : '#FFFFFF';
  const M = modelOf(model);
  const canSend = input.trim().length > 0 && !busy;

  const field = (value: string, set: (v: string) => void, ph: string, multiline = false, secure = false) => (
    <TextInput value={value} onChangeText={set} placeholder={ph} placeholderTextColor={theme.faint}
      multiline={multiline} secureTextEntry={secure} autoCapitalize="none" autoCorrect={false}
      style={{
        backgroundColor: theme.input, borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 12,
        color: theme.text, fontSize: 15.5, minHeight: multiline ? 96 : undefined,
        textAlignVertical: multiline ? 'top' : 'center', marginBottom: 12,
      }} />
  );
  const saveBtn = (label: string, onPress: () => void, enabled: boolean) => (
    <Pressable onPress={onPress} disabled={!enabled} accessibilityLabel={label}
      style={({ pressed }) => ({
        backgroundColor: enabled ? theme.publish : theme.button, borderRadius: radius.pill,
        height: 50, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.75 : 1,
      })}>
      <Text style={{ color: enabled ? theme.publishText : theme.muted, fontSize: 15, fontWeight: '600' }}>{label}</Text>
    </Pressable>
  );

  return (
    <View style={{ flex: 1, backgroundColor: pageBg }}>
      <BlurTargetView ref={blurTarget} style={{ flex: 1 }}>
      <QuietUniverse />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1, paddingTop: insets.top + 52 }}>
        {msgs.length === 0 ? (
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{
            flexGrow: 1, justifyContent: 'center', paddingHorizontal: spacing.xl, paddingBottom: 24,
          }}>
            <OscixMark size={54} color={theme.text} strokeWidth={1.6} />
            <Text style={{ color: theme.text, fontSize: 27, lineHeight: 34, fontWeight: '600', marginTop: 18 }}>
              O que devemos explorar?
            </Text>
            <Text style={{ color: theme.muted, fontSize: 15, lineHeight: 21, marginTop: 8 }}>
              Pergunta qualquer coisa — respondo de graça, sem pedir chave.
            </Text>
            <View style={{ gap: 10, marginTop: 26 }}>
              {SUGGESTIONS.map((s) => (
                <Pressable key={s} onPress={() => send(s)} accessibilityLabel={s}
                  style={({ pressed }) => ({
                    alignSelf: 'flex-start', backgroundColor: theme.dark ? 'rgba(43,46,52,0.82)' : theme.button, borderRadius: radius.pill,
                    paddingHorizontal: 16, paddingVertical: 11, opacity: pressed ? 0.7 : 1,
                  })}>
                  <Text style={{ color: theme.buttonText, fontSize: 14.5 }}>{s}</Text>
                </Pressable>
              ))}
            </View>
          </ScrollView>
        ) : (
          <FlatList ref={listRef} data={msgs} keyExtractor={(m) => m.id}
            renderItem={({ item }) => <MsgRow msg={item} />}
            ListFooterComponent={busy ? <TypingDots /> : undefined}
            keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingVertical: 10 }}
            onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })} />
        )}

        {/* Caixa grande fixa embaixo, colada acima do teclado / da barra */}
        <View style={{ paddingHorizontal: 12, paddingTop: 6, paddingBottom: kbOpen ? 8 : tabBarH + 8 }}>
          {activeSkills.length ? (
            <Text numberOfLines={1} style={{ color: theme.faint, fontSize: 12.5, marginBottom: 6, marginLeft: 6 }}>
              Skills ativas: {activeSkills.map((s) => s.name).join(' · ')}
            </Text>
          ) : null}
          <View style={{ backgroundColor: theme.dark ? 'rgba(23,25,29,0.9)' : theme.surface, borderRadius: 26, padding: 10,
            borderWidth: 0.5, borderColor: theme.border }}>
            <TextInput value={input} onChangeText={setInput} multiline
              placeholder="Pergunte qualquer coisa" placeholderTextColor={theme.faint}
              style={{
                color: theme.text, fontSize: 16, lineHeight: 22, maxHeight: 120, minHeight: 44,
                paddingHorizontal: 8, paddingTop: 6, textAlignVertical: 'top',
              }} />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 }}>
              <Pressable onPress={() => setSheet('plus')} accessibilityLabel="Agentes e skills"
                style={({ pressed }) => ({
                  width: 38, height: 38, borderRadius: 19, backgroundColor: theme.button,
                  alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.7 : 1,
                })}>
                <Plus size={21} color={theme.buttonText} strokeWidth={1.9} />
              </Pressable>
              <Pressable onPress={() => setSheet('model')} accessibilityLabel={`Modelo: ${M.label}`}
                style={({ pressed }) => ({
                  flexDirection: 'row', alignItems: 'center', gap: 6, height: 38, borderRadius: radius.pill,
                  backgroundColor: theme.button, paddingHorizontal: 13, opacity: pressed ? 0.7 : 1,
                })}>
                <M.Icon size={16} color={theme.buttonText} strokeWidth={1.9} />
                <Text style={{ color: theme.buttonText, fontSize: 14 }}>{M.label}</Text>
                <ChevronDown size={15} color={theme.muted} strokeWidth={1.9} />
              </Pressable>
              <View style={{ flex: 1 }} />
              <Pressable onPress={() => send()} disabled={!canSend} accessibilityLabel="Enviar"
                style={({ pressed }) => ({
                  width: 38, height: 38, borderRadius: 19,
                  backgroundColor: canSend ? theme.publish : theme.button,
                  alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.75 : 1,
                })}>
                <ArrowUp size={20} color={canSend ? theme.publishText : theme.muted} strokeWidth={2.2} />
              </Pressable>
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
      </BlurTargetView>

      {/* Topbar com Gradient Blur progressivo sobre a conversa */}
      <GradientBlurHeader blurTarget={blurTarget} fadeColor={pageBg}
        style={{ position: 'absolute', top: 0, left: 0, right: 0 }}>
        <View style={{ paddingTop: insets.top }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, height: 52, paddingHorizontal: spacing.lg }}>
            <OscixMark size={26} color={theme.text} strokeWidth={2} />
            <View style={{ flex: 1 }}>
              <Text style={{ color: theme.text, fontSize: 17, fontWeight: '600' }}>Oscix</Text>
              <Text numberOfLines={1} style={{ color: theme.muted, fontSize: 12.5 }}>
                {activeAgent ? `Agente: ${activeAgent.name}` : 'IA oficial da Scorp'}
              </Text>
            </View>
            <Pressable onPress={clearChat} hitSlop={10} accessibilityLabel="Nova conversa">
              <SquarePen size={23} color={theme.text} strokeWidth={1.9} />
            </Pressable>
            <Pressable onPress={() => setSheet('menu')} hitSlop={10} accessibilityLabel="Opções do Oscix">
              <EllipsisVertical size={23} color={theme.text} strokeWidth={1.9} />
            </Pressable>
          </View>
        </View>
      </GradientBlurHeader>

      {/* Três pontinhos */}
      <DetachedSheet visible={sheet === 'menu'} onClose={() => setSheet('none')}>
        <SheetTitle>Oscix</SheetTitle>
        <SheetRow Icon={SquarePen} title="Nova conversa" onPress={clearChat} />
        <SheetRow Icon={Bot} title="Criar agente" sub="Muda o jeito do Oscix responder"
          onPress={() => { setDraftName(''); setDraftInstruction(''); setSheet('createAgent'); }} />
        <SheetRow Icon={Search} title="Criar skill de pesquisa" sub="Instrução seguida ao pesquisar"
          onPress={() => { setDraftName(''); setDraftInstruction(''); setSheet('createSkill'); }} />
        <SheetRow Icon={KeyRound} title="Chave do Gemini" sub={geminiKey ? 'Salva neste aparelho' : 'Opcional · só a sua, no aparelho'}
          onPress={() => { setDraftKey(''); setSheet('keyGemini'); }} />
        <SheetRow Icon={Trash2} title="Limpar conversa" danger onPress={clearChat} />
      </DetachedSheet>

      {/* Botão + : agentes e skills selecionáveis + criar */}
      <DetachedSheet visible={sheet === 'plus'} onClose={() => setSheet('none')}>
        <SheetTitle>Agentes</SheetTitle>
        <SheetRow Icon={Bot} title="Oscix padrão" sub="IA oficial da Scorp"
          right={!activeAgent ? <Check size={20} color={theme.text} /> : undefined}
          onPress={() => { setActiveAgentId(null); setSheet('none'); }} />
        {agents.map((a) => (
          <SheetRow key={a.id} Icon={Bot} title={a.name} sub={a.instruction}
            right={(
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                {activeAgentId === a.id ? <Check size={20} color={theme.text} /> : null}
                <Pressable onPress={() => deleteDef('agent', a.id)} hitSlop={8} accessibilityLabel={`Apagar agente ${a.name}`}>
                  <Trash2 size={18} color={theme.muted} strokeWidth={1.9} />
                </Pressable>
              </View>
            )}
            onPress={() => { setActiveAgentId(a.id); setSheet('none'); }} />
        ))}
        <SheetRow Icon={Plus} title="Criar agente"
          onPress={() => { setDraftName(''); setDraftInstruction(''); setSheet('createAgent'); }} />
        <SheetTitle>Skills de pesquisa</SheetTitle>
        {skills.length === 0
          ? <Text style={{ color: theme.muted, fontSize: 14, paddingVertical: 6 }}>Nenhuma skill ainda.</Text>
          : skills.map((s) => (
            <SheetRow key={s.id} Icon={Search} title={s.name} sub={s.instruction}
              right={(
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                  {activeSkillIds.includes(s.id) ? <Check size={20} color={theme.text} /> : null}
                  <Pressable onPress={() => deleteDef('skill', s.id)} hitSlop={8} accessibilityLabel={`Apagar skill ${s.name}`}>
                    <Trash2 size={18} color={theme.muted} strokeWidth={1.9} />
                  </Pressable>
                </View>
              )}
              onPress={() => setActiveSkillIds((ids) =>
                ids.includes(s.id) ? ids.filter((x) => x !== s.id) : [...ids, s.id])} />
          ))}
        <SheetRow Icon={Plus} title="Criar skill de pesquisa"
          onPress={() => { setDraftName(''); setDraftInstruction(''); setSheet('createSkill'); }} />
      </DetachedSheet>

      {/* Seletor de modelo */}
      <DetachedSheet visible={sheet === 'model'} onClose={() => setSheet('none')}>
        <SheetTitle>Modelo</SheetTitle>
        {MODELS.map((m) => (
          <SheetRow key={m.id} Icon={m.Icon} title={m.label} sub={m.sub}
            right={model === m.id ? <Check size={20} color={theme.text} /> : undefined}
            onPress={() => pickModel(m.id)} />
        ))}
      </DetachedSheet>

      {/* Criar agente */}
      <DetachedSheet visible={sheet === 'createAgent'} onClose={() => setSheet('none')}>
        <SheetTitle>Criar agente</SheetTitle>
        <Text style={{ color: theme.muted, fontSize: 14, lineHeight: 20, marginBottom: 14 }}>
          O agente muda o jeito do Oscix responder. Fica salvo neste aparelho.
        </Text>
        {field(draftName, setDraftName, 'Nome do agente')}
        {field(draftInstruction, setDraftInstruction, 'Instrução — ex.: responde como um repórter esportivo, curto e animado', true)}
        {saveBtn('Salvar agente', () => saveDef('agent'), !!draftName.trim() && !!draftInstruction.trim())}
      </DetachedSheet>

      {/* Criar skill de pesquisa */}
      <DetachedSheet visible={sheet === 'createSkill'} onClose={() => setSheet('none')}>
        <SheetTitle>Criar skill de pesquisa</SheetTitle>
        <Text style={{ color: theme.muted, fontSize: 14, lineHeight: 20, marginBottom: 14 }}>
          Instrução que o Oscix segue ao pesquisar e responder. Fica salva neste aparelho.
        </Text>
        {field(draftName, setDraftName, 'Nome da skill')}
        {field(draftInstruction, setDraftInstruction, 'Instrução — ex.: sempre cite a fonte e resuma em 3 linhas', true)}
        {saveBtn('Salvar skill', () => saveDef('skill'), !!draftName.trim() && !!draftInstruction.trim())}
      </DetachedSheet>

      {/* Chave do Gemini (opcional, só a do usuário, no aparelho) */}
      <DetachedSheet visible={sheet === 'keyGemini'} onClose={() => setSheet('none')}>
        <SheetTitle>Gemini com a sua chave</SheetTitle>
        <Text style={{ color: theme.muted, fontSize: 14, lineHeight: 20, marginBottom: 14 }}>
          Opcional. Sem chave, o Oscix usa a rota grátis. A sua chave fica só neste aparelho e nunca sai daqui.
        </Text>
        {field(draftKey, setDraftKey, geminiKey ? 'Nova chave do Gemini' : 'Cole a sua chave do Gemini', false, true)}
        {saveBtn('Salvar no aparelho', () => saveKey('gemini'), !!draftKey.trim())}
        {geminiKey ? <SheetRow Icon={Trash2} title="Remover chave" danger onPress={() => removeKey('gemini')} /> : null}
      </DetachedSheet>

      {/* Chave do ChatGPT (opcional, só a do usuário, no aparelho) */}
      <DetachedSheet visible={sheet === 'keyChatgpt'} onClose={() => setSheet('none')}>
        <SheetTitle>ChatGPT com a sua chave</SheetTitle>
        <Text style={{ color: theme.muted, fontSize: 14, lineHeight: 20, marginBottom: 14 }}>
          Opcional. Sem chave, o Oscix usa a rota grátis. A sua chave fica só neste aparelho e nunca sai daqui.
        </Text>
        {field(draftKey, setDraftKey, chatgptKey ? 'Nova chave do ChatGPT' : 'Cole a sua chave do ChatGPT', false, true)}
        {saveBtn('Salvar no aparelho', () => saveKey('chatgpt'), !!draftKey.trim())}
        {chatgptKey ? <SheetRow Icon={Trash2} title="Remover chave" danger onPress={() => removeKey('chatgpt')} /> : null}
      </DetachedSheet>
    </View>
  );
}
