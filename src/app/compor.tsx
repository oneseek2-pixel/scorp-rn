import React, { useState } from 'react';
import { ActivityIndicator, Pressable, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { X } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Avatar } from '@/components/ui';
import { createPost } from '@/api/client';
import { useAppState } from '@/state/AppState';
import { radius, spacing, useTheme } from '@/theme';

export default function Compor(){
  const {theme}=useTheme(); const {state,refresh,signedIn}=useAppState();
  const [text,setText]=useState(''); const [busy,setBusy]=useState(false); const [error,setError]=useState<string|null>(null);
  const publish=async()=>{
    if(!signedIn) return setError('Entre na sua conta para publicar.');
    if(!text.trim()) return;
    setBusy(true); setError(null);
    try{ await createPost(text.trim()); await refresh(); router.back(); }
    catch(e:any){ setError(e?.message??'Não foi possível publicar agora. Seu texto continua aqui.'); }
    finally{ setBusy(false); }
  };
  return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:theme.bg}}>
    <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',padding:spacing.lg}}>
      <Pressable onPress={()=>router.back()} hitSlop={10}><X size={26} color={theme.text}/></Pressable>
      <Pressable onPress={publish} disabled={busy||!text.trim()}
        style={{backgroundColor:theme.publish,borderWidth:1,borderColor:theme.border,borderRadius:radius.pill,paddingVertical:9,paddingHorizontal:20,opacity:!text.trim()?0.45:1}}>
        {busy?<ActivityIndicator color={theme.publishText}/>:<Text style={{color:theme.publishText,fontWeight:'800'}}>Publicar</Text>}
      </Pressable>
    </View>
    <View style={{flexDirection:'row',gap:12,paddingHorizontal:spacing.lg}}>
      <Avatar user={state.me}/>
      <TextInput value={text} onChangeText={setText} placeholder="O que está acontecendo?" placeholderTextColor={theme.faint}
        multiline autoFocus maxLength={280} style={{flex:1,color:theme.text,fontSize:18,lineHeight:24,minHeight:140,textAlignVertical:'top'}}/>
    </View>
    <Text style={{color:theme.faint,textAlign:'right',paddingHorizontal:spacing.xl}}>{text.length}/280</Text>
    {error?<Text style={{color:theme.danger,padding:spacing.xl,lineHeight:20}}>{error}</Text>:null}
  </SafeAreaView>;
}
