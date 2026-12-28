import React from 'react';
import { Platform, Pressable, View, useWindowDimensions } from 'react-native';
import { Tabs } from 'expo-router';
import { CircleUserRound, Home, Mail, Plus, Search, Users } from 'lucide-react-native';
import { BlurView } from 'expo-blur';
import Animated, { interpolate, useAnimatedStyle } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme';
import { useAppState } from '@/state/AppState';
import { chromeHidden, resetChrome } from '@/state/scrollChrome';
import { safePush } from '@/state/nav';
import { Avatar, GlassSurface } from '@/components/ui';

/**
 * Barra inferior como o site: home, explorar, Amigos (centro), mensagens,
 * perfil. Oscix fora da barra (menu/@oscix). Publicar flutuante branco
 * (preto no Branco). Rolando os posts para baixo a barra some (volta ao
 * rolar para cima). Com Liquid Glass (opt-in, desativado por padrão) ela é
 * arredondada flutuante de vidro e, ao rolar, encolhe até ficar só o botão
 * home, com o botão de postar descendo junto.
 */
export default function TabsLayout(){
  const {theme,liquidGlass}=useTheme(); const insets=useSafeAreaInsets(); const {state,signedIn}=useAppState();
  const {width:winW}=useWindowDimensions();
  // ativo = traço mais forte e cor cheia, sem preencher o desenho (preenchido borra o ícone)
  const icon=(Icon:any)=>function TabIcon({focused}:{focused:boolean;color?:unknown;size?:number}){
    return <Icon size={27} color={focused?theme.text:theme.muted} strokeWidth={focused?2.5:1.9}/>;
  };
  const barAnim=useAnimatedStyle(()=>{
    const h=chromeHidden.value;
    return liquidGlass
      ? { width:interpolate(h,[0,1],[winW-32,64]) }
      : { transform:[{translateY:h*(72+insets.bottom)}],opacity:1-h*0.4 };
  });
  const othersAnim=useAnimatedStyle(()=>({
    opacity:liquidGlass?1-chromeHidden.value:1,
    transform:[{scale:liquidGlass?1-chromeHidden.value*0.5:1}],
  }));
  const fabAnim=useAnimatedStyle(()=>({
    transform:[{translateY:liquidGlass?chromeHidden.value*76:0}],
  }));
  const tabBar=({state:nav,descriptors,navigation}:any)=>(
    <Animated.View style={[{position:'absolute',left:liquidGlass?16:0,
        bottom:liquidGlass?insets.bottom+12:0,
        height:liquidGlass?64:64+insets.bottom,
        paddingBottom:liquidGlass?0:insets.bottom,
        borderRadius:liquidGlass?999:0,overflow:'hidden',
        ...(liquidGlass?{shadowColor:'#000',shadowOpacity:0.18,shadowRadius:12,
          shadowOffset:{width:0,height:8}}
: {width:winW,backgroundColor:theme.bg})},barAnim]}>
      {liquidGlass?(Platform.OS==='ios'
        ?<BlurView intensity={theme.dark?46:58} tint={theme.dark?'dark':'light'}
          style={{position:'absolute',top:0,left:0,right:0,bottom:0,borderRadius:999,overflow:'hidden',
            backgroundColor:theme.dark?'rgba(255,255,255,0.10)':'rgba(255,255,255,0.35)'}}/>
        // Android sem BlurView nativo (derrubava o app): vidro translúcido leve, sem contorno
        :<View style={{position:'absolute',top:0,left:0,right:0,bottom:0,borderRadius:999,overflow:'hidden',
            backgroundColor:theme.dark?'rgba(255,255,255,0.12)':'rgba(255,255,255,0.45)'}}/>):null}
      <View style={{flex:1,flexDirection:'row',alignItems:'center'}}>
        {nav.routes.map((route:any,index:number)=>{
          const focused=nav.index===index;
          const options=descriptors[route.key]?.options??{};
          const onPress=()=>{
            // erro em handler fecha o app em release: toque na aba nunca lança
            try{
              resetChrome();
              const event=navigation.emit({type:'tabPress',target:route.key,canPreventDefault:true});
              if(!focused&&!event.defaultPrevented) navigation.navigate(route.name);
            }catch{}
          };
          const content=options.tabBarIcon?.({focused,color:focused?theme.text:theme.muted,size:27});
          const cell=<Pressable key={route.key} onPress={onPress} accessibilityLabel={options.title??route.name}
            style={{flex:liquidGlass&&index===0?undefined:1,width:liquidGlass&&index===0?64:undefined,
              alignItems:'center',justifyContent:'center',height:'100%'}}>
            {content}</Pressable>;
          return index===0?cell
            :<Animated.View key={route.key} style={[{flex:1,height:'100%'},othersAnim]}
                pointerEvents={liquidGlass?'auto':'auto'}>{cell}</Animated.View>;
        })}
      </View>
    </Animated.View>
  );
  return <View style={{flex:1,backgroundColor:theme.bg}}>
    <Tabs tabBar={tabBar} screenOptions={{headerShown:false,tabBarShowLabel:false,freezeOnBlur:true,
      tabBarActiveTintColor:theme.text,tabBarInactiveTintColor:theme.muted}}>
      <Tabs.Screen name="index" options={{title:'Página Inicial',tabBarIcon:icon(Home)}}/>
      <Tabs.Screen name="buscar" options={{title:'Explorar',tabBarIcon:icon(Search)}}/>
      <Tabs.Screen name="amigos" options={{title:'Amigos',tabBarIcon:icon(Users)}}/>
      <Tabs.Screen name="mensagens" options={{title:'Mensagens',tabBarIcon:icon(Mail)}}/>
      <Tabs.Screen name="perfil" options={{title:'Perfil',      tabBarIcon:({focused})=>state.me
        ? <View style={{opacity:focused?1:0.72}}><Avatar user={state.me} size={28}/></View>
        : <CircleUserRound size={27} color={focused?theme.text:theme.muted}/>}}/>
    </Tabs>
    {signedIn?<Animated.View style={[{position:'absolute',right:16,
        bottom:(liquidGlass?92:80)+insets.bottom},fabAnim]}>
      <Pressable onPress={()=>safePush('/compor')} accessibilityLabel="Publicar"
        style={({pressed})=>({opacity:pressed?0.8:1})}>
        {liquidGlass
          ?<GlassSurface style={{width:56,height:56,alignItems:'center',justifyContent:'center'}}>
            <Plus size={27} color={theme.text}/></GlassSurface>
          :<View style={{width:56,height:56,borderRadius:24,backgroundColor:theme.publish,
              alignItems:'center',justifyContent:'center',
              elevation:6,shadowColor:'#000',shadowOpacity:0.20,shadowRadius:8,shadowOffset:{width:0,height:4}}}>
            <Plus size={27} color={theme.publishText}/></View>}
      </Pressable>
    </Animated.View>:null}
  </View>;
}
