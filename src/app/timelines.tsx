import React, { useEffect, useState } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { List, Pin } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScreenHeader } from '@/components/ScreenHeader';
import { EmptyState, Sheet } from '@/components/ui';
import { togglePinList } from '@/api/client';
import { Tabs } from '@/components/common';
import { PostCard } from '@/components/PostCard';
import { useAppState } from '@/state/AppState';
import { useVisiblePosts } from '@/state/useVisiblePosts';
import { radius, spacing, useTheme } from '@/theme';

/** Timelines do site: feeds das listas fixadas + seguindo, num lugar só. */
const TOPICS_KEY='scorp.pinnedTopics';
export default function Timelines(){
  const {theme}=useTheme(); const {state,refresh}=useAppState();
  const pinned=state.lists.filter(l=>l.pinned);
  const [topics,setTopics]=useState<string[]>([]);
  const [sheet,setSheet]=useState(false);
  useEffect(()=>{ AsyncStorage.getItem(TOPICS_KEY).then(v=>{
    try{ const a=JSON.parse(v??'[]'); if(Array.isArray(a)) setTopics(a.filter(x=>typeof x==='string')); }catch{}
  }).catch(()=>{}); },[]);
  const toggleTopic=(tag:string)=>{
    const next=topics.includes(tag)?topics.filter(x=>x!==tag):[...topics,tag];
    setTopics(next); AsyncStorage.setItem(TOPICS_KEY,JSON.stringify(next)).catch(()=>{});
  };
  const tabs=['Seguindo',...pinned.map(l=>l.name),...topics];
  const [tab,setTab]=useState('Seguindo'); const [notice,setNotice]=useState<string|null>(null); const vis=useVisiblePosts();
  const list=pinned.find(l=>l.name===tab);
  const posts=(list?state.allPosts.filter(p=>list.memberIds.includes(p.author.id))
    :topics.includes(tab)?state.allPosts.filter(p=>p.text.toLowerCase().includes(tab.toLowerCase()))
    :state.followingPosts).filter(p=>!p.replyToId);
  return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:theme.bg}}>
    <ScreenHeader title="Timelines"/>
    <Tabs items={tabs} value={tabs.includes(tab)?tab:'Seguindo'} set={setTab}/>
    {notice?<Pressable onPress={()=>setNotice(null)}><Text style={{color:theme.muted,padding:spacing.lg}}>{notice}</Text></Pressable>:null}
    <FlatList data={posts} keyExtractor={p=>p.id} contentContainerStyle={{paddingBottom:110}}
      onViewableItemsChanged={vis.onViewableItemsChanged} viewabilityConfig={vis.viewabilityConfig}
      renderItem={({item})=><PostCard post={item} hideCategoryAuthor previewActive={vis.visible.has(item.id)}/>}
      ListEmptyComponent={<EmptyState icon={<List size={30} color={theme.muted}/>}
        title="Nada nesta timeline"
        body={pinned.length?'Posts das pessoas desta timeline aparecem aqui.':'Fixe uma lista em Listas para ela virar uma timeline aqui.'}/>}/>
    <Pressable onPress={()=>setSheet(true)} accessibilityRole="button" accessibilityLabel="Fixar tópicos e listas"
      style={{position:'absolute',right:18,bottom:96,flexDirection:'row',gap:8,alignItems:'center',
        backgroundColor:theme.publish,borderRadius:radius.pill,paddingHorizontal:16,height:46}}>
      <Pin size={17} color={theme.publishText}/><Text style={{color:theme.publishText,fontWeight:'800'}}>Fixar</Text></Pressable>
    {/* Folha de topicos: fixar hashtag vira aba; lista fixada idem (servidor). */}
    <Sheet visible={sheet} onClose={()=>setSheet(false)}>
      <View style={{gap:6}}>
        <Text style={{color:theme.text,fontWeight:'700',fontSize:19,paddingBottom:6}}>Fixar na timeline</Text>
        <Text style={{color:theme.muted,fontWeight:'700',fontSize:13,paddingTop:6}}>TÓPICOS</Text>
        {state.trends.length?state.trends.slice(0,10).map(tag=>(
          <Pressable key={tag} onPress={()=>toggleTopic(tag)} accessibilityRole="button"
            accessibilityState={{selected:topics.includes(tag)}}
            style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:14,paddingVertical:13,opacity:pressed?0.6:1})}>
            <Text style={{flex:1,color:theme.text,fontWeight:'600',fontSize:16}}>{tag}</Text>
            <Pin size={19} color={topics.includes(tag)?theme.text:theme.faint}
              fill={topics.includes(tag)?theme.text:'transparent'}/>
          </Pressable>))
          :<Text style={{color:theme.muted,lineHeight:19}}>Nenhum tópico em alta agora.</Text>}
        <Text style={{color:theme.muted,fontWeight:'700',fontSize:13,paddingTop:14}}>LISTAS</Text>
        {state.lists.length?state.lists.map(l=>(
          <Pressable key={l.id} accessibilityRole="button" accessibilityState={{selected:!!l.pinned}}
            onPress={async()=>{ try{ await togglePinList(l.id); await refresh(true); }
              catch(e:any){ setNotice(e?.message??'Não foi possível fixar.'); } }}
            style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:14,paddingVertical:13,opacity:pressed?0.6:1})}>
            <View style={{flex:1}}>
              <Text style={{color:theme.text,fontWeight:'600',fontSize:16}}>{l.name}</Text>
              <Text style={{color:theme.muted,fontSize:13}}>{l.memberIds.length} membros</Text>
            </View>
            <Pin size={19} color={l.pinned?theme.text:theme.faint} fill={l.pinned?theme.text:'transparent'}/>
          </Pressable>))
          :<Text style={{color:theme.muted,lineHeight:19}}>Nenhuma lista ainda.</Text>}
        <Pressable onPress={()=>{ setSheet(false); setTimeout(()=>router.push('/listas' as any),180); }}
          style={{alignItems:'center',paddingVertical:12}}>
          <Text style={{color:theme.muted,fontWeight:'700'}}>Gerenciar listas</Text></Pressable>
      </View>
    </Sheet>
  </SafeAreaView>;
}
