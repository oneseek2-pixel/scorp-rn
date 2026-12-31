import React, { useEffect, useState } from 'react';
import { FlatList, Text } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScreenHeader } from '@/components/ScreenHeader';
import { PostCard } from '@/components/PostCard';
import { EmptyState } from '@/components/ui';
import { GrayBtn, Notice, Tabs, UserRow } from '@/components/common';
import { toggleListMember } from '@/api/client';
import { useAppState } from '@/state/AppState';
import { useVisiblePosts } from '@/state/useVisiblePosts';
import { spacing, useTheme } from '@/theme';

export default function ListaDetalhe(){
  const {theme}=useTheme(); const {state,refresh}=useAppState();
  const {id}=useLocalSearchParams<{id:string}>();
  const [tab,setTab]=useState('Posts'); const [notice,setNotice]=useState<string|null>(null); const vis=useVisiblePosts();
  useEffect(()=>{ refresh(true); },[refresh]);
  const list=state.lists.find(l=>l.id===id);
  if(!list) return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:theme.bg}}>
    <ScreenHeader title="Lista"/><EmptyState title="Lista não encontrada" body="Confira e tente de novo."/></SafeAreaView>;
  const posts=state.allPosts.filter(p=>!p.shortsOnly&&!p.replyToId&&list.memberIds.includes(p.author.id));
  return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:theme.bg}}>
    <ScreenHeader title={list.name} subtitle={`${list.memberIds.length} membros`}/>
    {list.description?<Text style={{color:theme.muted,paddingHorizontal:spacing.lg,paddingBottom:12,lineHeight:19}}>{list.description}</Text>:null}
    <Tabs items={['Posts','Membros']} value={tab} set={setTab}/>
    <Notice text={notice} onClose={()=>setNotice(null)}/>
    {tab==='Posts'
      ?<FlatList data={posts} keyExtractor={p=>p.id} contentContainerStyle={{paddingBottom:110}}
        onViewableItemsChanged={vis.onViewableItemsChanged} viewabilityConfig={vis.viewabilityConfig}
        renderItem={({item})=><PostCard post={item} hideCategoryAuthor previewActive={vis.visible.has(item.id)}/>}
        ListEmptyComponent={<EmptyState title="Nenhum post nesta lista"
          body="Adicione membros na aba Membros; os posts deles aparecem aqui."/>}/>
      :<FlatList data={state.suggestedUsers} keyExtractor={u=>u.id} contentContainerStyle={{paddingBottom:110}}
        renderItem={({item:u})=><UserRow user={u} right={<GrayBtn
          label={list.memberIds.includes(u.id)?'Remover':'Adicionar'} onPress={async()=>{
            try{ await toggleListMember(list.id,u.id); await refresh(true); }
            catch(e:any){ setNotice(e?.message??'Não foi possível atualizar.'); } }}/>}/>}
        ListEmptyComponent={<EmptyState title="Nenhuma outra conta ainda" body="Quando houver pessoas, você adiciona aqui."/>}/>}
  </SafeAreaView>;
}
