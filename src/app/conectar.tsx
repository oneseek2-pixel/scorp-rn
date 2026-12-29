import React, { useEffect, useState } from 'react';
import { FlatList, Pressable, Text } from 'react-native';
import { router } from 'expo-router';
import { UserPlus } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { isTestAccount, toggleFollow } from '@/api/client';
import { ScreenHeader } from '@/components/ScreenHeader';
import { ConfirmSheet, EmptyState } from '@/components/ui';
import { Notice, SectionLabel, UserRow } from '@/components/common';
import { useAppState } from '@/state/AppState';
import { useTheme } from '@/theme';
/** Conectar (site #connect): pessoas para seguir. */
export default function Conectar(){
  const {theme}=useTheme(); const {state,refresh,signedIn}=useAppState();
  const [notice,setNotice]=useState<string|null>(null); const [unfollow,setUnfollow]=useState<any>(null);
  useEffect(()=>{ refresh(true); },[refresh]);
  const following=new Set(state.me?state.followEdges[state.me.id]??[]:[]);
  const people=(state.suggestedUsers.length?[...state.suggestedUsers]
    :state.users.filter(u=>u.id!==state.me?.id&&!isTestAccount(u)))
    .sort((a,b)=>(b.followers??0)-(a.followers??0));
  const postCount=(id:string)=>state.allPosts.filter(p=>p.author.id===id&&!p.replyToId).length;
  const creators=people.filter(u=>postCount(u.id)>0)
    .sort((a,b)=>(postCount(b.id)+(b.followers??0))-(postCount(a.id)+(a.followers??0))).slice(0,10);
  const doToggle=async(u:any)=>{ if(!signedIn) return router.push('/login' as any);
    try{ const now=await toggleFollow(u.id); await refresh(true);
      setNotice(now?`Você seguiu @${u.username}.`:`Você deixou de seguir @${u.username}.`); }
    catch(e:any){ setNotice(e?.message??'Não foi possível agora.'); } };
  const followBtn=(u:any)=>{ const fol=following.has(u.id);
    return <Pressable accessibilityLabel={fol?`Deixar de seguir @${u.username}`:`Seguir @${u.username}`}
      onPress={()=>fol?setUnfollow(u):doToggle(u)}
      style={{backgroundColor:fol?'transparent':theme.button,borderRadius:999,height:32,
        borderWidth:fol?1:0,borderColor:theme.dark?'#536471':theme.border,
        paddingHorizontal:16,justifyContent:'center'}}>
      <Text style={{color:fol?theme.text:theme.buttonText,fontWeight:'700',fontSize:14}}>
        {fol?'Seguindo':'Seguir'}</Text></Pressable>; };
  return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:theme.bg}}>
    <ScreenHeader title="Quem seguir" subtitle="Pessoas para seguir"/>
    <Notice text={notice} onClose={()=>setNotice(null)}/>
    <FlatList data={people} keyExtractor={u=>u.id} contentContainerStyle={{paddingBottom:110}}
      ListHeaderComponent={creators.length?<>
        <SectionLabel>CRIADORES PARA SEGUIR</SectionLabel>
        {creators.map(u=><UserRow key={`c-${u.id}`} user={u}
          sub={`${postCount(u.id)} posts · ${u.followers??0} seguidores`} right={followBtn(u)}/>)}
        <SectionLabel>TODAS AS PESSOAS</SectionLabel>
      </>:undefined}
      renderItem={({item:u})=><UserRow user={u} sub={`${u.followers??0} seguidores`}
        right={followBtn(u)}/>}
      ListFooterComponent={<ConfirmSheet visible={!!unfollow} danger
        title={unfollow?`Deixar de seguir @${unfollow.username}?`:''}
        body="Os posts dessa conta saem do seu feed Seguindo."
        confirmLabel="Deixar de seguir"
        onConfirm={()=>{ const u=unfollow; setUnfollow(null); if(u) doToggle(u); }}
        onClose={()=>setUnfollow(null)}/>}
      ListEmptyComponent={<EmptyState icon={<UserPlus size={30} color={theme.muted}/>}
        title="Ninguém novo por aqui" body="Quando novas contas entrarem, elas aparecem aqui para você seguir."/>}/>
  </SafeAreaView>;
}
