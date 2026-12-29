import React from 'react';
import { Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { safeBack } from '@/state/nav';
import { SpaceSheet } from '@/components/SpaceSheet';
import { ScreenHeader } from '@/components/ScreenHeader';
import { useTheme } from '@/theme';
import { SafeAreaView } from 'react-native-safe-area-context';
/** Deep link do Space: pagina com cabecalho atras da folha — fechar a
 * folha nunca deixa pagina preta/vazia (volta p/ onde estava). */
export default function SpaceRoute(){
  const {theme}=useTheme(); const {id}=useLocalSearchParams<{id:string}>();
  return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:theme.bg}}>
    <ScreenHeader title="Space" subtitle="Ao vivo"/>
    <View style={{flex:1,alignItems:'center',justifyContent:'center',padding:32}}>
      <Text style={{color:theme.muted,textAlign:'center',lineHeight:20}}>Abrindo a sala…</Text>
    </View>
    <SpaceSheet spaceId={id??null} onClose={()=>safeBack()}/>
  </SafeAreaView>;
}
