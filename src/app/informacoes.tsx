import React, { useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';
import { FileText, Keyboard, Scale, ShieldCheck } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { openAppeal } from '@/api/client';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Field, Notice, PrimaryBtn, Row, SectionLabel } from '@/components/common';
import { useAppState } from '@/state/AppState';
import { spacing, useTheme } from '@/theme';
/** Legal, transparência, confiança, atalhos e apelação (páginas do site). */
export default function Informacoes(){
  const {theme}=useTheme(); const {refresh,signedIn}=useAppState();
  const [subject,setSubject]=useState(''); const [message,setMessage]=useState('');
  const [notice,setNotice]=useState<string|null>(null); const [busy,setBusy]=useState(false);
  useEffect(()=>{ refresh(true); },[refresh]);
  const block=(title:string,body:string)=><View key={title} style={{paddingHorizontal:spacing.lg,paddingVertical:12,gap:4}}>
    <Text style={{color:theme.text,fontWeight:'800',fontSize:15.5}}>{title}</Text>
    <Text style={{color:theme.muted,lineHeight:20}}>{body}</Text></View>;
  return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:theme.bg}}>
    <ScreenHeader title="Informações" subtitle="Legal, transparência e confiança"/>
    <ScrollView contentContainerStyle={{paddingBottom:110}}>
      <Notice text={notice} onClose={()=>setNotice(null)}/>
      <SectionLabel>LEGAL</SectionLabel>
      {block('Termos de uso','Ao usar a Scorp você concorda em não publicar conteúdo ilegal, spam ou que viole direitos de outras pessoas. Contas que quebrarem as regras podem ser limitadas ou removidas.')}
      {block('Privacidade','Seus dados ficam no servidor da Scorp e são usados para operar a rede: conta, posts, mensagens e preferências. Você pode exportar ou pedir a exclusão dos seus dados em Configurações → LGPD.')}
      <SectionLabel>TRANSPARÊNCIA E CONFIANÇA</SectionLabel>
      {block('Como o feed ordena','Seu feed mistura posts recentes, de quem você segue e com mídia/enquete. Posts impulsionados são marcados como “Impulsionado”. Não tenho interesse, silenciar e bloquear tiram conteúdo do seu feed na hora.')}
      {block('Moderação','Denúncias de posts e contas são registradas e analisadas pela equipe. Se sua conta ou post for limitado, você pode apelar abaixo.')}
      <SectionLabel>ATALHOS E GESTOS</SectionLabel>
      <Row icon={<Keyboard size={24} color={theme.text}/>} title="Gestos nos posts"
        sub="Deslizar para curtir (direita) ou repostar (esquerda), configurável em Configurações"
        onPress={()=>router.push('/configuracoes' as any)}/>
      <Row icon={<ShieldCheck size={24} color={theme.text}/>} title="Segurança da conta"
        sub="Senha, sessões e verificação em duas etapas" onPress={()=>router.push('/configuracoes' as any)}/>
      <Row icon={<Scale size={24} color={theme.text}/>} title="Privacidade e seus dados (LGPD)"
        sub="Exportar dados e consentimentos" onPress={()=>router.push('/lgpd' as any)}/>
      <Row icon={<FileText size={24} color={theme.text}/>} title="Central de Ajuda"
        sub="FAQ, status e chamados" onPress={()=>router.push('/ajuda' as any)}/>
      <SectionLabel>APELAR DE UMA DECISÃO</SectionLabel>
      <View style={{paddingHorizontal:spacing.lg,gap:16}}>
        <Field label="Assunto" value={subject} set={setSubject} ph="Ex.: Meu post foi limitado"/>
        <Field label="Explique o caso" value={message} set={setMessage} ph="Conte o que aconteceu" multiline/>
        <PrimaryBtn label="Enviar apelação" busy={busy} disabled={!subject.trim()||!message.trim()}
          onPress={async()=>{ if(!signedIn) return router.push('/login' as any);
            setBusy(true);
            try{ await openAppeal(subject.trim(),message.trim());
              setSubject(''); setMessage(''); setNotice('Apelação registrada no servidor. A equipe analisa e responde.'); }
            catch(e:any){ setNotice(e?.message??'Não foi possível agora.'); }
            finally{ setBusy(false); } }}/>
      </View>
    </ScrollView>
  </SafeAreaView>;
}
