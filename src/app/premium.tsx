import React, { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Clock, KeyRound, Sparkles } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Logo } from '@/components/ui';
import { activatePremiumToken, joinPremiumWaitlist } from '@/api/client';
import { useAppState } from '@/state/AppState';
import { radius, spacing, useTheme } from '@/theme';

/** Premium como o site: hero logo em anel, fila gratuita + token unico 30 dias. Nao se compra. */
export default function Premium(){
  const {theme}=useTheme(); const {state,refresh,signedIn}=useAppState(); const [token,setTokenValue]=useState('');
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
  const redeem=()=>{ if(!token.trim()){ setOk(false); return setMsg('Digite seu token para resgatar.'); }
    run(async()=>{ if(!signedIn) throw new Error('Entre na sua conta para resgatar o código.');
      const r:any=await activatePremiumToken(token.trim()); await refresh();
      return r?.codeStatus==='already_redeemed'?'Esse código já estava ativo nesta conta.':'Premium ativado por 30 dias nesta conta.'; }); };
  const card={backgroundColor:theme.surface,borderRadius:20,padding:spacing.lg,gap:10} as const;
  const primary=(label:string,onPress:()=>void)=>(
    <Pressable onPress={onPress} disabled={busy}
      style={({pressed})=>({backgroundColor:theme.publish,borderRadius:radius.pill,height:50,alignItems:'center',justifyContent:'center',opacity:pressed||busy?0.7:1})}>
      {busy?<ActivityIndicator color={theme.publishText}/>:<Text style={{color:theme.publishText,fontWeight:'700',fontSize:15}}>{label}</Text>}
    </Pressable>);
  return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:theme.bg}}>
    <ScreenHeader title="Scorp Premium" subtitle="30 dias grátis por fila ou código único"/>
    <ScrollView contentContainerStyle={{padding:spacing.lg,gap:16,paddingBottom:48,maxWidth:460,width:'100%',alignSelf:'center'}}>
      <View style={{alignItems:'center',gap:14,paddingTop:8}}>
        <View style={{width:84,height:84,borderRadius:42,borderWidth:1.5,borderColor:theme.tabIndicator,backgroundColor:theme.surface,alignItems:'center',justifyContent:'center'}}>
          <Logo size={48}/>
        </View>
        <View style={{flexDirection:'row',gap:6,alignItems:'center',borderWidth:1,borderColor:theme.border,borderRadius:radius.pill,paddingVertical:6,paddingHorizontal:12}}>
          <Sparkles size={13} color={theme.muted}/>
          <Text style={{color:theme.muted,fontWeight:'700',fontSize:11,letterSpacing:0.6}}>30 DIAS GRÁTIS · CÓDIGO ÚNICO</Text>
        </View>
        <Text style={{color:theme.text,fontWeight:'800',fontSize:30}}>Scorp Premium</Text>
        <Text style={{color:theme.muted,lineHeight:21,textAlign:'center',paddingHorizontal:12}}>
          Entre na fila de liberação gratuita ou ative 30 dias na hora com um código de uso único (usou, acabou).</Text>
      </View>
      <View style={card}>
        <View style={{flexDirection:'row',gap:8,alignItems:'center'}}>
          <Clock size={18} color={theme.text}/>
          <Text style={{color:theme.text,fontWeight:'800',fontSize:16}}>Fila de liberação gratuita</Text>
        </View>
        <Text style={{color:theme.muted,lineHeight:20}}>Garanta sua vaga para receber 30 dias de Premium gratuitamente.</Text>
        {primary('Entrar na fila',joinQueue)}
      </View>
      <View style={card}>
        <View style={{flexDirection:'row',gap:8,alignItems:'center'}}>
          <KeyRound size={18} color={theme.text}/>
          <Text style={{color:theme.text,fontWeight:'800',fontSize:16}}>Tenho um token de código</Text>
        </View>
        <View style={{alignSelf:'flex-start',backgroundColor:theme.surfaceMuted,borderRadius:radius.pill,paddingVertical:4,paddingHorizontal:10}}>
          <Text style={{color:theme.muted,fontWeight:'700',fontSize:12}}>Uso único · 30 dias</Text>
        </View>
        <Text style={{color:theme.muted,lineHeight:20}}>Cada código ativa 30 dias de Premium uma única vez — após o uso, fica encerrado.</Text>
        <TextInput value={token} onChangeText={setTokenValue} placeholder="Digite seu token (ex: SCORP-VIP-2026)" placeholderTextColor={theme.faint}
          autoCapitalize="characters" autoCorrect={false}
          style={{backgroundColor:theme.input,color:theme.text,borderRadius:radius.pill,paddingHorizontal:18,height:50,fontSize:14.5}}/>
        {primary('Resgatar código',redeem)}
      </View>
      {state.me?.premium?<Text style={{color:theme.text,fontWeight:'700',textAlign:'center'}}>
        Premium ativo nesta conta{state.me.premiumExpiresAt?` até ${new Date(state.me.premiumExpiresAt).toLocaleDateString('pt-BR')}`:''}.</Text>:null}
      {msg?<Text style={{color:ok?theme.text:theme.danger,lineHeight:20,textAlign:'center'}}>{msg}</Text>:null}
    </ScrollView>
  </SafeAreaView>;
}
