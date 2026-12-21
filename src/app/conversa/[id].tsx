import React, { useEffect, useState } from 'react';
import { FlatList, Pressable, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Send } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScreenHeader } from '@/components/ScreenHeader';
import { EmptyState } from '@/components/ui';
import { apiFetch, ENDPOINTS } from '@/api/client';
import type { Message } from '@/api/types';
import { useAppState } from '@/state/AppState';
import { radius, spacing, useTheme } from '@/theme';

export default function Conversa(){
  const {id}=useLocalSearchParams<{id:string}>(); const {theme}=useTheme(); const {state}=useAppState();
  const conv=state.conversations.find(c=>c.id===id);
  const [messages,setMessages]=useState<Message[]>([]); const [text,setText]=useState('');
  const [notice,setNotice]=useState<string|null>(null);
  useEffect(()=>{ if(!id) return;
    apiFetch<any>(ENDPOINTS.messages(id)).then(d=>{
      const arr=Array.isArray(d)?d:d?.messages??[];
      setMessages(arr.map((m:any)=>({id:String(m.id??Math.random()),text:String(m.text??m.content??''),mine:!!m.mine,createdAt:m.createdAt})));
    }).catch((e:any)=>setNotice(e?.message??'Não foi possível carregar esta conversa.'));
  },[id]);
  const send=async()=>{
    if(!text.trim()||!id) return; const body=text.trim();
    try{ await apiFetch(ENDPOINTS.messages(id),{method:'POST',body:JSON.stringify({text:body})});
      setMessages(m=>[...m,{id:String(Date.now()),text:body,mine:true}]); setText(''); setNotice(null);
    }catch(e:any){ setNotice(e?.message??'Não foi possível enviar agora. Sua mensagem continua no campo.'); }
  };
  return <SafeAreaView edges={['top','bottom']} style={{flex:1,backgroundColor:theme.bg}}>
    <ScreenHeader title={conv?conv.user.name:'Conversa'}/>
    {notice?<Text style={{color:theme.muted,paddingHorizontal:spacing.xl,paddingBottom:8,lineHeight:19}}>{notice}</Text>:null}
    <FlatList data={messages} keyExtractor={m=>m.id} contentContainerStyle={{padding:spacing.lg,gap:10,flexGrow:1}}
      renderItem={({item})=><View style={{alignSelf:item.mine?'flex-end':'flex-start',maxWidth:'82%',
        backgroundColor:item.mine?theme.text:theme.surface,borderRadius:20,paddingVertical:10,paddingHorizontal:14}}>
        <Text style={{color:item.mine?theme.bg:theme.text,lineHeight:20}}>{item.text}</Text></View>}
      ListEmptyComponent={<EmptyState title="Nenhuma mensagem aqui" body="Quando a conversa carregar, as mensagens aparecem aqui."/>}/>
    <View style={{flexDirection:'row',gap:10,alignItems:'center',padding:spacing.md}}>
      <TextInput value={text} onChangeText={setText} placeholder="Mensagem" placeholderTextColor={theme.faint}
        style={{flex:1,backgroundColor:theme.input,color:theme.text,borderRadius:radius.pill,paddingHorizontal:16,paddingVertical:12,fontSize:15}}/>
      <Pressable onPress={send} hitSlop={8} style={{backgroundColor:theme.text,borderRadius:999,padding:11}}>
        <Send size={19} color={theme.bg}/></Pressable>
    </View>
  </SafeAreaView>;
}
