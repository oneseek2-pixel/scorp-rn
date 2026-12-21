import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Bell, Bookmark, Clapperboard, Download, Home, Info, KeyRound, Mail, Search, Settings, User, X } from 'lucide-react-native';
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
      {item(<User size={28} color={c}/>,'Perfil','/(tabs)/perfil')}
      {item(<Bookmark size={28} color={c}/>,'Salvos','/(tabs)/perfil')}
      {item(<KeyRound size={28} color={c}/>,'Premium','/premium')}
      <View style={{height:0.5,backgroundColor:theme.border,marginVertical:10,marginHorizontal:spacing.xl}}/>
      {item(<Settings size={28} color={c}/>,'Configurações','/configuracoes')}
      {item(<Download size={28} color={c}/>,'Baixar o app','/configuracoes')}
      {item(<Info size={28} color={c}/>,'Sobre','/configuracoes')}
    </ScrollView>
  </SafeAreaView>;
}
