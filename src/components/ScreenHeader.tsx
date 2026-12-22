import React from 'react';
import { Text, View } from 'react-native';
import { router } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import Animated, { interpolate, useAnimatedStyle } from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';
import { spacing, useTheme } from '@/theme';
import { IconButton } from './buttons';
/**
 * Header interno do site: 52px, titulo 17/800, subtitulo cinza opcional.
 * Botão voltar = IconButton com alvo 48dp/44pt (M3/HIG). Com scrollY, o
 * título encolhe ao rolar (HIG large title → inline; só transform/opacity).
 */
export function ScreenHeader({title,subtitle,right,scrollY}:
  {title:string;subtitle?:string;right?:React.ReactNode;scrollY?:SharedValue<number>}){
  const {theme}=useTheme();
  const titleAnim=useAnimatedStyle(()=>{
    const y=scrollY?.value??0;
    return { transform:[{scale:interpolate(y,[0,80],[1,0.88],'clamp')}],
      opacity:interpolate(y,[0,80],[1,0.85],'clamp') };
  });
  return <View style={{flexDirection:'row',alignItems:'center',gap:2,height:52,paddingHorizontal:spacing.sm}}>
    <IconButton label="Voltar" onPress={()=>router.back()}>
      <ChevronLeft size={26} color={theme.text}/>
    </IconButton>
    <Animated.View style={[{flex:1,transformOrigin:'left center'},titleAnim]}>
      <Text style={{color:theme.text,fontWeight:'800',fontSize:17}}>{title}</Text>
      {subtitle?<Text style={{color:theme.muted,fontSize:13}}>{subtitle}</Text>:null}
    </Animated.View>{right}
  </View>;
}
