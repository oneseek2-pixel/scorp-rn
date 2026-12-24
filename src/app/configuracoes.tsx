import React, { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { AudioLines, BadgeDollarSign, BarChart3, Bookmark, ChevronRight, CircleHelp, Clapperboard, Download, FileText, Info, LogOut, Radio, Rows3, Search, UserPlus, UsersRound, Wallet } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Avatar } from '@/components/ui';
import { SETTINGS_META } from '@/components/SettingsSections';
import { logout } from '@/api/client';
import { useAppState } from '@/state/AppState';
import { radius, spacing, useTheme } from '@/theme';

/**
 * Configurações como o site: cada opção abre a página dela (tema, Liquid
 * Glass desligado por padrão, métricas e gestos vivem nas seções de
 * SettingsSections). A seção "Mais" absorve o que saiu do menu lateral.
 */
const MORE:{label:string;sub:string;href:string;Icon?:any;oscix?:boolean}[]=[
  {label:'Vídeos curtos',sub:'Só vídeos curtos, em tela cheia',href:'/shorts',Icon:Clapperboard},
  {label:'Spaces',sub:'Salas de áudio ao vivo',href:'/spaces',Icon:AudioLines},
  {label:'Ao vivo',sub:'Lives e estúdio ao vivo',href:'/ao-vivo',Icon:Radio},
  {label:'Oscix',sub:'A IA da Scorp, que pesquisa na internet',href:'/oscix',oscix:true},
  {label:'Salvos',sub:'Posts que você guardou',href:'/salvos',Icon:Bookmark},
  {label:'Rascunhos',sub:'Textos guardados para depois',href:'/rascunhos',Icon:FileText},
  {label:'Conectar',sub:'Encontre pessoas para seguir',href:'/conectar',Icon:UserPlus},
  {label:'Criadores',sub:'Assinaturas e criadores que você apoia',href:'/criadores',Icon:BadgeDollarSign},
  {label:'Monetização',sub:'Gorjetas, assinaturas e repasses',href:'/monetizacao',Icon:Wallet},
  {label:'Análises',sub:'Números reais dos seus posts',href:'/analises',Icon:BarChart3},
  {label:'Central de Ajuda',sub:'FAQ, status e chamados',href:'/ajuda',Icon:CircleHelp},
  {label:'Contas',sub:'Conta atual, secundária e sair',href:'/contas',Icon:UsersRound},
  {label:'Informações',sub:'Legal, transparência e confiança',href:'/informacoes',Icon:Info},
  {label:'Sobre',sub:'O que é a Scorp e a versão do app',href:'/sobre',Icon:Info},
  {label:'Timelines',sub:'Suas linhas do tempo',href:'/timelines',Icon:Rows3},
  {label:'Baixar o app',sub:'Scorp no seu aparelho',href:'/sobre',Icon:Download},
];

