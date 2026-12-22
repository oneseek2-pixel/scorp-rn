import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';
import { AudioLines, BadgeDollarSign, BarChart3, Bell, Bookmark, ChevronRight, CircleHelp, Clapperboard, FileText, Home, Info, KeyRound, List, Mail, Radio, Rows3, Search, Settings, User, UserPlus, Users, UsersRound, Wallet, X } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Avatar, Seals } from '@/components/ui';
import { useAppState } from '@/state/AppState';
import { useTheme } from '@/theme';

/**
 * Menu lateral no estilo do app Muse: limpo, minimalista, com respiro,
 * perfil no topo, secoes agrupadas e itens arredondados bem espacados.
 * Fundo/cores da Scorp (cinza/preto/branco), ponta a ponta na esquerda,
 * pontas arredondadas, sem modal dentro das opcoes.
 */
export default function Menu(){
  const {theme}=useTheme(); const {state}=useAppState(); const me=state.me;
  const go=(href:string)=>{ router.back(); setTimeout(()=>router.push(href as any),60); };
  const c=theme.text;

  const item=(Icon:any,label:string,href:string)=>(
    <Pressable key={label} onPress={()=>go(href)} accessibilityRole="button" accessibilityLabel={label}
      style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:16,paddingVertical:12,paddingHorizontal:16,borderRadius:16,backgroundColor:pressed?theme.surface:'transparent'})}>
      <Icon size={22} strokeWidth={1.8} color={c}/>
      <Text style={{color:c,fontSize:16,fontWeight:'500',flex:1}}>{label}</Text>
      <ChevronRight size={17} strokeWidth={1.8} color={theme.faint}/>
    </Pressable>);

  const section=(title:string)=>(
    <Text style={{color:theme.muted,fontSize:12,fontWeight:'600',letterSpacing:0.6,textTransform:'uppercase',marginTop:24,marginBottom:8,paddingHorizontal:16}}>{title}</Text>);

  return <View style={{flex:1,backgroundColor:theme.overlay}}>
    <SafeAreaView style={{flex:1,width:'88%',maxWidth:360,backgroundColor:theme.bg,borderTopRightRadius:24,borderBottomRightRadius:24,overflow:'hidden'}}>
      {/* Perfil no topo */}
      <View style={{flexDirection:'row',alignItems:'flex-start',paddingHorizontal:24,paddingTop:16,paddingBottom:8}}>
        <Pressable onPress={()=>go(me?'/(tabs)/perfil':'/login')} accessibilityRole="button" style={{flex:1,gap:12}}>
          <Avatar user={me} size={54}/>
          {me?<View style={{gap:4}}>
            <View style={{flexDirection:'row',gap:8,alignItems:'center'}}><Text style={{color:c,fontWeight:'700',fontSize:18}}>{me.name}</Text><Seals user={me}/></View>
            <Text style={{color:theme.muted,fontSize:14}}>@{me.username}</Text>
            <Text style={{color:theme.muted,fontSize:13,marginTop:4}}><Text style={{color:c,fontWeight:'700'}}>{me.following??0}</Text> Seguindo · <Text style={{color:c,fontWeight:'700'}}>{me.followers??0}</Text> Seguidores</Text>
          </View>
          :<Text style={{color:c,fontWeight:'700',fontSize:18}}>Entrar</Text>}
        </Pressable>
        <Pressable onPress={()=>router.back()} hitSlop={10} accessibilityRole="button" accessibilityLabel="Fechar menu"
          style={({pressed})=>({width:36,height:36,borderRadius:16,alignItems:'center',justifyContent:'center',backgroundColor:pressed?theme.surface:theme.surfaceMuted})}>
          <X size={19} strokeWidth={1.9} color={c}/>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={{paddingHorizontal:12,paddingBottom:32}} showsVerticalScrollIndicator={false}>
        {section('Navegar')}
        {item(Home,'Página Inicial','/(tabs)')}
        {item(Search,'Explorar','/(tabs)/buscar')}
        {item(Clapperboard,'Vídeos curtos','/shorts')}
        {item(Bell,'Notificações','/notificacoes')}
        {item(Mail,'Mensagens','/(tabs)/mensagens')}

        {section('Comunidade')}
        {item(Users,'Comunidades','/comunidades')}
        {item(AudioLines,'Spaces','/spaces')}
        {item(Radio,'Ao Vivo','/ao-vivo')}
        {item(List,'Listas','/listas')}
        {item(Rows3,'Timelines','/timelines')}

        {section('Você')}
        {item(User,'Perfil','/(tabs)/perfil')}
        {item(Bookmark,'Salvos','/salvos')}
        {item(FileText,'Rascunhos','/rascunhos')}
        {item(UserPlus,'Conectar','/conectar')}
        {item(BadgeDollarSign,'Criadores','/criadores')}
        {item(Wallet,'Monetização','/monetizacao')}
        {item(BarChart3,'Análises','/analises')}
        {item(KeyRound,'Premium','/premium')}

        {section('Conta')}
        {item(Settings,'Configurações','/configuracoes')}
        {item(CircleHelp,'Central de Ajuda','/ajuda')}
        {item(UsersRound,'Contas','/contas')}
        {item(Info,'Informações','/informacoes')}
        {item(Info,'Sobre','/sobre')}
      </ScrollView>
    </SafeAreaView>
  </View>;
}
