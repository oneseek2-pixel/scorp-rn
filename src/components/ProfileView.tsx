import React, { useState } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { ChevronDown, ChevronLeft, Ellipsis, Search, Star, Settings } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { Post, User } from '@/api/types';
import { radius, spacing, useTheme } from '@/theme';
import { Avatar, EmptyState, Seals, SkeletonPosts } from './ui';
import { PostCard } from './PostCard';

const CATS=['Posts','Colab','Respostas','Destaques'];
/** Perfil como o site: banner, avatar grande, nome/@/bio, contadores, categorias em botões cinza arredondados. */
export function ProfileView({user,posts,isMe,notice}:{user:User|null;posts:Post[];isMe?:boolean;notice?:string}){
  const {theme}=useTheme(); const [cat,setCat]=useState('Posts'); const [msg,setMsg]=useState<string|null>(null);
  if(!user) return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:theme.bg}}>
    <View style={{width:'100%',height:192,backgroundColor:theme.bannerEmpty}}>
      <View style={{position:'absolute',top:10,left:12,right:12,flexDirection:'row',justifyContent:'space-between'}}>
        <Pressable onPress={()=>router.back()} hitSlop={8} style={{backgroundColor:'rgba(0,0,0,0.55)',borderRadius:999,padding:7}}><ChevronLeft size={22} color="#fff"/></Pressable>
        <View style={{backgroundColor:'rgba(0,0,0,0.55)',borderRadius:999,padding:8}}><Search size={20} color="#fff"/></View>
      </View>
    </View>
    <View style={{paddingHorizontal:spacing.lg,gap:6}}>
      <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'flex-end',marginTop:-34}}>
        <View style={{borderWidth:4,borderColor:theme.bg,borderRadius:44}}><Avatar size={80}/></View>
        <View style={{flexDirection:'row',gap:8,alignItems:'center'}}>
          <View style={{borderWidth:1,borderColor:theme.border,borderRadius:999,padding:8}}><Ellipsis size={18} color={theme.text}/></View>
          <View style={{borderWidth:1,borderColor:theme.border,borderRadius:999,padding:8}}><Star size={18} color={theme.text}/></View>
          <Pressable onPress={()=>router.push('/login' as any)}
            style={{backgroundColor:theme.button,borderRadius:radius.pill,height:36,paddingHorizontal:16,justifyContent:'center'}}>
            <Text style={{color:theme.buttonText,fontWeight:'700',fontSize:13.5}}>Entrar</Text></Pressable>
        </View>
      </View>
      <Text style={{color:theme.text,fontWeight:'800',fontSize:20}}>Visitante Scørp</Text>
      <Text style={{color:theme.muted}}>@visitante</Text>
      <View style={{flexDirection:'row',gap:18,paddingVertical:4}}>
        <Text style={{color:theme.muted}}><Text style={{color:theme.text,fontWeight:'800'}}>0</Text> Seguindo</Text>
        <Text style={{color:theme.muted}}><Text style={{color:theme.text,fontWeight:'800'}}>0</Text> Seguidores</Text>
      </View>
      <View style={{flexDirection:'row',gap:8,paddingVertical:10}}>
        {CATS.map((c,i)=><View key={c} style={{flexDirection:'row',alignItems:'center',gap:4,height:36,paddingHorizontal:16,borderRadius:radius.pill,backgroundColor:i===0?theme.publish:theme.button}}>
          <Text style={{color:i===0?theme.publishText:theme.buttonText,fontWeight:'700',fontSize:13.5}}>{c}</Text>
          {i===0?<ChevronDown size={15} color={theme.publishText}/>:null}</View>)}
      </View>
    </View>
    {notice?<Text style={{color:theme.muted,textAlign:'center',fontSize:13,paddingHorizontal:24,paddingVertical:8}}>Pré-visualizando o Scørp — entre para ver seu perfil.</Text>:null}
    <SkeletonPosts count={2}/>
  </SafeAreaView>;
  const shown=cat==='Posts'?posts:[];
  const header=<View>
    <View>
      {user.bannerUrl?<Image source={{uri:user.bannerUrl}} style={{width:'100%',height:192,backgroundColor:theme.bannerEmpty}} contentFit="cover"/>
        :<View style={{width:'100%',height:192,backgroundColor:theme.bannerEmpty}}/>}
      <View style={{position:'absolute',top:10,left:12,right:12,flexDirection:'row',justifyContent:'space-between'}}>
        <Pressable onPress={()=>router.back()} hitSlop={8} style={{backgroundColor:'rgba(0,0,0,0.55)',borderRadius:999,padding:7}}><ChevronLeft size={22} color="#fff"/></Pressable>
        {isMe?<Pressable onPress={()=>router.push('/configuracoes' as any)} hitSlop={8} style={{backgroundColor:'rgba(0,0,0,0.55)',borderRadius:999,padding:7}}><Settings size={20} color="#fff"/></Pressable>:null}
      </View>
    </View>
    <View style={{paddingHorizontal:spacing.lg,gap:6}}>
      <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'flex-end',marginTop:-34}}>
        <View style={{borderWidth:4,borderColor:theme.bg,borderRadius:44}}><Avatar user={user} size={80}/></View>
        <Pressable onPress={()=>setMsg(isMe?'Editar perfil abre quando a API voltar — nada foi alterado.':'Seguir abre quando a API voltar — nada foi alterado.')}
          style={{backgroundColor:isMe?theme.button:theme.text,borderRadius:radius.pill,paddingVertical:9,paddingHorizontal:18}}>
          <Text style={{color:isMe?theme.buttonText:theme.bg,fontWeight:'800'}}>{isMe?'Editar perfil':'Seguir'}</Text></Pressable>
      </View>
      <View style={{flexDirection:'row',gap:6,alignItems:'center'}}><Text style={{color:theme.text,fontWeight:'800',fontSize:20}}>{user.name}</Text><Seals user={user}/></View>
      <Text style={{color:theme.muted}}>@{user.username}</Text>
      {user.humanReal?<View style={{alignSelf:'flex-start',backgroundColor:theme.surface,borderRadius:radius.pill,paddingVertical:5,paddingHorizontal:11}}>
        <Text style={{color:theme.human,fontWeight:'700',fontSize:12}}>Humano real</Text></View>:null}
      {user.bio?<Text style={{color:theme.text,lineHeight:20}}>{user.bio}</Text>:null}
      <View style={{flexDirection:'row',gap:18,paddingVertical:4}}>
        <Text style={{color:theme.muted}}><Text style={{color:theme.text,fontWeight:'800'}}>{user.following??0}</Text> Seguindo</Text>
        <Text style={{color:theme.muted}}><Text style={{color:theme.text,fontWeight:'800'}}>{user.followers??0}</Text> Seguidores</Text>
      </View>
      {msg?<Pressable onPress={()=>setMsg(null)}><Text style={{color:theme.muted}}>{msg}</Text></Pressable>:null}
      <View style={{flexDirection:'row',gap:8,paddingVertical:10}}>
        {CATS.map(c=><Pressable key={c} onPress={()=>setCat(c)}
          style={{flexDirection:'row',alignItems:'center',gap:4,height:36,paddingHorizontal:16,borderRadius:radius.pill,backgroundColor:cat===c?theme.publish:theme.button}}>
          <Text style={{color:cat===c?theme.publishText:theme.buttonText,fontWeight:'700',fontSize:13.5}}>{c}</Text>
          {c==='Posts'?<ChevronDown size={15} color={cat===c?theme.publishText:theme.buttonText}/>:null}</Pressable>)}
      </View>
    </View>
  </View>;
  return <View style={{flex:1,backgroundColor:theme.bg}}>
    <FlatList data={shown} keyExtractor={p=>p.id} ListHeaderComponent={header} contentContainerStyle={{paddingBottom:110}}
      renderItem={({item})=><PostCard post={item} onActionError={setMsg}/>}
      ListEmptyComponent={<EmptyState title={`Nenhum item em ${cat}`} body="Quando houver conteúdo aqui, ele aparece nesta lista."/>}/>
  </View>;
}
