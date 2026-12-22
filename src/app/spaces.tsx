import React, { useEffect, useState } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { AudioLines, Plus } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Avatar, EmptyState, Sheet } from '@/components/ui';
import { Field, GrayBtn, Notice, PrimaryBtn, Tabs } from '@/components/common';
import { createSpace } from '@/api/client';
import { SpaceSheet } from '@/components/SpaceSheet';
import { useAppState } from '@/state/AppState';
import { spacing, useTheme } from '@/theme';

export default function Spaces(){
  const {theme}=useTheme(); const {state,refresh,signedIn}=useAppState();
  const [tab,setTab]=useState('Ao vivo'); const [notice,setNotice]=useState<string|null>(null);
  const [open,setOpen]=useState(false); const [spaceId,setSpaceId]=useState<string|null>(null); const [title,setTitle]=useState(''); const [busy,setBusy]=useState(false);
  useEffect(()=>{ refresh(true); },[]);
  const list=state.spaces.filter(s=>tab==='Ao vivo'?s.status==='live':s.status!=='live');
  const run=async(fn:()=>Promise<string>)=>{ setBusy(true);
    try{ setNotice(await fn()); await refresh(true); }catch(e:any){ setNotice(e?.message??'Não foi possível agora.'); }
    finally{ setBusy(false); } };
  return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:theme.bg}}>
    <ScreenHeader title="Spaces" right={signedIn?<Pressable onPress={()=>setOpen(true)} hitSlop={8}
      style={{backgroundColor:theme.button,borderRadius:999,padding:8}}><Plus size={20} color={theme.text}/></Pressable>:undefined}/>
    <Tabs items={['Ao vivo','Gravações']} value={tab} set={setTab}/>
    <View style={{paddingHorizontal:spacing.lg,paddingTop:16}}>
      {signedIn
        ?<PrimaryBtn label="Criar Space ao vivo" onPress={()=>setOpen(true)}/>
        :<PrimaryBtn label="Entrar para criar um Space" onPress={()=>router.push('/login' as any)}/>}
    </View>
    <Notice text={notice} onClose={()=>setNotice(null)}/>
    <FlatList data={list} keyExtractor={s=>s.id} contentContainerStyle={{paddingBottom:110}}
      renderItem={({item:s})=>{ const host=state.users.find(u=>u.id===s.hostId);
        return <View style={{paddingHorizontal:spacing.lg,paddingVertical:16,gap:12,borderBottomWidth:0.5,borderBottomColor:theme.border}}>
          <View style={{flexDirection:'row',gap:8,alignItems:'center'}}>
            <AudioLines size={18} color={theme.text}/>
            <Text style={{color:s.status==='live'?'#E5484D':theme.muted,fontWeight:'800',fontSize:12}}>{s.status==='live'?'AO VIVO':'ENCERRADO'}</Text>
            <Text style={{color:theme.muted,fontSize:13}}>{s.participantIds.length} ouvindo</Text></View>
          <Text style={{color:theme.text,fontWeight:'800',fontSize:17,lineHeight:22}}>{s.title}</Text>
          {host?<View style={{flexDirection:'row',gap:8,alignItems:'center'}}><Avatar user={host} size={28}/>
            <Text style={{color:theme.muted}}>{host.name} · @{host.username} (anfitrião)</Text></View>:null}
          <GrayBtn label={s.status==='live'?'Entrar no Space':'Abrir gravação'} onPress={()=>setSpaceId(s.id)}/>
        </View>; }}
      ListEmptyComponent={<EmptyState icon={<AudioLines size={30} color={theme.muted}/>}
        title={tab==='Ao vivo'?'Nenhum Space ao vivo':'Nenhuma gravação ainda'}
        body={tab==='Ao vivo'?'Toque em Criar Space ao vivo, dê um título e a sala abre na hora para todo mundo entrar.':'Spaces encerrados aparecem aqui com os posts compartilhados na sala.'}/>}/>
    <Sheet visible={open} onClose={()=>setOpen(false)}><View style={{gap:16}}>
      <Text style={{color:theme.text,fontWeight:'800',fontSize:19}}>Criar Space</Text>
      <Field label="Título" value={title} set={setTitle} ph="Sobre o que vocês vão falar?"/>
      <PrimaryBtn label="Iniciar ao vivo" busy={busy} disabled={!title.trim()} onPress={()=>run(async()=>{
        const id=await createSpace(title.trim()); setOpen(false); setTitle('');
        setSpaceId(id); return 'Space iniciado ao vivo.'; })}/>
    </View></Sheet>
    <SpaceSheet spaceId={spaceId} onClose={()=>setSpaceId(null)}/>
  </SafeAreaView>;
}
