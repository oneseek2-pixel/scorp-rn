import React, { useEffect } from 'react';
import { ScrollView, Text } from 'react-native';
import { router } from 'expo-router';
import { LogOut, Plus, Settings, UserRound, UsersRound } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { logout } from '@/api/client';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Avatar, Seals } from '@/components/ui';
import { Row, SectionLabel } from '@/components/common';
import { useAppState } from '@/state/AppState';
import { spacing, useTheme } from '@/theme';
import { Pressable, View } from 'react-native';
/** Contas (site #accounts): conta atual, secundária e sair. */
export default function Contas(){
  const {theme}=useTheme(); const {state,refresh,setSignedIn}=useAppState();
  useEffect(()=>{ refresh(true); },[]);
  const me=state.me;
  return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:theme.bg}}>
    <ScreenHeader title="Contas"/>
    <ScrollView contentContainerStyle={{paddingBottom:110}}>
      <SectionLabel>CONTA ATUAL</SectionLabel>
      {me?<Pressable onPress={()=>router.push('/(tabs)/perfil' as any)}
        style={{flexDirection:'row',alignItems:'center',gap:14,paddingHorizontal:spacing.lg,paddingVertical:12}}>
        <Avatar user={me} size={52}/>
        <View style={{flex:1}}>
          <View style={{flexDirection:'row',gap:5,alignItems:'center'}}>
            <Text style={{color:theme.text,fontWeight:'800',fontSize:16}}>{me.name}</Text><Seals user={me}/></View>
          <Text style={{color:theme.muted}}>@{me.username}{me.email?` · ${me.email}`:''}</Text>
          <Text style={{color:theme.muted,fontSize:13}}>{me.premium?'Premium ativo':'Plano gratuito'}</Text>
        </View></Pressable>
      :<Row icon={<UserRound size={24} color={theme.text}/>} title="Entrar" sub="Você está como visitante"
          onPress={()=>router.push('/login' as any)}/>}
      <SectionLabel>MAIS</SectionLabel>
      <Row icon={<UsersRound size={24} color={theme.text}/>} title="Afiliados e conta secundária"
        sub="Conta vinculada ao lado do seu selo" onPress={()=>router.push('/afiliados' as any)}/>
      <Row icon={<Plus size={24} color={theme.text}/>} title="Criar outra conta"
        sub="Cadastro com @ exclusivo" onPress={()=>router.push('/cadastro' as any)}/>
      <Row icon={<Settings size={24} color={theme.text}/>} title="Configurações"
        sub="Conta, privacidade, exibição" onPress={()=>router.push('/configuracoes' as any)}/>
      {me?<Row icon={<LogOut size={24} color={theme.danger}/>} title="Sair desta conta"
        onPress={async()=>{ await logout(); setSignedIn(false); router.replace('/login' as any); }}/>:null}
    </ScrollView>
  </SafeAreaView>;
}
