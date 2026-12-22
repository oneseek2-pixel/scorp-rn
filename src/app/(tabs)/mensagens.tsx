import React, { useState } from 'react';
import { FlatList, Pressable, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Mail, Search, Settings, SquarePen, VolumeX } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Avatar, EmptyState, Seals } from '@/components/ui';
import { useAppState } from '@/state/AppState';
import { radius, spacing, useTheme } from '@/theme';

/** Mensagens como o site: avatar+titulo, engrenagem, nova mensagem; busca pill; abas 50px. */
export default function Mensagens(){
  const {theme}=useTheme(); const {state,error,refresh}=useAppState();
  const [tab,setTab]=useState<'inbox'|'solicitacoes'>('inbox'); const [q,setQ]=useState('');
  const match=(c:any)=>!q||c.user.name.toLowerCase().includes(q.toLowerCase())||c.user.username.toLowerCase().includes(q.toLowerCase());
  const list=state.conversations.filter(c=>match(c)&&(tab==='inbox'
    ?!(c.isRequest&&c.requestForUserId===state.me?.id)
    :!!(c.isRequest&&c.requestForUserId===state.me?.id)));
  const tabBtn=(key:'inbox'|'solicitacoes',label:string)=>(
    <Pressable key={key} onPress={()=>setTab(key)} style={{flex:1,alignItems:'center',justifyContent:'center',height:50}}>
      <Text style={{color:tab===key?theme.text:theme.muted,fontWeight:tab===key?'800':'500',fontSize:15}}>{label}</Text>
      {tab===key?<View style={{position:'absolute',bottom:0,height:3,width:110,borderRadius:2,backgroundColor:theme.tabIndicator}}/>:null}
    </Pressable>);
  return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:theme.bg}}>
    <View style={{flexDirection:'row',alignItems:'center',gap:12,paddingHorizontal:spacing.lg,height:56}}>
      <Avatar user={state.me} size={32} onPress={()=>router.push('/menu' as any)}/>
      <Text style={{flex:1,color:theme.text,fontWeight:'800',fontSize:19}}>Mensagens</Text>
      <Pressable onPress={()=>router.push('/configuracoes' as any)} hitSlop={8}><Settings size={23} color={theme.text}/></Pressable>
      <Pressable onPress={()=>router.push('/nova-mensagem' as any)} hitSlop={8} accessibilityLabel="Nova mensagem"><SquarePen size={23} color={theme.text}/></Pressable>
    </View>
    <View style={{paddingHorizontal:spacing.lg}}>
      <View style={{flexDirection:'row',alignItems:'center',gap:8,backgroundColor:theme.input,borderRadius:radius.pill,paddingHorizontal:16}}>
        <Search size={17} color={theme.muted}/>
        <TextInput value={q} onChangeText={setQ} placeholder="Buscar Mensagens Diretas" placeholderTextColor={theme.faint}
          style={{flex:1,color:theme.text,paddingVertical:12,fontSize:14.5}}/>
      </View>
    </View>
    <View style={{flexDirection:'row',borderBottomWidth:0.5,borderBottomColor:theme.border}}>
      {tabBtn('inbox','Caixa de entrada')}{tabBtn('solicitacoes','Solicitações')}
    </View>
    <FlatList data={list} keyExtractor={c=>c.id} contentContainerStyle={{paddingBottom:110}}
      renderItem={({item})=><Pressable onPress={()=>router.push(`/conversa/${item.id}` as any)}
        style={{flexDirection:'row',gap:12,paddingHorizontal:spacing.lg,paddingVertical:16,alignItems:'center'}}>
        <Avatar user={item.user} size={48}/>
        <View style={{flex:1,gap:4}}>
          <View style={{flexDirection:'row',gap:4,alignItems:'center'}}><Text style={{color:theme.text,fontWeight:'800'}}>{item.user.name}</Text><Seals user={item.user}/>
            {state.me&&item.mutedByIds.includes(state.me.id)?<VolumeX size={15} color={theme.muted}/>:null}</View>
          <Text numberOfLines={1} style={{color:item.unread?theme.text:theme.muted}}>{item.lastMessage??`@${item.user.username}`}</Text>
        </View>
        {item.unread?<View style={{backgroundColor:theme.text,borderRadius:999,minWidth:22,height:22,alignItems:'center',justifyContent:'center',paddingHorizontal:8}}>
          <Text style={{color:theme.bg,fontWeight:'800',fontSize:12}}>{item.unread}</Text></View>:null}
      </Pressable>}
      ListEmptyComponent={<View>
        <EmptyState icon={<Mail size={30} color={theme.muted}/>}
          title={tab==='inbox'?'Sua caixa de entrada está vazia':'Sem solicitações'}
          body="Inicie uma conversa privada com qualquer conta da rede."/>
        <View style={{alignItems:'center'}}>
          <Pressable onPress={()=>router.push('/nova-mensagem' as any)}
            style={{backgroundColor:theme.publish,borderRadius:radius.pill,height:40,paddingHorizontal:24,justifyContent:'center'}}>
            <Text style={{color:theme.publishText,fontWeight:'700',fontSize:14}}>Nova mensagem</Text></Pressable>
          {error?<Pressable onPress={()=>refresh()} style={{padding:16}}><Text style={{color:theme.muted,fontSize:13}}>Não foi possível atualizar agora. Toque para tentar de novo.</Text></Pressable>:null}
        </View></View>}/>
  </SafeAreaView>;
}
