import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ChevronLeft } from 'lucide-react-native';
import { SettingsSectionBody, settingsMeta } from '@/components/SettingsSections';
import { safeBack } from '@/state/nav';
import { spacing } from '@/theme';

/**
 * Página própria de cada opção das Configurações. Design A: Preto de
 * verdade (#000, texto branco) independente do tema do app, sem azul.
 */
const A = { bg: '#000000', text: '#FFFFFF', muted: '#A3A3A3' };

export default function ConfiguracaoSecao(){
  const {secao}=useLocalSearchParams<{secao:string}>();
  const meta=settingsMeta(secao??'');
  return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:A.bg}}>
    <View style={{flexDirection:'row',alignItems:'center',gap:16,height:52,paddingHorizontal:spacing.lg}}>
      <Pressable onPress={()=>safeBack()} hitSlop={10} accessibilityLabel="Voltar">
        <ChevronLeft size={24} color={A.text}/>
      </Pressable>
      <View style={{flex:1}}>
        <Text style={{color:A.text,fontWeight:'800',fontSize:17}}>{meta?.title??'Configurações'}</Text>
        {meta?.sub?<Text style={{color:A.muted,fontSize:13}}>{meta.sub}</Text>:null}
      </View>
    </View>
    <ScrollView contentContainerStyle={{padding:spacing.lg,paddingBottom:60}}>
      <SettingsSectionBody sectionKey={secao??''}/>
    </ScrollView>
  </SafeAreaView>;
}
