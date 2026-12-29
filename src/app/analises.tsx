import React, { useEffect } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { BarChart3 } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScreenHeader } from '@/components/ScreenHeader';
import { EmptyState, ScorpArt } from '@/components/ui';
import { SectionLabel } from '@/components/common';
import { useAppState } from '@/state/AppState';
import { spacing, useTheme } from '@/theme';
/** Análises (site #analytics + #post-analytics): números reais dos seus posts. */
export default function Analises(){
  const {theme}=useTheme(); const {state,refresh}=useAppState();
  useEffect(()=>{ refresh(true); },[refresh]);
  const mine=state.allPosts.filter(p=>state.me&&p.author.id===state.me.id);
  const sum=(k:'likes'|'reposts'|'comments'|'views'|'bookmarks')=>mine.reduce((a,p)=>a+p[k],0);
  const card=(label:string,v:number)=><View key={label} style={{flexBasis:'48%',flexGrow:1,backgroundColor:theme.surface,borderRadius:16,padding:16,gap:4}}>
    <Text style={{color:theme.text,fontWeight:'800',fontSize:24}}>{v}</Text>
    <Text style={{color:theme.muted,fontSize:13}}>{label}</Text></View>;
  return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:theme.bg}}>
    <ScreenHeader title="Análises" subtitle={state.me?`@${state.me.username}`:undefined}/>
    <FlatList data={mine} keyExtractor={p=>p.id} contentContainerStyle={{paddingBottom:110}}
      ListHeaderComponent={<View><View style={{paddingHorizontal:spacing.lg,paddingTop:spacing.lg}}><ScorpArt/></View>
        <View style={{flexDirection:'row',flexWrap:'wrap',gap:12,padding:spacing.lg}}>
          {card('Posts',mine.length)}{card('Visualizações',sum('views'))}
          {card('Curtidas',sum('likes'))}{card('Reposts',sum('reposts'))}
          {card('Comentários',sum('comments'))}{card('Salvos',sum('bookmarks'))}
          {card('Seguidores',state.me?.followers??0)}{card('Seguindo',state.me?.following??0)}
        </View>
        <SectionLabel>SEUS POSTS</SectionLabel>
      </View>}
      renderItem={({item:p})=><Pressable onPress={()=>router.push(`/post/${p.id}` as any)}
        style={{paddingHorizontal:spacing.lg,paddingVertical:12,gap:4}}>
        <Text style={{color:theme.text,lineHeight:20}} numberOfLines={2}>{p.text||'(mídia)'}</Text>
        <Text style={{color:theme.muted,fontSize:13}}>
          {p.views} visualizações · {p.likes} curtidas · {p.reposts} reposts · {p.comments} comentários · {p.bookmarks} salvos</Text>
      </Pressable>}
      ListEmptyComponent={<EmptyState icon={<BarChart3 size={30} color={theme.muted}/>}
        title="Sem posts ainda" body="Publique algo e os números aparecem aqui."/>}/>
  </SafeAreaView>;
}
