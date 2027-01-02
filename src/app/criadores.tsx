import React from 'react';
import { Image } from 'expo-image';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowLeft } from 'lucide-react-native';
import { safeBack } from '@/state/nav';
import { useTheme } from '@/theme';
export default function Criadores(){
  const {theme}=useTheme();
  return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:theme.bg}}>
    <View style={{flexDirection:'row',alignItems:'center',gap:12,padding:16}}>
      <Pressable onPress={()=>safeBack()} accessibilityLabel="Voltar"><ArrowLeft size={24} color={theme.text}/></Pressable>
      <Text style={{color:theme.text,fontSize:20,fontWeight:'700'}}>Criadores</Text></View>
    <ScrollView contentContainerStyle={{paddingBottom:40}}>
      <Image source={require('../../assets/creators-banner.jpg')} contentFit="cover" style={{width:'100%',aspectRatio:16/9}}/>
      <View style={{padding:20,gap:12}}>
        <Text style={{color:theme.text,fontSize:24,fontWeight:'800'}}>Em breve, criadores serão recompensados</Text>
        <Text style={{color:theme.muted,fontSize:16,lineHeight:23}}>A Scorp está preparando um programa para valorizar quem posta conteúdo real todos os dias. Sem promessa de valor por enquanto: quando abrir, as regras aparecem aqui e no site.</Text>
        <Text style={{color:theme.muted,fontSize:16,lineHeight:23}}>Continue postando vídeos curtos, respondendo comentários e construindo sua audiência.</Text>
      </View></ScrollView></SafeAreaView>;
}
