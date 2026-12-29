import React, { useEffect, useState } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { Bell, Settings } from 'lucide-react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Avatar, EmptyState } from '@/components/ui';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { respondCollab } from '@/api/client';
import { useAppState } from '@/state/AppState';
import { spacing, useTheme } from '@/theme';
import { safePush } from '@/state/nav';
/** Notificacoes como o site: header 52, abas Todas/Mencoes 50px, vazio com sino. */
export default function Notificacoes(){
  const {theme}=useTheme(); const {state,error,refresh}=useAppState();
  useEffect(()=>{ refresh(true); },[refresh]);
  const [tab,setTab]=useState<'todas'|'mencoes'>('todas');
  const [seen,setSeen]=useState<Set<string>>(new Set());
  useEffect(()=>{ AsyncStorage.getItem('scorp.notifSeen').then(v=>{
    try{ setSeen(new Set(JSON.parse(v??'[]'))); }catch{} }).catch(()=>{}); },[]);
  // Abrir a página marca como lidas (dot some na próxima visita);
  // derivadas do servidor nascem read:false para sempre sem isso.
  useEffect(()=>{ if(!state.notifications.length) return;
    const ids=state.notifications.map(n=>n.id);
    const t=setTimeout(()=>{ AsyncStorage.setItem('scorp.notifSeen',JSON.stringify(ids.slice(0,300))).catch(()=>{}); },1200);
    return ()=>clearTimeout(t); },[state.notifications]);
  const [notice,setNotice]=useState<string|null>(null); const [busy,setBusy]=useState(false);
  const answerCollab=async(postId:string,accept:boolean)=>{ setBusy(true);
    try{ await respondCollab(postId,accept); await refresh(true);
      setNotice(accept?'Collab aceito. Seu nome agora aparece no post.':'Convite de collab recusado.'); }
    catch(e:any){ setNotice(e?.message??'Não foi possível responder agora.'); }
    finally{ setBusy(false); } };
  const list=tab==='todas'?state.notifications
    :state.notifications.filter(n=>n.collabPostId||n.text.includes('@')||n.text.includes('mencionou')||n.text.includes('respondeu'));
  const tabBtn=(key:'todas'|'mencoes',label:string)=>(
    <Pressable key={key} onPress={()=>setTab(key)} accessibilityRole="tab"
      accessibilityState={{selected:tab===key}}
      style={{flex:1,alignItems:'center',justifyContent:'center',height:40,borderRadius:999,
        backgroundColor:tab===key?theme.surfaceMuted:'transparent'}}>
      <Text style={{color:tab===key?theme.text:theme.muted,fontWeight:tab===key?'800':'500',fontSize:15}}>{label}</Text>
    </Pressable>);
  return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:theme.bg}}>
    <ScreenHeader title="Notificações" right={<Pressable onPress={()=>safePush('/configuracoes')} hitSlop={8}><Settings size={23} color={theme.text}/></Pressable>}/>
    <View style={{flexDirection:'row',gap:8,paddingHorizontal:spacing.lg,paddingVertical:8}}>
      {tabBtn('todas','Todas')}{tabBtn('mencoes','Menções')}
    </View>
    {notice?<Pressable onPress={()=>setNotice(null)}>
      <Text style={{color:theme.muted,paddingHorizontal:spacing.lg,paddingTop:12,lineHeight:19}}>{notice}</Text></Pressable>:null}
    <FlatList data={list} keyExtractor={n=>n.id}
      renderItem={({item})=><View style={{paddingHorizontal:spacing.lg,paddingVertical:16,gap:12}}>
        <Pressable
          onPress={()=>item.postId?safePush(`/post/${item.postId}`)
            :item.actor?safePush(`/perfil/${item.actor.username}`):undefined}
          style={{flexDirection:'row',gap:12,alignItems:'center'}}>
          <Avatar user={item.actor}/><Text style={{flex:1,color:theme.text,lineHeight:20}}>{item.text}</Text>
          {!item.read&&!seen.has(item.id)?<View style={{width:9,height:9,borderRadius:5,backgroundColor:theme.text}}/>:null}</Pressable>
        {item.collabPostId?<View style={{flexDirection:'row',gap:12,paddingLeft:54}}>
          <Pressable disabled={busy} onPress={()=>answerCollab(item.collabPostId!,true)}
            style={{backgroundColor:theme.publish,borderRadius:999,paddingVertical:8,paddingHorizontal:24}}>
            <Text style={{color:theme.publishText,fontWeight:'800'}}>Aceitar collab</Text></Pressable>
          <Pressable disabled={busy} onPress={()=>answerCollab(item.collabPostId!,false)}
            style={{backgroundColor:theme.surfaceMuted,borderRadius:999,paddingVertical:8,paddingHorizontal:24}}>
            <Text style={{color:theme.text,fontWeight:'800'}}>Recusar</Text></Pressable>
        </View>:null}
      </View>}
      ListEmptyComponent={<View>
        <EmptyState icon={<Bell size={30} color={theme.muted}/>} title="Sem notificações"
          body="Curtidas, respostas, seguidores e Spaces aparecem aqui."/>
        {error?<Pressable onPress={()=>refresh()} style={{alignItems:'center',padding:8}}><Text style={{color:theme.muted,fontSize:13}}>Não foi possível atualizar agora. Toque para tentar de novo.</Text></Pressable>:null}
      </View>}/>
  </SafeAreaView>;
}
