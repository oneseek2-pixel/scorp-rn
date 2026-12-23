/**
 * Design system centralizado da Scørp.
 * Tokens reais da auditoria em docs/referencia-site/TOKENS.md (lights-out/dim/light).
 * CTA/publicar do site: branco-quase no tema preto, preto no branco. Mude SÓ aqui.
 * Regras do Italo: sem linhas/contornos azuis; botões cinza sem contorno;
 * publicar preto; modais cinza opacos arredondados subindo de baixo;
 * cores só cinza/preto/branco (exceção: selo roxo de humano real).
 * Ícones: Lucide como família ÚNICA (lucide-react-native).
 */
import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type ThemeName = 'preto' | 'cinza' | 'branco';
export interface Theme {
  name: ThemeName; dark: boolean;
  bg: string; surface: string; surfaceMuted: string; modal: string;
  text: string; muted: string; faint: string; border: string;
  button: string; buttonText: string; publish: string; publishText: string;
  input: string; skeleton: string; overlay: string; danger: string; human: string;
  tabIndicator: string; logo: string; verifiedBlue: string; bannerEmpty: string;
}
export const themes: Record<ThemeName, Theme> = {
  preto: { name:'preto', dark:true, bg:'#0B0C0E', surface:'#17191D', surfaceMuted:'#1F2227', modal:'#2A2D31', text:'#EDEEF0', muted:'#9BA1A8', faint:'#767D86', border:'#26292F', button:'#2B2E34', buttonText:'#EDEEF0', publish:'#F2F3F5', publishText:'#141619', input:'#17191D', skeleton:'#1C1F24', overlay:'rgba(0,0,0,0.62)', danger:'#E5484D', human:'#A855F7', tabIndicator:'#EDEEF0', logo:'#FFF1E7', verifiedBlue:'#1D9BF0', bannerEmpty:'#141619' },
  cinza: { name:'cinza', dark:true, bg:'#202329', surface:'#282C33', surfaceMuted:'#2F343D', modal:'#2A2D31', text:'#F2F3F5', muted:'#B4BAC3', faint:'#9299A4', border:'rgba(255,255,255,0.10)', button:'#353B45', buttonText:'#F2F3F5', publish:'#F2F3F5', publishText:'#1B1E23', input:'#2F343D', skeleton:'#2F343D', overlay:'rgba(12,14,17,0.58)', danger:'#E5484D', human:'#A855F7', tabIndicator:'#F2F3F5', logo:'#FFF1E7', verifiedBlue:'#1D9BF0', bannerEmpty:'#262A31' },
  branco:{ name:'branco',dark:false,bg:'#FCFCFD', surface:'#F4F5F7', surfaceMuted:'#ECEEF1', modal:'#2A2D31', text:'#17191D', muted:'#565D66', faint:'#767D86', border:'#E3E6EA', button:'#ECEEF1', buttonText:'#17191D', publish:'#17191D', publishText:'#FFFFFF', input:'#ECEEF1', skeleton:'#ECEEF1', overlay:'rgba(20,22,25,0.40)', danger:'#C62F3B', human:'#9333EA', tabIndicator:'#17191D', logo:'#17191D', verifiedBlue:'#0D6EBD', bannerEmpty:'#ECEEF1' },
};
/** Escala única de espaçamento (sistema visual do Italo): só 4/8/12/16/24/32. */
export const spacing = { xs:4, sm:8, md:12, lg:16, xl:24, xxl:32 } as const;
/** Cantos: botões 10-14, cards 14-20, modais 20-26. Pill é a identidade dos botões do site. */
export const radius = { sm:10, button:12, md:16, card:16, lg:24, modal:24, pill:999 } as const;
/** Tipografia: títulos 24-32, subtítulos 16-20, corpo 14-16, secundário 12-13. Uma família só (sistema). */
export const font = { display:28, title:24, subtitle:18, body:15, small:13, tiny:12 } as const;
export const lineHeight = { display:34, title:30, subtitle:24, body:21, small:18, tiny:16 } as const;

interface Ctx { theme: Theme; themeName: ThemeName; setThemeName:(n:ThemeName)=>void;
  swipeGestures: boolean; setSwipeGestures:(v:boolean)=>void;
  hideFeedMetrics: boolean; setHideFeedMetrics:(v:boolean)=>void;
  liquidGlass: boolean; setLiquidGlass:(v:boolean)=>void; ready:boolean; }
export const ThemeCtx = createContext<Ctx>({ theme:themes.preto, themeName:'preto', setThemeName:()=>{}, swipeGestures:true, setSwipeGestures:()=>{}, hideFeedMetrics:false, setHideFeedMetrics:()=>{}, liquidGlass:false, setLiquidGlass:()=>{}, ready:false });
export const useTheme = () => useContext(ThemeCtx);
/** Modal/sheet: cinza opaco #2A2D31 nos TRÊS temas (regra do Italo).
 *  Dentro do sheet o texto é sempre claro, mesmo no tema branco. */
export const sheetColors = { bg:'#2A2D31', text:'#F2F3F5', muted:'#B9BFC7', faint:'#9BA1A8',
  button:'#3A3E45', buttonText:'#F2F3F5', surface:'#34383F', surfaceMuted:'#3A3E45',
  input:'#34383F', skeleton:'#3A3E45', border:'rgba(255,255,255,0.12)',
  publish:'#F2F3F5', publishText:'#17191D' } as const;

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [themeName, setName] = useState<ThemeName>('preto');
  const [swipeGestures, setSwipe] = useState(true);
  const [hideFeedMetrics, setHideMetrics] = useState(false); // padrao: desativado (metricas visiveis)
  const [liquidGlass, setGlass] = useState(false); // padrao: DESATIVADO, usuario ativa nas Configuracoes
  const [ready, setReady] = useState(false);
  useEffect(() => { (async () => {
    try {
      const [t,g,m,lg] = await Promise.all([AsyncStorage.getItem('scorp.theme'), AsyncStorage.getItem('scorp.swipeGestures'), AsyncStorage.getItem('scorp.hideFeedMetrics'), AsyncStorage.getItem('scorp.liquidGlass')]);
      if (t==='preto'||t==='cinza'||t==='branco') setName(t);
      if (g!==null) setSwipe(g==='1');
      if (m!==null) setHideMetrics(m==='1');
      if (lg!==null) setGlass(lg==='1');
    } catch {} finally { setReady(true); }
  })(); }, []);
  const value = useMemo<Ctx>(() => ({
    theme: themes[themeName], themeName, ready, swipeGestures, hideFeedMetrics, liquidGlass,
    setThemeName:(n)=>{ setName(n); AsyncStorage.setItem('scorp.theme',n).catch(()=>{}); },
    setSwipeGestures:(v)=>{ setSwipe(v); AsyncStorage.setItem('scorp.swipeGestures',v?'1':'0').catch(()=>{}); },
    setHideFeedMetrics:(v)=>{ setHideMetrics(v); AsyncStorage.setItem('scorp.hideFeedMetrics',v?'1':'0').catch(()=>{}); },
    setLiquidGlass:(v)=>{ setGlass(v); AsyncStorage.setItem('scorp.liquidGlass',v?'1':'0').catch(()=>{}); },
  }), [themeName, swipeGestures, hideFeedMetrics, liquidGlass, ready]);
  return <ThemeCtx.Provider value={value}>{children}</ThemeCtx.Provider>;
}
