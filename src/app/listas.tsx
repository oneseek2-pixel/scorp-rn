import React, { useEffect, useState } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { List, Pin, Plus } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScreenHeader } from '@/components/ScreenHeader';
import { EmptyState, Sheet } from '@/components/ui';
import { Field, Notice, PrimaryBtn } from '@/components/common';
import { createList, togglePinList } from '@/api/client';
import { useAppState } from '@/state/AppState';
import { spacing, useTheme } from '@/theme';

export default function Listas(){
  const {theme}=useTheme(); const {state,refresh,signedIn}=useAppState();
  const [notice,setNotice]=useState<string|null>(null); const [open,setOpen]=useState(false);
  const [name,setName]=useState(''); const [desc,setDesc]=useState(''); const [busy,setBusy]=useState(false);
  useEffect(()=>{ refresh(true); },[]);
  const mine=state.lists.filter(l=>!state.me||l.ownerId===state.me.id)
    .sort((a,b)=>Number(!!b.pinned)-Number(!!a.pinned));
  return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:theme.bg}}>
    <ScreenHeader title="Listas" right={signedIn?<Pressable onPress={()=>setOpen(true)} hitSlop={8}
      style={{backgroundColor:theme.button,borderRadius:999,padding:8}}><Plus size={20} color={theme.text}/></Pressable>:undefined}/>
    <Notice text={notice} onClose={()=>setNotice(null)}/>
    <FlatList data={mine} keyExtractor={l=>l.id} contentContainerStyle={{paddingBottom:110}}
      renderItem={({item:l})=><Pressable onPress={()=>router.push(`/lista/${l.id}` as any)}
        style={{flexDirection:'row',gap:16,alignItems:'center',paddingHorizontal:spacing.lg,paddingVertical:16,borderBottomWidth:0.5,borderBottomColor:theme.border}}>
        <View style={{width:48,height:48,borderRadius:14,backgroundColor:theme.surfaceMuted,alignItems:'center',justifyContent:'center'}}>
          <List size={24} color={theme.text}/></View>
        <View style={{flex:1,gap:4}}><Text style={{color:theme.text,fontWeight:'800',fontSize:16}}>{l.name}</Text>
          <Text style={{color:theme.muted,fontSize:13}}>{l.memberIds.length} membros{l.description?` · ${l.description}`:''}</Text></View>
        <Pressable hitSlop={10} onPress={async()=>{ try{ await togglePinList(l.id); await refresh(true); }
          catch(e:any){ setNotice(e?.message??'Não foi possível fixar.'); } }}>
          <Pin size={20} color={l.pinned?theme.text:theme.muted} fill={l.pinned?theme.text:'transparent'}/></Pressable>
      </Pressable>}
      ListEmptyComponent={<EmptyState icon={<List size={30} color={theme.muted}/>} title="Nenhuma lista ainda"
        body="Crie uma lista para acompanhar só as pessoas que você escolher, igual ao site."/>}/>
    <Sheet visible={open} onClose={()=>setOpen(false)}><View style={{gap:16}}>
      <Text style={{color:theme.text,fontWeight:'800',fontSize:19}}>Criar lista</Text>
      <Field label="Nome" value={name} set={setName} ph="Nome da lista"/>
      <Field label="Descrição" value={desc} set={setDesc} ph="Opcional" multiline/>
      <PrimaryBtn label="Criar" busy={busy} disabled={!name.trim()} onPress={async()=>{ setBusy(true);
        try{ const id=await createList(name.trim(),desc.trim()); setOpen(false); setName(''); setDesc('');
          await refresh(true); router.push(`/lista/${id}` as any); }
        catch(e:any){ setNotice(e?.message??'Não foi possível criar.'); } finally{ setBusy(false); } }}/>
    </View></Sheet>
  </SafeAreaView>;
}
