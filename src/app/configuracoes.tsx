import React, { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { AudioLines, BadgeDollarSign, BarChart3, Bookmark, ChevronLeft, ChevronRight, CircleHelp, Clapperboard, FileText, Info, LogOut, Radio, Rows3, Search, UserPlus, UsersRound, Wallet } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Avatar } from '@/components/ui';
import { SETTINGS_META } from '@/components/SettingsSections';
import { logout } from '@/api/client';
import { useAppState } from '@/state/AppState';
import { safeBack, safeReplaceAfterClose } from '@/state/nav';
import { spacing, useTheme } from '@/theme';

/**
 * Design A (escolha do Italo 28/12): Configurações Preto de verdade com
 * botão branco, diferente do site e independente do tema do app (Cinza
 * escuro/Preto/Branco). Fundo #000, texto branco, campos/linhas #1C1C1C
 * sem contorno/linha divisória, primário branco texto preto, sem azul,
 * sem confete. Cada opção abre a página dela; "Mais" absorve o menu.
 */
const A = { bg: '#000000', field: '#1C1C1C', chip: '#2A2A2A', text: '#FFFFFF',
  muted: '#A3A3A3', faint: '#737373', btn: '#FFFFFF', btnText: '#000000', danger: '#F4212E' };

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
  {label:'Timeline',sub:'Suas linhas do tempo',href:'/timelines',Icon:Rows3},
  {label:'Explorar',sub:'Busca, assuntos e quem seguir',href:'/(tabs)/buscar',Icon:Search},
  {label:'Espaços',sub:'Salas de áudio ao vivo',href:'/spaces',Icon:AudioLines},
  {label:'Estúdio Criador',sub:'Posts, números e monetização',href:'/creator-studio',Icon:BarChart3},
];

