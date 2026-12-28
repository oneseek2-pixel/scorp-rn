import React, { useEffect, useState } from 'react';
import { FlatList, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScreenHeader } from '@/components/ScreenHeader';
import { EmptyState } from '@/components/ui';
import { GrayBtn, Notice, SectionLabel, UserRow } from '@/components/common';
import { rawState, setSecondaryAccount } from '@/api/client';
import { useAppState } from '@/state/AppState';
import { spacing, useTheme } from '@/theme';

export default function Afiliados(){
  const {theme}=useTheme(); const {state,refresh}=useAppState();
  const [notice,setNotice]=useState<string|null>(null);
  useEffect(()=>{ refresh(true); },[refresh]);
  const rawMe=(rawState()?.users??[]).find((u:any)=>String(u.id)===state.me?.id);
  const secondaryId=rawMe?.secondaryAccountId??null;
  const secondary=state.users.find(u=>u.id===secondaryId);
  const run=async(fn:()=>Promise<string>)=>{ try{ setNotice(await fn()); await refresh(true); }
    catch(e:any){ setNotice(e?.message??'Não foi possível agora.'); } };
  return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:theme.bg}}>
    <ScreenHeader title="Afiliados e conta secundária"/>
    <Notice text={notice} onClose={()=>setNotice(null)}/>
    <Text style={{color:theme.muted,lineHeight:20,paddingHorizontal:spacing.lg,paddingTop:8}}>
      Vincule uma conta secundária: o ícone dela aparece ao lado do seu selo, igual ao site.</Text>
    <SectionLabel>CONTA SECUNDÁRIA ATUAL</SectionLabel>
    {secondary?<UserRow user={secondary} right={<GrayBtn label="Remover vínculo" onPress={()=>
      run(async()=>{ await setSecondaryAccount(null); return 'Vínculo de conta secundária removido.'; })}/>}/>
      :<Text style={{color:theme.muted,paddingHorizontal:spacing.lg}}>Nenhuma conta secundária vinculada.</Text>}
    <SectionLabel>ESCOLHER CONTA</SectionLabel>
    <FlatList data={state.suggestedUsers} keyExtractor={u=>u.id} contentContainerStyle={{paddingBottom:110}}
      renderItem={({item:u})=><UserRow user={u} right={u.id===secondaryId
        ?<Text style={{color:theme.muted,fontWeight:'700'}}>Vinculada</Text>
        :<GrayBtn label="Vincular" onPress={()=>run(async()=>{
            await setSecondaryAccount(u.id);
            return 'Conta secundária vinculada — ícone exibido ao lado do seu selo.'; })}/>}/>}
      ListEmptyComponent={<EmptyState title="Nenhuma outra conta ainda"
        body="Quando houver outras contas, você vincula uma aqui."/>}/>
  </SafeAreaView>;
}
