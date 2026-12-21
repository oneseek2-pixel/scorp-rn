import React, { useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { requestPayout } from '@/api/client';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Notice, PrimaryBtn, Row, SectionLabel } from '@/components/common';
import { useAppState } from '@/state/AppState';
import { spacing, useTheme } from '@/theme';
import { BadgeDollarSign, Heart, Wallet } from 'lucide-react-native';
/** Monetização (site #monetization): gorjetas, assinaturas e repasses reais. */
export default function Monetizacao(){
  const {theme}=useTheme(); const {state,refresh,signedIn}=useAppState();
  const [notice,setNotice]=useState<string|null>(null); const [busy,setBusy]=useState(false);
  useEffect(()=>{ refresh(true); },[]);
  const me=state.me?.id;
  const tips=state.creatorTips.filter((t:any)=>String(t.toUserId)===me);
  const total=tips.reduce((a:number,t:any)=>a+(Number(t.amount)||0),0);
  const subs=state.creatorSubscriptions.filter((x:any)=>String(x.creatorId)===me&&x.status!=='cancelled');
  const payouts=state.creatorPayouts.filter((x:any)=>String(x.userId)===me);
  const paid=payouts.reduce((a:number,t:any)=>a+(Number(t.amount)||0),0);
  return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:theme.bg}}>
    <ScreenHeader title="Monetização" subtitle="Gorjetas, assinaturas e repasses"/>
    <ScrollView contentContainerStyle={{paddingBottom:110}}>
      <Notice text={notice} onClose={()=>setNotice(null)}/>
      <View style={{padding:spacing.lg,gap:6}}>
        <Text style={{color:theme.text,fontWeight:'800',fontSize:26}}>R$ {Math.max(0,total-paid).toFixed(2).replace('.',',')}</Text>
        <Text style={{color:theme.muted,lineHeight:19}}>
          Saldo de gorjetas registradas ({tips.length}) menos repasses solicitados.
          No teste nenhum valor é cobrado; repasse Pix é feito pela equipe.</Text>
      </View>
      <View style={{paddingHorizontal:spacing.lg}}>
        <PrimaryBtn label="Solicitar repasse do saldo" busy={busy} disabled={total-paid<=0}
          onPress={async()=>{ if(!signedIn) return router.push('/login' as any);
            setBusy(true);
            try{ await requestPayout(total-paid); await refresh(true);
              setNotice('Repasse solicitado e registrado no servidor.'); }
            catch(e:any){ setNotice(e?.message??'Não foi possível agora.'); }
            finally{ setBusy(false); } }}/>
      </View>
      <SectionLabel>RESUMO</SectionLabel>
      <Row icon={<Heart size={24} color={theme.text}/>} title="Gorjetas recebidas"
        sub={`${tips.length} gorjeta(s) · R$ ${total.toFixed(2).replace('.',',')}`}/>
      <Row icon={<BadgeDollarSign size={24} color={theme.text}/>} title="Assinantes"
        sub={`${subs.length} assinatura(s) ativa(s) no seu perfil`}
        onPress={()=>router.push('/criadores' as any)}/>
      <Row icon={<Wallet size={24} color={theme.text}/>} title="Repasses"
        sub={payouts.length?payouts.map((p:any)=>`R$ ${Number(p.amount).toFixed(2).replace('.',',')} · ${p.status}`).join('\n'):'Nenhum repasse solicitado ainda'}/>
    </ScrollView>
  </SafeAreaView>;
}
