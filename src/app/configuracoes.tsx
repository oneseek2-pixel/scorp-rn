import React, { useState } from 'react';
import { Pressable, ScrollView, Switch, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { BadgeCheck, ChevronRight, EyeOff, Hand, Lock, LogOut, Palette, Search, ShieldCheck, UserRound, Users } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Avatar } from '@/components/ui';
import { setToken } from '@/api/client';
import { useAppState } from '@/state/AppState';
import { radius, spacing, useTheme, type ThemeName } from '@/theme';

const THEME_LABELS:{key:ThemeName;label:string}[]=[{key:'preto',label:'Preto'},{key:'cinza',label:'Cinza'},{key:'branco',label:'Branco'}];
/** Configuracoes como o site: busca pill, linha da conta, secao CONTA com linhas icone/titulo/subtitulo/chevron.
 *  Tema e gestos (Exibicao e acessibilidade) funcionais abaixo das linhas. */
export default function Configuracoes(){
  const {theme,themeName,setThemeName,swipeGestures,setSwipeGestures,hideFeedMetrics,setHideFeedMetrics}=useTheme();
  const {state,setSignedIn}=useAppState(); const [notice,setNotice]=useState<string|null>(null); const [q,setQ]=useState('');
  const me=state.me;
  const soon=(label:string)=>setNotice(`${label} abre quando a API voltar — nada foi alterado.`);
  const rows:{icon:React.ReactNode;title:string;sub:string;onPress:()=>void}[]=[
    {icon:<UserRound size={24} color={theme.text}/>,title:'Sua conta',sub:'Dados, @ exclusivo, senha e sair',onPress:()=>soon('Sua conta')},
    {icon:<BadgeCheck size={24} color={theme.verifiedBlue}/>,title:'Verificação e planos',sub:'Assinatura Premium e selos oficiais',onPress:()=>router.push('/premium' as any)},
    {icon:<Users size={24} color={theme.text}/>,title:'Afiliados e conta secundária',sub:'Gerencie perfis afiliados e ícones ao lado do nome',onPress:()=>soon('Afiliados e conta secundária')},
    {icon:<ShieldCheck size={24} color={theme.text}/>,title:'Segurança e criptografia',sub:'Criptografia, 2FA e sessões ativas',onPress:()=>soon('Segurança e criptografia')},
    {icon:<Lock size={24} color={theme.text}/>,title:'Privacidade',sub:'Conta privada, DMs e bloqueios',onPress:()=>soon('Privacidade')},
  ];
  const shown=rows.filter(r=>!q||r.title.toLowerCase().includes(q.toLowerCase()));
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
          <Text style={{color:theme.muted,fontSize:13}}>{me?`@${me.username}`:'@visitante'} · Plano gratuito</Text>
        </View>
        <ChevronRight size={20} color={theme.muted}/>
      </Pressable>
      <Text style={{color:theme.muted,fontWeight:'700',fontSize:12,letterSpacing:0.8,paddingHorizontal:spacing.lg,paddingTop:18,paddingBottom:6}}>CONTA</Text>
      {shown.map(r=>(
        <Pressable key={r.title} onPress={r.onPress}
          style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:16,paddingHorizontal:spacing.lg,paddingVertical:14,opacity:pressed?0.6:1})}>
          {r.icon}
          <View style={{flex:1,gap:2}}>
            <Text style={{color:theme.text,fontWeight:'700',fontSize:15}}>{r.title}</Text>
            <Text style={{color:theme.muted,fontSize:13.5,lineHeight:18}}>{r.sub}</Text>
          </View>
          <ChevronRight size={20} color={theme.muted}/>
        </Pressable>))}
      <Text style={{color:theme.muted,fontWeight:'700',fontSize:12,letterSpacing:0.8,paddingHorizontal:spacing.lg,paddingTop:22,paddingBottom:6}}>EXIBIÇÃO E ACESSIBILIDADE</Text>
      <View style={{paddingHorizontal:spacing.lg,gap:18,paddingTop:8}}>
        <View style={{gap:10}}>
          <View style={{flexDirection:'row',gap:10,alignItems:'center'}}><Palette size={20} color={theme.text}/>
            <Text style={{color:theme.text,fontWeight:'700',fontSize:15}}>Tema</Text></View>
          <View style={{flexDirection:'row',gap:8}}>{THEME_LABELS.map(t=>(
            <Pressable key={t.key} onPress={()=>setThemeName(t.key)}
              style={{backgroundColor:themeName===t.key?theme.publish:theme.button,borderRadius:radius.pill,height:38,paddingHorizontal:18,justifyContent:'center'}}>
              <Text style={{color:themeName===t.key?theme.publishText:theme.buttonText,fontWeight:'700'}}>{t.label}</Text></Pressable>))}</View>
        </View>
        <View style={{flexDirection:'row',alignItems:'center',gap:12}}>
          <Hand size={20} color={theme.text}/>
          <View style={{flex:1,gap:2}}>
            <Text style={{color:theme.text,fontWeight:'700',fontSize:15}}>Gestos nos posts</Text>
            <Text style={{color:theme.muted,fontSize:13.5,lineHeight:18}}>Deslizar um post para curtir (direita) ou repostar (esquerda). Só no app.</Text>
          </View>
          <Switch value={swipeGestures} onValueChange={setSwipeGestures}
            trackColor={{false:theme.button,true:theme.text}} thumbColor={swipeGestures?theme.bg:'#fff'}/>
        </View>
        <View style={{flexDirection:'row',alignItems:'center',gap:12}}>
          <EyeOff size={20} color={theme.text}/>
          <View style={{flex:1,gap:2}}>
            <Text style={{color:theme.text,fontWeight:'700',fontSize:15}}>Remover métricas do feed</Text>
            <Text style={{color:theme.muted,fontSize:13.5,lineHeight:18}}>Esconde curtir, repostar, comentar e os contadores embaixo dos posts do feed. Ao abrir um post, tudo continua lá.</Text>
          </View>
          <Switch value={hideFeedMetrics} onValueChange={setHideFeedMetrics}
            trackColor={{false:theme.button,true:theme.text}} thumbColor={hideFeedMetrics?theme.bg:'#fff'}/>
        </View>
        <Pressable onPress={async()=>{await setToken(null);setSignedIn(false);router.replace('/login' as any);}}
          style={{flexDirection:'row',gap:12,alignItems:'center',paddingVertical:6}}>
          <LogOut size={20} color={theme.danger}/><Text style={{color:theme.danger,fontWeight:'700',fontSize:15}}>Sair da conta</Text></Pressable>
        {notice?<Pressable onPress={()=>setNotice(null)}><Text style={{color:theme.muted,lineHeight:19}}>{notice}</Text></Pressable>:null}
        <Text style={{color:theme.faint,fontSize:12}}>SCØRP 6.0.2 · app React Native (sem WebView)</Text>
      </View>
    </ScrollView>
  </SafeAreaView>;
}
