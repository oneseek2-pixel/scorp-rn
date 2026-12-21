import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Logo } from '@/components/ui';
import { spacing, useTheme } from '@/theme';
export default function Sobre(){
  const {theme}=useTheme();
  return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:theme.bg}}>
    <ScreenHeader title="Sobre"/>
    <ScrollView contentContainerStyle={{padding:spacing.xl,gap:16,alignItems:'center'}}>
      <Logo size={72}/>
      <Text style={{color:theme.text,fontWeight:'800',fontSize:24}}>Scørp</Text>
      <Text style={{color:theme.muted,lineHeight:22,textAlign:'center'}}>
        Rede social brasileira de posts, vídeos curtos, mensagens e Spaces.
        App nativo React Native, mesmo design do site, sem WebView.</Text>
      <View style={{alignSelf:'stretch',backgroundColor:theme.surface,borderRadius:16,padding:spacing.lg,gap:8}}>
        <Text style={{color:theme.text,fontWeight:'700'}}>Versão 6.0.5</Text>
        <Text style={{color:theme.muted,lineHeight:20}}>
          Perfil, comentários, vídeos curtos, mensagens, busca, salvos e Premium
          ligados ao servidor. Premium não se compra: ativa por código ou fila gratuita.</Text>
      </View>
    </ScrollView>
  </SafeAreaView>;
}
