import React, { useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Radio, Video } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Avatar } from '@/components/ui';
import { Field, GrayBtn, Notice, PrimaryBtn, Row, SectionLabel } from '@/components/common';
import { setLiveStudio } from '@/api/client';
import { useAppState } from '@/state/AppState';
import { spacing, useTheme } from '@/theme';

export default function AoVivo(){
  const {theme}=useTheme(); const {state,refresh,signedIn}=useAppState();
  const [title,setTitle]=useState(''); const [notice,setNotice]=useState<string|null>(null); const [busy,setBusy]=useState(false);
  useEffect(()=>{ refresh(true); },[refresh]);
  const live=state.liveStudio??{};
  const isLive=!!live.isLive&&live.hostId===state.me?.id;
  const liveSpaces=state.spaces.filter(s=>s.status==='live');
  const run=async(fn:()=>Promise<string>)=>{ setBusy(true);
    try{ setNotice(await fn()); await refresh(true); }catch(e:any){ setNotice(e?.message??'Não foi possível agora.'); }
    finally{ setBusy(false); } };
  return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:theme.bg}}>
    <ScreenHeader title="Ao Vivo" subtitle="Transmissão e Spaces"/>
    <ScrollView contentContainerStyle={{paddingBottom:110}}>
      <Notice text={notice} onClose={()=>setNotice(null)}/>
      <SectionLabel>SUA TRANSMISSÃO</SectionLabel>
      <View style={{paddingHorizontal:spacing.lg,gap:12}}>
        {isLive?<>
          <Text style={{color:'#E5484D',fontWeight:'800'}}>AO VIVO · {live.title}</Text>
          <Text style={{color:theme.muted,lineHeight:19}}>
            Sua live está anunciada no servidor. A transmissão de vídeo pelo PC entra pelo estúdio do site;
            aqui você anuncia, encerra e acompanha os Spaces.</Text>
          <PrimaryBtn label="Encerrar transmissão" busy={busy} onPress={()=>run(async()=>{
            await setLiveStudio({isLive:false,endedAt:new Date().toISOString()}); return 'Transmissão encerrada.'; })}/>
        </>:<>
          <Field label="Título da live" value={title} set={setTitle} ph="Sobre o que é a live?"/>
          <PrimaryBtn label="Anunciar ao vivo" busy={busy} disabled={!title.trim()} onPress={()=>{
            if(!signedIn) return router.push('/login' as any);
            run(async()=>{ await setLiveStudio({isLive:true,title:title.trim(),hostId:state.me?.id,
              startedAt:new Date().toISOString()}); setTitle(''); return 'Transmissão ao vivo anunciada.'; }); }}/>
        </>}
      </View>
      <SectionLabel>SPACES AO VIVO AGORA</SectionLabel>
      {liveSpaces.length?liveSpaces.map(s=>{ const host=state.users.find(u=>u.id===s.hostId);
        return <Row key={s.id} icon={<Radio size={24} color={theme.text}/>} title={s.title}
          sub={`${s.participantIds.length} ouvindo${host?` · ${host.name}`:''}`}
          onPress={()=>router.push(`/space/${s.id}` as any)}/>; })
        :<Text style={{color:theme.muted,paddingHorizontal:spacing.lg,lineHeight:19}}>Nenhum Space ao vivo agora.</Text>}
      <SectionLabel>MAIS</SectionLabel>
      <Row icon={<Video size={24} color={theme.text}/>} title="Vídeos curtos"
        sub="Shorts em tela cheia, deslizando para cima" onPress={()=>router.push('/shorts' as any)}/>
      <Row icon={<Radio size={24} color={theme.text}/>} title="Todos os Spaces"
        sub="Ao vivo e gravações" onPress={()=>router.push('/spaces' as any)}/>
      {state.me?<View style={{flexDirection:'row',gap:12,alignItems:'center',padding:spacing.lg}}>
        <Avatar user={state.me} size={36}/>
        <Text style={{color:theme.muted}}>@{state.me.username}</Text>
        <GrayBtn label="Meu perfil" onPress={()=>router.navigate('/(tabs)/perfil' as any)}/></View>:null}
    </ScrollView>
  </SafeAreaView>;
}
