import React, { useEffect, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { login, register } from '@/api/client';
import { useAppState } from '@/state/AppState';
import { radius, spacing, useTheme } from '@/theme';
import { Logo } from './ui';

/** Entrada igual ao pedido: só logo grande minimalista, sem Google/Apple, sem nome sob a logo. */
export function AuthForm({mode}:{mode:'login'|'cadastro'}){
  const {theme}=useTheme(); const {refresh,setSignedIn}=useAppState();
  const [name,setName]=useState(''); const [username,setUsername]=useState('');
  const [identifier,setIdentifier]=useState(''); const [password,setPassword]=useState('');
  const [busy,setBusy]=useState(false); const [error,setError]=useState<string|null>(null);
  const o=useSharedValue(0); const y=useSharedValue(14);
  useEffect(()=>{o.value=withTiming(1,{duration:520});y.value=withTiming(0,{duration:520});},[o,y]);
  const anim=useAnimatedStyle(()=>({opacity:o.value,transform:[{translateY:y.value}]}));
  const submit=async()=>{
    setError(null);
    if(mode==='login'&&(!identifier.trim()||!password)) return setError('Preencha usuário/e-mail e senha.');
    if(mode==='cadastro'&&(!name.trim()||!username.trim()||!identifier.trim()||!password)) return setError('Preencha todos os campos.');
    setBusy(true);
    try{
      if(mode==='login') await login(identifier.trim(),password);
      else await register(name.trim(),username.trim().replace(/^@/,''),identifier.trim(),password);
      setSignedIn(true); await refresh(); router.replace('/(tabs)' as any);
    }catch(e:any){ setError(e?.message??'Não foi possível entrar agora.'); }
    finally{ setBusy(false); }
  };
  const field=(props:React.ComponentProps<typeof TextInput>)=>(
    <TextInput {...props} placeholderTextColor={theme.faint}
      style={{backgroundColor:theme.input,color:theme.text,borderRadius:radius.md,paddingHorizontal:16,height:52,fontSize:15}}/>);
  return <KeyboardAvoidingView behavior={Platform.OS==='ios'?'padding':undefined}
    style={{flex:1,backgroundColor:theme.bg,padding:24,justifyContent:'center'}}>
    <Animated.View style={[{alignItems:'center',gap:spacing.xxl},anim]}>
      <Logo size={92}/>
      <View style={{width:'100%',maxWidth:380,gap:12}}>
        {mode==='cadastro'?<>{field({placeholder:'Nome',value:name,onChangeText:setName,autoCapitalize:'words'})}
          {field({placeholder:'@usuário',value:username,onChangeText:setUsername,autoCapitalize:'none'})}</>:null}
        {field({placeholder:mode==='login'?'Usuário ou e-mail':'E-mail',value:identifier,onChangeText:setIdentifier,autoCapitalize:'none',keyboardType:'email-address'})}
        {field({placeholder:'Senha',value:password,onChangeText:setPassword,secureTextEntry:true})}
        {error?<Text style={{color:theme.danger,lineHeight:19}}>{error}</Text>:null}
        <Pressable onPress={submit} disabled={busy}
          style={({pressed})=>({backgroundColor:theme.publish,borderRadius:radius.pill,height:50,alignItems:'center',justifyContent:'center',opacity:pressed||busy?0.7:1})}>
          {busy?<ActivityIndicator color={theme.bg}/>:<Text style={{color:theme.publishText,fontWeight:'700',fontSize:15}}>{mode==='login'?'Entrar':'Criar conta'}</Text>}
        </Pressable>
        <Pressable onPress={()=>router.replace(mode==='login'?'/cadastro':'/login' as any)} style={{alignItems:'center',padding:8}}>
          <Text style={{color:theme.muted}}>{mode==='login'?'Ainda não tem conta? ':'Já tem conta? '}
            <Text style={{color:theme.text,fontWeight:'700'}}>{mode==='login'?'Criar conta':'Entrar'}</Text></Text>
        </Pressable>
        <Pressable onPress={()=>router.replace('/(tabs)' as any)} style={{alignItems:'center',padding:4}}>
          <Text style={{color:theme.faint,fontSize:13}}>Pré-visualizar o Scørp</Text></Pressable>
      </View>
    </Animated.View>
  </KeyboardAvoidingView>;
}
