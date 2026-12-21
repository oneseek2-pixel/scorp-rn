import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { fetchState, getToken, loadCachedState } from '@/api/client';
import { emptyState, type ScorpState } from '@/api/types';

interface Ctx { state:ScorpState; loading:boolean; error:string|null; fromCache:boolean;
  signedIn:boolean; refresh:(silent?:boolean)=>Promise<void>; setSignedIn:(v:boolean)=>void; }
const C=createContext<Ctx>({state:emptyState,loading:true,error:null,fromCache:false,signedIn:false,refresh:async()=>{},setSignedIn:()=>{}});
export const useAppState=()=>useContext(C);

export function AppStateProvider({children}:{children:React.ReactNode}){
  const [state,setState]=useState<ScorpState>(emptyState);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState<string|null>(null);
  const [fromCache,setFromCache]=useState(false);
  const [signedIn,setSignedIn]=useState(false);
  const busy=useRef(false);
  const refresh=useCallback(async(silent=false)=>{
    if(busy.current) return; busy.current=true;
    if(!silent) setLoading(true);
    try{ const s=await fetchState(); setState(s); setError(null); setFromCache(false);
      setSignedIn(!!s.me||!!(await getToken())); }
    catch(e:any){ if(!silent){ setError(e?.message??'Não foi possível carregar a Scørp.');
      const cached=await loadCachedState(); if(cached){ setState(cached); setFromCache(true); } } }
    finally{ busy.current=false; if(!silent) setLoading(false); }
  },[]);
  useEffect(()=>{ getToken().then(t=>setSignedIn(!!t)); refresh();
    const t=setInterval(()=>refresh(true),20000); return ()=>clearInterval(t); },[refresh]);
  const value=useMemo(()=>({state,loading,error,fromCache,signedIn,refresh,setSignedIn}),
    [state,loading,error,fromCache,signedIn,refresh]);
  return <C.Provider value={value}>{children}</C.Provider>;
}
