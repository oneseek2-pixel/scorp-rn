import React from 'react';
import { Platform, Pressable, View } from 'react-native';
import { BlurView } from 'expo-blur';
import { Tabs, router, usePathname } from 'expo-router';
import { CircleUserRound, Feather, Home, Mail, Search, Users } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme';
import { useAppState } from '@/state/AppState';
import { resetChrome } from '@/state/scrollChrome';
import { safePush } from '@/state/nav';
import { Avatar } from '@/components/ui';

const LABELS:Record<string,string>={index:'Início',buscar:'Explorar',amigos:'Amigos',mensagens:'Mensagens',perfil:'Perfil'};

/**
 * Barra inferior pill de vidro (58px, translúcida, blur no iOS):
 * SÓ ÍCONES, sem texto e SEM destaque de ativo — todos os ícones
 * iguais. Sempre visível e clicável, alvo de toque cheio por aba,
 * feedback só enquanto o dedo está apertando. Liquid Glass só muda a
 * superfície, nunca a geometria nem o toque. Amigos no centro.
 */
export default function TabsLayout(){
  const {theme}=useTheme(); const insets=useSafeAreaInsets(); const {state,signedIn}=useAppState(); const pathname=usePathname(); const showFab=signedIn&&!/(perfil|mensagens)/.test(pathname??'');
  const icon=(Icon:any)=>function TabIcon({focused}:{focused:boolean}){
    return <Icon size={24} color={theme.text} strokeWidth={2}/>;
  };
  const tabBar=({state:nav,descriptors}:any)=>(
    <View style={{position:'absolute',left:20,right:20,
        bottom:Math.max(insets.bottom,8)+6,height:58,
        borderRadius:999,overflow:'hidden',
        borderWidth:1,borderColor:theme.dark?'rgba(255,255,255,0.09)':'rgba(15,20,25,0.08)',
        backgroundColor:theme.dark?'rgba(22,24,28,0.72)':'rgba(255,255,255,0.78)',
        shadowColor:'#000',shadowOpacity:0.18,shadowRadius:10,
        shadowOffset:{width:0,height:4},elevation:4}}>
      {Platform.OS==='ios'?<BlurView intensity={36} tint={theme.dark?'dark':'light'}
        style={{position:'absolute',top:0,left:0,right:0,bottom:0}}/>:null}
      <View style={{flex:1,flexDirection:'row',alignItems:'stretch',paddingHorizontal:10}}>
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
          const content=options.tabBarIcon?.({focused:false,color:theme.text,size:24});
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
        ? <Avatar user={state.me} size={26}/>
        : <CircleUserRound size={24} color={theme.text}/>}}/>
    </Tabs>
    {showFab?<View style={{position:'absolute',right:16,
        bottom:Math.max(insets.bottom,8)+6+58+12}}>
      <Pressable onPress={()=>safePush('/compor')} accessibilityLabel="Publicar" hitSlop={8}
        style={({pressed})=>({opacity:pressed?0.8:1,transform:[{scale:pressed?0.94:1}]})}>
        {/* FAB compor: circulo solido branco no Preto (preto no Branco),
            sem vidro — sempre legivel sobre o feed. */}
        <View style={{width:56,height:56,borderRadius:999,backgroundColor:theme.publish,
            alignItems:'center',justifyContent:'center',
            elevation:6,shadowColor:'#000',shadowOpacity:0.20,shadowRadius:8,shadowOffset:{width:0,height:4}}}>
          <Feather size={24} color={theme.publishText}/></View>
      </Pressable>
    </View>:null}
  </View>;
}
