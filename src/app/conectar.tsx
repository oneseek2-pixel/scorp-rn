import React, { useEffect, useState } from 'react';
import { FlatList } from 'react-native';
import { router } from 'expo-router';
import { UserPlus } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { toggleFollow } from '@/api/client';
import { ScreenHeader } from '@/components/ScreenHeader';
import { EmptyState } from '@/components/ui';
import { GrayBtn, Notice, UserRow } from '@/components/common';
import { useAppState } from '@/state/AppState';
import { useTheme } from '@/theme';
/** Conectar (site #connect): pessoas para seguir. */
export default function Conectar(){
  const {theme}=useTheme(); const {state,refresh,signedIn}=useAppState();
  const [notice,setNotice]=useState<string|null>(null);
  useEffect(()=>{ refresh(true); },[refresh]);
  const following=new Set(state.me?state.followEdges[state.me.id]??[]:[]);
  const people=[...state.suggestedUsers].sort((a,b)=>(b.followers??0)-(a.followers??0));
  return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:theme.bg}}>
    <ScreenHeader title="Conectar" subtitle="Pessoas para seguir"/>
    <Notice text={notice} onClose={()=>setNotice(null)}/>
    <FlatList data={people} keyExtractor={u=>u.id} contentContainerStyle={{paddingBottom:110}}
      renderItem={({item:u})=><UserRow user={u} sub={`${u.followers??0} seguidores`}
        right={<GrayBtn label={following.has(u.id)?'Seguindo':'Seguir'} onPress={async()=>{
          if(!signedIn) return router.push('/login' as any);
          try{ const now=await toggleFollow(u.id); await refresh(true);
            setNotice(now?`Você seguiu @${u.username}.`:`Você deixou de seguir @${u.username}.`); }
          catch(e:any){ setNotice(e?.message??'Não foi possível agora.'); } }}/>}/>}
      ListEmptyComponent={<EmptyState icon={<UserPlus size={30} color={theme.muted}/>}
        title="Ninguém novo por aqui" body="Quando novas contas entrarem, elas aparecem aqui para você seguir."/>}/>
  </SafeAreaView>;
}
