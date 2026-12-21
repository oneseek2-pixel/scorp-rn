import React, { useEffect, useState } from 'react';
import { FlatList, Pressable, Text, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Mic, MicOff, Send } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Avatar, EmptyState, Seals } from '@/components/ui';
import { GrayBtn, Notice } from '@/components/common';
import { endSpace, sendSpaceMessage } from '@/api/client';
import { useAppState } from '@/state/AppState';
import { radius, spacing, useTheme } from '@/theme';

export default function SpaceRoom(){
  const {theme}=useTheme(); const {state,refresh}=useAppState();
  const {id}=useLocalSearchParams<{id:string}>();
  const [text,setText]=useState(''); const [notice,setNotice]=useState<string|null>(null); const [muted,setMuted]=useState(true);
  useEffect(()=>{ refresh(true); const t=setInterval(()=>refresh(true),15000); return ()=>clearInterval(t); },[]);
  const space=state.spaces.find(s=>s.id===id);
  if(!space) return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:theme.bg}}>
    <ScreenHeader title="Space"/><EmptyState title="Space não encontrado" body="Ele pode ter sido encerrado e removido."/></SafeAreaView>;
  const people=space.participantIds.map(pid=>state.users.find(u=>u.id===pid)).filter(Boolean) as any[];
  const isHost=state.me?.id===space.hostId;
  return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:theme.bg}}>
    <ScreenHeader title="Space" subtitle={space.status==='live'?'Ao vivo agora':'Encerrado'}/>
    <View style={{paddingHorizontal:spacing.lg,gap:12,paddingBottom:12}}>
      <Text style={{color:theme.text,fontWeight:'800',fontSize:20,lineHeight:26}}>{space.title}</Text>
      <View style={{flexDirection:'row',flexWrap:'wrap',gap:16}}>
        {people.map(u=><Pressable key={u.id} onPress={()=>router.push(`/perfil/${u.username}` as any)}
          style={{alignItems:'center',gap:5,width:72}}>
          <Avatar user={u} size={56}/>
          <View style={{flexDirection:'row',gap:3,alignItems:'center'}}>
            <Text style={{color:theme.text,fontWeight:'700',fontSize:12}} numberOfLines={1}>{u.name}</Text><Seals user={u}/></View>
          <Text style={{color:theme.muted,fontSize:11}}>{u.id===space.hostId?'Anfitrião':space.speakerIds.includes(u.id)?'Falando':'Ouvindo'}</Text>
        </Pressable>)}
      </View>
      <View style={{flexDirection:'row',gap:10}}>
        <GrayBtn label={muted?'Pedir para falar':'Silenciar microfone'} onPress={()=>setMuted(!muted)}/>
        {isHost&&space.status==='live'?<GrayBtn label="Encerrar Space" onPress={async()=>{
          try{ await endSpace(space.id); await refresh(true); setNotice('Space encerrado. A gravação fica em Spaces → Gravações.'); }
          catch(e:any){ setNotice(e?.message??'Não foi possível encerrar.'); } }}/>:null}
      </View>
      {muted?<Text style={{color:theme.muted,fontSize:13,lineHeight:18}}>Você está ouvindo. O chat da sala funciona abaixo; o áudio ao vivo entra pela sala do site enquanto o app não tem o canal de voz.</Text>:null}
    </View>
    <Notice text={notice} onClose={()=>setNotice(null)}/>
    <FlatList data={space.messages} keyExtractor={m=>m.id} contentContainerStyle={{padding:spacing.lg,gap:12,paddingBottom:20}}
      renderItem={({item:m})=>{ const u=state.users.find(x=>x.id===m.senderId);
        return <View style={{flexDirection:'row',gap:10}}><Avatar user={u} size={34}/>
          <View style={{flex:1}}><Text style={{color:theme.text,fontWeight:'800'}}>{u?.name??'Alguém'} <Text style={{color:theme.muted,fontWeight:'400'}}>@{u?.username}</Text></Text>
          <Text style={{color:theme.text,lineHeight:20}}>{m.text}</Text></View></View>; }}
      ListEmptyComponent={<Text style={{color:theme.muted,textAlign:'center',padding:20}}>Nenhuma mensagem na sala ainda.</Text>}/>
    {space.status==='live'?<View style={{flexDirection:'row',gap:10,alignItems:'center',padding:spacing.lg,borderTopWidth:0.5,borderTopColor:theme.border}}>
      <Pressable onPress={()=>setMuted(!muted)} hitSlop={8}>{muted?<MicOff size={22} color={theme.muted}/>:<Mic size={22} color={theme.text}/>}</Pressable>
      <TextInput value={text} onChangeText={setText} placeholder="Mensagem na sala" placeholderTextColor={theme.faint}
        style={{flex:1,backgroundColor:theme.input,color:theme.text,borderRadius:radius.pill,paddingHorizontal:16,height:44}}/>
      <Pressable hitSlop={8} onPress={async()=>{ if(!text.trim()) return;
        try{ await sendSpaceMessage(space.id,text.trim()); setText(''); await refresh(true); }
        catch(e:any){ setNotice(e?.message??'Não foi possível enviar.'); } }}>
        <Send size={22} color={theme.text}/></Pressable>
    </View>:null}
  </SafeAreaView>;
}
