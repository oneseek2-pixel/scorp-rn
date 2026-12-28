import React, { useEffect, useRef, useState } from 'react';
import { ScrollView, Share, Switch, Text, View } from 'react-native';
import { Download, FileLock2, Trash2 } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScreenHeader } from '@/components/ScreenHeader';
import { GrayBtn, Notice, Row, SectionLabel } from '@/components/common';
import { lgpdRequest, saveSettings } from '@/api/client';
import { useAppState } from '@/state/AppState';
import { spacing, useTheme } from '@/theme';

export default function Lgpd(){
  const {theme}=useTheme(); const {state,refresh}=useAppState();
  const [notice,setNotice]=useState<string|null>(null);
  const [consent,setConsent]=useState<Record<string,boolean>>({});
  useEffect(()=>{ refresh(true); },[refresh]);
  const consentInit=useRef(false);
  useEffect(()=>{ if(!consentInit.current&&state.settings){ consentInit.current=true;
    setConsent(state.settings?.lgpdConsent??{}); } },[state.settings]);
  const toggle=async(key:string,v:boolean)=>{
    const next={...consent,[key]:v}; setConsent(next);
    try{ await saveSettings({lgpdConsent:next}); setNotice('Preferência de consentimento LGPD atualizada.'); await refresh(true); }
    catch(e:any){ setNotice(e?.message??'Não foi possível salvar agora.'); } };
  const mine=state.allPosts.filter(p=>p.author.id===state.me?.id);
  const exportData=async()=>{
    const payload={exportadoEm:new Date().toISOString(),conta:state.me,posts:mine,
      seguidores:state.me?.followers,seguindo:state.me?.following,
      conversas:state.conversations.map(c=>({com:c.user.username,mensagens:c.messages.length}))};
    await Share.share({title:'Meus dados Scorp (LGPD)',message:JSON.stringify(payload,null,2)}).catch(()=>{});
  };
  const opt=(key:string,title:string,sub:string)=>(
    <Row icon={<FileLock2 size={24} color={theme.text}/>} title={title} sub={sub}
      right={<Switch value={!!consent[key]} onValueChange={v=>toggle(key,v)}
        trackColor={{false:theme.button,true:theme.text}} thumbColor={consent[key]?theme.bg:'#fff'}/>}/>);
  return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:theme.bg}}>
    <ScreenHeader title="Privacidade e seus dados" subtitle="LGPD"/>
    <ScrollView contentContainerStyle={{paddingBottom:110}}>
      <Notice text={notice} onClose={()=>setNotice(null)}/>
      <Text style={{color:theme.muted,lineHeight:20,paddingHorizontal:spacing.lg,paddingTop:8}}>
        Seus dados são seus: exporte, ajuste consentimentos ou protocole uma solicitação.</Text>
      <SectionLabel>SEUS DADOS</SectionLabel>
      <Row icon={<Download size={24} color={theme.text}/>} title="Exportar meus dados"
        sub={`Conta, ${mine.length} posts e resumo das conversas em JSON`} onPress={exportData}/>
      <SectionLabel>CONSENTIMENTOS</SectionLabel>
      {opt('personalizacao','Personalização do feed','Usar suas interações para ordenar o feed')}
      {opt('localizacao','Localização aproximada','Para idioma e região do conteúdo')}
      {opt('avisos','Avisos e novidades','Receber avisos de seguidores, curtidas e mensagens')}
      <SectionLabel>SOLICITAÇÕES</SectionLabel>
      <View style={{paddingHorizontal:spacing.lg,gap:12}}>
        <GrayBtn label="Protocolar solicitação LGPD" onPress={async()=>{
          try{ await lgpdRequest('geral'); setNotice('Solicitação LGPD protocolada.'); }
          catch(e:any){ setNotice(e?.message??'Não foi possível protocolar agora.'); } }}/>
        <GrayBtn label="Pedir exclusão da conta" onPress={async()=>{
          try{ await lgpdRequest('exclusao-conta');
            setNotice('Pedido de exclusão protocolado. Nada foi apagado ainda; a equipe confirma com você antes.'); }
          catch(e:any){ setNotice(e?.message??'Não foi possível protocolar agora.'); } }}/>
        <View style={{flexDirection:'row',gap:8,alignItems:'center'}}>
          <Trash2 size={16} color={theme.muted}/>
          <Text style={{color:theme.muted,fontSize:13,flex:1,lineHeight:18}}>
            Excluir posts um a um: três pontinhos do post → Excluir.</Text></View>
      </View>
    </ScrollView>
  </SafeAreaView>;
}
