import React, { useEffect, useState } from 'react';
import { FlatList, Text, View } from 'react-native';
import { router } from 'expo-router';
import { BadgeDollarSign, Heart } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScreenHeader } from '@/components/ScreenHeader';
import { EmptyState, Sheet } from '@/components/ui';
import { GrayBtn, Notice, PrimaryBtn, SectionLabel, UserRow } from '@/components/common';
import { sendTip, toggleCreatorSubscription } from '@/api/client';
import { useAppState } from '@/state/AppState';
import { spacing, useTheme } from '@/theme';

export default function Criadores(){
  const {theme}=useTheme(); const {state,refresh,signedIn}=useAppState();
  const [notice,setNotice]=useState<string|null>(null);
  const [tipTo,setTipTo]=useState<any>(null); const [busy,setBusy]=useState(false);
  useEffect(()=>{ refresh(true); },[refresh]);
  const mySubs=new Set(state.creatorSubscriptions
    .filter((x:any)=>String(x.subscriberId)===state.me?.id&&x.status!=='cancelled')
    .map((x:any)=>String(x.creatorId)));
  const received=state.creatorTips.filter((t:any)=>String(t.toUserId)===state.me?.id);
  const total=received.reduce((a:number,t:any)=>a+(Number(t.amount)||0),0);
  const run=async(fn:()=>Promise<string>)=>{ setBusy(true);
    try{ setNotice(await fn()); await refresh(true); }catch(e:any){ setNotice(e?.message??'Não foi possível agora.'); }
    finally{ setBusy(false); } };
  return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:theme.bg}}>
    <ScreenHeader title="Criadores" subtitle="Assinaturas e gorjetas"/>
    <Notice text={notice} onClose={()=>setNotice(null)}/>
    <View style={{paddingHorizontal:spacing.lg,paddingTop:12,gap:8}}>
      <Text style={{color:theme.text,fontWeight:'800',fontSize:16}}>Suas gorjetas recebidas</Text>
      <Text style={{color:theme.muted,lineHeight:19}}>
        {received.length} gorjeta(s) · R$ {total.toFixed(2).replace('.',',')} registrados no servidor.
        Repasse Pix é feito pela equipe; nenhum valor é cobrado aqui no teste.</Text>
    </View>
    <SectionLabel>CRIADORES EM DESTAQUE</SectionLabel>
    <FlatList data={state.suggestedUsers} keyExtractor={u=>u.id} contentContainerStyle={{paddingBottom:110}}
      renderItem={({item:u})=><UserRow user={u} sub={u.premium?'Premium':undefined}
        right={<View style={{flexDirection:'row',gap:8}}>
          <GrayBtn label={mySubs.has(u.id)?'Assinando':'Assinar'} onPress={()=>{
            if(!signedIn) return router.push('/login' as any);
            run(async()=> (await toggleCreatorSubscription(u.id))
              ?`Você assinou ${u.name}.`:`Assinatura de ${u.name} cancelada.`); }}/>
          <GrayBtn label="Gorjeta" onPress={()=>{
            if(!signedIn) return router.push('/login' as any); setTipTo(u); }}/>
        </View>}/>}
      ListEmptyComponent={<EmptyState icon={<BadgeDollarSign size={30} color={theme.muted}/>}
        title="Nenhum criador ainda" body="Quando houver criadores, assine e envie gorjetas aqui."/>}/>
    <Sheet visible={!!tipTo} onClose={()=>setTipTo(null)}><View style={{gap:16}}>
      <View style={{flexDirection:'row',gap:8,alignItems:'center'}}>
        <Heart size={20} color={theme.text}/>
        <Text style={{color:theme.text,fontWeight:'800',fontSize:18}}>Gorjeta para {tipTo?.name}</Text></View>
      <Text style={{color:theme.muted,lineHeight:19}}>Escolha o valor. No teste, a gorjeta é registrada no servidor, sem cobrança.</Text>
      {[2,5,10,20].map(v=><PrimaryBtn key={v} label={`R$ ${v},00`} busy={busy} onPress={()=>run(async()=>{
        await sendTip(tipTo.id,v); setTipTo(null); return `Gorjeta de R$ ${v},00 registrada para ${tipTo.name}.`; })}/>)}
    </View></Sheet>
  </SafeAreaView>;
}
