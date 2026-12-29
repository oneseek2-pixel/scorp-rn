import React from 'react';
import { Pressable, View } from 'react-native';
import { Tabs, router, usePathname } from 'expo-router';
import { CircleUserRound, Home, Mail, Plus, Search, Users } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme';
import { useAppState } from '@/state/AppState';
import { resetChrome } from '@/state/scrollChrome';
import { safePush } from '@/state/nav';
import { Avatar, GlassSurface } from '@/components/ui';

const LABELS:Record<string,string>={index:'Início',buscar:'Explorar',amigos:'Amigos',mensagens:'Mensagens',perfil:'Perfil'};

/**
 * Barra inferior (ordens 28/12 17:37-17:38): SÓ ÍCONES, sem texto e
 * SEM destaque/pílula de botão ativo — barra limpa, todos os ícones
 * iguais. Sempre visível e clicável, alvo de toque cheio por aba,
 * feedback só enquanto o dedo está apertando. Liquid Glass só muda a
 * superfície, nunca a geometria nem o toque. Amigos no centro.
 */
export default function TabsLayout(){
  const {theme,liquidGlass}=useTheme(); const insets=useSafeAreaInsets(); const {state,signedIn}=useAppState(); const pathname=usePathname(); const showFab=signedIn&&!/(perfil|mensagens)/.test(pathname??'');
  const icon=(Icon:any)=>function TabIcon({focused}:{focused:boolean}){
    return <Icon size={26} color={theme.text} strokeWidth={2}/>;
  };
  const tabBar=({state:nav,descriptors}:any)=>(
    <View style={{position:'absolute',left:liquidGlass?12:0,right:liquidGlass?12:0,
        bottom:liquidGlass?insets.bottom+10:0,
        height:liquidGlass?62:58+insets.bottom,
        paddingBottom:liquidGlass?0:insets.bottom,
        borderRadius:liquidGlass?28:0,overflow:'hidden',
        backgroundColor:liquidGlass
          ?(theme.name==='preto'?'rgba(20,21,24,0.96)':theme.dark?'rgba(47,51,58,0.96)':'rgba(255,255,255,0.97)')
          :theme.bg,
        shadowColor:'#000',shadowOpacity:liquidGlass?0.22:0,shadowRadius:14,
        shadowOffset:{width:0,height:6},elevation:liquidGlass?8:0}}>
      <View style={{flex:1,flexDirection:'row',alignItems:'stretch',paddingHorizontal:6}}>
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
            if(focused) return;
            const href=route.name==='index'?'/(tabs)':`/(tabs)/${route.name}`;
            try{ router.navigate(href as any); }
            catch{ try{ router.replace(href as any); }catch{} }
          };
          const content=options.tabBarIcon?.({focused,color:theme.text,size:26});
          return <Pressable key={route.key} onPress={onPress}
            accessibilityRole="tab" accessibilityState={{selected:focused}}
            accessibilityLabel={options.title??label} hitSlop={4}
            style={({pressed})=>({flex:1,alignItems:'center',justifyContent:'center',
              opacity:pressed?0.55:1,transform:[{scale:pressed?0.92:1}]})}>
            {content}
          </Pressable>;
        })}
      </View>
    </View>
  );
  return <View style={{flex:1,backgroundColor:theme.bg}}>
    <Tabs tabBar={tabBar} screenOptions={{headerShown:false,tabBarShowLabel:false,freezeOnBlur:false,
      tabBarActiveTintColor:theme.text,tabBarInactiveTintColor:theme.muted}}>
      <Tabs.Screen name="index" options={{title:'Página Inicial',tabBarIcon:icon(Home)}}/>
      <Tabs.Screen name="buscar" options={{title:'Explorar',tabBarIcon:icon(Search)}}/>
      <Tabs.Screen name="amigos" options={{title:'Amigos',tabBarIcon:icon(Users)}}/>
      <Tabs.Screen name="mensagens" options={{title:'Mensagens',tabBarIcon:icon(Mail)}}/>
      <Tabs.Screen name="perfil" options={{title:'Perfil',tabBarIcon:()=>state.me
        ? <Avatar user={state.me} size={27}/>
        : <CircleUserRound size={26} color={theme.text}/>}}/>
    </Tabs>
    {showFab?<View style={{position:'absolute',right:16,
        bottom:(liquidGlass?86:74)+insets.bottom}}>
      <Pressable onPress={()=>safePush('/compor')} accessibilityLabel="Publicar" hitSlop={8}
        style={({pressed})=>({opacity:pressed?0.8:1,transform:[{scale:pressed?0.94:1}]})}>
        {liquidGlass
          ?<GlassSurface style={{width:58,height:58,alignItems:'center',justifyContent:'center'}}>
            <Plus size={28} color={theme.text}/></GlassSurface>
          :<View style={{width:58,height:58,borderRadius:24,backgroundColor:theme.publish,
              alignItems:'center',justifyContent:'center',
              elevation:6,shadowColor:'#000',shadowOpacity:0.20,shadowRadius:8,shadowOffset:{width:0,height:4}}}>
            <Plus size={28} color={theme.publishText}/></View>}
      </Pressable>
    </View>:null}
  </View>;
}
