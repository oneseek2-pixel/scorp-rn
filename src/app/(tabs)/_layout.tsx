import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { Tabs } from 'expo-router';
import { CircleUserRound, Home, Mail, Plus, Search, Users } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme';
import { useAppState } from '@/state/AppState';
import { resetChrome } from '@/state/scrollChrome';
import { safePush } from '@/state/nav';
import { Avatar, GlassSurface } from '@/components/ui';

const LABELS:Record<string,string>={index:'Início',buscar:'Explorar',amigos:'Amigos',mensagens:'Mensagens',perfil:'Perfil'};

/**
 * Barra inferior robusta (ordem 28/12 16:29): SEMPRE visível e clicável —
 * não some nem encolhe ao rolar (era isso que comia o toque: barra
 * deslocada/invisível interceptando e aba fora da tela). Alvo de toque
 * cheio por aba, rótulo embaixo, pílula suave na ativa, feedback ao
 * apertar. Liquid Glass só muda a superfície (vidro legível, opaco o
 * bastante), nunca a geometria nem o toque. Amigos no centro, Oscix fora.
 */
export default function TabsLayout(){
  const {theme,liquidGlass}=useTheme(); const insets=useSafeAreaInsets(); const {state,signedIn}=useAppState();
  const icon=(Icon:any)=>function TabIcon({focused}:{focused:boolean}){
    return <Icon size={26} color={focused?theme.text:theme.muted} strokeWidth={focused?2.5:1.9}/>;
  };
  const tabBar=({state:nav,descriptors,navigation}:any)=>(
    <View style={{position:'absolute',left:liquidGlass?12:0,right:liquidGlass?12:0,
        bottom:liquidGlass?insets.bottom+10:0,
        height:liquidGlass?68:64+insets.bottom,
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
            try{
              resetChrome();
              const event=navigation.emit({type:'tabPress',target:route.key,canPreventDefault:true});
              if(!focused&&!event.defaultPrevented) navigation.navigate(route.name);
            }catch{}
          };
          const content=options.tabBarIcon?.({focused,color:focused?theme.text:theme.muted,size:26});
          return <Pressable key={route.key} onPress={onPress}
            accessibilityRole="tab" accessibilityState={{selected:focused}}
            accessibilityLabel={options.title??label} hitSlop={4}
            style={({pressed})=>({flex:1,alignItems:'center',justifyContent:'center',gap:3,
              marginVertical:6,borderRadius:20,
              backgroundColor:focused?theme.surfaceMuted:'transparent',
              opacity:pressed?0.65:1,transform:[{scale:pressed?0.94:1}]})}>
            {content}
            <Text numberOfLines={1} style={{color:focused?theme.text:theme.muted,
              fontSize:10.5,fontWeight:focused?'800':'600'}}>{label}</Text>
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
      <Tabs.Screen name="perfil" options={{title:'Perfil',tabBarIcon:({focused})=>state.me
        ? <View style={{opacity:focused?1:0.72}}><Avatar user={state.me} size={27}/></View>
        : <CircleUserRound size={26} color={focused?theme.text:theme.muted}/>}}/>
    </Tabs>
    {signedIn?<View style={{position:'absolute',right:16,
        bottom:(liquidGlass?92:80)+insets.bottom}}>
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
