import React, { useState } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { PenLine, Users } from 'lucide-react-native';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScreenHeader } from '@/components/ScreenHeader';
import { EmptyState } from '@/components/ui';
import { GrayBtn, Notice, Tabs, UserRow } from '@/components/common';
import { PostCard } from '@/components/PostCard';
import { toggleCommunity } from '@/api/client';
import { useAppState } from '@/state/AppState';
import { useVisiblePosts } from '@/state/useVisiblePosts';
import { radius, spacing, useTheme } from '@/theme';

/** Detalhe da comunidade igual ao site: capa, membros, posts e postar nela. */
export default function ComunidadeDetalhe(){
  const {id}=useLocalSearchParams<{id:string}>();
  const {theme}=useTheme(); const {state,refresh,signedIn}=useAppState();
  const [tab,setTab]=useState('Posts'); const [notice,setNotice]=useState<string|null>(null); const vis=useVisiblePosts();
  const c=state.communities.find(x=>x.id===id);
  if(!c) return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:theme.bg}}>
    <ScreenHeader title="Comunidade"/><EmptyState title="Comunidade não encontrada" body="Ela pode ter sido removida."/></SafeAreaView>;
  const me=state.me?.id; const joined=!!me&&c.memberIds.includes(me);
  const posts=state.allPosts.filter(p=>p.communityId===c.id&&!p.replyToId);
  const members=state.users.filter(u=>c.memberIds.includes(u.id));
  const header=<View style={{paddingHorizontal:spacing.lg,paddingVertical:16,gap:12}}>
    {c.bannerUrl?<Image source={{uri:c.bannerUrl}} style={{width:'100%',height:140,borderRadius:16,backgroundColor:theme.bannerEmpty}} contentFit="cover"/>:null}
    {c.avatarUrl?<Image source={{uri:c.avatarUrl}} style={{width:56,height:56,borderRadius:16,backgroundColor:theme.surfaceMuted}} contentFit="cover"/>
    :<View style={{width:56,height:56,borderRadius:16,backgroundColor:theme.surfaceMuted,alignItems:'center',justifyContent:'center'}}>
      <Users size={28} color={theme.text}/></View>}
    {(c.category||c.privacy)?<Text style={{color:theme.muted,fontWeight:'700',fontSize:13}}>{[c.category,c.privacy==='privada'?'Privada':c.privacy==='restrita'?'Restrita':'Pública'].filter(Boolean).join(' · ')}</Text>:null}
    {c.rules?<View style={{gap:4}}><Text style={{color:theme.text,fontWeight:'800'}}>Regras</Text>
      <Text style={{color:theme.muted,lineHeight:19}}>{c.rules}</Text></View>:null}
    <Text style={{color:theme.text,fontWeight:'800',fontSize:24}}>{c.name}</Text>
    {c.description?<Text style={{color:theme.muted,lineHeight:20}}>{c.description}</Text>:null}
    <Text style={{color:theme.muted}}><Text style={{color:theme.text,fontWeight:'800'}}>{c.memberIds.length}</Text> membros · <Text style={{color:theme.text,fontWeight:'800'}}>{posts.length}</Text> posts</Text>
    <View style={{flexDirection:'row',gap:12}}>
      <GrayBtn label={joined?'Participando':'Participar'} onPress={async()=>{
        if(!signedIn) return router.push('/login' as any);
        try{ setNotice((await toggleCommunity(c.id))?`Você entrou em ${c.name}.`:`Você saiu de ${c.name}.`); await refresh(true); }
        catch(e:any){ setNotice(e?.message??'Não foi possível agora.'); } }}/>
      {joined?<Pressable onPress={()=>router.push(`/compor?communityId=${c.id}` as any)}
        style={{flexDirection:'row',gap:8,alignItems:'center',backgroundColor:theme.publish,borderRadius:radius.pill,paddingHorizontal:16,height:40}}>
        <PenLine size={16} color={theme.publishText}/><Text style={{color:theme.publishText,fontWeight:'800'}}>Postar aqui</Text></Pressable>:null}
    </View>
    <Notice text={notice} onClose={()=>setNotice(null)}/>
    <View style={{marginHorizontal:-spacing.lg}}><Tabs items={['Posts','Membros']} value={tab} set={setTab}/></View>
  </View>;
  return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:theme.bg}}>
    <ScreenHeader title={c.name}/>
    {tab==='Posts'
      ? <FlatList data={posts} keyExtractor={p=>p.id} ListHeaderComponent={header} contentContainerStyle={{paddingBottom:110}}
          onViewableItemsChanged={vis.onViewableItemsChanged} viewabilityConfig={vis.viewabilityConfig}
          renderItem={({item})=><PostCard post={item} hideCategoryAuthor previewActive={vis.visible.has(item.id)}/>}
          ListEmptyComponent={<EmptyState title="Nenhum post ainda" body="Seja a primeira pessoa a postar nesta comunidade."/>}/>
      : <FlatList data={members} keyExtractor={u=>u.id} ListHeaderComponent={header} contentContainerStyle={{paddingBottom:110}}
          renderItem={({item:u})=><UserRow user={u}/>}
          ListEmptyComponent={<EmptyState title="Sem membros visíveis" body="Os membros aparecem aqui."/>}/>}
  </SafeAreaView>;
}
