import React, { useEffect, useState } from 'react';
import { FlatList } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScreenHeader } from '@/components/ScreenHeader';
import { EmptyState } from '@/components/ui';
import { GrayBtn, Notice, Tabs, UserRow } from '@/components/common';
import { toggleFollow } from '@/api/client';
import { useAppState } from '@/state/AppState';
import { useTheme } from '@/theme';

export default function Seguidores(){
  const {theme}=useTheme(); const {state,refresh,signedIn}=useAppState();
  const {username,tab:tabParam}=useLocalSearchParams<{username:string;tab?:string}>();
  const [tab,setTab]=useState(tabParam==='seguindo'?'Seguindo':'Seguidores'); const [notice,setNotice]=useState<string|null>(null);
  useEffect(()=>{ refresh(true); },[refresh]);
  // Aba acompanha o parametro se a tela ja estiver montada (ajuste no render).
  const routeKey=`${username??''}:${tabParam??''}`;
  const [seenRoute,setSeenRoute]=useState(routeKey);
  if(seenRoute!==routeKey){ setSeenRoute(routeKey);
    setTab(tabParam==='seguindo'?'Seguindo':'Seguidores'); }
  const user=state.users.find(u=>u.username.toLowerCase()===String(username??'').toLowerCase())
    ??(state.me?.username.toLowerCase()===String(username??'').toLowerCase()?state.me:undefined);
  const followerIds=user?Object.entries(state.followEdges).filter(([,l])=>l.includes(user.id)).map(([k])=>k):[];
  const followingIds=user?(state.followEdges[user.id]??[]):[];
  const ids=tab==='Seguidores'?followerIds:followingIds;
  const people=ids.map(i=>state.users.find(u=>u.id===i)).filter(Boolean) as any[];
  const myFollowing=state.me?(state.followEdges[state.me.id]??[]):[];
  return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:theme.bg}}>
    <ScreenHeader title={user?user.name:'Seguidores'} subtitle={user?`@${user.username}`:undefined}/>
    <Tabs items={['Seguidores','Seguindo']} value={tab} set={setTab}/>
    <Notice text={notice} onClose={()=>setNotice(null)}/>
    <FlatList data={people} keyExtractor={u=>u.id} contentContainerStyle={{paddingBottom:110}}
      renderItem={({item:u})=><UserRow user={u} right={state.me&&u.id!==state.me.id
        ?<GrayBtn label={myFollowing.includes(u.id)?'Seguindo':'Seguir'} onPress={async()=>{
            if(!signedIn) return router.push('/login' as any);
            try{ await toggleFollow(u.id); await refresh(true); }
            catch(e:any){ setNotice(e?.message??'Não foi possível seguir agora.'); } }}/>
        :undefined}/>}
      ListEmptyComponent={<EmptyState title={tab==='Seguidores'?'Nenhum seguidor ainda':'Não segue ninguém ainda'}
        body={tab==='Seguidores'?'Quando alguém seguir, aparece aqui.':'As contas seguidas aparecem aqui.'}/>}/>
  </SafeAreaView>;
}
