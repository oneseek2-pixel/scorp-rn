import React, { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { safeBack, safePushAfterClose, safeReplaceAfterClose } from '@/state/nav';
import { Bell, Bookmark, Building2, ChevronDown, ChevronUp, History, Download, Globe2, LayoutDashboard, List, Sparkles, LogOut, Megaphone, Mic, Newspaper, Radio, Settings, SunMoon, User, Users, UsersRound, X } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { logout } from '@/api/client';
import { Avatar, ConfirmSheet, PremiumLogo, Seals } from '@/components/ui';
import { useAppState } from '@/state/AppState';
import { useTheme } from '@/theme';

/**
 * Menu lateral: perfil no topo e, lá em cima, Ads, Premium e
 * Empresas. Sem botão de vídeo curto, sem Oscix e sem
 * monetização/pagamentos. Botões maiores colados à esquerda, sem
 * negrito e sem caixa no item tocado.
 */
export default function Menu(){
  const {theme,themeName,setThemeName}=useTheme(); const {state,setSignedIn,signedIn}=useAppState(); const me=state.me;
  const [confirmOut,setConfirmOut]=useState(false);
  const [leaving,setLeaving]=useState(false);
  const [more,setMore]=useState(false);
  // fecha o menu e navega com delay único + trava anti toque-duplo (nav.ts)
  const go=(href:string)=>{ safeBack(); safePushAfterClose(href); };
  const c=theme.text;

  const item=(Icon:any,label:string,href?:string)=>(
    <Pressable key={label} onPress={()=>href?go(href):setConfirmOut(true)}
      accessibilityRole="button" accessibilityLabel={label}
      style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:20,
        paddingVertical:15,paddingLeft:20,paddingRight:20,opacity:pressed?0.55:1})}>
      <Icon size={24} strokeWidth={1.8} color={c}/>
      <Text style={{color:c,fontSize:20,fontWeight:'700'}}>{label}</Text>
    </Pressable>);

  const doLogout=async()=>{
    setLeaving(true);
    try{ await logout(); }catch{}
    setSignedIn(false); setConfirmOut(false); setLeaving(false);
    safeBack(); safeReplaceAfterClose('/login');
  };

  return <View style={{flex:1,flexDirection:'row',backgroundColor:'rgba(0,0,0,0.45)'}}>
    <SafeAreaView style={{flex:1,maxWidth:560,width:'78%',backgroundColor:theme.bg}}>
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
        {item(Building2,'Empresas','/empresas')}
        {item(Megaphone,'Ads','/ads')}
        {item(Sparkles,'Criadores','/criadores')}
        {item(Globe2,'No mundo','/mundo')}
        {item(Bell,'Notificações','/notificacoes')}
        {item(Radio,'Ao vivo','/ao-vivo')}
        {item(Users,'Amigos','/(tabs)/amigos')}
        <Pressable onPress={()=>setMore(v=>!v)} accessibilityRole="button" accessibilityLabel={more?'Ver menos':'Ver mais'}
          style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:20,paddingVertical:15,paddingLeft:20,paddingRight:20,opacity:pressed?0.55:1})}>
          {more?<ChevronUp size={24} strokeWidth={1.8} color={c}/>:<ChevronDown size={24} strokeWidth={1.8} color={c}/>}
          <Text style={{color:c,fontSize:20,fontWeight:'700'}}>{more?'Ver menos':'Ver mais'}</Text>
        </Pressable>
        {more?<>
        {item(Mic,'Sala','/spaces')}
        {item(UsersRound,'Comunidades','/comunidades')}
        {item((p:any)=><PremiumLogo {...p} color={c}/>,'Premium','/premium')}
        {item(Download,'Baixar o app','/informacoes')}
        {item(List,'Listas','/listas')}
        {item(History,'História','/historia')}
        {item(Newspaper,'Artigos','/artigos')}
        {item(Bookmark,'Itens salvos','/salvos')}
        <Pressable onPress={()=>setThemeName(themeName==='branco'?'preto':'branco')} accessibilityRole="button" accessibilityLabel="Tema"
          style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:20,paddingVertical:15,paddingLeft:20,paddingRight:20,opacity:pressed?0.55:1})}>
          <SunMoon size={24} strokeWidth={1.8} color={c}/>
          <Text style={{color:c,fontSize:20,fontWeight:'700'}}>Tema {themeName==='branco'?'Preto':'Branco'}</Text>
        </Pressable>
        </>:null}
        {item(LayoutDashboard,'Creator Studio','/creator-studio')}
        {item(Settings,'Configurações e privacidade','/configuracoes')}
        {item(LogOut,'Sair')}
        <View style={{paddingHorizontal:20,paddingTop:18,gap:6}}>
          <Text style={{color:theme.muted,fontSize:13}}>Privacidade · LGPD · Termos · Sobre · Ajuda · Cookies · Regras</Text>
          <Text style={{color:theme.muted,fontSize:13}}>© 2027 Scorp · v1.2.0</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
    <Pressable style={{flex:1}} onPress={()=>safeBack()} accessibilityLabel="Fechar menu"/>
    <ConfirmSheet visible={confirmOut} title="Sair da conta?"
      body={me?`Você sai de @${me.username} neste aparelho. Para voltar, é só entrar de novo.`
        :'Você está como visitante. Quer ir para a tela de entrada?'}
      confirmLabel="Sair" danger busy={leaving}
      onConfirm={doLogout} onClose={()=>setConfirmOut(false)}/>
  </View>;
}
