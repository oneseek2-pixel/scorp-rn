import React, { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { ChevronRight, LogOut, Search } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Avatar } from '@/components/ui';
import { SETTINGS_META } from '@/components/SettingsSections';
import { logout } from '@/api/client';
import { useAppState } from '@/state/AppState';
import { radius, spacing, useTheme } from '@/theme';

/** Configurações como o site: cada opção abre a página dela. */
export default function Configuracoes(){
  const {theme}=useTheme(); const {state,setSignedIn}=useAppState();
  const [q,setQ]=useState('');
  const me=state.me;
  const shown=SETTINGS_META.filter(r=>!q||r.title.toLowerCase().includes(q.toLowerCase()));
  return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:theme.bg}}>
    <ScreenHeader title="Configurações" subtitle={me?`@${me.username}`:'@visitante'}/>
    <ScrollView contentContainerStyle={{paddingBottom:60}}>
      <View style={{paddingHorizontal:spacing.lg,paddingBottom:14}}>
        <View style={{flexDirection:'row',alignItems:'center',gap:8,backgroundColor:theme.input,borderRadius:radius.pill,paddingHorizontal:14}}>
          <Search size={17} color={theme.muted}/>
          <TextInput value={q} onChangeText={setQ} placeholder="Buscar configurações…" placeholderTextColor={theme.faint}
            style={{flex:1,color:theme.text,paddingVertical:10,fontSize:14.5}}/>
        </View>
      </View>
      <Pressable onPress={()=>router.push('/(tabs)/perfil' as any)}
        style={{flexDirection:'row',alignItems:'center',gap:12,paddingHorizontal:spacing.lg,paddingVertical:10}}>
        <Avatar user={me} size={40}/>
        <View style={{flex:1}}>
          <Text style={{color:theme.text,fontWeight:'700',fontSize:15}}>{me?.name??'Visitante Scørp'}</Text>
          <Text style={{color:theme.muted,fontSize:13}}>{me?`@${me.username}`:'@visitante'} · {me?.premium?'Premium':'Plano gratuito'}</Text>
        </View>
        <ChevronRight size={20} color={theme.muted}/>
      </Pressable>
      <Text style={{color:theme.muted,fontWeight:'700',fontSize:12,letterSpacing:0.8,paddingHorizontal:spacing.lg,paddingTop:18,paddingBottom:6}}>CONTA</Text>
      {shown.map(r=>(
        <Pressable key={r.key}
          onPress={()=>router.push((r.href??`/configuracao/${r.key}`) as any)}
          style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:16,paddingHorizontal:spacing.lg,paddingVertical:14,opacity:pressed?0.6:1})}>
          <r.Icon size={24} color={r.key==='premium'?theme.verifiedBlue:theme.text}/>
          <View style={{flex:1,gap:2}}>
            <Text style={{color:theme.text,fontWeight:'700',fontSize:15}}>{r.title}</Text>
            <Text style={{color:theme.muted,fontSize:13.5,lineHeight:18}}>
              {r.key==='premium'&&me?.premium?'Premium ativo nesta conta':r.sub}</Text>
          </View>
          <ChevronRight size={20} color={theme.muted}/>
        </Pressable>))}
      <View style={{paddingHorizontal:spacing.lg,paddingTop:22,gap:14}}>
        <Pressable onPress={async()=>{await logout();setSignedIn(false);router.replace('/login' as any);}}
          style={{flexDirection:'row',gap:12,alignItems:'center',paddingVertical:6}}>
          <LogOut size={20} color={theme.danger}/><Text style={{color:theme.danger,fontWeight:'700',fontSize:15}}>Sair da conta</Text></Pressable>
        <Text style={{color:theme.faint,fontSize:12}}>SCØRP 6.1.2 · app React Native (sem WebView)</Text>
      </View>
    </ScrollView>
  </SafeAreaView>;
}
