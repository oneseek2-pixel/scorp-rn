import React from 'react';
import { Pressable, View, useWindowDimensions } from 'react-native';
import { Tabs, router, usePathname } from 'expo-router';
import { CircleUserRound, Home, Mail, Plus, Search } from 'lucide-react-native';
import Svg, { Circle, Line } from 'react-native-svg';
import { BlurView } from 'expo-blur';
import Animated, { interpolate, useAnimatedStyle } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme';
import { useAppState } from '@/state/AppState';
import { chromeHidden, resetChrome } from '@/state/scrollChrome';
import { Avatar, GlassSurface } from '@/components/ui';

/**
 * Desenho do Oscix (IA oficial da Scorp): círculo com corte diagonal e
 * dois pontinhos, sem fundo, na cor do tema — mesmo tamanho/traço dos
 * ícones Lucide da barra; ativo engrossa, nunca preenche o círculo.
 */
function OscixMark({size=27,color,strokeWidth=1.9}:{size?:number;color:string;strokeWidth?:number}){
  return <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityLabel="Oscix">
    <Circle cx={12} cy={12} r={8.6} fill="none" stroke={color} strokeWidth={strokeWidth}/>
    <Line x1={7.6} y1={16.4} x2={16.4} y2={7.6} stroke={color} strokeWidth={strokeWidth} strokeLinecap="round"/>
    <Circle cx={8.3} cy={8.3} r={1.15} fill={color}/>
    <Circle cx={15.7} cy={15.7} r={1.15} fill={color}/>
  </Svg>;
}

/**
 * Barra inferior como o site: home, explorar, Oscix (centro), mensagens,
 * perfil. Publicar preto flutuante (some só no Oscix, para não cobrir a
 * caixa de perguntar). Rolando os posts para baixo a barra some (volta ao
 * rolar para cima). Com Liquid Glass (opt-in, desativado por padrão) ela é
 * arredondada flutuante de vidro e, ao rolar, encolhe até ficar só o botão
 * home, com o botão de postar descendo junto.
 */
export default function TabsLayout(){
  const {theme,liquidGlass}=useTheme(); const insets=useSafeAreaInsets(); const {state,signedIn}=useAppState();
  const pathname=usePathname(); const onOscix=pathname==='/oscix';
  const oscixBg=theme.dark?'#020203':'#FFFFFF';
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
          shadowOffset:{width:0,height:8},elevation:8}
          :{width:winW,backgroundColor:onOscix?oscixBg:theme.bg,borderTopColor:theme.border,borderTopWidth:onOscix?0:0.5})},barAnim]}>
      {liquidGlass?<BlurView intensity={theme.dark?46:58} tint={theme.dark?'dark':'light'}
        style={{position:'absolute',top:0,left:0,right:0,bottom:0,borderRadius:999,overflow:'hidden',
          borderWidth:1,borderColor:theme.dark?'rgba(255,255,255,0.28)':'rgba(255,255,255,0.65)',
          backgroundColor:theme.dark?'rgba(255,255,255,0.10)':'rgba(255,255,255,0.35)'}}/>:null}
      <View style={{flex:1,flexDirection:'row',alignItems:'center'}}>
        {nav.routes.map((route:any,index:number)=>{
          const focused=nav.index===index;
          const options=descriptors[route.key].options;
          const onPress=()=>{
            resetChrome();
            const event=navigation.emit({type:'tabPress',target:route.key,canPreventDefault:true});
            if(!focused&&!event.defaultPrevented) navigation.navigate(route.name);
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
  return <View style={{flex:1,backgroundColor:onOscix?oscixBg:theme.bg}}>
    <Tabs tabBar={tabBar} screenOptions={{headerShown:false,tabBarShowLabel:false,
      tabBarActiveTintColor:theme.text,tabBarInactiveTintColor:theme.muted}}>
      <Tabs.Screen name="index" options={{title:'Página Inicial',tabBarIcon:icon(Home)}}/>
      <Tabs.Screen name="buscar" options={{title:'Explorar',tabBarIcon:icon(Search)}}/>
      <Tabs.Screen name="oscix" options={{title:'Oscix',tabBarIcon:({focused})=>(
        <OscixMark size={27} color={focused?theme.text:theme.muted} strokeWidth={focused?2.5:1.9}/>)}}/>
      <Tabs.Screen name="mensagens" options={{title:'Mensagens',tabBarIcon:icon(Mail)}}/>
      <Tabs.Screen name="perfil" options={{title:'Perfil',tabBarIcon:({focused})=>state.me
        ? <View style={{borderWidth:focused?2:0,borderColor:theme.text,borderRadius:16}}><Avatar user={state.me} size={28}/></View>
        : <CircleUserRound size={27} color={focused?theme.text:theme.muted}/>}}/>
    </Tabs>
    {signedIn&&!onOscix?<Animated.View style={[{position:'absolute',right:16,
        bottom:(liquidGlass?92:80)+insets.bottom},fabAnim]}>
      <Pressable onPress={()=>router.push('/compor' as any)} accessibilityLabel="Publicar"
        style={({pressed})=>({opacity:pressed?0.8:1})}>
        {liquidGlass
          ?<GlassSurface style={{width:56,height:56,alignItems:'center',justifyContent:'center'}}>
            <Plus size={27} color={theme.text}/></GlassSurface>
          :<View style={{width:56,height:56,borderRadius:24,backgroundColor:theme.publish,borderWidth:1,
              borderColor:theme.border,alignItems:'center',justifyContent:'center',
              elevation:6,shadowColor:'#000',shadowOpacity:0.20,shadowRadius:8,shadowOffset:{width:0,height:4}}}>
            <Plus size={27} color={theme.publishText}/></View>}
      </Pressable>
    </Animated.View>:null}
  </View>;
}