export default function Configuracoes(){
  const {theme,textScale}=useTheme(); const {state,setSignedIn}=useAppState();
  const fs=(n:number)=>Math.round(n*textScale*2)/2;
  const [q,setQ]=useState('');
  const me=state.me;
  const query=q.trim().toLowerCase();
  const shown=SETTINGS_META.filter(r=>!query||r.title.toLowerCase().includes(query));
  const shownMore=MORE.filter(r=>!query||r.label.toLowerCase().includes(query));

  const sectionLabel=(title:string)=>(
    <Text style={{color:theme.muted,fontWeight:'500',fontSize:12,letterSpacing:0.8,
      paddingHorizontal:spacing.lg,paddingTop:24,paddingBottom:4}}>{title}</Text>);

  const row=(key:string,icon:React.ReactNode,title:string,sub:string,href:string)=>(
    <Pressable key={key} onPress={()=>router.push(href as any)} accessibilityRole="button" accessibilityLabel={title}
      style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:16,
        paddingHorizontal:spacing.lg,paddingVertical:14,opacity:pressed?0.55:1})}>
      <View style={{width:26,alignItems:'center'}}>{icon}</View>
      <View style={{flex:1,gap:2}}>
        <Text style={{color:theme.text,fontWeight:'500',fontSize:fs(14.5)}}>{title}</Text>
        <Text style={{color:theme.muted,fontSize:fs(13),lineHeight:fs(17)}}>{sub}</Text>
      </View>
      <ChevronRight size={19} strokeWidth={1.8} color={theme.faint}/>
    </Pressable>);

  return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:theme.bg}}>
    <ScreenHeader title="Configurações e privacidade" subtitle={me?`@${me.username}`:'@visitante'}/>
    <ScrollView contentContainerStyle={{paddingBottom:60}} keyboardShouldPersistTaps="handled">
      <View style={{paddingHorizontal:spacing.lg,paddingBottom:8}}>
        <View style={{flexDirection:'row',alignItems:'center',gap:8,backgroundColor:theme.input,borderRadius:radius.pill,paddingHorizontal:16}}>
          <Search size={17} strokeWidth={1.8} color={theme.muted}/>
          <TextInput value={q} onChangeText={setQ} placeholder="Buscar configurações…" placeholderTextColor={theme.faint}
            style={{flex:1,color:theme.text,paddingVertical:12,fontSize:fs(14)}}/>
        </View>
      </View>
      <Pressable onPress={()=>router.push('/(tabs)/perfil' as any)} accessibilityRole="button"
        style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:12,
          paddingHorizontal:spacing.lg,paddingVertical:12,opacity:pressed?0.55:1})}>
        <Avatar user={me} size={40}/>
        <View style={{flex:1,gap:2}}>
          <Text style={{color:theme.text,fontWeight:'500',fontSize:fs(14.5)}}>{me?.name??'Visitante Scorp'}</Text>
          <Text style={{color:theme.muted,fontSize:13}}>{me?`@${me.username}`:'@visitante'} · {me?.premium?'Premium':'Plano gratuito'}</Text>
        </View>
        <ChevronRight size={19} strokeWidth={1.8} color={theme.faint}/>
      </Pressable>

      {shown.length?sectionLabel('CONTA'):null}
      {shown.map(r=>row(r.key,
        <r.Icon size={24} strokeWidth={1.7} color={theme.text}/>,
        r.title,
        r.key==='premium'&&me?.premium?'Premium ativo nesta conta':r.sub,
        r.href??`/configuracao/${r.key}`))}

      {shownMore.length?sectionLabel('MAIS'):null}
      {shownMore.map(r=>row(r.label,
        r.oscix
          ?<View style={{width:24,height:24,borderRadius:12,borderWidth:1.5,borderColor:theme.text,
              alignItems:'center',justifyContent:'center'}}>
            <Text style={{color:theme.text,fontSize:13,fontWeight:'500'}}>Ø</Text></View>
          :<r.Icon size={24} strokeWidth={1.7} color={theme.text}/>,
        r.label,r.sub,r.href))}

      {query&&!shown.length&&!shownMore.length
        ?<Text style={{color:theme.muted,paddingHorizontal:spacing.lg,paddingTop:24,lineHeight:20}}>
          Nada encontrado para “{q.trim()}”.</Text>:null}

      <View style={{paddingHorizontal:spacing.lg,paddingTop:28,gap:16}}>
        <Pressable onPress={async()=>{await logout();setSignedIn(false);router.replace('/login' as any);}}
          accessibilityRole="button" accessibilityLabel="Sair da conta"
          style={({pressed})=>({flexDirection:'row',gap:12,alignItems:'center',paddingVertical:8,opacity:pressed?0.55:1})}>
          <LogOut size={20} strokeWidth={1.8} color={theme.danger}/>
          <Text style={{color:theme.danger,fontWeight:'500',fontSize:fs(14.5)}}>Sair da conta</Text>
        </Pressable>
        <Text style={{color:theme.faint,fontSize:12}}>SCORP · app React Native (sem WebView)</Text>
      </View>
    </ScrollView>
  </SafeAreaView>;
}
