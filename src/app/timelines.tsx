import React, { useState } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { List, Pin } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScreenHeader } from '@/components/ScreenHeader';
import { EmptyState } from '@/components/ui';
import { Tabs } from '@/components/common';
import { PostCard } from '@/components/PostCard';
import { useAppState } from '@/state/AppState';
import { radius, spacing, useTheme } from '@/theme';

/** Timelines do site: feeds das listas fixadas + seguindo, num lugar só. */
export default function Timelines(){
  const {theme}=useTheme(); const {state}=useAppState();
  const pinned=state.lists.filter(l=>l.pinned);
  const tabs=['Seguindo',...pinned.map(l=>l.name)];
  const [tab,setTab]=useState('Seguindo'); const [notice,setNotice]=useState<string|null>(null);
  const list=pinned.find(l=>l.name===tab);
  const posts=(list?state.allPosts.filter(p=>list.memberIds.includes(p.author.id))
    :state.followingPosts).filter(p=>!p.replyToId);
  return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:theme.bg}}>
    <ScreenHeader title="Timelines"/>
    <Tabs items={tabs} value={tabs.includes(tab)?tab:'Seguindo'} set={setTab}/>
    {notice?<Pressable onPress={()=>setNotice(null)}><Text style={{color:theme.muted,padding:spacing.lg}}>{notice}</Text></Pressable>:null}
    <FlatList data={posts} keyExtractor={p=>p.id} contentContainerStyle={{paddingBottom:110}}
      renderItem={({item})=><PostCard post={item} onActionError={setNotice}/>}
      ListEmptyComponent={<EmptyState icon={<List size={30} color={theme.muted}/>}
        title="Nada nesta timeline"
        body={pinned.length?'Posts das pessoas desta timeline aparecem aqui.':'Fixe uma lista em Listas para ela virar uma timeline aqui.'}/>}/>
    <Pressable onPress={()=>router.push('/listas' as any)}
      style={{position:'absolute',right:18,bottom:96,flexDirection:'row',gap:8,alignItems:'center',
        backgroundColor:theme.publish,borderRadius:radius.pill,paddingHorizontal:16,height:46}}>
      <Pin size={17} color={theme.publishText}/><Text style={{color:theme.publishText,fontWeight:'800'}}>Gerenciar listas</Text></Pressable>
  </SafeAreaView>;
}
