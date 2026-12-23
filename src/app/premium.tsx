import React, { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Building2, Clock, KeyRound, Landmark, User } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Logo, SealIcon } from '@/components/ui';
import { activatePremiumToken, joinPremiumWaitlist } from '@/api/client';
import { useAppState } from '@/state/AppState';
import { radius, spacing, useTheme } from '@/theme';

/**
 * Premium minimalista, sem hero grande e sem contorno azul: fila gratuita
 * ou código único de 30 dias. Não se compra. Demonstração dos selos nas
 * cores certas: azul pessoal, dourado oficial/empresa, cinza governo/
 * organização.
 */
const SEALS=[
  {color:'#1D9BF0',Icon:User,title:'Azul · pessoal',
   body:'Conta pessoal verificada. É o selo que o Premium ativa na sua conta por 30 dias.'},
  {color:'#E2B719',Icon:Building2,title:'Dourado · oficial e empresas',
   body:'Contas oficiais da Scørp e organizações no Empresarial Premium.'},
  {color:'#829AAB',Icon:Landmark,title:'Cinza · governo e organizações',
   body:'Órgãos de governo e organizações oficiais reconhecidas.'},
];

export default function Premium(){
  const {theme}=useTheme(); const {state,refresh,signedIn}=useAppState();
  const [token,setTokenValue]=useState('');
  const [busy,setBusy]=useState(false); const [msg,setMsg]=useState<string|null>(null); const [ok,setOk]=useState(false);
  const run=async(fn:()=>Promise<string>)=>{
    setBusy(true); setMsg(null);
    try{ setMsg(await fn()); setOk(true); }
    catch(e:any){ setOk(false); setMsg(e?.message??'Não foi possível agora. Tente de novo em instantes.'); }
    finally{ setBusy(false); }
  };
  const joinQueue=()=>run(async()=>{
    if(!signedIn) throw new Error('Entre na sua conta para entrar na fila.');
    const r:any=await joinPremiumWaitlist();
    return r?.position?`Você entrou na fila de liberação gratuita (posição ${r.position}).`:'Você entrou na fila de liberação gratuita.';
  });
  const redeem=()=>{ if(!token.trim()){ setOk(false); return setMsg('Digite seu código para resgatar.'); }
    run(async()=>{ if(!signedIn) throw new Error('Entre na sua conta para resgatar o código.');
      const r:any=await activatePremiumToken(token.trim()); await refresh();
      return r?.codeStatus==='already_redeemed'?'Esse código já estava ativo nesta conta.':'Premium ativado por 30 dias nesta conta.'; }); };

  const card={backgroundColor:theme.surface,borderRadius:20,padding:spacing.lg,gap:12} as const;
  const primary=(label:string,onPress:()=>void)=>(
    <Pressable onPress={onPress} disabled={busy} accessibilityRole="button" accessibilityLabel={label}
      style={({pressed})=>({backgroundColor:theme.publish,borderRadius:radius.pill,height:50,
        alignItems:'center',justifyContent:'center',opacity:pressed||busy?0.7:1})}>
      {busy?<ActivityIndicator color={theme.publishText}/>
        :<Text style={{color:theme.publishText,fontWeight:'600',fontSize:15}}>{label}</Text>}
    </Pressable>);

  return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:theme.bg}}>
    <ScreenHeader title="Premium" subtitle="30 dias grátis por fila ou código único"/>
    <ScrollView contentContainerStyle={{padding:spacing.lg,gap:16,paddingBottom:48,maxWidth:460,width:'100%',alignSelf:'center'}}
      keyboardShouldPersistTaps="handled">
      <View style={{gap:8,paddingTop:4}}>
        <Logo size={34}/>
        <Text style={{color:theme.text,fontWeight:'600',fontSize:22}}>Scørp Premium</Text>
        <Text style={{color:theme.muted,lineHeight:21}}>
          Premium não se compra: entra pela fila de liberação gratuita ou com um código
          de uso único, e ativa o selo azul por 30 dias.</Text>
        {state.me?.premium
          ?<Text style={{color:theme.text,lineHeight:20}}>
            Premium ativo nesta conta{state.me.premiumExpiresAt
              ?` até ${new Date(state.me.premiumExpiresAt).toLocaleDateString('pt-BR')}`:''}.</Text>
          :null}
      </View>

      <View style={card}>
        <Text style={{color:theme.text,fontWeight:'600',fontSize:16}}>Os selos da Scørp</Text>
        {SEALS.map(s=>(
          <View key={s.title} style={{flexDirection:'row',gap:12,alignItems:'flex-start'}}>
            <View style={{paddingTop:2}}><SealIcon color={s.color} size={22}/></View>
            <View style={{flex:1,gap:2}}>
              <Text style={{color:theme.text,fontWeight:'500',fontSize:15}}>{s.title}</Text>
              <Text style={{color:theme.muted,fontSize:13.5,lineHeight:19}}>{s.body}</Text>
            </View>
            <s.Icon size={20} strokeWidth={1.7} color={theme.faint}/>
          </View>))}
        <Text style={{color:theme.muted,fontSize:13.5,lineHeight:19}}>
          Separado deles, o selo roxo simples marca contas de humano real.</Text>
      </View>

      <View style={card}>
        <View style={{flexDirection:'row',gap:8,alignItems:'center'}}>
          <Clock size={18} strokeWidth={1.8} color={theme.text}/>
          <Text style={{color:theme.text,fontWeight:'600',fontSize:16}}>Fila de liberação gratuita</Text>
        </View>
        <Text style={{color:theme.muted,lineHeight:20}}>
          Garanta sua vaga para receber 30 dias de Premium gratuitamente, com o selo azul.</Text>
        {primary('Entrar na fila',joinQueue)}
      </View>

      <View style={card}>
        <View style={{flexDirection:'row',gap:8,alignItems:'center'}}>
          <KeyRound size={18} strokeWidth={1.8} color={theme.text}/>
          <Text style={{color:theme.text,fontWeight:'600',fontSize:16}}>Tenho um código</Text>
        </View>
        <Text style={{color:theme.muted,lineHeight:20}}>
          Cada código ativa 30 dias de Premium uma única vez — usou, acabou.</Text>
        <TextInput value={token} onChangeText={setTokenValue} placeholder="Digite seu código"
          placeholderTextColor={theme.faint} autoCapitalize="characters" autoCorrect={false}
          style={{backgroundColor:theme.input,color:theme.text,borderRadius:radius.pill,
            paddingHorizontal:16,height:50,fontSize:14.5}}/>
        {primary('Resgatar código',redeem)}
      </View>

      <Pressable onPress={()=>router.push('/empresas' as any)} accessibilityRole="button"
        style={({pressed})=>({backgroundColor:theme.button,borderRadius:radius.pill,height:50,
          alignItems:'center',justifyContent:'center',opacity:pressed?0.7:1})}>
        <Text style={{color:theme.buttonText,fontWeight:'500',fontSize:15}}>
          É uma empresa? Conheça o Empresarial Premium</Text>
      </Pressable>

      {msg?<Text style={{color:ok?theme.text:theme.danger,lineHeight:20,textAlign:'center'}}>{msg}</Text>:null}
    </ScrollView>
  </SafeAreaView>;
}
