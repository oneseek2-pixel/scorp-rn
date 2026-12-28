import React, { useEffect } from 'react';
import { ProfileView } from '@/components/ProfileView';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { useAppState } from '@/state/AppState';
export default function Perfil(){
  const {state,error,loading,refresh,signedIn}=useAppState();
  useEffect(()=>{ refresh(true); },[refresh]);
  const meId=state.me?.id;
  const mine=meId?(state.allPosts??[]).filter(p=>p?.author?.id===meId||(p?.coAuthorIds??[]).includes(meId)):[];
  // Boundary só desta tela: se o perfil quebrar, a barra de abas continua
  // viva e o fallback tem voltar/home — o app não fecha.
  return <ErrorBoundary resetKey={meId??'perfil'}>
    <ProfileView user={state.me??null} posts={mine} isMe loading={loading} onRetry={()=>refresh()}
      notice={signedIn?(error??'Não foi possível carregar seu perfil agora.'):'Entre para ver seu perfil.'}/>
  </ErrorBoundary>;
}
