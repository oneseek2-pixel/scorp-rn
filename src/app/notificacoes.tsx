import React, { useEffect, useState } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { Bell, Settings } from 'lucide-react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Avatar, EmptyState } from '@/components/ui';
import { useAppState } from '@/state/AppState';
import { spacing, useTheme } from '@/theme';
/** Notificacoes como o site: header 52, abas Todas/Mencoes 50px, vazio com sino. */
export default function Notificacoes(){
  const {theme}=useTheme(); const {state,error,refresh}=useAppState();
  useEffect(()=>{ refresh(true); },[]);
  const [tab,setTab]=useState<'todas'|'mencoes'>('todas');
  const list=tab==='todas'?state.notifications:state.notifications.filter(n=>n.text.includes('@'));
  const tabBtn=(key:'todas'|'mencoes',label:string)=>(
    <Pressable key={key} onPress={()=>setTab(key)} style={{flex:1,alignItems:'center',justifyContent:'center',height:50}}>
      <Text style={{color:tab===key?theme.text:theme.muted,fontWeight:tab===key?'800':'500',fontSize:15}}>{label}</Text>
      {tab===key?<View style={{position:'absolute',bottom:0,height:3,width:64,borderRadius:2,backgroundColor:theme.tabIndicator}}/>:null}
    </Pressable>);
  return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:theme.bg}}>
    <ScreenHeader title="Notificações" right={<Pressable onPress={()=>router.push('/configuracoes' as any)} hitSlop={8}><Settings size={23} color={theme.text}/></Pressable>}/>
    <View style={{flexDirection:'row',borderBottomWidth:0.5,borderBottomColor:theme.border}}>
      {tabBtn('todas','Todas')}{tabBtn('mencoes','Menções')}
    </View>
    <FlatList data={list} keyExtractor={n=>n.id}
      renderItem={({item})=><Pressable
        onPress={()=>item.postId?router.push(`/post/${item.postId}` as any)
          :item.actor?router.push(`/perfil/${item.actor.username}` as any):undefined}
        style={{flexDirection:'row',gap:12,paddingHorizontal:spacing.lg,paddingVertical:14,alignItems:'center'}}>
        <Avatar user={item.actor}/><Text style={{flex:1,color:theme.text,lineHeight:20}}>{item.text}</Text>
        {!item.read?<View style={{width:9,height:9,borderRadius:5,backgroundColor:theme.text}}/>:null}</Pressable>}
      ListEmptyComponent={<View>
        <EmptyState icon={<Bell size={30} color={theme.muted}/>} title="Sem notificações"
          body="Curtidas, respostas, seguidores e Spaces aparecem aqui."/>
        {error?<Pressable onPress={()=>refresh()} style={{alignItems:'center',padding:8}}><Text style={{color:theme.muted,fontSize:13}}>Não foi possível atualizar agora. Toque para tentar de novo.</Text></Pressable>:null}
      </View>}/>
  </SafeAreaView>;
}
