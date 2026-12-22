import React from 'react';
import { View } from 'react-native';
import { BlurView } from 'expo-blur';
import { useTheme } from '@/theme';

/**
 * Liquid Glass (opt-in, desativado por padrão): vidro translúcido com blur,
 * brilho de borda e sombra suave, igual ao iOS novo. Desligado, é só a
 * superfície normal do design do site.
 */
export function GlassSurface({children,style,corner=999,fallbackBg}:
  {children?:React.ReactNode;style?:any;corner?:number;fallbackBg?:string}){
  const {theme,liquidGlass}=useTheme();
  if(!liquidGlass) return <View style={[{backgroundColor:fallbackBg??theme.button,borderRadius:corner},style]}>{children}</View>;
  return <BlurView intensity={theme.dark?42:55} tint={theme.dark?'dark':'light'}
    style={[{borderRadius:corner,overflow:'hidden',borderWidth:1,
      borderColor:theme.dark?'rgba(255,255,255,0.28)':'rgba(255,255,255,0.65)',
      backgroundColor:theme.dark?'rgba(255,255,255,0.10)':'rgba(255,255,255,0.35)',
      shadowColor:'#000',shadowOpacity:0.25,shadowRadius:14,shadowOffset:{width:0,height:6},elevation:6},style]}>
    {children}</BlurView>;
}
