import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';
import { ChevronDown, ChevronRight, CircleHelp, ShieldCheck } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Field, Notice, PrimaryBtn, Row, SectionLabel } from '@/components/common';
import { apiFetch, ENDPOINTS, openSupportTicket } from '@/api/client';
import { useAppState } from '@/state/AppState';
import { spacing, useTheme } from '@/theme';

const FAQ=[
 ['Como ativo o Premium?','Premium não se compra com dinheiro: entre na fila gratuita ou resgate um código de uso único na página Premium. São 30 dias com selo azul de Premium.'],
 ['Por que minha conta antiga não entra?','Neste ambiente de teste as contas são novas e separadas das de produção. Crie uma conta aqui com o mesmo @ se ele estiver livre.'],
 ['Como publico vídeo curto?','Toque no +, anexe um vídeo e publique. Ele aparece no feed e em Vídeos curtos, em tela cheia.'],
 ['Como troco minha foto de perfil?','Perfil → Editar perfil → toque na foto (ou no banner) e escolha da galeria. A foto sobe para o servidor e aparece no app e no site.'],
 ['O que significam os selos?','Azul é Premium, dourado é empresa verificada e branco é político verificado. Um selo por conta.'],
 ['Como silencio ou bloqueio alguém?','Nos três pontinhos de qualquer post da pessoa, ou no perfil dela. Dá para desfazer em Configurações → Privacidade.'],
];
export default function Ajuda(){
  const {theme}=useTheme(); const {refresh,signedIn}=useAppState();
  const [open,setOpen]=useState<string|null>(null); const [notice,setNotice]=useState<string|null>(null);
  const [subject,setSubject]=useState(''); const [message,setMessage]=useState(''); const [busy,setBusy]=useState(false);
  const [status,setStatus]=useState('Conferindo o servidor…');
  useEffect(()=>{ refresh(true);
    apiFetch<any>(ENDPOINTS.health).then(h=>setStatus(
      `Servidor no ar · ${h.users??0} contas · ${h.posts??0} posts${h.persistent?' · dados persistentes':''}`))
      .catch(()=>setStatus('Servidor não respondeu agora. Tente de novo em instantes.'));
  },[refresh]);
  return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:theme.bg}}>
    <ScreenHeader title="Central de Ajuda"/>
    <ScrollView contentContainerStyle={{paddingBottom:110}}>
      <Notice text={notice} onClose={()=>setNotice(null)}/>
      <SectionLabel>STATUS</SectionLabel>
      <Row icon={<ShieldCheck size={24} color={theme.text}/>} title="Scorp agora" sub={status}/>
      <SectionLabel>PERGUNTAS FREQUENTES</SectionLabel>
      {FAQ.map(([q,a])=><View key={q}>
        <Pressable onPress={()=>setOpen(open===q?null:q)}
          style={{flexDirection:'row',alignItems:'center',gap:12,paddingHorizontal:spacing.lg,paddingVertical:16}}>
          <CircleHelp size={22} color={theme.text}/>
          <Text style={{flex:1,color:theme.text,fontWeight:'700',fontSize:15}}>{q}</Text>
          {open===q?<ChevronDown size={20} color={theme.muted}/>:<ChevronRight size={20} color={theme.muted}/>}
        </Pressable>
        {open===q?<Text style={{color:theme.muted,lineHeight:20,paddingHorizontal:spacing.lg,paddingLeft:spacing.lg+34,paddingBottom:16}}>{a}</Text>:null}
      </View>)}
      <SectionLabel>ABRIR CHAMADO</SectionLabel>
      <View style={{paddingHorizontal:spacing.lg,gap:12}}>
        <Field label="Assunto" value={subject} set={setSubject} ph="Ex.: dúvida sobre minha conta"/>
        <Field label="Mensagem" value={message} set={setMessage} ph="Conte o que aconteceu" multiline/>
        <PrimaryBtn label="Enviar chamado" busy={busy} disabled={!subject.trim()||!message.trim()} onPress={async()=>{
          if(!signedIn) return router.push('/login' as any);
          setBusy(true);
          try{ await openSupportTicket(subject.trim(),message.trim());
            setSubject(''); setMessage(''); setNotice('Chamado aberto. A equipe responde por aqui.'); }
          catch(e:any){ setNotice(e?.message??'Não foi possível enviar agora.'); }
          finally{ setBusy(false); } }}/>
      </View>
      <SectionLabel>MAIS</SectionLabel>
      <Row icon={<ShieldCheck size={24} color={theme.text}/>} title="Privacidade e seus dados (LGPD)"
        sub="Exportar dados, consentimentos e solicitações" onPress={()=>router.push('/lgpd' as any)}/>
      <Row icon={<CircleHelp size={24} color={theme.text}/>} title="Sobre a Scorp" sub="Versão e o que o app faz"
        onPress={()=>router.push('/sobre' as any)}/>
    </ScrollView>
  </SafeAreaView>;
}
