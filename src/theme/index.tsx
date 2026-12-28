/**
 * Design system centralizado da Scorp (regras do Italo, site 51adab1).
 * Temas SÓ Branco e Escuro: Escuro = preto de verdade (bg #000, superfícies
 * pretas neutras, sem cinza/azulado), Branco = #FFFFFF. Quem estava em
 * "preto"/"cinza" migra para Escuro na leitura do AsyncStorage.
 * Botões padronizados: primário azul #1D9BF0 (publish), secundário branco
 * no Escuro / claro no Branco (button). Modal cinza opaco #2A2D31 é a
 * única exceção e continua nos dois temas.
 * Personalização: cor de destaque grátis (azul/vermelho/roxo/laranja/verde)
 * exposta como `accent` no contexto E em theme.accent/tabIndicator (linha
 * das abas já consome tabIndicator); coração do curtir colorido só Premium
 * (heartColor — quem consome decide pelo state.me.premium, padrão vermelho).
 * Ícones: Lucide como família ÚNICA (lucide-react-native).
 */
import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type ThemeName = 'cinza' | 'preto' | 'branco' | 'escuro';
export type AccentName = 'azul' | 'vermelho' | 'roxo' | 'laranja' | 'verde';
export type HeartColorName = 'padrao' | AccentName;
export type TextSizeName = 'pequeno' | 'padrao' | 'grande';

export const ACCENTS: { key: AccentName; label: string; color: string }[] = [
  { key: 'azul', label: 'Azul', color: '#1D9BF0' },
  { key: 'vermelho', label: 'Vermelho', color: '#F4212E' },
  { key: 'roxo', label: 'Roxo', color: '#7856FF' },
  { key: 'laranja', label: 'Laranja', color: '#FF7A00' },
  { key: 'verde', label: 'Verde', color: '#00BA7C' },
];
export const accentColor = (n: AccentName) => ACCENTS.find(a => a.key === n)?.color ?? '#1D9BF0';
/** Coração padrão (sem Premium e opção "Padrão" do Premium). */
export const HEART_DEFAULT = '#E5484D';
export const HEART_COLORS: { key: HeartColorName; label: string; color: string }[] = [
  { key: 'padrao', label: 'Padrão', color: HEART_DEFAULT },
  ...ACCENTS,
];
export const heartColorOf = (n: HeartColorName) =>
  HEART_COLORS.find(c => c.key === n)?.color ?? HEART_DEFAULT;
export const TEXT_SCALES: Record<TextSizeName, number> = { pequeno: 0.92, padrao: 1, grande: 1.12 };

