import React, { useEffect, useState } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { fetchUserByHandle } from '@/api/client';
import type { User } from '@/api/types';
import { ProfileView } from '@/components/ProfileView';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { useAppState } from '@/state/AppState';
export default function PerfilPublico(){
  const {username}=useLocalSearchParams<{username:string}>();
  const {state,loading,error,refresh}=useAppState();
  const handle=String(username??'').replace(/^@/,'').toLowerCase();
  const fromState=(state.users??[]).find(u=>u?.username?.toLowerCase()===handle)
    ??(state.me?.username?.toLowerCase()===handle?state.me:null);
  const [fetched,setFetched]=useState<{handle:string;user:User|null}|null>(null);
  useEffect(()=>{ refresh(true); },[refresh]);
  const hasFromState=!!fromState;
  useEffect(()=>{ if(hasFromState||!handle||fetched?.handle===handle) return; let alive=true;
    fetchUserByHandle(handle).then(u=>{ if(alive) setFetched({handle,user:u}); })
      .catch(()=>{ if(alive) setFetched({handle,user:null}); });
    return ()=>{ alive=false; }; },[handle,hasFromState,fetched?.handle]);
  const fetching=!fromState&&!!handle&&fetched?.handle!==handle;
  const user=fromState??(fetched?.handle===handle?fetched.user:null);
  const posts=user?(state.allPosts??[]).filter(p=>p?.author?.id===user.id||(p?.coAuthorIds??[]).includes(user.id)):[];
  return <ErrorBoundary resetKey={handle}>
    <ProfileView user={user??null} posts={posts} isMe={!!user&&state.me?.id===user.id}
      loading={loading||fetching} onRetry={()=>refresh()}
      notice={error??'Esse @ não existe na Scorp.'}/>
  </ErrorBoundary>;
}
