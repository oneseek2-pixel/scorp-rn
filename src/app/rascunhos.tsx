import React, { useEffect, useState } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { FileText, Trash2 } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScreenHeader } from '@/components/ScreenHeader';
import { EmptyState } from '@/components/ui';
import { GrayBtn, Notice, Tabs } from '@/components/common';
import { createPost, deleteDraft } from '@/api/client';
import { useAppState } from '@/state/AppState';
import { spacing, useTheme } from '@/theme';

export default function Rascunhos(){
  const {theme}=useTheme(); const {state,refresh}=useAppState();
  const [tab,setTab]=useState('Rascunhos'); const [notice,setNotice]=useState<string|null>(null);
  useEffect(()=>{ refresh(true); },[]);
  const scheduled=tab==='Agendados';
  const list=scheduled?state.scheduledPosts:state.drafts;
  const run=async(fn:()=>Promise<string>)=>{ try{ setNotice(await fn()); await refresh(true); }
    catch(e:any){ setNotice(e?.message??'Não foi possível agora.'); } };
  return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:theme.bg}}>
    <ScreenHeader title="Rascunhos"/>
    <Tabs items={['Rascunhos','Agendados']} value={tab} set={setTab}/>
    <Notice text={notice} onClose={()=>setNotice(null)}/>
    <FlatList data={list} keyExtractor={d=>d.id} contentContainerStyle={{paddingBottom:110}}
      renderItem={({item:d})=><View style={{paddingHorizontal:spacing.lg,paddingVertical:16,gap:10,borderBottomWidth:0.5,borderBottomColor:theme.border}}>
        <Text style={{color:theme.text,lineHeight:21,fontSize:15}}>{d.text}</Text>
        <Text style={{color:theme.muted,fontSize:13}}>
          {scheduled&&d.scheduledAt?`Agendado para ${new Date(d.scheduledAt).toLocaleString('pt-BR')}`:
            d.createdAt?`Salvo em ${new Date(d.createdAt).toLocaleString('pt-BR')}`:''}</Text>
        <View style={{flexDirection:'row',gap:10,alignItems:'center'}}>
          <GrayBtn label="Publicar agora" onPress={()=>run(async()=>{
            await createPost(d.text); await deleteDraft(d.id,scheduled); return 'Publicado.'; })}/>
          <Pressable hitSlop={10} onPress={()=>run(async()=>{ await deleteDraft(d.id,scheduled); return 'Excluído.'; })}>
            <Trash2 size={20} color={theme.danger}/></Pressable>
        </View></View>}
      ListEmptyComponent={<EmptyState icon={<FileText size={30} color={theme.muted}/>}
        title={scheduled?'Nenhum post agendado':'Nenhum rascunho'}
        body="Ao escrever um post, salve como rascunho ou agende para depois."/>}/>
    <View style={{padding:spacing.lg}}><GrayBtn label="Escrever post" onPress={()=>router.push('/compor' as any)}/></View>
  </SafeAreaView>;
}