export interface Theme {
  name: ThemeName; dark: boolean;
  bg: string; surface: string; surfaceMuted: string; modal: string;
  text: string; muted: string; faint: string; border: string;
  button: string; buttonText: string; publish: string; publishText: string;
  input: string; skeleton: string; overlay: string; danger: string; human: string;
  tabIndicator: string; logo: string; verifiedBlue: string; bannerEmpty: string;
  /** Cor de destaque escolhida (grátis). @/#/links/destaques usam esta. */
  accent: string;
}
export const themes: Record<ThemeName, Theme> = {
  // Regras 27-28/12: tres temas. Cinza escuro fundo #26292f elevado #2f333a;
  // Preto #000 modal #141518; Branco #fff elevado #f7f9fa. Botao primario
  // BRANCO texto escuro nos escuros, PRETO texto branco no Branco (sem azul).
  cinza: { name:'cinza', dark:true, bg:'#26292F', surface:'#2F333A', surfaceMuted:'#363B44', modal:'#2F333A', text:'#FFFFFF', muted:'#B8BDC4', faint:'#8A9099', border:'#3A3F47', button:'#FFFFFF', buttonText:'#111111', publish:'#FFFFFF', publishText:'#111111', input:'#2F333A', skeleton:'#363B44', overlay:'rgba(0,0,0,0.55)', danger:'#F4212E', human:'#A855F7', tabIndicator:'#FFFFFF', logo:'#FFFFFF', verifiedBlue:'#1D9BF0', bannerEmpty:'#2F333A', accent:'#1D9BF0' },
  preto: { name:'preto', dark:true, bg:'#000000', surface:'#0D0E10', surfaceMuted:'#16181B', modal:'#141518', text:'#FFFFFF', muted:'#A3A3A3', faint:'#737373', border:'#262626', button:'#FFFFFF', buttonText:'#000000', publish:'#FFFFFF', publishText:'#000000', input:'#141414', skeleton:'#1A1A1A', overlay:'rgba(0,0,0,0.62)', danger:'#E5484D', human:'#A855F7', tabIndicator:'#FFFFFF', logo:'#FFFFFF', verifiedBlue:'#1D9BF0', bannerEmpty:'#141414', accent:'#1D9BF0' },
  branco: { name:'branco', dark:false, bg:'#FFFFFF', surface:'#F7F9FA', surfaceMuted:'#EFF3F4', modal:'#FFFFFF', text:'#0F1419', muted:'#536471', faint:'#8A9099', border:'#EFF3F4', button:'#0F1419', buttonText:'#FFFFFF', publish:'#0F1419', publishText:'#FFFFFF', input:'#EFF3F4', skeleton:'#EBEBEB', overlay:'rgba(0,0,0,0.40)', danger:'#C62F3B', human:'#9333EA', tabIndicator:'#0F1419', logo:'#0F1419', verifiedBlue:'#1D9BF0', bannerEmpty:'#EFF3F4', accent:'#1D9BF0' },
  // legado: 'escuro' antigo = Preto de verdade
  escuro: { name:'escuro', dark:true, bg:'#000000', surface:'#0D0E10', surfaceMuted:'#16181B', modal:'#141518', text:'#FFFFFF', muted:'#A3A3A3', faint:'#737373', border:'#262626', button:'#FFFFFF', buttonText:'#000000', publish:'#FFFFFF', publishText:'#000000', input:'#141414', skeleton:'#1A1A1A', overlay:'rgba(0,0,0,0.62)', danger:'#E5484D', human:'#A855F7', tabIndicator:'#FFFFFF', logo:'#FFFFFF', verifiedBlue:'#1D9BF0', bannerEmpty:'#141414', accent:'#1D9BF0' },
};
/** Escala única de espaçamento (sistema visual do Italo): só 4/8/12/16/24/32. */
export const spacing = { xs:4, sm:8, md:12, lg:16, xl:24, xxl:32 } as const;
/** Cantos: botões 10-14, cards 14-20, modais 20-26. Pill é a identidade dos botões do site. */
export const radius = { sm:10, button:12, md:16, card:16, lg:24, modal:24, pill:999 } as const;
/** Tipografia no padrão do site: corpo ~14 (texto menor), secundário 12-13. Uma família só (sistema). */
export const font = { display:26, title:22, subtitle:17, body:14, small:13, tiny:12 } as const;
export const lineHeight = { display:32, title:28, subtitle:22, body:20, small:17, tiny:16 } as const;

interface Ctx { theme: Theme; themeName: ThemeName; setThemeName:(n:ThemeName)=>void;
  accent: string; accentName: AccentName; setAccentName:(n:AccentName)=>void;
  heartColor: string; heartColorName: HeartColorName; setHeartColorName:(n:HeartColorName)=>void;
  textSize: TextSizeName; textScale: number; setTextSize:(n:TextSizeName)=>void;
  reduceAnimations: boolean; setReduceAnimations:(v:boolean)=>void;
  swipeGestures: boolean; setSwipeGestures:(v:boolean)=>void;
  hideFeedMetrics: boolean; setHideFeedMetrics:(v:boolean)=>void;
  liquidGlass: boolean; setLiquidGlass:(v:boolean)=>void; ready:boolean; }
export const ThemeCtx = createContext<Ctx>({ theme:themes.escuro, themeName:'escuro', setThemeName:()=>{},
  accent:'#1D9BF0', accentName:'azul', setAccentName:()=>{},
  heartColor:HEART_DEFAULT, heartColorName:'padrao', setHeartColorName:()=>{},
  textSize:'padrao', textScale:1, setTextSize:()=>{},
  reduceAnimations:false, setReduceAnimations:()=>{},
  swipeGestures:true, setSwipeGestures:()=>{}, hideFeedMetrics:false, setHideFeedMetrics:()=>{},
  liquidGlass:false, setLiquidGlass:()=>{}, ready:false });
export const useTheme = () => useContext(ThemeCtx);
/** Modal/sheet: cinza opaco #2A2D31 nos DOIS temas (exceção do Italo).
 *  Dentro do sheet o texto é sempre claro, mesmo no tema branco.
 *  Primário dentro do sheet também é o azul padronizado. */
export const sheetColors = { bg:'#2A2D31', text:'#F2F3F5', muted:'#B9BFC7', faint:'#9BA1A8',
  button:'#3A3E45', buttonText:'#F2F3F5', surface:'#34383F', surfaceMuted:'#3A3E45',
  input:'#34383F', skeleton:'#3A3E45', border:'rgba(255,255,255,0.12)',
  publish:'#FFFFFF', publishText:'#111111' } as const;

