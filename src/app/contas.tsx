import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';
import { LogOut, Plus, Settings, UserRound, UsersRound } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { logout } from '@/api/client';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Avatar, ConfirmSheet, Seals } from '@/components/ui';
import { Row, SectionLabel } from '@/components/common';
import { useAppState } from '@/state/AppState';
import { safeReplaceAfterClose } from '@/state/nav';
import { spacing, useTheme } from '@/theme';
/** Contas (site #accounts): conta atual, secundária e sair. */
export default function Contas(){
  const {theme}=useTheme(); const {state,refresh,setSignedIn}=useAppState();
  useEffect(()=>{ refresh(true); },[refresh]);
  const me=state.me; const [confirmOut,setConfirmOut]=useState(false);
  return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:theme.bg}}>
    <ScreenHeader title="Contas"/>
    <ScrollView contentContainerStyle={{paddingBottom:110}}>
      <SectionLabel>CONTA ATUAL</SectionLabel>
      {me?<Pressable onPress={()=>router.navigate('/(tabs)/perfil' as any)}
        style={{flexDirection:'row',alignItems:'center',gap:16,paddingHorizontal:spacing.lg,paddingVertical:12}}>
        <Avatar user={me} size={52}/>
        <View style={{flex:1}}>
          <View style={{flexDirection:'row',gap:4,alignItems:'center'}}>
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
        onPress={()=>setConfirmOut(true)}/>:null}
    </ScrollView>
    <ConfirmSheet visible={confirmOut} title="Sair desta conta?"
      body={me?`Você sai de @${me.username} neste aparelho. Para voltar, é só entrar de novo.`:undefined}
      confirmLabel="Sair" danger onClose={()=>setConfirmOut(false)}
      onConfirm={async()=>{ setConfirmOut(false);
        try{ await logout(); }catch{}
        setSignedIn(false); safeReplaceAfterClose('/login'); }}/>
  </SafeAreaView>;
}
