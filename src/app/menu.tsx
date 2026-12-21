import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';
import { AudioLines, BadgeDollarSign, BarChart3, Bell, Bookmark, CircleHelp, Clapperboard, FileText, Home, Info, KeyRound, List, Mail, Megaphone, Radio, Search, Settings, User, UserPlus, Users, Wallet, X } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Avatar, Seals } from '@/components/ui';
import { useAppState } from '@/state/AppState';
import { spacing, useTheme } from '@/theme';

/** Menu lateral ponta a ponta (de cima a baixo), sem modal dentro das opções. */
export default function Menu(){
  const {theme}=useTheme(); const {state}=useAppState(); const me=state.me;
  const go=(href:string)=>{ router.back(); setTimeout(()=>router.push(href as any),60); };
  const item=(icon:React.ReactNode,label:string,href:string)=>(
    <Pressable key={label} onPress={()=>go(href)} style={({pressed})=>({flexDirection:'row',gap:16,alignItems:'center',paddingVertical:15,paddingHorizontal:spacing.xl,opacity:pressed?0.6:1})}>
      {icon}<Text style={{color:theme.text,fontSize:17,fontWeight:'600'}}>{label}</Text></Pressable>);
  const c=theme.text;
  return <SafeAreaView style={{flex:1,backgroundColor:theme.bg}}>
    <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'flex-start',padding:spacing.xl}}>
      <View style={{gap:8}}>
        <Avatar user={me} size={52} onPress={()=>go('/(tabs)/perfil')}/>
        {me?<><View style={{flexDirection:'row',gap:6,alignItems:'center'}}><Text style={{color:c,fontWeight:'800',fontSize:17}}>{me.name}</Text><Seals user={me}/></View>
          <Text style={{color:theme.muted}}>@{me.username}</Text>
          <Text style={{color:theme.muted}}><Text style={{color:c,fontWeight:'800'}}>{me.following??0}</Text> Seguindo · <Text style={{color:c,fontWeight:'800'}}>{me.followers??0}</Text> Seguidores</Text></>
        :<Pressable onPress={()=>go('/login')}><Text style={{color:c,fontWeight:'800',fontSize:17}}>Entrar</Text></Pressable>}
      </View>
      <Pressable onPress={()=>router.back()} hitSlop={10}><X size={26} color={c}/></Pressable>
    </View>
    <ScrollView>
      {item(<Home size={28} color={c}/>,'Página Inicial','/(tabs)')}
      {item(<Search size={28} color={c}/>,'Explorar','/(tabs)/buscar')}
      {item(<Clapperboard size={28} color={c}/>,'Vídeos curtos','/shorts')}
      {item(<Bell size={28} color={c}/>,'Notificações','/notificacoes')}
      {item(<Mail size={28} color={c}/>,'Mensagens','/(tabs)/mensagens')}
      {item(<Users size={28} color={c}/>,'Comunidades','/comunidades')}
      {item(<AudioLines size={28} color={c}/>,'Spaces','/spaces')}
      {item(<Radio size={28} color={c}/>,'Ao Vivo','/ao-vivo')}
      {item(<List size={28} color={c}/>,'Listas','/listas')}
      {item(<List size={28} color={c}/>,'Timelines','/timelines')}
      {item(<User size={28} color={c}/>,'Perfil','/(tabs)/perfil')}
      {item(<Bookmark size={28} color={c}/>,'Salvos','/salvos')}
      {item(<FileText size={28} color={c}/>,'Rascunhos','/rascunhos')}
      {item(<UserPlus size={28} color={c}/>,'Conectar','/conectar')}
      {item(<BadgeDollarSign size={28} color={c}/>,'Criadores','/criadores')}
      {item(<Wallet size={28} color={c}/>,'Monetização','/monetizacao')}
      {item(<BarChart3 size={28} color={c}/>,'Análises','/analises')}
      {item(<Megaphone size={28} color={c}/>,'Anúncios','/anuncios')}
      {item(<KeyRound size={28} color={c}/>,'Premium','/premium')}
      <View style={{height:0.5,backgroundColor:theme.border,marginVertical:10,marginHorizontal:spacing.xl}}/>
      {item(<Settings size={28} color={c}/>,'Configurações','/configuracoes')}
      {item(<CircleHelp size={28} color={c}/>,'Central de Ajuda','/ajuda')}
      {item(<User size={28} color={c}/>,'Contas','/contas')}
      {item(<Info size={28} color={c}/>,'Informações','/informacoes')}
      {item(<Info size={28} color={c}/>,'Sobre','/sobre')}
    </ScrollView>
  </SafeAreaView>;
}
