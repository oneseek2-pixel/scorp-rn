import React, { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Check, HandCoins, Search } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Avatar, EmptyState, Seals } from '@/components/ui';
import { apiFetch } from '@/api/client';
import { useAppState } from '@/state/AppState';
import type { User } from '@/api/types';
import { radius, spacing, useTheme } from '@/theme';

/**
 * S9 · Gorjetas: escolher um criador real, valor de R$ 2 a R$ 100 ou
 * livre, mensagem opcional. Enviar registra via POST /api/tips (logado).
 * Sem dinheiro real: nenhum valor é cobrado nesta fase — isso fica claro
 * na tela. Histórico local da sessão, com o status de cada registro.
 */
interface TipRecord{ id:string; to:User; amount:number; message:string;
  at:string; status:'registrada'|'local'; }

const PRESETS=[2,5,10,20,50,100];
const brl=(v:number)=>`R$ ${v.toFixed(2).replace('.',',')}`;

export default function S9(){
  const {theme}=useTheme(); const {state,signedIn,refresh}=useAppState();
  const [q,setQ]=useState('');
  const [selected,setSelected]=useState<User|null>(null);
  const [preset,setPreset]=useState<number|null>(10);
  const [custom,setCustom]=useState('');
  const [message,setMessage]=useState('');
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState<string|null>(null);
  const [history,setHistory]=useState<TipRecord[]>([]);

  const creators=useMemo(()=>{
    const query=q.trim().toLowerCase();
    return state.users
      .filter(u=>u.id!==state.me?.id)
      .filter(u=>!query||u.name.toLowerCase().includes(query)||u.username.toLowerCase().includes(query))
      .slice(0,30);
  },[state.users,state.me,q]);

  const amount=custom.trim()
    ?Number(custom.replace(/\./g,'').replace(',','.'))
    :preset??0;
  const amountValid=Number.isFinite(amount)&&amount>=1;
  const sessionTotal=history.reduce((a,t)=>a+t.amount,0);
  const previousTips=useMemo(()=>state.creatorTips
    .filter((t:any)=>state.me&&String(t.fromUserId)===state.me.id)
    .slice(0,10),[state.creatorTips,state.me]);
  const userById=(id:string)=>state.users.find(u=>u.id===id);

  const send=async()=>{
    if(!signedIn){ router.push('/login' as any); return; }
    if(!selected){ setNotice('Escolha um criador para receber a gorjeta.'); return; }
    if(!amountValid){ setNotice('Escolha um valor de R$ 2 a R$ 100 ou digite um valor livre a partir de R$ 1.'); return; }
    setBusy(true); setNotice(null);
    const record:TipRecord={id:`tip-${Date.now()}`,to:selected,amount,
      message:message.trim(),at:new Date().toISOString(),status:'local'};
    try{
      await apiFetch('/api/tips',{method:'POST',body:JSON.stringify({
        toUserId:selected.id,creatorId:selected.id,toUsername:selected.username,
        amount,message:message.trim()||undefined})});
      record.status='registrada';
      setNotice(`Gorjeta de ${brl(amount)} registrada para @${selected.username}. Sem cobrança real nesta fase.`);
      refresh(true);
    }catch{
      setNotice('O servidor não confirmou o registro agora, então a gorjeta ficou só neste aparelho. Nenhum valor foi cobrado.');
    }finally{
      setHistory(h=>[record,...h]);
      setMessage(''); setBusy(false);
    }
  };

  const chip=(v:number)=>(
    <Pressable key={v} onPress={()=>{setPreset(v);setCustom('');}}
      accessibilityRole="button" accessibilityLabel={`Gorjeta de ${brl(v)}`}
      style={{backgroundColor:preset===v&&!custom?theme.publish:theme.button,borderRadius:radius.pill,
        paddingVertical:11,paddingHorizontal:18}}>
      <Text style={{color:preset===v&&!custom?theme.publishText:theme.buttonText,
        fontWeight:'500',fontSize:15}}>{brl(v)}</Text>
    </Pressable>);

  return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:theme.bg}}>
    <ScreenHeader title="S9 · Gorjetas" subtitle="Apoie quem cria na Scørp"/>
    <ScrollView contentContainerStyle={{padding:spacing.lg,gap:20,paddingBottom:48,maxWidth:560,width:'100%',alignSelf:'center'}}
      keyboardShouldPersistTaps="handled">
      <View style={{backgroundColor:theme.surface,borderRadius:20,padding:spacing.lg,gap:6}}>
        <View style={{flexDirection:'row',alignItems:'center',gap:8}}>
          <HandCoins size={20} strokeWidth={1.7} color={theme.text}/>
          <Text style={{color:theme.text,fontWeight:'600',fontSize:16}}>Gorjeta sem dinheiro real</Text>
        </View>
        <Text style={{color:theme.muted,lineHeight:20}}>
          Nesta fase a S9 só registra a intenção de apoio: nenhum valor é cobrado
          de você e nenhum repasse é feito. Quando o pagamento abrir, você confirma antes.</Text>
      </View>

      <View style={{gap:12}}>
        <Text style={{color:theme.text,fontWeight:'600',fontSize:16}}>1. Escolha o criador</Text>
        <View style={{flexDirection:'row',alignItems:'center',gap:8,backgroundColor:theme.input,
          borderRadius:radius.pill,paddingHorizontal:16}}>
          <Search size={17} strokeWidth={1.8} color={theme.muted}/>
          <TextInput value={q} onChangeText={setQ} placeholder="Buscar criador…" placeholderTextColor={theme.faint}
            autoCapitalize="none" style={{flex:1,color:theme.text,paddingVertical:12,fontSize:14.5}}/>
        </View>
        {creators.length?creators.map(u=>{
          const active=selected?.id===u.id;
          return <Pressable key={u.id} onPress={()=>setSelected(u)}
            accessibilityRole="button" accessibilityLabel={`Escolher ${u.name}`}
            style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:12,
              backgroundColor:active?theme.surfaceMuted:theme.surface,borderRadius:16,
              paddingHorizontal:14,paddingVertical:11,opacity:pressed?0.7:1})}>
            <Avatar user={u} size={42}/>
            <View style={{flex:1,gap:1}}>
              <View style={{flexDirection:'row',gap:5,alignItems:'center'}}>
                <Text style={{color:theme.text,fontWeight:'500',fontSize:15}}>{u.name}</Text>
                <Seals user={u} size={14}/>
              </View>
              <Text style={{color:theme.muted,fontSize:13}}>
                @{u.username} · {(u.followers??0).toLocaleString('pt-BR')} seguidores</Text>
            </View>
            {active?<Check size={20} strokeWidth={2} color={theme.text}/>:null}
          </Pressable>;
        }):<EmptyState icon={<HandCoins size={32} strokeWidth={1.5} color={theme.muted}/>}
            title="Nenhum criador encontrado"
            body={q?'Tente outro nome ou @.':'Ainda não há outras contas para apoiar por aqui.'}/>}
      </View>

      <View style={{gap:12}}>
        <Text style={{color:theme.text,fontWeight:'600',fontSize:16}}>2. Valor da gorjeta</Text>
        <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{PRESETS.map(chip)}</View>
        <View style={{flexDirection:'row',alignItems:'center',gap:8,backgroundColor:theme.input,
          borderRadius:radius.pill,paddingHorizontal:16}}>
          <Text style={{color:theme.muted,fontSize:15}}>R$</Text>
          <TextInput value={custom} onChangeText={setCustom} placeholder="Outro valor (livre)"
            placeholderTextColor={theme.faint} keyboardType="decimal-pad"
            style={{flex:1,color:theme.text,paddingVertical:13,fontSize:15}}/>
        </View>
        <Text style={{color:theme.muted,fontSize:13,lineHeight:18}}>
          Valores prontos de R$ 2 a R$ 100, ou um valor livre a partir de R$ 1.</Text>
      </View>

      <View style={{gap:12}}>
        <Text style={{color:theme.text,fontWeight:'600',fontSize:16}}>3. Mensagem (opcional)</Text>
        <TextInput value={message} onChangeText={setMessage} maxLength={140}
          placeholder="Ex.: Continua postando, seu conteúdo é ótimo"
          placeholderTextColor={theme.faint} multiline
          style={{backgroundColor:theme.input,color:theme.text,borderRadius:16,
            paddingHorizontal:16,paddingVertical:12,minHeight:72,fontSize:15,textAlignVertical:'top'}}/>
      </View>

      {notice?<Text style={{color:theme.muted,lineHeight:20}}>{notice}</Text>:null}

      <Pressable onPress={send} disabled={busy} accessibilityRole="button"
        accessibilityLabel={signedIn?'Enviar gorjeta':'Entrar para enviar gorjeta'}
        style={({pressed})=>({backgroundColor:theme.publish,borderRadius:radius.pill,height:52,
          alignItems:'center',justifyContent:'center',opacity:pressed||busy?0.7:1})}>
        {busy?<ActivityIndicator color={theme.publishText}/>
          :<Text style={{color:theme.publishText,fontWeight:'600',fontSize:15}}>
            {!signedIn?'Entrar para enviar gorjeta'
              :selected&&amountValid?`Enviar ${brl(amount)} para @${selected.username}`
              :'Enviar gorjeta'}</Text>}
      </Pressable>

      {history.length?<View style={{gap:12}}>
        <Text style={{color:theme.text,fontWeight:'600',fontSize:16}}>
          Nesta sessão · {brl(sessionTotal)} em {history.length} gorjeta{history.length>1?'s':''}</Text>
        {history.map(t=>(
          <View key={t.id} style={{flexDirection:'row',alignItems:'center',gap:12,
            backgroundColor:theme.surface,borderRadius:16,paddingHorizontal:14,paddingVertical:11}}>
            <Avatar user={t.to} size={38}/>
            <View style={{flex:1,gap:1}}>
              <Text style={{color:theme.text,fontWeight:'500',fontSize:14.5}}>
                {brl(t.amount)} para @{t.to.username}</Text>
              <Text style={{color:theme.muted,fontSize:13,lineHeight:17}}>
                {new Date(t.at).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})}
                {' · '}{t.status==='registrada'?'registrada no servidor':'só neste aparelho'}
                {t.message?` · “${t.message}”`:''}</Text>
            </View>
          </View>))}
      </View>:null}

      {previousTips.length?<View style={{gap:12}}>
        <Text style={{color:theme.text,fontWeight:'600',fontSize:16}}>Gorjetas já registradas</Text>
        {previousTips.map((t:any,i:number)=>{
          const to=userById(String(t.toUserId));
          return <View key={String(t.id??i)} style={{flexDirection:'row',alignItems:'center',gap:12,
            backgroundColor:theme.surface,borderRadius:16,paddingHorizontal:14,paddingVertical:11}}>
            <Avatar user={to} size={38}/>
            <View style={{flex:1,gap:1}}>
              <Text style={{color:theme.text,fontWeight:'500',fontSize:14.5}}>
                {brl(Number(t.amount)||0)}{to?` para @${to.username}`:''}</Text>
              <Text style={{color:theme.muted,fontSize:13}}>
                {t.createdAt?new Date(t.createdAt).toLocaleDateString('pt-BR'):''}
                {t.status?` · ${t.status}`:''}</Text>
            </View>
          </View>;
        })}
      </View>:null}
    </ScrollView>
  </SafeAreaView>;
}
