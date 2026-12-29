/**
 * Design system centralizado da Scorp (regras do Italo 27-28/12, site atual).
 * Dois temas (00:13): só Preto e Branco; Cinza/Escuro antigos migram p/ Preto. Botão primário
 * BRANCO texto escuro nos escuros, PRETO texto branco no Branco — sem azul
 * no chrome (azul só no selo Premium e na cor de destaque escolhida).
 * Modal/sheet na cor do tema (theme.modal), fundo só escurecido de leve
 * (theme.overlay). Abas com traço branco de 4px na largura do texto (X preto).
 * Personalização: cor de destaque grátis (azul/vermelho/roxo/laranja/verde)
 * em theme.accent (@/#/links); coração colorido só Premium (heartColor).
 * Ícones: Lucide como família ÚNICA (lucide-react-native).
 */
import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type ThemeName = 'cinza' | 'preto' | 'branco' | 'escuro';
export type AccentName = 'neutro' | 'azul' | 'vermelho' | 'roxo' | 'laranja' | 'verde';
export type HeartColorName = 'padrao' | AccentName;
export type TextSizeName = 'pequeno' | 'padrao' | 'grande';

export const ACCENTS: { key: AccentName; label: string; color: string }[] = [
  { key: 'neutro', label: 'Branco/preto', color: '' },
  { key: 'azul', label: 'Azul', color: '#1D9BF0' },
  { key: 'vermelho', label: 'Vermelho', color: '#F4212E' },
  { key: 'roxo', label: 'Roxo', color: '#7856FF' },
  { key: 'laranja', label: 'Laranja', color: '#FF7A00' },
  { key: 'verde', label: 'Verde', color: '#00BA7C' },
];
export const accentColor = (n: AccentName) => ACCENTS.find(a => a.key === n)?.color ?? '';
/** Coração padrão (sem Premium e opção "Padrão" do Premium). */
export const HEART_DEFAULT = ''; // '' = cor do tema (branco no Preto, preto no Branco); colorido só Premium escolhendo
export const HEART_COLORS: { key: HeartColorName; label: string; color: string }[] = [
  { key: 'padrao', label: 'Tema', color: HEART_DEFAULT },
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
  cinza: { name:'preto', dark:true, bg:'#000000', surface:'#16181C', surfaceMuted:'#202327', modal:'#16181C', text:'#E7E9EA', muted:'#71767B', faint:'#71767B', border:'#2F3336', button:'#FFFFFF', buttonText:'#000000', publish:'#FFFFFF', publishText:'#000000', input:'#202327', skeleton:'#16181C', overlay:'rgba(91,112,131,0.35)', danger:'#F4212E', human:'#A855F7', tabIndicator:'#FFFFFF', logo:'#FFFFFF', verifiedBlue:'#1D9BF0', bannerEmpty:'#333639', accent:'#FFFFFF' }, // legado = Preto
  preto: { name:'preto', dark:true, bg:'#000000', surface:'#16181C', surfaceMuted:'#202327', modal:'#16181C', text:'#E7E9EA', muted:'#71767B', faint:'#71767B', border:'#2F3336', button:'#FFFFFF', buttonText:'#000000', publish:'#FFFFFF', publishText:'#000000', input:'#202327', skeleton:'#16181C', overlay:'rgba(91,112,131,0.35)', danger:'#F4212E', human:'#A855F7', tabIndicator:'#FFFFFF', logo:'#FFFFFF', verifiedBlue:'#1D9BF0', bannerEmpty:'#333639', accent:'#FFFFFF' },
  branco: { name:'branco', dark:false, bg:'#FFFFFF', surface:'#F7F9FA', surfaceMuted:'#E9EEF1', modal:'#FFFFFF', text:'#0F1419', muted:'#536471', faint:'#8A9099', border:'#EFF3F4', button:'#0F1419', buttonText:'#FFFFFF', publish:'#0F1419', publishText:'#FFFFFF', input:'#EFF3F4', skeleton:'#EBEBEB', overlay:'rgba(0,0,0,0.38)', danger:'#C62F3B', human:'#9333EA', tabIndicator:'#0F1419', logo:'#0F1419', verifiedBlue:'#1D9BF0', bannerEmpty:'#EFF3F4', accent:'#0F1419' },
  // legado: 'escuro' antigo = Preto de verdade
  escuro: { name:'escuro', dark:true, bg:'#000000', surface:'#16181C', surfaceMuted:'#202327', modal:'#16181C', text:'#E7E9EA', muted:'#71767B', faint:'#71767B', border:'#2F3336', button:'#FFFFFF', buttonText:'#000000', publish:'#FFFFFF', publishText:'#000000', input:'#202327', skeleton:'#16181C', overlay:'rgba(91,112,131,0.35)', danger:'#F4212E', human:'#A855F7', tabIndicator:'#FFFFFF', logo:'#FFFFFF', verifiedBlue:'#1D9BF0', bannerEmpty:'#333639', accent:'#FFFFFF' },
};
/** Escala única de espaçamento (sistema visual do Italo): só 4/8/12/16/24/32. */
export const spacing = { xs:4, sm:8, md:12, lg:16, xl:24, xxl:32 } as const;
/** Cantos: botões 10-14, cards 14-20, modais 20-26. Pill é a identidade dos botões do site. */
export const radius = { sm:10, button:12, md:16, card:16, lg:24, modal:28, pill:999 } as const;
/** Tipografia no padrão do site: corpo ~14 (texto menor), secundário 12-13. Uma família só (sistema). */
export const font = { display:26, title:20, subtitle:17, body:15, small:13, tiny:12 } as const;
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
  accent:'#FFFFFF', accentName:'neutro', setAccentName:()=>{},
  heartColor:HEART_DEFAULT, heartColorName:'padrao', setHeartColorName:()=>{},
  textSize:'padrao', textScale:1, setTextSize:()=>{},
  reduceAnimations:false, setReduceAnimations:()=>{},
  swipeGestures:true, setSwipeGestures:()=>{}, hideFeedMetrics:false, setHideFeedMetrics:()=>{},
  liquidGlass:false, setLiquidGlass:()=>{}, ready:false });
export const useTheme = () => useContext(ThemeCtx);

const isAccent = (v:string|null): v is AccentName => ACCENTS.some(a=>a.key===v);
const isHeart = (v:string|null): v is HeartColorName => HEART_COLORS.some(c=>c.key===v);
const isTextSize = (v:string|null): v is TextSizeName => v==='pequeno'||v==='padrao'||v==='grande';

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [themeName, setName] = useState<ThemeName>('preto');
  const [accentName, setAccent] = useState<AccentName>('neutro');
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
      if (t==='branco'||t==='preto') setName(t);
      else if (t==='cinza'||t==='escuro') { setName('preto');
        AsyncStorage.setItem('scorp.theme','preto').catch(()=>{}); }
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
    const base = themes[themeName]??themes.preto;
    const accent = accentName==='neutro'?base.text:accentColor(accentName);
    return {
      // accent embutido no tema: theme.accent (@/#/links/destaques)
      // segue a cor escolhida sem mudar quem consome.
      theme: { ...base, accent },
      themeName, ready, accent, accentName,
      heartColor: heartColorOf(heartColorName), heartColorName,
      textSize, textScale: TEXT_SCALES[textSize]??1, reduceAnimations,
      swipeGestures, hideFeedMetrics, liquidGlass,
      setThemeName:(n)=>{ const v=n==='branco'?'branco':'preto'; setName(v); n=v; AsyncStorage.setItem('scorp.theme',n).catch(()=>{}); },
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
