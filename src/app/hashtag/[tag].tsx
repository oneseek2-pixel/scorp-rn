import React, { useEffect, useState } from 'react';
import { FlatList } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Hash } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScreenHeader } from '@/components/ScreenHeader';
import { PostCard } from '@/components/PostCard';
import { EmptyState } from '@/components/ui';
import { Notice } from '@/components/common';
import { useAppState } from '@/state/AppState';
import { useTheme } from '@/theme';

export default function Hashtag(){
  const {theme}=useTheme(); const {state,refresh}=useAppState();
  const {tag}=useLocalSearchParams<{tag:string}>();
  const [notice,setNotice]=useState<string|null>(null);
  useEffect(()=>{ refresh(true); },[refresh]);
  const t=(()=>{ const raw=String(tag??'');
    try{ return decodeURIComponent(raw); }catch{ return raw; } })().replace(/^#/,'').toLowerCase();
  const posts=state.allPosts.filter(p=>new RegExp('#'+t.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?![\\p{L}\\p{N}_])','iu').test(p.text));
  return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:theme.bg}}>
    <ScreenHeader title={`#${t}`} subtitle={`${posts.length} posts`}/>
    <Notice text={notice} onClose={()=>setNotice(null)}/>
    <FlatList data={posts} keyExtractor={p=>p.id} contentContainerStyle={{paddingBottom:110}}
      renderItem={({item})=><PostCard post={item} onActionError={setNotice}/>}
      ListEmptyComponent={<EmptyState icon={<Hash size={30} color={theme.muted}/>}
        title={`Nada com #${t} ainda`} body="Publique um post com essa hashtag e ele aparece aqui."/>}/>
  </SafeAreaView>;
}
