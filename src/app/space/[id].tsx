import React from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { safeBack } from '@/state/nav';
import { SpaceSheet } from '@/components/SpaceSheet';
import { useTheme } from '@/theme';
/** Deep link do Space abre em modal/sheet igual ao site, não página completa. */
export default function SpaceRoute(){
  const {theme}=useTheme(); const {id}=useLocalSearchParams<{id:string}>();
  return <View style={{flex:1,backgroundColor:theme.bg}}>
    <SpaceSheet spaceId={id??null} onClose={()=>safeBack()}/></View>;
}
