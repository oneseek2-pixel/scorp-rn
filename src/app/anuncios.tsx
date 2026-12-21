import React, { useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Megaphone } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { createAdCampaign } from '@/api/client';
import { ScreenHeader } from '@/components/ScreenHeader';
import { EmptyState } from '@/components/ui';
import { Field, Notice, PrimaryBtn, SectionLabel } from '@/components/common';
import { useAppState } from '@/state/AppState';
import { spacing, useTheme } from '@/theme';
/** Anúncios (site #ads): campanhas registradas no servidor. */
export default function Anuncios(){
  const {theme}=useTheme(); const {state,refresh,signedIn}=useAppState();
  const [title,setTitle]=useState(''); const [budget,setBudget]=useState('');
  const [notice,setNotice]=useState<string|null>(null); const [busy,setBusy]=useState(false);
  useEffect(()=>{ refresh(true); },[]);
  const campaigns=Object.entries(state.settings??{})
    .filter(([k,v]:any)=>k.startsWith('ad_')&&v&&typeof v==='object')
    .map(([k,v]:any)=>({id:k,...v}))
    .filter((c:any)=>!state.me||c.ownerId===state.me.id);
  return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:theme.bg}}>
    <ScreenHeader title="Anúncios" subtitle="Campanhas na Scørp"/>
    <ScrollView contentContainerStyle={{paddingBottom:110}}>
      <Notice text={notice} onClose={()=>setNotice(null)}/>
      <View style={{padding:spacing.lg,gap:14}}>
        <Text style={{color:theme.muted,lineHeight:20}}>
          Crie uma campanha para divulgar seu perfil, comunidade ou Space.
          No teste ela é registrada no servidor, sem cobrança.</Text>
        <Field label="Título da campanha" value={title} set={setTitle} ph="Ex.: Conheça minha comunidade"/>
        <Field label="Orçamento (R$)" value={budget} set={setBudget} ph="Ex.: 50"/>
        <PrimaryBtn label="Criar campanha" busy={busy} disabled={!title.trim()} onPress={async()=>{
          if(!signedIn) return router.push('/login' as any);
          setBusy(true);
          try{ await createAdCampaign(title.trim(),Number(budget.replace(',','.'))||0);
            setTitle(''); setBudget(''); await refresh(true);
            setNotice('Campanha criada e registrada no servidor.'); }
          catch(e:any){ setNotice(e?.message??'Não foi possível agora.'); }
          finally{ setBusy(false); } }}/>
      </View>
      <SectionLabel>SUAS CAMPANHAS</SectionLabel>
      {campaigns.length===0?<EmptyState icon={<Megaphone size={30} color={theme.muted}/>}
        title="Nenhuma campanha" body="Sua primeira campanha aparece aqui."/>
      :campaigns.map((c:any)=><View key={c.id} style={{paddingHorizontal:spacing.lg,paddingVertical:12,gap:3,
          borderBottomWidth:0.5,borderBottomColor:theme.border}}>
        <Text style={{color:theme.text,fontWeight:'800',fontSize:15}}>{c.title}</Text>
        <Text style={{color:theme.muted}}>R$ {Number(c.budget||0).toFixed(2).replace('.',',')} · {c.status}</Text>
      </View>)}
    </ScrollView>
  </SafeAreaView>;
}
