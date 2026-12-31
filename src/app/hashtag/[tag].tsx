import React, { useEffect } from 'react';
import { FlatList } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Hash } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScreenHeader } from '@/components/ScreenHeader';
import { PostCard } from '@/components/PostCard';
import { EmptyState } from '@/components/ui';
import { useAppState } from '@/state/AppState';
import { useVisiblePosts } from '@/state/useVisiblePosts';
import { useTheme } from '@/theme';

export default function Hashtag(){
  const {theme}=useTheme(); const {state,refresh}=useAppState();
  const {tag}=useLocalSearchParams<{tag:string}>();
  const vis=useVisiblePosts();
  useEffect(()=>{ refresh(true); },[refresh]);
  const t=(()=>{ const raw=String(tag??'');
    try{ return decodeURIComponent(raw); }catch{ return raw; } })().replace(/^#/,'').toLowerCase();
  const posts=state.allPosts.filter(p=>!p.shortsOnly&&new RegExp('#'+t.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?![\\p{L}\\p{N}_])','iu').test(p.text));
  return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:theme.bg}}>
    <ScreenHeader title={`#${t}`} subtitle={`${posts.length} posts`}/>
    <FlatList data={posts} keyExtractor={p=>p.id} contentContainerStyle={{paddingBottom:110}}
      onViewableItemsChanged={vis.onViewableItemsChanged} viewabilityConfig={vis.viewabilityConfig}
      renderItem={({item})=><PostCard post={item} hideCategoryAuthor previewActive={vis.visible.has(item.id)}/>}
      ListEmptyComponent={<EmptyState icon={<Hash size={30} color={theme.muted}/>}
        title={`Nada com #${t} ainda`} body="Publique um post com essa hashtag e ele aparece aqui."/>}/>
  </SafeAreaView>;
}