export default function Configuracoes(){
  const {textScale}=useTheme(); const {state,setSignedIn}=useAppState();
  const fs=(n:number)=>Math.round(n*textScale*2)/2;
  const [q,setQ]=useState(''); const [confirmOut,setConfirmOut]=useState(false);
  const me=state.me;
  const query=q.trim().toLowerCase();
  const shown=SETTINGS_META.filter(r=>!query||r.title.toLowerCase().includes(query)||r.sub.toLowerCase().includes(query));
  const shownMore=MORE.filter(r=>!query||r.label.toLowerCase().includes(query)||r.sub.toLowerCase().includes(query));

  const sectionLabel=(title:string)=>(
    <Text style={{color:A.muted,fontWeight:'500',fontSize:13,letterSpacing:0.8,
      paddingHorizontal:spacing.lg,paddingTop:24,paddingBottom:8}}>{title}</Text>);

  const row=(key:string,icon:React.ReactNode,title:string,sub:string,href:string)=>(
    <Pressable key={key} onPress={()=>router.push(href as any)} accessibilityRole="button" accessibilityLabel={title}
      style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:16,backgroundColor:A.field,
        borderRadius:18,borderWidth:0,marginHorizontal:spacing.lg,marginBottom:10,
        paddingHorizontal:18,paddingVertical:18,opacity:pressed?0.65:1})}>
      <View style={{width:26,alignItems:'center'}}>{icon}</View>
      <View style={{flex:1}}>
        <Text style={{color:A.text,fontWeight:'600',fontSize:fs(15.5)}}>{title}</Text>
      </View>
      <ChevronRight size={19} strokeWidth={1.8} color={A.faint}/>
    </Pressable>);

  return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:A.bg}}>
    <View style={{flexDirection:'row',alignItems:'center',gap:16,height:60,paddingHorizontal:spacing.lg}}>
      <Pressable onPress={()=>safeBack()} hitSlop={10} accessibilityLabel="Voltar">
        <ChevronLeft size={24} color={A.text}/>
      </Pressable>
      <View style={{flex:1}}>
        <Text style={{color:A.text,fontWeight:'800',fontSize:19}}>Configurações</Text>
        <Text style={{color:A.muted,fontSize:13}}>{me?`@${me.username}`:'@visitante'}</Text>
      </View>
    </View>
    <ScrollView contentContainerStyle={{paddingBottom:60}} keyboardShouldPersistTaps="handled">
      <View style={{paddingHorizontal:spacing.lg,paddingBottom:8}}>
        <View style={{flexDirection:'row',alignItems:'center',gap:8,backgroundColor:A.field,borderRadius:14,borderWidth:0,paddingHorizontal:16}}>
          <Search size={17} strokeWidth={1.8} color={A.muted}/>
          <TextInput value={q} onChangeText={setQ} placeholder="Buscar configurações…" placeholderTextColor={A.faint}
            style={{flex:1,color:A.text,paddingVertical:14,fontSize:fs(15),borderWidth:0}}/>
        </View>
      </View>
      <Pressable onPress={()=>router.navigate('/(tabs)/perfil' as any)} accessibilityRole="button"
        style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:12,backgroundColor:A.field,
          borderRadius:14,borderWidth:0,marginHorizontal:spacing.lg,marginBottom:8,
          paddingHorizontal:16,paddingVertical:12,opacity:pressed?0.55:1})}>
        <Avatar user={me} size={40}/>
        <View style={{flex:1,gap:2}}>
          <Text style={{color:A.text,fontWeight:'500',fontSize:fs(14.5)}}>{me?.name??'Visitante Scorp'}</Text>
          <Text style={{color:A.muted,fontSize:13}}>{me?`@${me.username}`:'@visitante'} · {me?.premium?'Premium':'Plano gratuito'}</Text>
        </View>
        <ChevronRight size={19} strokeWidth={1.8} color={A.faint}/>
      </Pressable>

      {shown.length?sectionLabel('CONTA'):null}
      {shown.map(r=>row(r.key,
        <r.Icon size={24} strokeWidth={1.7} color={A.text}/>,
        r.title,
        r.key==='premium'&&me?.premium?'Premium ativo nesta conta':r.sub,
        r.href??`/configuracao/${r.key}`))}

      {shownMore.length?sectionLabel('MAIS'):null}
      {shownMore.map(r=>row(r.label,
        r.oscix
          ?<View style={{width:24,height:24,borderRadius:12,backgroundColor:A.chip,
              alignItems:'center',justifyContent:'center'}}>
            <Text style={{color:A.text,fontSize:13,fontWeight:'500'}}>Ø</Text></View>
          :<r.Icon size={24} strokeWidth={1.7} color={A.text}/>,
        r.label,r.sub,r.href))}

      {query&&!shown.length&&!shownMore.length
        ?<Text style={{color:A.muted,paddingHorizontal:spacing.lg,paddingTop:24,lineHeight:20}}>
          Nada encontrado para “{q.trim()}”.</Text>:null}

      <View style={{paddingHorizontal:spacing.lg,paddingTop:28,gap:16}}>
        {confirmOut?<View style={{backgroundColor:A.field,borderRadius:18,padding:20,gap:14}}>
          <Text style={{color:A.text,fontWeight:'700',fontSize:17}}>Sair da conta?</Text>
          <Text style={{color:A.muted,lineHeight:20}}>{me?`Você sai de @${me.username} neste aparelho. Para voltar, é só entrar de novo.`:'Você está como visitante. Quer ir para a tela de entrada?'}</Text>
          <Pressable onPress={async()=>{ setConfirmOut(false);
              try{ await logout(); }catch{}
              setSignedIn(false); safeReplaceAfterClose('/login'); }}
            style={{backgroundColor:A.danger,borderRadius:999,height:50,alignItems:'center',justifyContent:'center'}}>
            <Text style={{color:'#fff',fontWeight:'700',fontSize:15}}>Sair</Text></Pressable>
          <Pressable onPress={()=>setConfirmOut(false)}
            style={{backgroundColor:A.chip,borderRadius:999,height:50,alignItems:'center',justifyContent:'center'}}>
            <Text style={{color:A.text,fontWeight:'600',fontSize:15}}>Cancelar</Text></Pressable>
        </View>:null}
        <Pressable onPress={()=>setConfirmOut(v=>!v)}
          accessibilityRole="button" accessibilityLabel="Sair da conta"
          style={({pressed})=>({flexDirection:'row',gap:12,alignItems:'center',backgroundColor:A.field,
            borderRadius:14,borderWidth:0,paddingHorizontal:16,paddingVertical:14,opacity:pressed?0.55:1})}>
          <LogOut size={20} strokeWidth={1.8} color={A.danger}/>
          <Text style={{color:A.danger,fontWeight:'500',fontSize:fs(14.5)}}>Sair da conta</Text>
        </Pressable>
      </View>
    </ScrollView>
  </SafeAreaView>;
}
