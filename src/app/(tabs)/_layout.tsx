import React, { useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import { BlurView } from 'expo-blur';
import { Tabs, router, usePathname } from 'expo-router';
import { CircleUserRound, Clapperboard, Feather, FileText, Home, ImagePlus, Mail, Play, Search, X } from 'lucide-react-native';
import Animated, { FadeInDown, FadeOutDown, useAnimatedStyle } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme';
import { useAppState } from '@/state/AppState';
import { chromeHidden, resetChrome } from '@/state/scrollChrome';
import { safePush } from '@/state/nav';
import { Avatar, ModalBackdrop } from '@/components/ui';

const LABELS:Record<string,string>={index:'Início',buscar:'Explorar',videos:'Vídeos',mensagens:'Mensagens',perfil:'Perfil'};

/**
 * Barra de navegação em dois estilos (Configurações/Aparência):
 * Novo (padrão): pill flutuante de vidro (62px, translúcida, blur no
 * iOS). Clássico: compacta e menor (48px), colada embaixo em largura
 * cheia, fundo sólido e fio no topo — estilo topbar. Nos dois: SÓ
 * ÍCONES, sem texto e SEM destaque de ativo, alvo de toque cheio.
 */
export default function TabsLayout(){
  const {theme,navStyle}=useTheme(); const insets=useSafeAreaInsets();
  const classic=navStyle==='classico'; const barH=classic?48:62; const {state,signedIn}=useAppState(); const pathname=usePathname(); const showFab=signedIn&&!/(perfil|mensagens|videos)/.test(pathname??'');
  // FAB publicar: toque abre o compositor; APERTAR E SEGURAR abre o
  // menu de mais coisas (foto, GIF, vídeo curto, rascunhos) nascendo
  // do próprio FAB, para cima. Toque no fundo ou no X fecha sem sair.
  // Menu amarrado à aba onde nasceu: trocar de aba fecha sozinho.
  const [fabMenuPath,setFabMenuPath]=useState<string|null>(null);
  const fabMenu=fabMenuPath!==null&&fabMenuPath===pathname;
  const setFabMenu=(open:boolean)=>setFabMenuPath(open?(pathname??''):null);
  const goFab=(path:string)=>{ setFabMenu(false); safePush(path); };
  const fabItems=[
    {label:state.drafts.length?`Rascunhos · ${state.drafts.length}`:'Rascunhos',
      Icon:FileText,path:'/rascunhos'},
    {label:'Vídeo curto',Icon:Clapperboard,path:'/compor?acao=video'},
    {label:'GIF',Icon:null,path:'/compor?acao=gif'},
    {label:'Foto',Icon:ImagePlus,path:'/compor?acao=foto'},
    {label:'Novo post',Icon:Feather,path:'/compor'},
  ];
  const icon=(Icon:any)=>function TabIcon({focused}:{focused:boolean}){
    return <Icon size={classic?21:24} color={theme.text} strokeWidth={2}/>;
  };
  const barAnim=useAnimatedStyle(()=>({transform:[{translateY:chromeHidden.value*(barH+40)}],opacity:1-chromeHidden.value}));
  const tabBar=({state:nav,descriptors}:any)=>(
    <Animated.View pointerEvents="box-none" style={[barAnim,classic
      ? {position:'absolute',left:0,right:0,bottom:0,
          height:barH+insets.bottom,paddingBottom:insets.bottom,
          borderTopWidth:1,borderTopColor:theme.border,
          backgroundColor:theme.bg}
      : {position:'absolute',left:10,right:10,
          bottom:Math.max(insets.bottom,8)+6,height:barH,
          borderRadius:31,overflow:'hidden',
          borderWidth:0,
          backgroundColor:theme.dark?'rgba(17,18,20,0.78)':'rgba(255,255,255,0.78)',
          shadowColor:'#000',shadowOpacity:0.18,shadowRadius:10,
          shadowOffset:{width:0,height:4},elevation:4}]}>
      {!classic&&Platform.OS==='ios'?<BlurView intensity={36} tint={theme.dark?'dark':'light'}
        style={{position:'absolute',top:0,left:0,right:0,bottom:0}}/>:null}
      <View style={{flex:1,flexDirection:'row',alignItems:'stretch',paddingHorizontal:classic?4:10}}>
        {nav.routes.map((route:any,index:number)=>{
          const focused=nav.index===index;
          const options=descriptors[route.key]?.options??{};
          const label=LABELS[route.name]??options.title??route.name;
          const onPress=()=>{
            // Rota direta do router: navigation.navigate(route.name) da
            // barra customizada morria em silêncio (try/catch) e a aba
            // não entrava — bug 28/12 20:57 "não entrar nas páginas,
            // tipo Pesquisar", reproduzido clicando. Sem emit/prevent.
            resetChrome();
            // Botão Vídeos abre os Curtos direto (ordem 02/01), sem
            // tela Explorar vídeos no meio.
            if(route.name==='videos'){ safePush('/shorts'); return; }
            if(focused) return;
            const href=route.name==='index'?'/(tabs)':`/(tabs)/${route.name}`;
            try{ router.navigate(href as any); }
            catch{ try{ router.replace(href as any); }catch{} }
          };
          const content=options.tabBarIcon?.({focused:false,color:theme.text,size:classic?21:24});
          return <Pressable key={route.key} onPress={onPress}
            accessibilityRole="tab" accessibilityState={{selected:focused}}
            accessibilityLabel={options.title??label} hitSlop={4}
            style={({pressed})=>({flex:1,alignItems:'center',justifyContent:'center',
              opacity:pressed?0.55:1,transform:[{scale:pressed?0.92:1}]})}>
            {content}
          </Pressable>;
        })}
      </View>
    </Animated.View>
  );
  return <View style={{flex:1,backgroundColor:theme.bg}}>
    <Tabs tabBar={tabBar} screenOptions={{headerShown:false,tabBarShowLabel:false,freezeOnBlur:true,
      tabBarActiveTintColor:theme.text,tabBarInactiveTintColor:theme.muted}}>
      <Tabs.Screen name="index" options={{title:'Página Inicial',tabBarIcon:icon(Home)}}/>
      <Tabs.Screen name="buscar" options={{title:'Explorar',tabBarIcon:icon(Search)}}/>
      <Tabs.Screen name="videos" options={{title:'Vídeos',tabBarIcon:icon(Play)}}/>
      <Tabs.Screen name="mensagens" options={{title:'Mensagens',tabBarIcon:icon(Mail)}}/>
      <Tabs.Screen name="perfil" options={{title:'Perfil',tabBarIcon:()=>state.me
        ? <Avatar user={state.me} size={classic?22:26}/>
        : <CircleUserRound size={classic?21:24} color={theme.text}/>}}/>
    </Tabs>
    {showFab&&fabMenu?<><ModalBackdrop/><Pressable onPress={()=>setFabMenu(false)}
      accessibilityLabel="Fechar menu de publicar"
      style={{position:'absolute',top:0,left:0,right:0,bottom:0,
        backgroundColor:theme.overlay}}/></>:null}
    {showFab?<View style={{position:'absolute',right:16,alignItems:'flex-end',gap:12,
        bottom:classic?insets.bottom+barH+12:Math.max(insets.bottom,8)+6+barH+12}}>
      {fabMenu?fabItems.map((item,i)=>(
        <Animated.View key={item.path}
          entering={FadeInDown.delay((fabItems.length-1-i)*35).duration(180)}
          exiting={FadeOutDown.duration(120)}>
          <Pressable onPress={()=>goFab(item.path)} hitSlop={6}
            accessibilityRole="button" accessibilityLabel={item.label}
            style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:10,
              opacity:pressed?0.75:1,transform:[{scale:pressed?0.96:1}]})}>
            <View style={{backgroundColor:theme.modal,borderRadius:999,height:36,
                paddingHorizontal:14,justifyContent:'center',
                elevation:4,shadowColor:'#000',shadowOpacity:0.18,shadowRadius:8,
                shadowOffset:{width:0,height:3}}}>
              <Text style={{color:theme.text,fontWeight:'700',fontSize:14}}>{item.label}</Text>
            </View>
            <View style={{width:46,height:46,borderRadius:999,backgroundColor:theme.publish,
                alignItems:'center',justifyContent:'center',
                elevation:6,shadowColor:'#000',shadowOpacity:0.20,shadowRadius:8,
                shadowOffset:{width:0,height:4}}}>
              {item.Icon?<item.Icon size={21} color={theme.publishText}/>
                :<Text style={{color:theme.publishText,fontWeight:'900',fontSize:12,
                    letterSpacing:0.5}}>GIF</Text>}
            </View>
          </Pressable>
        </Animated.View>)):null}
      <Pressable hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={fabMenu?'Fechar menu de publicar':'Publicar'}
        accessibilityHint="Aperte e segure para foto, GIF, vídeo curto e rascunhos"
        accessibilityState={{expanded:fabMenu}}
        delayLongPress={320}
        onLongPress={()=>setFabMenu(true)}
        // Soltar depois do apertar-e-segurar não dispara onPress
        // (Pressability cancela o toque quando o long press vence),
        // então o menu fica aberto esperando a escolha.
        onPress={()=>{ if(fabMenu) setFabMenu(false); else safePush('/compor'); }}
        style={({pressed})=>({opacity:pressed?0.8:1,transform:[{scale:pressed?0.94:1}]})}>
        {/* FAB compor: circulo solido branco no Preto (preto no Branco),
            sem vidro — sempre legivel sobre o feed. Menu aberto vira X. */}
        <View style={{width:56,height:56,borderRadius:999,backgroundColor:theme.publish,
            alignItems:'center',justifyContent:'center',
            elevation:6,shadowColor:'#000',shadowOpacity:0.20,shadowRadius:8,shadowOffset:{width:0,height:4}}}>
          {fabMenu?<X size={24} color={theme.publishText}/>
            :<Feather size={24} color={theme.publishText}/>}</View>
      </Pressable>
    </View>:null}
  </View>;
}