const isAccent = (v:string|null): v is AccentName => ACCENTS.some(a=>a.key===v);
const isHeart = (v:string|null): v is HeartColorName => HEART_COLORS.some(c=>c.key===v);
const isTextSize = (v:string|null): v is TextSizeName => v==='pequeno'||v==='padrao'||v==='grande';

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [themeName, setName] = useState<ThemeName>('cinza');
  const [accentName, setAccent] = useState<AccentName>('azul');
  const [heartColorName, setHeart] = useState<HeartColorName>('padrao');
  const [textSize, setText] = useState<TextSizeName>('padrao');
  const [reduceAnimations, setReduce] = useState(false);
  const [swipeGestures, setSwipe] = useState(true);
  const [hideFeedMetrics, setHideMetrics] = useState(false); // padrao: desativado (metricas visiveis)
  const [liquidGlass, setGlass] = useState(false); // padrao: DESATIVADO, usuario ativa nas Configuracoes
  const [ready, setReady] = useState(false);
  useEffect(() => { (async () => {
    try {
      const [t,ac,hc,ts,ra,g,m,lg] = await Promise.all([
        AsyncStorage.getItem('scorp.theme'), AsyncStorage.getItem('scorp.accent'),
        AsyncStorage.getItem('scorp.heartColor'), AsyncStorage.getItem('scorp.textSize'),
        AsyncStorage.getItem('scorp.reduceAnimations'), AsyncStorage.getItem('scorp.swipeGestures'),
        AsyncStorage.getItem('scorp.hideFeedMetrics'), AsyncStorage.getItem('scorp.liquidGlass')]);
      // Migração: temas antigos preto/cinza viram Escuro (e grava o novo nome).
      if (t==='branco'||t==='preto'||t==='cinza') setName(t);
      else if (t==='escuro') { setName('cinza'); AsyncStorage.setItem('scorp.theme','cinza').catch(()=>{}); }
      if (isAccent(ac)) setAccent(ac);
      if (isHeart(hc)) setHeart(hc);
      if (isTextSize(ts)) setText(ts);
      if (ra!==null) setReduce(ra==='1');
      if (g!==null) setSwipe(g==='1');
      if (m!==null) setHideMetrics(m==='1');
      if (lg!==null) setGlass(lg==='1');
    } catch {} finally { setReady(true); }
  })(); }, []);
  const value = useMemo<Ctx>(() => {
    const accent = accentColor(accentName);
    return {
      // accent embutido no tema: tabIndicator (linha das abas) e theme.accent
      // (@/#/links/destaques) seguem a cor escolhida sem mudar quem consome.
      theme: { ...themes[themeName], accent },
      themeName, ready, accent, accentName,
      heartColor: heartColorOf(heartColorName), heartColorName,
      textSize, textScale: TEXT_SCALES[textSize], reduceAnimations,
      swipeGestures, hideFeedMetrics, liquidGlass,
      setThemeName:(n)=>{ setName(n); AsyncStorage.setItem('scorp.theme',n).catch(()=>{}); },
      setAccentName:(n)=>{ setAccent(n); AsyncStorage.setItem('scorp.accent',n).catch(()=>{}); },
      setHeartColorName:(n)=>{ setHeart(n); AsyncStorage.setItem('scorp.heartColor',n).catch(()=>{}); },
      setTextSize:(n)=>{ setText(n); AsyncStorage.setItem('scorp.textSize',n).catch(()=>{}); },
      setReduceAnimations:(v)=>{ setReduce(v); AsyncStorage.setItem('scorp.reduceAnimations',v?'1':'0').catch(()=>{}); },
      setSwipeGestures:(v)=>{ setSwipe(v); AsyncStorage.setItem('scorp.swipeGestures',v?'1':'0').catch(()=>{}); },
      setHideFeedMetrics:(v)=>{ setHideMetrics(v); AsyncStorage.setItem('scorp.hideFeedMetrics',v?'1':'0').catch(()=>{}); },
      setLiquidGlass:(v)=>{ setGlass(v); AsyncStorage.setItem('scorp.liquidGlass',v?'1':'0').catch(()=>{}); },
    };
  }, [themeName, accentName, heartColorName, textSize, reduceAnimations, swipeGestures, hideFeedMetrics, liquidGlass, ready]);
  return <ThemeCtx.Provider value={value}>{children}</ThemeCtx.Provider>;
}
