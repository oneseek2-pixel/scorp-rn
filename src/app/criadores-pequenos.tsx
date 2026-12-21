import React, { useEffect, useState } from 'react';
import { FlatList } from 'react-native';
import { router } from 'expo-router';
import { Sprout } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { toggleFollow } from '@/api/client';
import { ScreenHeader } from '@/components/ScreenHeader';
import { EmptyState } from '@/components/ui';
import { GrayBtn, Notice, UserRow } from '@/components/common';
import { useAppState } from '@/state/AppState';
import { useTheme } from '@/theme';
/** Criadores Pequenos: quem posta de verdade e ainda é pequeno (os "20 Brunos"). */
export default function CriadoresPequenos(){
  const {theme}=useTheme(); const {state,refresh,signedIn}=useAppState();
  const [notice,setNotice]=useState<string|null>(null);
  useEffect(()=>{ refresh(true); },[]);
  const following=new Set(state.me?state.followEdges[state.me.id]??[]:[]);
  const postCount=new Map<string,number>();
  state.allPosts.forEach(p=>{ if(!p.replyToId) postCount.set(p.author.id,(postCount.get(p.author.id)??0)+1); });
  const people=state.suggestedUsers.filter(u=>(postCount.get(u.id)??0)>0&&(u.followers??0)<1000)
    .sort((a,b)=>(postCount.get(b.id)??0)-(postCount.get(a.id)??0));
  return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:theme.bg}}>
    <ScreenHeader title="Criadores Pequenos" subtitle="Quem posta todo dia e merece ser visto"/>
    <Notice text={notice} onClose={()=>setNotice(null)}/>
    <FlatList data={people} keyExtractor={u=>u.id} contentContainerStyle={{paddingBottom:110}}
      renderItem={({item:u})=><UserRow user={u} sub={`${postCount.get(u.id)} posts · ${u.followers??0} seguidores`}
        right={<GrayBtn label={following.has(u.id)?'Seguindo':'Seguir'} onPress={async()=>{
          if(!signedIn) return router.push('/login' as any);
          try{ const now=await toggleFollow(u.id); await refresh(true);
            setNotice(now?`Você seguiu @${u.username}.`:`Você deixou de seguir @${u.username}.`); }
          catch(e:any){ setNotice(e?.message??'Não foi possível agora.'); } }}/>}/>}
      ListEmptyComponent={<EmptyState icon={<Sprout size={30} color={theme.muted} strokeWidth={1.9}/>}
        title="Nenhum criador pequeno ainda" body="Quando contas pequenas começarem a postar, elas aparecem aqui."/>}/>
  </SafeAreaView>;
}
