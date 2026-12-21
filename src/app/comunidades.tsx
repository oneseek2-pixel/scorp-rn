import React, { useEffect, useState } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Plus, Users } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScreenHeader } from '@/components/ScreenHeader';
import { EmptyState, Sheet } from '@/components/ui';
import { Field, GrayBtn, Notice, PrimaryBtn, Tabs } from '@/components/common';
import { createCommunity, toggleCommunity } from '@/api/client';
import { useAppState } from '@/state/AppState';
import { radius, spacing, useTheme } from '@/theme';

export default function Comunidades(){
  const {theme}=useTheme(); const {state,refresh,signedIn}=useAppState();
  const [tab,setTab]=useState('Descobrir'); const [notice,setNotice]=useState<string|null>(null);
  const [open,setOpen]=useState(false); const [name,setName]=useState(''); const [desc,setDesc]=useState(''); const [busy,setBusy]=useState(false);
  useEffect(()=>{ refresh(true); },[]);
  const me=state.me?.id;
  const list=tab==='Suas comunidades'?state.communities.filter(c=>me&&c.memberIds.includes(me)):state.communities;
  const run=async(fn:()=>Promise<string>)=>{ setBusy(true);
    try{ setNotice(await fn()); await refresh(true); }catch(e:any){ setNotice(e?.message??'Não foi possível agora.'); }
    finally{ setBusy(false); } };
  return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:theme.bg}}>
    <ScreenHeader title="Comunidades" right={signedIn?<Pressable onPress={()=>setOpen(true)} hitSlop={8}
      style={{backgroundColor:theme.button,borderRadius:999,padding:8}}><Plus size={20} color={theme.text}/></Pressable>:undefined}/>
    <Tabs items={['Descobrir','Suas comunidades']} value={tab} set={setTab}/>
    <Notice text={notice} onClose={()=>setNotice(null)}/>
    <FlatList data={list} keyExtractor={c=>c.id} contentContainerStyle={{paddingBottom:110}}
      renderItem={({item:c})=>{ const joined=!!me&&c.memberIds.includes(me);
        const posts=state.allPosts.filter(p=>p.communityId===c.id);
        return <View style={{paddingHorizontal:spacing.lg,paddingVertical:16,gap:8,borderBottomWidth:0.5,borderBottomColor:theme.border}}>
          <View style={{flexDirection:'row',alignItems:'center',gap:12}}>
            <View style={{width:48,height:48,borderRadius:14,backgroundColor:theme.surfaceMuted,alignItems:'center',justifyContent:'center'}}>
              <Users size={24} color={theme.text}/></View>
            <Pressable style={{flex:1}} onPress={()=>router.push(`/comunidade/${c.id}` as any)}><Text style={{color:theme.text,fontWeight:'800',fontSize:16}}>{c.name}</Text>
              <Text style={{color:theme.muted,fontSize:13}}>{c.memberIds.length} membros · {posts.length} posts</Text></Pressable>
            <GrayBtn label={joined?'Participando':'Participar'} onPress={()=>{
              if(!signedIn) return router.push('/login' as any);
              run(async()=> (await toggleCommunity(c.id))?`Você entrou em ${c.name}.`:`Você saiu de ${c.name}.`); }}/>
          </View>
          {c.description?<Text style={{color:theme.muted,lineHeight:19}}>{c.description}</Text>:null}
          {posts.slice(0,2).map(p=><Pressable key={p.id} onPress={()=>router.push(`/post/${p.id}` as any)}>
            <Text style={{color:theme.text,lineHeight:19}} numberOfLines={2}><Text style={{fontWeight:'800'}}>@{p.author.username}</Text> {p.text}</Text></Pressable>)}
        </View>; }}
      ListEmptyComponent={<EmptyState icon={<Users size={30} color={theme.muted}/>}
        title={tab==='Descobrir'?'Nenhuma comunidade ainda':'Você não participa de nenhuma'}
        body="Crie a primeira comunidade ou participe de uma para ver os posts dela aqui."/>}/>
    <Sheet visible={open} onClose={()=>setOpen(false)}><View style={{gap:14}}>
      <Text style={{color:theme.text,fontWeight:'800',fontSize:19}}>Criar comunidade</Text>
      <Field label="Nome" value={name} set={setName} ph="Nome da comunidade"/>
      <Field label="Descrição" value={desc} set={setDesc} ph="Sobre o que é?" multiline/>
      <PrimaryBtn label="Criar" busy={busy} disabled={!name.trim()} onPress={()=>run(async()=>{
        await createCommunity(name.trim(),desc.trim()); setOpen(false); setName(''); setDesc('');
        return 'Comunidade criada.'; })}/>
    </View></Sheet>
  </SafeAreaView>;
}
