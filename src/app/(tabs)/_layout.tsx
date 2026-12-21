import React from 'react';
import { Pressable, View } from 'react-native';
import { Tabs, router } from 'expo-router';
import { CircleUserRound, Home, Mail, Plus, Search } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme';
import { useAppState } from '@/state/AppState';
import { Avatar } from '@/components/ui';

/** Barra inferior como o site/APK original: home, busca, mensagens, perfil. Publicar preto flutuante. */
export default function TabsLayout(){
  const {theme}=useTheme(); const insets=useSafeAreaInsets(); const {state,signedIn}=useAppState();
  const icon=(Icon:any)=>({focused}:{focused:boolean;color?:unknown;size?:number})=>(
    <Icon size={27} color={focused?theme.text:theme.muted} strokeWidth={focused?2.4:1.9} fill={focused?theme.text:'transparent'}/>);
  return <View style={{flex:1,backgroundColor:theme.bg}}>
    <Tabs screenOptions={{headerShown:false,tabBarShowLabel:false,
      tabBarStyle:{backgroundColor:theme.bg,borderTopColor:theme.border,borderTopWidth:0.5,height:64+insets.bottom,paddingBottom:insets.bottom,paddingTop:8},
      tabBarActiveTintColor:theme.text,tabBarInactiveTintColor:theme.muted}}>
      <Tabs.Screen name="index" options={{tabBarIcon:icon(Home)}}/>
      <Tabs.Screen name="buscar" options={{tabBarIcon:icon(Search)}}/>
      <Tabs.Screen name="mensagens" options={{tabBarIcon:icon(Mail)}}/>
      <Tabs.Screen name="perfil" options={{tabBarIcon:({focused})=>state.me
        ? <View style={{borderWidth:focused?2:0,borderColor:theme.text,borderRadius:16}}><Avatar user={state.me} size={28}/></View>
        : <CircleUserRound size={27} color={focused?theme.text:theme.muted}/>}}/>
    </Tabs>
    {signedIn?<Pressable onPress={()=>router.push('/compor' as any)} accessibilityLabel="Publicar"
      style={({pressed})=>({position:'absolute',right:16,bottom:80+insets.bottom,width:56,height:56,borderRadius:28,
        backgroundColor:theme.publish,borderWidth:1,borderColor:theme.border,alignItems:'center',justifyContent:'center',
        opacity:pressed?0.8:1,elevation:6,shadowColor:'#000',shadowOpacity:0.35,shadowRadius:10,shadowOffset:{width:0,height:4}})}>
      <Plus size={27} color={theme.publishText}/>
    </Pressable>:null}
  </View>;
}
