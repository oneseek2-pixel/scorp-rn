import React, { useEffect } from 'react';
import { ProfileView } from '@/components/ProfileView';
import { useAppState } from '@/state/AppState';
export default function Perfil(){
  const {state,error,loading,refresh,signedIn}=useAppState();
  useEffect(()=>{ refresh(true); },[refresh]);
  const mine=state.me?state.allPosts.filter(p=>p.author.id===state.me?.id||p.coAuthorIds.includes(state.me?.id??'')):[];
  return <ProfileView user={state.me??null} posts={mine} isMe loading={loading} onRetry={()=>refresh()}
    notice={signedIn?(error??'Não foi possível carregar seu perfil agora.'):'Entre para ver seu perfil.'}/>;
}
