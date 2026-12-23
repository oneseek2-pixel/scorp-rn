import React, { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Check, Megaphone, ShieldCheck, Target, TrendingUp } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Avatar, GrayButton, Seals } from '@/components/ui';
import { useAppState } from '@/state/AppState';
import { radius, spacing, useTheme } from '@/theme';

/**
 * Ads: página honesta. Publicar campanha ainda é só das contas oficiais
 * @italo e @scorp — para todo o resto, explicação de como vai funcionar
 * e botão de interesse (registro local, sem cobrança).
 */
const INTEREST_KEY='scorp.ads.interesses';

export default function Ads(){
  const {theme}=useTheme(); const {state}=useAppState();
  const me=state.me;
  const canPublish=!!me&&['italo','scorp'].includes(me.username.toLowerCase());
  const officials=['italo','scorp']
    .map(h=>state.users.find(u=>u.username.toLowerCase()===h))
    .filter(Boolean) as NonNullable<typeof me>[];
  const [company,setCompany]=useState('');
  const [goal,setGoal]=useState('');
  const [sent,setSent]=useState<string|null>(null);
  const [busy,setBusy]=useState(false);

  const registerInterest=async()=>{
    setBusy(true);
    const entry={company:company.trim(),goal:goal.trim(),
      username:me?.username??null,at:new Date().toISOString()};
    try{
      const raw=await AsyncStorage.getItem(INTEREST_KEY);
      const list=raw?JSON.parse(raw):[];
      await AsyncStorage.setItem(INTEREST_KEY,JSON.stringify([...(Array.isArray(list)?list:[]),entry]));
    }catch{}
    setBusy(false);
    setSent(company.trim()
      ?`Interesse de ${company.trim()} registrado neste aparelho. Quando o Ads abrir para empresas, a equipe chama você — sem cobrança agora.`
      :'Interesse registrado neste aparelho. Quando o Ads abrir para empresas, a equipe chama você — sem cobrança agora.');
  };

  const step=(n:string,title:string,body:string)=>(
    <View key={n} style={{flexDirection:'row',gap:14}}>
      <View style={{width:34,height:34,borderRadius:17,backgroundColor:theme.surfaceMuted,
        alignItems:'center',justifyContent:'center'}}>
        <Text style={{color:theme.text,fontWeight:'600',fontSize:14}}>{n}</Text>
      </View>
      <View style={{flex:1,gap:3,paddingTop:5}}>
        <Text style={{color:theme.text,fontWeight:'500',fontSize:15.5}}>{title}</Text>
        <Text style={{color:theme.muted,lineHeight:20}}>{body}</Text>
      </View>
    </View>);

  const point=(Icon:any,title:string,body:string)=>(
    <View key={title} style={{flexDirection:'row',gap:12,alignItems:'flex-start'}}>
      <Icon size={20} strokeWidth={1.7} color={theme.text}/>
      <View style={{flex:1,gap:2}}>
        <Text style={{color:theme.text,fontWeight:'500',fontSize:15}}>{title}</Text>
        <Text style={{color:theme.muted,lineHeight:19}}>{body}</Text>
      </View>
    </View>);

  const field=(ph:string,value:string,set:(v:string)=>void)=>(
    <TextInput value={value} onChangeText={set} placeholder={ph} placeholderTextColor={theme.faint}
      style={{backgroundColor:theme.input,color:theme.text,borderRadius:radius.pill,
        paddingHorizontal:16,height:50,fontSize:14.5}}/>);

  return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:theme.bg}}>
    <ScreenHeader title="Ads" subtitle="Anúncios na Scørp"/>
    <ScrollView contentContainerStyle={{padding:spacing.lg,gap:20,paddingBottom:48,maxWidth:560,width:'100%',alignSelf:'center'}}
      keyboardShouldPersistTaps="handled">
      <View style={{gap:8,paddingTop:4}}>
        <Megaphone size={30} strokeWidth={1.6} color={theme.text}/>
        <Text style={{color:theme.text,fontWeight:'600',fontSize:24,lineHeight:30}}>
          Anuncie para quem está aqui de verdade</Text>
        <Text style={{color:theme.muted,lineHeight:21}}>
          {canPublish
            ?'Sua conta já pode publicar campanhas. Use com responsabilidade: todo anúncio aparece marcado como anúncio.'
            :'Publicar campanha ainda é só das contas oficiais @italo e @scorp. Estamos abrindo aos poucos, para o feed continuar limpo e os anúncios serem de gente de verdade.'}
        </Text>
      </View>

      {officials.length?<View style={{gap:10}}>
        <Text style={{color:theme.muted,fontSize:12.5,letterSpacing:0.8}}>QUEM PUBLICA HOJE</Text>
        {officials.map(u=>(
          <Pressable key={u.id} onPress={()=>router.push(`/perfil/${u.username}` as any)}
            accessibilityRole="button" accessibilityLabel={`Perfil de @${u.username}`}
            style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:12,
              backgroundColor:theme.surface,borderRadius:16,paddingHorizontal:14,paddingVertical:11,
              opacity:pressed?0.7:1})}>
            <Avatar user={u} size={42}/>
            <View style={{flex:1,gap:1}}>
              <View style={{flexDirection:'row',gap:5,alignItems:'center'}}>
                <Text style={{color:theme.text,fontWeight:'500',fontSize:15}}>{u.name}</Text>
                <Seals user={u} size={14}/>
              </View>
              <Text style={{color:theme.muted,fontSize:13}}>@{u.username}</Text>
            </View>
          </Pressable>))}
      </View>:null}

      <View style={{backgroundColor:theme.surface,borderRadius:20,padding:spacing.lg,gap:16}}>
        <Text style={{color:theme.text,fontWeight:'600',fontSize:16}}>Como vai funcionar</Text>
        {step('1','Você cria a campanha','Um post ou vídeo curto da sua marca, com o objetivo: visitas ao perfil, cliques ou seguidores.')}
        {step('2','A Scørp mostra para as pessoas certas','Segmentação simples e transparente, sem rastrear você pela internet inteira.')}
        {step('3','Você vê os números reais','Visualizações, cliques e seguidores no Creator Studio, sem métrica inflada.')}
      </View>

      <View style={{gap:16}}>
        {point(Target,'Formatos da casa','Post impulsionado e vídeo curto — os mesmos formatos que as pessoas já veem no feed, sempre marcados como anúncio.')}
        {point(ShieldCheck,'Sem anúncio disfarçado','Campanha aparece identificada. Conta falsa e golpe não passam: a defesa contra conta falsa faz parte do Empresarial Premium.')}
        {point(TrendingUp,'Comunidade de verdade',
          `Hoje são ${state.users.length.toLocaleString('pt-BR')} contas e ${state.allPosts.length.toLocaleString('pt-BR')} posts na rede — números reais, sem inflar.`)}
      </View>

      {!canPublish?<View style={{backgroundColor:theme.surface,borderRadius:20,padding:spacing.lg,gap:12}}>
        <Text style={{color:theme.text,fontWeight:'600',fontSize:16}}>Quero anunciar quando abrir</Text>
        <Text style={{color:theme.muted,lineHeight:20}}>
          Registre seu interesse. Nada é cobrado agora e nenhum dado de pagamento é pedido.</Text>
        {field('Nome da empresa ou marca (opcional)',company,setCompany)}
        {field('O que você quer anunciar? (opcional)',goal,setGoal)}
        {sent
          ?<View style={{flexDirection:'row',gap:10,alignItems:'flex-start'}}>
            <Check size={19} strokeWidth={2} color={theme.text}/>
            <Text style={{flex:1,color:theme.text,lineHeight:20}}>{sent}</Text>
          </View>
          :<Pressable onPress={registerInterest} disabled={busy} accessibilityRole="button"
            accessibilityLabel="Registrar interesse em anunciar"
            style={({pressed})=>({backgroundColor:theme.publish,borderRadius:radius.pill,height:50,
              alignItems:'center',justifyContent:'center',opacity:pressed||busy?0.7:1})}>
            <Text style={{color:theme.publishText,fontWeight:'600',fontSize:15}}>Tenho interesse</Text>
          </Pressable>}
      </View>:null}

      <GrayButton label="Ver planos para empresas" onPress={()=>router.push('/empresas' as any)}/>
    </ScrollView>
  </SafeAreaView>;
}
