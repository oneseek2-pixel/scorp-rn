import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, FlatList, Pressable, ScrollView, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { Delete, Search, X } from 'lucide-react-native';
import { fetchGifs } from '@/api/client';
import type { GifItem } from '@/api/types';
import { radius, spacing, useTheme } from '@/theme';
import { DmGlass, dmHairline } from '@/components/DmChrome';
import { useKeyboardHeight } from '@/state/keyboard';

/**
 * Painéis do composer da DM (menu +: Emoji / GIF / Carregar), folha
 * acima do composer na cor do tema — mesmo desenho do vídeo da DM:
 * GIF com busca 'Buscar GIFs...', grade de 3 colunas de tiles
 * arredondados, skeleton enquanto carrega e tocar envia. Emoji em
 * grade inserindo no campo (painel continua aberto p/ vários).
 * Um painel por vez: quem chama guarda o estado único.
 */
function PanelShell({children}:{children:React.ReactNode}){
  const {theme}=useTheme();
  // painel do vídeo: cartão translúcido bem arredondado sobre a conversa
  return <DmGlass dark={theme.dark} corner={28}
    style={{marginHorizontal:spacing.md,marginBottom:8,
      backgroundColor:theme.dark?'rgba(28,30,34,0.86)':'rgba(255,255,255,0.88)',
      shadowColor:'#000',shadowOpacity:theme.dark?0.35:0.12,shadowRadius:16,
      shadowOffset:{width:0,height:6},elevation:6}}>
    <View style={{padding:12}}>{children}</View></DmGlass>;
}
function PanelHeader({title,onClose}:{title:string;onClose:()=>void}){
  const {theme}=useTheme();
  return <View style={{flexDirection:'row',alignItems:'center',paddingHorizontal:4,paddingBottom:8}}>
    <Text style={{flex:1,color:theme.text,fontWeight:'800',fontSize:16}}>{title}</Text>
    <Pressable onPress={onClose} hitSlop={8} accessibilityLabel="Fechar painel"
      style={{width:32,height:32,borderRadius:999,backgroundColor:theme.surfaceMuted,
        alignItems:'center',justifyContent:'center'}}>
      <X size={17} color={theme.text}/></Pressable>
  </View>;
}

/** Skeleton pulsante dos tiles de GIF (grade 3 colunas). */
function GifSkeleton(){
  const {theme}=useTheme();
  const [pulse]=useState(()=>new Animated.Value(0.45));
  useEffect(()=>{
    const loop=Animated.loop(Animated.sequence([
      Animated.timing(pulse,{toValue:1,duration:650,useNativeDriver:true}),
      Animated.timing(pulse,{toValue:0.45,duration:650,useNativeDriver:true})]));
    loop.start(); return ()=>loop.stop();
  },[pulse]);
  return <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>
    {Array.from({length:9},(_,i)=>
      <Animated.View key={i} style={{width:'31.8%',aspectRatio:1,borderRadius:14,
        backgroundColor:theme.skeleton,opacity:pulse}}/>)}
  </View>;
}

