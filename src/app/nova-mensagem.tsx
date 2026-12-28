import React, { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, Text, TextInput, View } from 'react-native';
import { safeBack, safePush, safePushAfterClose, safeReplace, safeReplaceAfterClose } from '@/state/nav';
import { ChevronLeft, Megaphone, Search, Users } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { createRoom, startConversation } from '@/api/client';
import { Avatar, EmptyState, Seals, Sheet } from '@/components/ui';
import { useAppState } from '@/state/AppState';
import { radius, spacing, useTheme } from '@/theme';

/** Nova mensagem + criar grupo/canal, sem linhas, um modal por vez. */
export default function NovaMensagem(){
  const {theme}=useTheme(); const {state,refresh,signedIn}=useAppState();
  const [q,setQ]=useState(''); const [busy,setBusy]=useState<string|null>(null);
  const [notice,setNotice]=useState<string|null>(null);
  const [form,setForm]=useState<null|'group'|'channel'>(null);
  const [name,setName]=useState(''); const [desc,setDesc]=useState('');
  const query=q.trim().toLowerCase();
  const users=state.suggestedUsers.filter(u=>!query||u.name.toLowerCase().includes(query)||u.username.toLowerCase().includes(query));
  const open=async(userId:string)=>{
    if(!signedIn) return safePush('/login');
    setBusy(userId);
    try{ const id=await startConversation(userId); await refresh(true); safeReplace(`/conversa/${id}`); }
    catch(e:any){ setNotice(e?.message??'Não foi possível abrir a conversa.'); }
    finally{ setBusy(null); }
  };
  const create=async()=>{
    if(!form||!name.trim()) return;
    if(!signedIn){ setForm(null); safePushAfterClose('/login'); return; }
    setBusy('create'); setNotice(null);
    try{
      const r:any=await createRoom(form,name.trim(),desc.trim());
      const roomId=String(r?.room?.id??r?.id??'');
      setName(''); setDesc(''); setForm(null);
      if(roomId) safeReplaceAfterClose(`/sala/${roomId}`);
      else { setNotice(form==='channel'?'Canal criado.':'Grupo criado.'); safeBack(); }
    }catch(e:any){ setNotice(e?.message??'Não foi possível criar agora.'); }
    finally{ setBusy(null); }
  };
  const createRow=(kind:'group'|'channel',icon:React.ReactNode,label:string,sub:string)=>(
    <Pressable onPress={()=>setForm(kind)}
      style={{flexDirection:'row',alignItems:'center',gap:12,paddingHorizontal:spacing.lg,paddingVertical:12}}>
      <View style={{width:48,height:48,borderRadius:999,backgroundColor:theme.surfaceMuted,alignItems:'center',justifyContent:'center'}}>{icon}</View>
      <View style={{flex:1}}><Text style={{color:theme.text,fontWeight:'800',fontSize:15.5}}>{label}</Text>
        <Text style={{color:theme.muted,fontSize:13,paddingTop:2}}>{sub}</Text></View>
    </Pressable>);
  return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:theme.bg}}>
    <View style={{flexDirection:'row',alignItems:'center',gap:8,paddingHorizontal:spacing.md,height:56}}>
      <Pressable onPress={()=>safeBack()} hitSlop={8} accessibilityLabel="Voltar"
        style={{width:44,height:44,borderRadius:999,backgroundColor:theme.surface,alignItems:'center',justifyContent:'center'}}>
        <ChevronLeft size={22} color={theme.text}/></Pressable>
      <Text style={{flex:1,color:theme.text,fontWeight:'800',fontSize:19}}>Nova mensagem</Text>
    </View>
    <View style={{paddingHorizontal:spacing.lg,paddingBottom:8}}>
      <View style={{flexDirection:'row',alignItems:'center',gap:8,backgroundColor:theme.input,borderRadius:radius.pill,paddingHorizontal:16}}>
        <Search size={17} color={theme.muted}/>
        <TextInput value={q} onChangeText={setQ} placeholder="Buscar pessoas" placeholderTextColor={theme.faint}
          autoFocus style={{flex:1,color:theme.text,paddingVertical:12,fontSize:14.5}}/>
      </View>
      {notice?<Pressable onPress={()=>setNotice(null)}><Text style={{color:theme.muted,paddingTop:12}}>{notice}</Text></Pressable>:null}
    </View>
    <FlatList data={users} keyExtractor={u=>u.id} contentContainerStyle={{paddingBottom:40}}
      ListHeaderComponent={<View style={{paddingBottom:8}}>
        {createRow('group',<Users size={22} color={theme.text}/>,'Criar grupo','Todo mundo do grupo conversa')}
        {createRow('channel',<Megaphone size={22} color={theme.text}/>,'Criar canal','Só admins publicam, membros acompanham')}
      </View>}
      renderItem={({item})=><Pressable onPress={()=>open(item.id)}
        style={{flexDirection:'row',alignItems:'center',gap:12,paddingHorizontal:spacing.lg,paddingVertical:12}}>
        <Avatar user={item}/>
        <View style={{flex:1}}>
          <View style={{flexDirection:'row',gap:4,alignItems:'center'}}><Text style={{color:theme.text,fontWeight:'800'}}>{item.name}</Text><Seals user={item}/></View>
          <Text style={{color:theme.muted}}>@{item.username}</Text>
        </View>
        {busy===item.id?<ActivityIndicator color={theme.muted}/>:null}
      </Pressable>}
      ListEmptyComponent={<EmptyState title="Ninguém encontrado" body="Tente outro nome ou @."/>}/>
    <Sheet visible={!!form} onClose={()=>setForm(null)}>
      <View style={{gap:12}}>
        <Text style={{color:theme.text,fontWeight:'800',fontSize:18}}>{form==='channel'?'Criar canal':'Criar grupo'}</Text>
        <TextInput value={name} onChangeText={setName} autoFocus
          placeholder={form==='channel'?'Nome do canal':'Nome do grupo'} placeholderTextColor={theme.faint}
          style={{backgroundColor:theme.input,borderRadius:radius.pill,color:theme.text,paddingHorizontal:18,paddingVertical:14,fontSize:15}}/>
        <TextInput value={desc} onChangeText={setDesc} placeholder="Descrição (opcional)" placeholderTextColor={theme.faint}
          multiline style={{backgroundColor:theme.input,borderRadius:20,color:theme.text,paddingHorizontal:18,paddingVertical:14,fontSize:15,minHeight:64}}/>
        {notice?<Text style={{color:theme.muted,fontSize:13.5}}>{notice}</Text>:null}
        <Pressable onPress={create} disabled={busy==='create'||!name.trim()}
          style={{backgroundColor:theme.publish,borderRadius:radius.pill,height:50,alignItems:'center',justifyContent:'center',opacity:busy==='create'||!name.trim()?0.45:1}}>
          {busy==='create'?<ActivityIndicator color={theme.publishText}/>
            :<Text style={{color:theme.publishText,fontWeight:'700',fontSize:15}}>{form==='channel'?'Criar canal':'Criar grupo'}</Text>}
        </Pressable>
      </View>
    </Sheet>
  </SafeAreaView>;
}
