import React, { useEffect } from 'react';
import { FlatList, RefreshControl } from 'react-native';
import { Leaf } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScreenHeader } from '@/components/ScreenHeader';
import { PostCard } from '@/components/PostCard';
import { EmptyState, SkeletonPosts } from '@/components/ui';
import { useAppState } from '@/state/AppState';
import { useTheme } from '@/theme';
/** Modo Calma: só posts de quem você segue, sem métricas chamando atenção. */
export default function ModoCalma(){
  const {theme}=useTheme(); const {state,loading,refresh}=useAppState();
  useEffect(()=>{ refresh(true); },[]);
  const posts=state.followingPosts.filter(p=>!p.replyToId);
  return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:theme.bg}}>
    <ScreenHeader title="Modo Calma" subtitle="Só quem você segue, sem pressa"/>
    {loading&&!posts.length?<SkeletonPosts/>:
    <FlatList data={posts} keyExtractor={p=>p.id} contentContainerStyle={{paddingBottom:110}}
      refreshControl={<RefreshControl refreshing={false} onRefresh={()=>refresh()} tintColor={theme.muted}/>}
      renderItem={({item})=><PostCard post={item} feed/>}
      ListEmptyComponent={<EmptyState icon={<Leaf size={30} color={theme.muted} strokeWidth={1.9}/>}
        title="Calma por aqui" body="Siga pessoas e os posts delas aparecem aqui, sem barulho."/>}/>}
  </SafeAreaView>;
}
