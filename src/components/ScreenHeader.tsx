import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { safeBack } from '@/state/nav';
import { ChevronLeft } from 'lucide-react-native';
import { spacing, useTheme } from '@/theme';
/** Header interno do site: 52px, titulo 17/800, subtitulo cinza opcional. */
export function ScreenHeader({title,subtitle,right}:{title:string;subtitle?:string;right?:React.ReactNode}){
  const {theme}=useTheme();
  return <View style={{flexDirection:'row',alignItems:'center',gap:16,height:52,paddingHorizontal:spacing.lg}}>
    <Pressable onPress={()=>safeBack()} hitSlop={10}><ChevronLeft size={24} color={theme.text}/></Pressable>
    <View style={{flex:1}}>
      <Text style={{color:theme.text,fontWeight:'800',fontSize:17}}>{title}</Text>
      {subtitle?<Text style={{color:theme.muted,fontSize:13}}>{subtitle}</Text>:null}
    </View>{right}
  </View>;
}
