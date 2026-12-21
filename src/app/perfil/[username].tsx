import React, { useEffect, useState } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { fetchUserByHandle } from '@/api/client';
import type { User } from '@/api/types';
import { ProfileView } from '@/components/ProfileView';
import { useAppState } from '@/state/AppState';
export default function PerfilPublico(){
  const {username}=useLocalSearchParams<{username:string}>();
  const {state,loading,error,refresh}=useAppState();
  const handle=String(username??'').replace(/^@/,'').toLowerCase();
  const fromState=state.users.find(u=>u.username.toLowerCase()===handle)
    ??(state.me?.username.toLowerCase()===handle?state.me:null);
  const [fetched,setFetched]=useState<User|null>(null);
  const [fetching,setFetching]=useState(false);
  useEffect(()=>{ refresh(true); },[]);
  useEffect(()=>{ if(fromState||!handle) return; let alive=true; setFetching(true);
    fetchUserByHandle(handle).then(u=>{ if(alive){ setFetched(u); setFetching(false); } });
    return ()=>{ alive=false; }; },[handle,!!fromState]);
  const user=fromState??fetched;
  const posts=user?state.allPosts.filter(p=>p.author.id===user.id||p.coAuthorIds.includes(user.id)):[];
  return <ProfileView user={user??null} posts={posts} isMe={!!user&&state.me?.id===user.id}
    loading={loading||fetching} onRetry={()=>refresh()}
    notice={error??'Esse @ não existe na Scørp.'}/>;
}
