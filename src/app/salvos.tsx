import React, { useEffect, useState } from 'react';
import { FlatList, Pressable, Text } from 'react-native';
import { Bookmark } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PostCard } from '@/components/PostCard';
import { ScreenHeader } from '@/components/ScreenHeader';
import { EmptyState } from '@/components/ui';
import { useAppState } from '@/state/AppState';
import { spacing, useTheme } from '@/theme';
export default function Salvos(){
  const {theme}=useTheme(); const {state,refresh}=useAppState();
  const [notice,setNotice]=useState<string|null>(null);
  useEffect(()=>{ refresh(true); },[]);
  const saved=state.allPosts.filter(p=>p.bookmarked);
  return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:theme.bg}}>
    <ScreenHeader title="Salvos"/>
    {notice?<Pressable onPress={()=>setNotice(null)} style={{padding:12}}><Text style={{color:theme.muted,textAlign:'center'}}>{notice}</Text></Pressable>:null}
    <FlatList data={saved} keyExtractor={p=>p.id} contentContainerStyle={{paddingBottom:110}}
      renderItem={({item})=><PostCard post={item} onActionError={setNotice}/>}
      ListEmptyComponent={<EmptyState icon={<Bookmark size={30} color={theme.muted}/>}
        title="Nada salvo ainda" body="Toque no marcador embaixo de um post para guardar aqui."/>}/>
  </SafeAreaView>;
}
