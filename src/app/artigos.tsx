import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Image } from 'expo-image';
import { Clock, Eye, Heart, MessageCircle, Newspaper, PenLine } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Avatar, EmptyState, GrayButton, Seals } from '@/components/ui';
import { useAppState } from '@/state/AppState';
import type { Post } from '@/api/types';
import { radius, spacing, useTheme } from '@/theme';

/**
 * Artigos: posts marcados como artigo (ou textos longos) do estado real,
 * no card do site — capa, título, autor e tempo de leitura. Tocar abre
 * o post. Sem artigos, estado vazio honesto com botão Escrever.
 */
const isArticle=(p:Post)=>!!p.isArticle||!!p.articleTitle||p.text.trim().length>=600;
const readingMinutes=(p:Post)=>Math.max(1,Math.ceil(p.text.trim().split(/\s+/).filter(Boolean).length/200));
const titleOf=(p:Post)=>p.articleTitle?.trim()||p.text.trim().split('\n')[0].slice(0,90)||'Artigo sem título';
const excerptOf=(p:Post)=>{
  if(p.articleSubtitle?.trim()) return p.articleSubtitle.trim();
  const body=p.articleTitle?p.text.trim():p.text.trim().split('\n').slice(1).join(' ').trim();
  return body.slice(0,160);
};
const dateOf=(p:Post)=>p.createdAt
  ?new Date(p.createdAt).toLocaleDateString('pt-BR',{day:'numeric',month:'short',year:'numeric'}):'';

export default function Artigos(){
  const {theme}=useTheme(); const {state,signedIn}=useAppState();
  const [tab,setTab]=useState<'todos'|'meus'>('todos');
  const articles=useMemo(()=>state.allPosts.filter(p=>isArticle(p)&&!p.replyToId),[state.allPosts]);
  const mine=useMemo(()=>articles.filter(p=>state.me&&p.author.id===state.me.id),[articles,state.me]);
  const shown=tab==='meus'?mine:articles;

  const write=()=>router.push((signedIn?'/compor':'/login') as any);

  const card=(p:Post)=>{
    const excerpt=excerptOf(p);
    return <Pressable key={p.id} onPress={()=>router.push(`/post/${p.id}` as any)}
      accessibilityRole="button" accessibilityLabel={`Artigo: ${titleOf(p)}`}
      style={({pressed})=>({backgroundColor:theme.surface,borderRadius:20,overflow:'hidden',opacity:pressed?0.75:1})}>
      {p.imageUrl
        ?<Image source={{uri:p.imageUrl}} style={{width:'100%',aspectRatio:16/9,backgroundColor:theme.surfaceMuted}} contentFit="cover"/>
        :<View style={{width:'100%',aspectRatio:16/9,backgroundColor:theme.surfaceMuted,
            alignItems:'center',justifyContent:'center'}}>
          <Newspaper size={34} strokeWidth={1.5} color={theme.faint}/></View>}
      <View style={{padding:spacing.lg,gap:8}}>
        <Text style={{color:theme.text,fontWeight:'600',fontSize:19,lineHeight:25}}>{titleOf(p)}</Text>
        {excerpt?<Text style={{color:theme.muted,lineHeight:20}} numberOfLines={3}>{excerpt}</Text>:null}
        <View style={{flexDirection:'row',alignItems:'center',gap:10,paddingTop:4}}>
          <Avatar user={p.author} size={34}/>
          <View style={{flex:1,gap:1}}>
            <View style={{flexDirection:'row',gap:5,alignItems:'center'}}>
              <Text style={{color:theme.text,fontWeight:'500',fontSize:14.5}}>{p.author.name}</Text>
              <Seals user={p.author} size={14}/>
            </View>
            <Text style={{color:theme.muted,fontSize:13}}>
              @{p.author.username}{dateOf(p)?` · ${dateOf(p)}`:''}</Text>
          </View>
          <View style={{flexDirection:'row',alignItems:'center',gap:4}}>
            <Clock size={14} strokeWidth={1.8} color={theme.faint}/>
            <Text style={{color:theme.muted,fontSize:13}}>{readingMinutes(p)} min de leitura</Text>
          </View>
        </View>
        <View style={{flexDirection:'row',gap:18,paddingTop:2}}>
          <View style={{flexDirection:'row',alignItems:'center',gap:5}}>
            <Heart size={15} strokeWidth={1.8} color={theme.faint}/>
            <Text style={{color:theme.muted,fontSize:13}}>{p.likes.toLocaleString('pt-BR')}</Text></View>
          <View style={{flexDirection:'row',alignItems:'center',gap:5}}>
            <MessageCircle size={15} strokeWidth={1.8} color={theme.faint}/>
            <Text style={{color:theme.muted,fontSize:13}}>{p.comments.toLocaleString('pt-BR')}</Text></View>
          <View style={{flexDirection:'row',alignItems:'center',gap:5}}>
            <Eye size={15} strokeWidth={1.8} color={theme.faint}/>
            <Text style={{color:theme.muted,fontSize:13}}>{p.views.toLocaleString('pt-BR')}</Text></View>
        </View>
      </View>
    </Pressable>;
  };

  const tabBtn=(key:'todos'|'meus',label:string)=>(
    <Pressable key={key} onPress={()=>setTab(key)} accessibilityRole="button" accessibilityLabel={label}
      style={{backgroundColor:tab===key?theme.publish:theme.button,borderRadius:radius.pill,
        paddingVertical:9,paddingHorizontal:18}}>
      <Text style={{color:tab===key?theme.publishText:theme.buttonText,fontWeight:'500',fontSize:14}}>{label}</Text>
    </Pressable>);

  return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:theme.bg}}>
    <ScreenHeader title="Artigos" subtitle="Textos longos da comunidade"
      right={<Pressable onPress={write} accessibilityRole="button" accessibilityLabel="Escrever artigo"
        style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:6,backgroundColor:theme.publish,
          borderRadius:radius.pill,paddingVertical:9,paddingHorizontal:16,opacity:pressed?0.7:1})}>
        <PenLine size={15} strokeWidth={1.8} color={theme.publishText}/>
        <Text style={{color:theme.publishText,fontWeight:'600',fontSize:14}}>Escrever</Text>
      </Pressable>}/>
    <ScrollView contentContainerStyle={{padding:spacing.lg,gap:16,paddingBottom:48,maxWidth:560,width:'100%',alignSelf:'center'}}>
      <View style={{flexDirection:'row',gap:8}}>
        {tabBtn('todos',`Todos${articles.length?` · ${articles.length}`:''}`)}
        {tabBtn('meus',`Meus artigos${mine.length?` · ${mine.length}`:''}`)}
      </View>
      {shown.length?shown.map(card)
        :<View style={{gap:16,alignItems:'center'}}>
          <EmptyState icon={<Newspaper size={34} strokeWidth={1.5} color={theme.muted}/>}
            title={tab==='meus'?'Você ainda não escreveu artigos':'Nenhum artigo por aqui ainda'}
            body={tab==='meus'
              ?'Toque em Escrever, ative o modo artigo no compositor e publique seu primeiro texto longo.'
              :'Quando alguém publicar um texto longo, ele aparece aqui com capa, autor e tempo de leitura.'}/>
          <GrayButton label="Escrever artigo" primary onPress={write}/>
        </View>}
    </ScrollView>
  </SafeAreaView>;
}
