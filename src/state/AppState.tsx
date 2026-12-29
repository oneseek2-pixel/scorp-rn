import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState as RNAppState } from 'react-native';
import { fetchState, getMutationEpoch, getToken, loadCachedState } from '@/api/client';
import { emptyState, type ScorpState } from '@/api/types';

interface Ctx { state:ScorpState; loading:boolean; error:string|null; fromCache:boolean;
  signedIn:boolean; authReady:boolean; refresh:(silent?:boolean)=>Promise<void>; setSignedIn:(v:boolean)=>void; }
const C=createContext<Ctx>({state:emptyState,loading:true,error:null,fromCache:false,signedIn:false,authReady:false,refresh:async()=>{},setSignedIn:()=>{}});
export const useAppState=()=>useContext(C);

export function AppStateProvider({children}:{children:React.ReactNode}){
  const [state,setState]=useState<ScorpState>(emptyState);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState<string|null>(null);
  const [fromCache,setFromCache]=useState(false);
  const [signedIn,setSignedInRaw]=useState(false);
  const [authReady,setAuthReady]=useState(false);
  const setSignedIn=useCallback((v:boolean)=>{ setSignedInRaw(v); if(!v){ setState(emptyState); hasData.current=false; setFromCache(false); } },[]);
  const busy=useRef(false); const pending=useRef(false); const hasData=useRef(false);
  const refresh=useCallback(async(silent=false)=>{
    if(busy.current){ pending.current=true; return; } busy.current=true;
    if(!silent) setLoading(true);
    try{
      do{ pending.current=false;
        try{ const epoch0=getMutationEpoch(); const s=await fetchState();
          // Mutação (like/seguir) durante a busca: este retrato pode ser
          // anterior a ela — busca de novo em vez de desfazer na tela.
          if(getMutationEpoch()!==epoch0){ pending.current=true; continue; }
          setState(s); setError(null); setFromCache(false);
          hasData.current=true;
          setSignedIn(!!s.me||!!(await getToken())); }
        catch(e:any){
          // falha silenciosa com tela vazia vira erro visível (nada de página em branco)
          if(!silent||!hasData.current){ setError(e?.message??'Não foi possível carregar a Scorp.');
            const cached=await loadCachedState(); if(cached){ setState(cached); setFromCache(true); hasData.current=true; } } }
      }while(pending.current);
    }finally{ busy.current=false; if(!silent) setLoading(false); }
  },[setSignedIn]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial do estado ao abrir o app
  useEffect(()=>{ getToken().then(t=>setSignedIn(!!t)).catch(()=>{}).finally(()=>setAuthReady(true)); refresh();
    // estado é pesado (MBs): só atualiza com o app na frente, a cada 30s
    const t=setInterval(()=>{ if(RNAppState.currentState==='active') refresh(true); },30000);
    const sub=RNAppState.addEventListener('change',st=>{ if(st==='active') refresh(true); });
    return ()=>{ clearInterval(t); sub.remove(); }; },[refresh,setSignedIn]);
  const value=useMemo(()=>({state,loading,error,fromCache,signedIn,authReady,refresh,setSignedIn}),
    [state,loading,error,fromCache,signedIn,authReady,refresh,setSignedIn]);
  return <C.Provider value={value}>{children}</C.Provider>;
}
