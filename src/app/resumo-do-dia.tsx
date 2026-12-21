import React, { useEffect } from 'react';
import { FlatList, RefreshControl, Text, View } from 'react-native';
import { Sunrise } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScreenHeader } from '@/components/ScreenHeader';
import { PostCard } from '@/components/PostCard';
import { EmptyState, SkeletonPosts } from '@/components/ui';
import { useAppState } from '@/state/AppState';
import { spacing, useTheme } from '@/theme';
/** Resumo do Dia: o que mais rendeu nas últimas 24h, em ordem de conversa. */
export default function ResumoDoDia(){
  const {theme}=useTheme(); const {state,loading,refresh}=useAppState();
  useEffect(()=>{ refresh(true); },[]);
  const since=Date.now()-24*3600*1000;
  const score=(p:any)=>(p.likes??0)*2+(p.comments??0)*3+(p.reposts??0)*2;
  const posts=[...state.allPosts].filter(p=>!p.replyToId&&(!p.createdAt||new Date(p.createdAt).getTime()>=since))
    .sort((a,b)=>score(b)-score(a)).slice(0,30);
  return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:theme.bg}}>
    <ScreenHeader title="Resumo do Dia" subtitle="O melhor das últimas 24 horas"/>
    {loading&&!posts.length?<SkeletonPosts/>:
    <FlatList data={posts} keyExtractor={p=>p.id} contentContainerStyle={{paddingBottom:110}}
      refreshControl={<RefreshControl refreshing={false} onRefresh={()=>refresh()} tintColor={theme.muted}/>}
      ListHeaderComponent={posts.length?(<View style={{paddingHorizontal:spacing.lg,paddingVertical:12}}>
        <Text style={{color:theme.muted,lineHeight:19}}>{posts.length} {posts.length===1?'post':'posts'} em destaque hoje. Sem rolagem infinita: acabou, acabou.</Text></View>):undefined}
      renderItem={({item})=><PostCard post={item} feed/>}
      ListEmptyComponent={<EmptyState icon={<Sunrise size={30} color={theme.muted} strokeWidth={1.9}/>}
        title="Nada por hoje ainda" body="Quando o pessoal postar, o resumo aparece aqui."/>}/>}
  </SafeAreaView>;
}
