import React, { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Search } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { startConversation } from '@/api/client';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Avatar, EmptyState, Seals } from '@/components/ui';
import { useAppState } from '@/state/AppState';
import { radius, spacing, useTheme } from '@/theme';
export default function NovaMensagem(){
  const {theme}=useTheme(); const {state,refresh,signedIn}=useAppState();
  const [q,setQ]=useState(''); const [busy,setBusy]=useState<string|null>(null);
  const [notice,setNotice]=useState<string|null>(null);
  const query=q.trim().toLowerCase();
  const users=state.suggestedUsers.filter(u=>!query||u.name.toLowerCase().includes(query)||u.username.toLowerCase().includes(query));
  const open=async(userId:string)=>{
    if(!signedIn) return router.push('/login' as any);
    setBusy(userId);
    try{ const id=await startConversation(userId); await refresh(true); router.replace(`/conversa/${id}` as any); }
    catch(e:any){ setNotice(e?.message??'Não foi possível abrir a conversa.'); }
    finally{ setBusy(null); }
  };
  return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:theme.bg}}>
    <ScreenHeader title="Nova mensagem"/>
    <View style={{paddingHorizontal:spacing.lg,paddingBottom:10}}>
      <View style={{flexDirection:'row',alignItems:'center',gap:8,backgroundColor:theme.input,borderRadius:radius.pill,paddingHorizontal:14}}>
        <Search size={17} color={theme.muted}/>
        <TextInput value={q} onChangeText={setQ} placeholder="Buscar pessoas" placeholderTextColor={theme.faint}
          autoFocus style={{flex:1,color:theme.text,paddingVertical:10,fontSize:14.5}}/>
      </View>
      {notice?<Text style={{color:theme.muted,paddingTop:10}}>{notice}</Text>:null}
    </View>
    <FlatList data={users} keyExtractor={u=>u.id}
      renderItem={({item})=><Pressable onPress={()=>open(item.id)}
        style={{flexDirection:'row',alignItems:'center',gap:12,paddingHorizontal:spacing.lg,paddingVertical:12}}>
        <Avatar user={item}/>
        <View style={{flex:1}}>
          <View style={{flexDirection:'row',gap:5,alignItems:'center'}}><Text style={{color:theme.text,fontWeight:'800'}}>{item.name}</Text><Seals user={item}/></View>
          <Text style={{color:theme.muted}}>@{item.username}</Text>
        </View>
        {busy===item.id?<ActivityIndicator color={theme.muted}/>:null}
      </Pressable>}
      ListEmptyComponent={<EmptyState title="Ninguém encontrado" body="Tente outro nome ou @."/>}/>
  </SafeAreaView>;
}
