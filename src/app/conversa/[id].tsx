import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, Text, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Send } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { markConversationRead, sendMessage } from '@/api/client';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Avatar, EmptyState } from '@/components/ui';
import { useAppState } from '@/state/AppState';
import { radius, spacing, useTheme } from '@/theme';

export default function Conversa(){
  const {id}=useLocalSearchParams<{id:string}>(); const {theme}=useTheme();
  const {state,refresh}=useAppState();
  const conv=state.conversations.find(c=>c.id===id);
  const [text,setText]=useState(''); const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState<string|null>(null);
  const listRef=useRef<FlatList>(null);
  useEffect(()=>{ refresh(true); if(id) markConversationRead(id); },[id]);
  const send=async()=>{
    if(!text.trim()||!id) return; const body=text.trim(); setBusy(true); setNotice(null);
    try{ await sendMessage(id,body); setText(''); await refresh(true); }
    catch(e:any){ setNotice(e?.message??'Não foi possível enviar agora. Sua mensagem continua no campo.'); }
    finally{ setBusy(false); }
  };
  return <SafeAreaView edges={['top','bottom']} style={{flex:1,backgroundColor:theme.bg}}>
    <ScreenHeader title={conv?conv.user.name:'Conversa'} subtitle={conv?`@${conv.user.username}`:undefined}
      right={conv?<Avatar user={conv.user} size={34} onPress={()=>router.push(`/perfil/${conv.user.username}` as any)}/>:undefined}/>
    {notice?<Text style={{color:theme.muted,paddingHorizontal:spacing.xl,paddingBottom:8,lineHeight:19}}>{notice}</Text>:null}
    <FlatList ref={listRef} data={conv?.messages??[]} keyExtractor={m=>m.id}
      onContentSizeChange={()=>listRef.current?.scrollToEnd({animated:false})}
      contentContainerStyle={{padding:spacing.lg,gap:10,flexGrow:1}}
      renderItem={({item})=><View style={{alignSelf:item.mine?'flex-end':'flex-start',maxWidth:'82%',
        backgroundColor:item.mine?theme.text:theme.surface,borderRadius:20,paddingVertical:10,paddingHorizontal:14}}>
        <Text style={{color:item.mine?theme.bg:theme.text,lineHeight:20}}>{item.text}</Text></View>}
      ListEmptyComponent={<EmptyState title={conv?'Nenhuma mensagem ainda':'Conversa não encontrada'}
        body={conv?`Mande a primeira mensagem para @${conv.user.username}.`:'Volte e abra a conversa de novo.'}/>}/>
    <View style={{flexDirection:'row',gap:10,alignItems:'center',padding:spacing.md}}>
      <TextInput value={text} onChangeText={setText} placeholder="Mensagem" placeholderTextColor={theme.faint}
        onSubmitEditing={send} returnKeyType="send"
        style={{flex:1,backgroundColor:theme.input,color:theme.text,borderRadius:radius.pill,paddingHorizontal:16,paddingVertical:12,fontSize:15}}/>
      <Pressable onPress={send} disabled={busy||!text.trim()} hitSlop={8}
        style={{backgroundColor:theme.text,borderRadius:999,padding:11,opacity:!text.trim()?0.45:1}}>
        {busy?<ActivityIndicator color={theme.bg}/>:<Send size={19} color={theme.bg}/>}</Pressable>
    </View>
  </SafeAreaView>;
}
