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
  preto: { name:'preto', dark:true, bg:'#000000', surface:'#16181C', surfaceMuted:'#1D1F23', modal:'#24262B', text:'#E7E9EA', muted:'#71767B', faint:'#5C6068', border:'#2F3336', button:'#2A2D33', buttonText:'#E7E9EA', publish:'#EFF3F4', publishText:'#0F1419', input:'#16181C', skeleton:'#1A1C20', overlay:'rgba(0,0,0,0.68)', danger:'#F4212E', human:'#A855F7', tabIndicator:'#1B3A8A', logo:'#FFF1E7', verifiedBlue:'#1D9BF0', bannerEmpty:'#0F1114' },
  cinza: { name:'cinza', dark:true, bg:'#1E2126', surface:'#272B32', surfaceMuted:'#2D323A', modal:'#24282F', text:'#F5F7FA', muted:'#ADB4BF', faint:'#8B929E', border:'rgba(255,255,255,0.13)', button:'#343A43', buttonText:'#F5F7FA', publish:'#F5F7FA', publishText:'#16181C', input:'#2D323A', skeleton:'#2D323A', overlay:'rgba(14,16,20,0.62)', danger:'#F4212E', human:'#A855F7', tabIndicator:'#1B3A8A', logo:'#FFF1E7', verifiedBlue:'#1D9BF0', bannerEmpty:'#24282F' },
  branco:{ name:'branco',dark:false,bg:'#FFFFFF', surface:'#F7F9F9', surfaceMuted:'#EFF3F4', modal:'#F2F3F5', text:'#0F1419', muted:'#536471', faint:'#8B98A5', border:'#EFF3F4', button:'#EFF3F4', buttonText:'#0F1419', publish:'#0F1419', publishText:'#FFFFFF', input:'#EFF3F4', skeleton:'#EFF3F4', overlay:'rgba(0,0,0,0.42)', danger:'#B8121E', human:'#9333EA', tabIndicator:'#10255E', logo:'#0F1419', verifiedBlue:'#0D6EBD', bannerEmpty:'#EFF3F4' },
};
export const spacing = { xs:4, sm:8, md:12, lg:16, xl:20, xxl:28 } as const;
export const radius = { sm:10, md:16, lg:24, pill:999 } as const;
export const font = { title:20, body:15, small:13, tiny:12 } as const;

interface Ctx { theme: Theme; themeName: ThemeName; setThemeName:(n:ThemeName)=>void;
  swipeGestures: boolean; setSwipeGestures:(v:boolean)=>void;
  hideFeedMetrics: boolean; setHideFeedMetrics:(v:boolean)=>void;
  liquidGlass: boolean; setLiquidGlass:(v:boolean)=>void; ready:boolean; }
const ThemeCtx = createContext<Ctx>({ theme:themes.preto, themeName:'preto', setThemeName:()=>{}, swipeGestures:true, setSwipeGestures:()=>{}, hideFeedMetrics:false, setHideFeedMetrics:()=>{}, liquidGlass:false, setLiquidGlass:()=>{}, ready:false });
export const useTheme = () => useContext(ThemeCtx);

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