export function DmGifPanel({onPick,onClose}:
  {onPick:(gif:GifItem)=>Promise<void>;onClose:()=>void}){
  const {theme}=useTheme();
  const win=useWindowDimensions(); const kb=useKeyboardHeight();
  // com o teclado da busca aberto a grade encolhe em vez de vazar da tela
  const gridMaxHeight=Math.max(150,Math.min(336,win.height-kb-280));
  const [query,setQuery]=useState('');
  const [sendingId,setSendingId]=useState<string|null>(null);
  const [reload,setReload]=useState(0);
  const reqRef=useRef(0);
  // resultado amarrado à busca: chave diferente = skeleton (sem setState no efeito)
  const searchKey=`${reload}:${query.trim()}`;
  const [result,setResult]=useState<{key:string;items:GifItem[];error:string|null}|null>(null);
  const loading=result?.key!==searchKey;
  const items=loading?[]:result.items;
  const error=loading?null:result.error;
  useEffect(()=>{
    const req=++reqRef.current;
    const q=query.trim();
    // debounce da digitação; busca vazia = em alta (q='')
    const t=setTimeout(()=>{
      fetchGifs(q,30)
        .then(list=>{ if(reqRef.current===req)
          setResult({key:searchKey,items:list,error:null}); })
        .catch((e:any)=>{ if(reqRef.current===req)
          setResult({key:searchKey,items:[],
            error:e?.message??'Não foi possível carregar os GIFs agora.'}); });
    },q?350:0);
    return ()=>clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- searchKey resume query+reload
  },[searchKey]);
  const pick=async(gif:GifItem)=>{
    if(sendingId) return;
    setSendingId(gif.id);
    try{ await onPick(gif); }
    catch{ /* aviso fica na tela da conversa; painel continua aberto */ }
    finally{ setSendingId(null); }
  };
  return <PanelShell>
    <View style={{flexDirection:'row',alignItems:'center',gap:8,paddingBottom:10}}>
      <View style={{flex:1,flexDirection:'row',alignItems:'center',gap:8,
        backgroundColor:theme.dark?'rgba(255,255,255,0.08)':'rgba(15,20,25,0.06)',
        borderWidth:1,borderColor:dmHairline(theme.dark),
        borderRadius:radius.pill,paddingHorizontal:14}}>
        <Search size={17} color={theme.muted}/>
        <TextInput value={query} onChangeText={setQuery}
          placeholder="Buscar GIFs..." placeholderTextColor={theme.faint}
          returnKeyType="search" autoCorrect={false}
          accessibilityLabel="Buscar GIFs"
          style={{flex:1,color:theme.text,paddingVertical:11,fontSize:14.5}}/>
        {query?<Pressable onPress={()=>setQuery('')} hitSlop={8} accessibilityLabel="Limpar busca">
          <X size={16} color={theme.muted}/></Pressable>:null}
      </View>
      <Pressable onPress={onClose} hitSlop={8} accessibilityLabel="Fechar GIFs"
        style={{width:36,height:36,borderRadius:999,backgroundColor:theme.surfaceMuted,
          alignItems:'center',justifyContent:'center'}}>
        <X size={17} color={theme.text}/></Pressable>
    </View>
    {loading?<GifSkeleton/>
    :error?<View style={{alignItems:'center',gap:10,paddingVertical:28,paddingHorizontal:16}}>
        <Text style={{color:theme.muted,textAlign:'center',lineHeight:20}}>{error}</Text>
        <Pressable onPress={()=>setReload(r=>r+1)} accessibilityRole="button"
          style={{backgroundColor:theme.publish,borderRadius:radius.pill,height:42,
            paddingHorizontal:22,justifyContent:'center'}}>
          <Text style={{color:theme.publishText,fontWeight:'700',fontSize:14}}>Tentar de novo</Text>
        </Pressable>
      </View>
    :!items.length?<Text style={{color:theme.muted,textAlign:'center',lineHeight:20,
        paddingVertical:28,paddingHorizontal:16}}>
        Nenhum GIF encontrado{query.trim()?` para “${query.trim()}”`:''}.</Text>
    :<FlatList data={items} keyExtractor={g=>g.id} numColumns={3}
        style={{maxHeight:gridMaxHeight}} showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        columnWrapperStyle={{gap:8}} contentContainerStyle={{gap:8,paddingBottom:2}}
        renderItem={({item})=>(
          <Pressable onPress={()=>pick(item)} disabled={!!sendingId}
            accessibilityRole="button"
            accessibilityLabel={item.title?`Enviar GIF: ${item.title}`:'Enviar GIF'}
            style={({pressed})=>({width:'31.8%',aspectRatio:1,borderRadius:14,overflow:'hidden',
              backgroundColor:theme.skeleton,opacity:pressed?0.75:1})}>
            <Image source={{uri:item.preview||item.url}}
              style={{width:'100%',height:'100%'}} contentFit="cover"
              cachePolicy="memory-disk" recyclingKey={item.id}/>
            {sendingId===item.id?<View style={{position:'absolute',top:0,left:0,right:0,bottom:0,
              backgroundColor:'rgba(0,0,0,0.45)',alignItems:'center',justifyContent:'center'}}>
              <ActivityIndicator color="#FFFFFF"/></View>:null}
          </Pressable>)}/>}
  </PanelShell>;
}

const EMOJIS=['😀','😁','😂','🤣','😊','😍','🥰','😘','😎','🤔','😴','🥳',
  '😢','😭','😮','😱','🥺','😡','🙄','🤯','👍','👎','👏','🙏',
  '💪','🔥','❤️','💔','🎉','✨','⭐','💯','⚽','🎮','🎵','🍕',
  '☕','🌙','☀️','🐶','🐱','👀','💀','🫡','🤝','🙌','👌','✌️'];

export function DmEmojiPanel({onEmoji,onBackspace,onClose}:
  {onEmoji:(emoji:string)=>void;onBackspace:()=>void;onClose:()=>void}){
  const {theme}=useTheme();
  return <PanelShell>
    <PanelHeader title="Emoji" onClose={onClose}/>
    <ScrollView style={{maxHeight:248}} showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled">
      <View style={{flexDirection:'row',flexWrap:'wrap'}}>
        {EMOJIS.map(e=>
          <Pressable key={e} onPress={()=>onEmoji(e)}
            accessibilityRole="button" accessibilityLabel={`Inserir ${e}`}
            style={({pressed})=>({width:'12.5%',aspectRatio:1,alignItems:'center',
              justifyContent:'center',borderRadius:12,
              backgroundColor:pressed?theme.surfaceMuted:'transparent'})}>
            <Text style={{fontSize:26}}>{e}</Text>
          </Pressable>)}
        <Pressable onPress={onBackspace} accessibilityRole="button" accessibilityLabel="Apagar último caractere"
          style={({pressed})=>({width:'12.5%',aspectRatio:1,alignItems:'center',
            justifyContent:'center',borderRadius:12,
            backgroundColor:pressed?theme.surfaceMuted:'transparent'})}>
          <Delete size={24} color={theme.muted}/>
        </Pressable>
      </View>
    </ScrollView>
  </PanelShell>;
}
