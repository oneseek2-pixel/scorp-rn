import React, { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { safeBack, safePushAfterClose, safeReplaceAfterClose } from '@/state/nav';
import { BadgeCheck, Bell, Bookmark, Clapperboard, History, LayoutDashboard, List, LogOut, Newspaper, Radio, Settings, Sparkles, User, Users, UsersRound, Wallet, X } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { logout } from '@/api/client';
import { Avatar, ConfirmSheet, Seals } from '@/components/ui';
import { useAppState } from '@/state/AppState';
import { useTheme } from '@/theme';

/**
 * Menu lateral igual ao site de teste: perfil no topo (sem seguidores/
 * seguindo), só os botões do site (sem S9, Ads e Empresas — esses ficam
 * no site), com Carteira (mesmo ícone do Creator Studio), sem seções nem
 * divisórias, botões maiores
 * colados à esquerda, sem negrito e sem caixa no item tocado.
 * O resto (Vídeos curtos, Spaces, Oscix, Salvos…) mora em
 * Configurações → Mais.
 */
export default function Menu(){
  const {theme}=useTheme(); const {state,setSignedIn,signedIn}=useAppState(); const me=state.me;
  const [confirmOut,setConfirmOut]=useState(false);
  const [leaving,setLeaving]=useState(false);
  // fecha o menu e navega com delay único + trava anti toque-duplo (nav.ts)
  const go=(href:string)=>{ safeBack(); safePushAfterClose(href); };
  const c=theme.text;

  const item=(Icon:any,label:string,href?:string)=>(
    <Pressable key={label} onPress={()=>href?go(href):setConfirmOut(true)}
      accessibilityRole="button" accessibilityLabel={label}
      style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:20,
        paddingVertical:14,paddingLeft:20,paddingRight:20,opacity:pressed?0.55:1})}>
      <Icon size={26} strokeWidth={1.8} color={c}/>
      <Text style={{color:c,fontSize:19,fontWeight:'500'}}>{label}</Text>
    </Pressable>);

  const doLogout=async()=>{
    setLeaving(true);
    try{ await logout(); }catch{}
    setSignedIn(false); setConfirmOut(false); setLeaving(false);
    safeBack(); safeReplaceAfterClose('/login');
  };

  return <View style={{flex:1,backgroundColor:theme.bg}}>
    <SafeAreaView style={{flex:1,maxWidth:560,width:'100%',alignSelf:'center',backgroundColor:theme.bg}}>
      {/* Perfil no topo */}
      <View style={{flexDirection:'row',alignItems:'flex-start',paddingLeft:24,paddingRight:16,paddingTop:16,paddingBottom:12}}>
        <Pressable onPress={()=>go(me?'/(tabs)/perfil':'/login')} accessibilityRole="button"
          accessibilityLabel={me?`Perfil de ${me.name}`:'Entrar'} style={{flex:1,gap:12}}>
          <Avatar user={me} size={48}/>
          {me?<View style={{gap:3}}>
            <View style={{flexDirection:'row',gap:6,alignItems:'center'}}>
              <Text style={{color:c,fontWeight:'800',fontSize:17}}>{me.name}</Text><Seals user={me}/>
            </View>
            <Text style={{color:theme.muted,fontSize:15}}>@{me.username}</Text>
            <Text style={{color:theme.muted,fontSize:14,paddingTop:6}}>
              <Text style={{color:c,fontWeight:'800'}}>{me.following??0}</Text> Seguindo{'  '}
              <Text style={{color:c,fontWeight:'800'}}>{me.followers??0}</Text> Seguidores</Text>
          </View>
          :<Text style={{color:c,fontWeight:'600',fontSize:17}}>{signedIn?'Carregando…':'Entrar'}</Text>}
        </Pressable>
        <Pressable onPress={()=>safeBack()} hitSlop={10} accessibilityRole="button" accessibilityLabel="Fechar menu"
          style={({pressed})=>({width:36,height:36,borderRadius:18,alignItems:'center',justifyContent:'center',
            backgroundColor:pressed?theme.surface:'transparent'})}>
          <X size={19} strokeWidth={1.8} color={c}/>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={{paddingBottom:32}} showsVerticalScrollIndicator={false}>
        {item(User,'Perfil','/(tabs)/perfil')}
        {item(BadgeCheck,'Premium','/premium')}
        {item(Bell,'Notificações','/notificacoes')}
        {item(Clapperboard,'Vídeos curtos','/shorts')}
        {item(Radio,'Ao vivo','/ao-vivo')}
        {item(Newspaper,'Artigos','/artigos')}
        {item(List,'Listas','/listas')}
        {item(Bookmark,'Salvos','/salvos')}
        {item(Users,'Amigos','/(tabs)/amigos')}
        {item(Sparkles,'Oscix','/oscix')}
        {item(UsersRound,'Comunidades','/comunidades')}
        {item(History,'História','/historia')}
        {item(LayoutDashboard,'Estúdio do Criador','/creator-studio')}
        {item(Wallet,'Carteira','/carteira')}
        {item(Settings,'Configurações e privacidade','/configuracoes')}
        {item(LogOut,'Sair')}
      </ScrollView>
    </SafeAreaView>
    <ConfirmSheet visible={confirmOut} title="Sair da conta?"
      body={me?`Você sai de @${me.username} neste aparelho. Para voltar, é só entrar de novo.`
        :'Você está como visitante. Quer ir para a tela de entrada?'}
      confirmLabel="Sair" danger busy={leaving}
      onConfirm={doLogout} onClose={()=>setConfirmOut(false)}/>
  </View>;
}
