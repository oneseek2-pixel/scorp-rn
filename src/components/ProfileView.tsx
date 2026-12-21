import React, { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Modal, Pressable, ScrollView, Share, Text, TextInput, View, useWindowDimensions } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Ban, CalendarDays, Camera, ChevronDown, ChevronLeft, Flag, Link2, MapPin, MessageCircle, MoreHorizontal, Search, Settings, Share as ShareIcon, VolumeX, X } from 'lucide-react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { reportPost, startConversation, toggleBlockUser, toggleFollow, toggleMuteUser, updateProfile, uploadMedia } from '@/api/client';
import type { Post, User } from '@/api/types';
import { useAppState } from '@/state/AppState';
import { radius, spacing, useTheme } from '@/theme';
import { Avatar, EmptyState, Seals, Sheet, SkeletonPosts } from './ui';
import { PostCard } from './PostCard';

const CATS=['Posts','Respostas','Mídia','Colab','Destaques'];
/** Perfil como o site: banner, avatar grande, nome/@/bio, contadores, categorias em botões cinza. */
export function ProfileView({user,posts,isMe,notice,loading,onRetry}:
  {user:User|null;posts:Post[];isMe?:boolean;notice?:string;loading?:boolean;onRetry?:()=>void}){
  const {theme}=useTheme(); const {state,refresh,signedIn}=useAppState(); const insets=useSafeAreaInsets();
  const [scrolled,setScrolled]=useState(false);
  const [cat,setCat]=useState('Posts'); const [sort,setSort]=useState<'recentes'|'populares'>('recentes'); const [sortOpen,setSortOpen]=useState(false); const [msg,setMsg]=useState<string|null>(null);
  const [following,setFollowing]=useState(false); const [busy,setBusy]=useState(false);
  const [edit,setEdit]=useState(false);
  const [name,setName]=useState(''); const [bio,setBio]=useState('');
  const [avatar,setAvatar]=useState(''); const [banner,setBanner]=useState('');
  const [avatarPreview,setAvatarPreview]=useState<string|null>(null);
  const [bannerPreview,setBannerPreview]=useState<string|null>(null);
  const [location,setLocation]=useState(''); const [website,setWebsite]=useState('');
  const [options,setOptions]=useState(false); const [birthDate,setBirthDate]=useState(''); const [full,setFull]=useState<string|null>(null); const win=useWindowDimensions();
  useEffect(()=>{ if(user&&state.me) setFollowing((state.followEdges[state.me.id]??[]).includes(user.id)); },
    [user?.id,state.me?.id,state.followEdges]);
  if(!user) return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:theme.bg}}>
    <View style={{width:'100%',height:192,backgroundColor:theme.bannerEmpty}}>
      <View style={{position:'absolute',top:10,left:12,right:12,flexDirection:'row',justifyContent:'space-between'}}>
        <Pressable onPress={()=>router.back()} hitSlop={8} style={{backgroundColor:'rgba(0,0,0,0.55)',borderRadius:999,padding:7}}><ChevronLeft size={22} color="#fff"/></Pressable>
        <Pressable onPress={()=>router.push('/(tabs)/buscar' as any)} hitSlop={8} style={{backgroundColor:'rgba(0,0,0,0.55)',borderRadius:999,padding:8}}><Search size={20} color="#fff"/></Pressable>
      </View>
    </View>
    <View style={{paddingHorizontal:spacing.lg,gap:6}}>
      <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'flex-end',marginTop:-34}}>
        <View style={{borderWidth:4,borderColor:theme.bg,borderRadius:44}}><Avatar size={80}/></View>
        {!signedIn?<Pressable onPress={()=>router.push('/login' as any)}
          style={{backgroundColor:theme.button,borderRadius:radius.pill,height:36,paddingHorizontal:16,justifyContent:'center'}}>
          <Text style={{color:theme.buttonText,fontWeight:'700',fontSize:13.5}}>Entrar</Text></Pressable>:null}
      </View>
      <Text style={{color:theme.text,fontWeight:'800',fontSize:20}}>{loading?'Carregando perfil…':'Perfil não encontrado'}</Text>
      <Text style={{color:theme.muted}}>{notice??'Confira o @ e tente de novo.'}</Text>
      {onRetry&&!loading?<Pressable onPress={onRetry} style={{alignSelf:'flex-start',backgroundColor:theme.button,borderRadius:radius.pill,paddingVertical:9,paddingHorizontal:18,marginTop:8}}>
        <Text style={{color:theme.buttonText,fontWeight:'700'}}>Tentar de novo</Text></Pressable>:null}
    </View>
    {loading?<SkeletonPosts count={2}/>:null}
  </SafeAreaView>;
  const mine=posts.filter(p=>p.author.id===user.id);
  const shown=cat==='Posts'?mine.filter(p=>!p.replyToId).sort((a,b)=>Number(!!b.pinned)-Number(!!a.pinned)||(sort==='populares'?b.likes-a.likes:0))
    :cat==='Respostas'?mine.filter(p=>p.replyToId)
    :cat==='Mídia'?mine.filter(p=>p.media.length)
    :cat==='Colab'?posts.filter(p=>p.coAuthorIds.includes(user.id))
    :mine.filter(p=>p.highlighted||p.likes>0).sort((a,b)=>b.likes-a.likes);
  const doFollow=async()=>{
    if(!signedIn) return router.push('/login' as any);
    const next=!following; setFollowing(next); setBusy(true);
    try{ await toggleFollow(user.id); refresh(true); }
    catch(e:any){ setFollowing(!next); setMsg(e?.message??'Não foi possível seguir agora.'); }
    finally{ setBusy(false); }
  };
  const doMessage=async()=>{
    if(!signedIn) return router.push('/login' as any);
    setBusy(true);
    try{ const id=await startConversation(user.id); await refresh(true); router.push(`/conversa/${id}` as any); }
    catch(e:any){ setMsg(e?.message??'Não foi possível abrir a conversa.'); }
    finally{ setBusy(false); }
  };
  const openEdit=()=>{ setName(user.name); setBio(user.bio??''); setAvatar(''); setBanner('');
    setAvatarPreview(user.avatarUrl??null); setBannerPreview(user.bannerUrl??null);
    setLocation(user.location??''); setWebsite(user.website??''); setBirthDate(user.birthDate??''); setEdit(true); };
  // Foto de perfil/banner: galeria -> upload real -> URL do servidor salva no perfil.
  const pickPhoto=async(kind:'avatar'|'banner')=>{
    const perm=await ImagePicker.requestMediaLibraryPermissionsAsync();
    if(!perm.granted){ setMsg('Permita o acesso às fotos para escolher a imagem.'); return; }
    const r=await ImagePicker.launchImageLibraryAsync({mediaTypes:['images'],quality:0.85,
      allowsEditing:true,aspect:kind==='avatar'?[1,1]:[3,1]});
    if(r.canceled||!r.assets?.[0]) return;
    const a=r.assets[0];
    if(kind==='avatar') setAvatarPreview(a.uri); else setBannerPreview(a.uri);
    setBusy(true); setMsg(kind==='avatar'?'Enviando foto de perfil…':'Enviando banner…');
    try{
      const url=await uploadMedia(a.uri,a.mimeType??'image/jpeg',
        a.fileName??`${kind}-${Date.now()}.jpg`);
      if(kind==='avatar'){ setAvatar(url); setAvatarPreview(url); }
      else { setBanner(url); setBannerPreview(url); }
      setMsg(kind==='avatar'?'Foto enviada. Toque em Salvar para aplicar.':'Banner enviado. Toque em Salvar para aplicar.');
    }catch(e:any){ setMsg(e?.message??'Não foi possível enviar a foto agora.'); }
    finally{ setBusy(false); }
  };
  const saveEdit=async()=>{
    setBusy(true);
    try{ await updateProfile({name:name.trim()||user.name,bio:bio.trim(),location:location.trim(),website:website.trim(),birthDate:birthDate.trim(),
      ...(avatar.trim()?{avatar:avatar.trim()}:{}),...(banner.trim()?{banner:banner.trim()}:{})});
      setEdit(false); setMsg('Perfil atualizado.'); await refresh(); }
    catch(e:any){ setMsg(e?.message??'Não foi possível salvar o perfil.'); }
    finally{ setBusy(false); }
  };
  const field=(label:string,value:string,set:(v:string)=>void,ph:string)=>(
    <View style={{gap:6}}><Text style={{color:theme.muted,fontWeight:'700',fontSize:13}}>{label}</Text>
      <TextInput value={value} onChangeText={set} placeholder={ph} placeholderTextColor={theme.faint}
        autoCapitalize="none" style={{backgroundColor:theme.input,color:theme.text,borderRadius:radius.md,paddingHorizontal:14,height:48,fontSize:15}}/></View>);
  const header=<View>
    <View>
      {user.bannerUrl?<Pressable onPress={()=>isMe?openEdit():setFull(user.bannerUrl!)}>
          <Image source={{uri:user.bannerUrl}} style={{width:'100%',height:192,backgroundColor:theme.bannerEmpty}} contentFit="cover"/></Pressable>
        :<View style={{width:'100%',height:192,backgroundColor:theme.bannerEmpty}}/>}
      <View style={{position:'absolute',top:10,left:12,right:12,flexDirection:'row',justifyContent:'space-between'}}>
        <Pressable onPress={()=>router.back()} hitSlop={8} style={{backgroundColor:'rgba(0,0,0,0.55)',borderRadius:999,padding:7}}><ChevronLeft size={22} color="#fff"/></Pressable>
        {isMe?<Pressable onPress={()=>router.push('/configuracoes' as any)} hitSlop={8} style={{backgroundColor:'rgba(0,0,0,0.55)',borderRadius:999,padding:7}}><Settings size={20} color="#fff"/></Pressable>
          :<Pressable onPress={()=>router.push('/(tabs)/buscar' as any)} hitSlop={8} style={{backgroundColor:'rgba(0,0,0,0.55)',borderRadius:999,padding:8}}><Search size={20} color="#fff"/></Pressable>}
      </View>
    </View>
    <View style={{paddingHorizontal:spacing.lg,gap:6}}>
      <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'flex-end',marginTop:-34}}>
        <Pressable onPress={isMe?openEdit:()=>user.avatarUrl&&setFull(user.avatarUrl)} style={{borderWidth:4,borderColor:theme.bg,borderRadius:44}}>
          <Avatar user={user} size={80}/>
          {isMe?<View style={{position:'absolute',right:-2,bottom:-2,backgroundColor:theme.button,borderRadius:999,padding:6,borderWidth:2,borderColor:theme.bg}}>
            <Camera size={14} color={theme.text}/></View>:null}
        </Pressable>
        <View style={{flexDirection:'row',gap:8,alignItems:'center'}}>
          {!isMe?<Pressable onPress={()=>setOptions(true)} hitSlop={6} accessibilityLabel="Opções do perfil"
            style={{borderWidth:1,borderColor:theme.border,borderRadius:999,padding:9}}>
            <MoreHorizontal size={18} color={theme.text}/></Pressable>:null}
          {!isMe?<Pressable onPress={doMessage} disabled={busy} hitSlop={6}
            style={{borderWidth:1,borderColor:theme.border,borderRadius:999,padding:9}}>
            <MessageCircle size={18} color={theme.text}/></Pressable>:null}
          <Pressable onPress={isMe?openEdit:doFollow} disabled={busy}
            style={{backgroundColor:isMe||following?theme.button:theme.text,borderRadius:radius.pill,paddingVertical:9,paddingHorizontal:18,minWidth:96,alignItems:'center'}}>
            {busy?<ActivityIndicator color={theme.muted}/>:<Text style={{color:isMe||following?theme.buttonText:theme.bg,fontWeight:'800'}}>
              {isMe?'Editar perfil':following?'Seguindo':'Seguir'}</Text>}</Pressable>
        </View>
      </View>
      <View style={{flexDirection:'row',gap:6,alignItems:'center'}}><Text style={{color:theme.text,fontWeight:'800',fontSize:20}}>{user.name}</Text><Seals user={user}/></View>
      <Text style={{color:theme.muted}}>@{user.username}</Text>
      {user.humanReal?<View style={{alignSelf:'flex-start',backgroundColor:theme.surface,borderRadius:radius.pill,paddingVertical:5,paddingHorizontal:11}}>
        <Text style={{color:theme.human,fontWeight:'700',fontSize:12}}>Humano real</Text></View>:null}
      {user.bio?<Text style={{color:theme.text,lineHeight:20}}>{user.bio}</Text>:null}
      <View style={{flexDirection:'row',flexWrap:'wrap',gap:14,paddingTop:2}}>
        {user.location?<Text style={{color:theme.muted}}><MapPin size={14} color={theme.muted}/> {user.location}</Text>:null}
        {user.website?<Text style={{color:theme.muted}}><Link2 size={14} color={theme.muted}/> {user.website}</Text>:null}
        {user.birthDate?<Text style={{color:theme.muted}}><CalendarDays size={14} color={theme.muted}/> Nasceu em {user.birthDate}</Text>:null}
        {user.joinedDate?<Text style={{color:theme.muted}}><CalendarDays size={14} color={theme.muted}/> Entrou em {user.joinedDate}</Text>:null}
      </View>
      <View style={{flexDirection:'row',gap:18,paddingVertical:4}}>
        <Pressable onPress={()=>router.push(`/seguidores/${user.username}` as any)}>
          <Text style={{color:theme.muted}}><Text style={{color:theme.text,fontWeight:'800'}}>{user.following??0}</Text> Seguindo</Text></Pressable>
        <Pressable onPress={()=>router.push(`/seguidores/${user.username}` as any)}>
          <Text style={{color:theme.muted}}><Text style={{color:theme.text,fontWeight:'800'}}>{user.followers??0}</Text> Seguidores</Text></Pressable>
        <Text style={{color:theme.muted}}><Text style={{color:theme.text,fontWeight:'800'}}>{mine.filter(p=>!p.replyToId).length}</Text> Posts</Text>
      </View>
      {msg?<Pressable onPress={()=>setMsg(null)}><Text style={{color:theme.muted,lineHeight:19}}>{msg}</Text></Pressable>:null}
      <FlatList horizontal showsHorizontalScrollIndicator={false} data={CATS} keyExtractor={c=>c}
        contentContainerStyle={{gap:8,paddingVertical:10}}
        renderItem={({item:c})=><Pressable onPress={()=>c==='Posts'&&cat==='Posts'?setSortOpen(true):setCat(c)}
          style={{flexDirection:'row',alignItems:'center',gap:4,height:36,paddingHorizontal:16,borderRadius:radius.pill,backgroundColor:cat===c?theme.publish:theme.button}}>
          <Text style={{color:cat===c?theme.publishText:theme.buttonText,fontWeight:'700',fontSize:13.5}}>{c}</Text>
          {c==='Posts'?<ChevronDown size={15} color={cat===c?theme.publishText:theme.buttonText}/>:null}</Pressable>}/>
    </View>
  </View>;
  const postTotal=mine.filter(p=>!p.replyToId).length;
  return <View style={{flex:1,backgroundColor:theme.bg}}>
    <FlatList data={shown} keyExtractor={p=>p.id} ListHeaderComponent={header} contentContainerStyle={{paddingBottom:110}}
      scrollEventThrottle={16}
      onScroll={e=>{ const y=e.nativeEvent.contentOffset.y; setScrolled(prev=>prev?y>120:y>150); }}
      renderItem={({item})=><PostCard post={item} onActionError={setMsg}/>}
      ListEmptyComponent={<EmptyState title={`Nenhum item em ${cat}`}
        body={cat==='Posts'?'Quando houver posts aqui, eles aparecem nesta lista.':`Nada em ${cat} por enquanto.`}/>}/>
    {scrolled?<View style={{position:'absolute',top:0,left:0,right:0,zIndex:20,
        paddingTop:insets.top,backgroundColor:theme.bg,
        borderBottomWidth:1,borderBottomColor:theme.border}}>
      <View style={{height:54,flexDirection:'row',alignItems:'center',gap:14,paddingHorizontal:12}}>
        <Pressable onPress={()=>router.back()} hitSlop={8} accessibilityLabel="Voltar"
          style={{padding:6}}><ChevronLeft size={24} color={theme.text}/></Pressable>
        <View style={{flex:1,minWidth:0}}>
          <View style={{flexDirection:'row',gap:5,alignItems:'center'}}>
            <Text numberOfLines={1} style={{color:theme.text,fontWeight:'800',fontSize:17,flexShrink:1}}>{user.name}</Text>
            <Seals user={user}/>
          </View>
          <Text numberOfLines={1} style={{color:theme.muted,fontSize:13}}>{postTotal} {postTotal===1?'post':'posts'}</Text>
        </View>
        <Pressable onPress={()=>router.push('/(tabs)/buscar' as any)} hitSlop={8} accessibilityLabel="Buscar"
          style={{padding:6}}><Search size={21} color={theme.text}/></Pressable>
        {isMe?<Pressable onPress={()=>router.push('/configuracoes' as any)} hitSlop={8} accessibilityLabel="Configurações"
          style={{padding:6}}><Settings size={21} color={theme.text}/></Pressable>
          :<Pressable onPress={()=>setOptions(true)} hitSlop={8} accessibilityLabel="Opções do perfil"
            style={{padding:6}}><MoreHorizontal size={21} color={theme.text}/></Pressable>}
      </View>
    </View>:null}
    <Sheet visible={sortOpen} onClose={()=>setSortOpen(false)}><View style={{gap:6}}>
      <Text style={{color:theme.text,fontWeight:'800',fontSize:19,paddingBottom:8}}>Ordenar posts</Text>
      {([['recentes','Mais recentes'],['populares','Mais populares']] as const).map(([v,l])=>
        <Pressable key={v} onPress={()=>{ setSort(v); setSortOpen(false); }}
          style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center',backgroundColor:sort===v?theme.surfaceMuted:theme.button,borderRadius:16,paddingHorizontal:16,height:52}}>
          <Text style={{color:theme.text,fontWeight:'700',fontSize:15}}>{l}</Text>
          {sort===v?<Text style={{color:theme.text,fontWeight:'800'}}>✓</Text>:null}</Pressable>)}
    </View></Sheet>
    <Sheet visible={edit} onClose={()=>setEdit(false)}>
      <View style={{gap:14}}>
        <Text style={{color:theme.text,fontWeight:'800',fontSize:19}}>Editar perfil</Text>
        {field('Nome',name,setName,'Seu nome')}
        {field('Bio',bio,setBio,'Fale de você')}
        <Text style={{color:theme.muted,fontWeight:'700',fontSize:13}}>Banner</Text>
        <Pressable onPress={()=>pickPhoto('banner')} disabled={busy}>
          {bannerPreview?<Image source={{uri:bannerPreview}} style={{width:'100%',height:110,borderRadius:16,backgroundColor:theme.surface}} contentFit="cover"/>
            :<View style={{width:'100%',height:110,borderRadius:16,backgroundColor:theme.bannerEmpty,alignItems:'center',justifyContent:'center',gap:6}}>
              <Camera size={24} color={theme.muted}/><Text style={{color:theme.muted,fontWeight:'700'}}>Escolher banner da galeria</Text></View>}
        </Pressable>
        <Text style={{color:theme.muted,fontWeight:'700',fontSize:13}}>Foto de perfil</Text>
        <Pressable onPress={()=>pickPhoto('avatar')} disabled={busy} style={{alignSelf:'flex-start'}}>
          {avatarPreview?<Image source={{uri:avatarPreview}} style={{width:88,height:88,borderRadius:44,backgroundColor:theme.surface}} contentFit="cover"/>
            :<View style={{width:88,height:88,borderRadius:44,backgroundColor:theme.surfaceMuted,alignItems:'center',justifyContent:'center'}}>
              <Camera size={26} color={theme.muted}/></View>}
          <View style={{position:'absolute',right:0,bottom:0,backgroundColor:theme.button,borderRadius:999,padding:7,borderWidth:2,borderColor:theme.modal}}>
            <Camera size={15} color={theme.text}/></View>
        </Pressable>
        <Text style={{color:theme.muted,fontSize:13,lineHeight:18}}>Toque na foto ou no banner para escolher da galeria. A imagem sobe para o servidor e aparece no app e no site.</Text>
        {field('Localização',location,setLocation,'Cidade, Brasil')}
        {field('Site',website,setWebsite,'https://…')}
        {field('Data de nascimento',birthDate,setBirthDate,'DD/MM/AAAA')}
        <Text style={{color:theme.muted,fontSize:13}}>@{user.username} · para trocar o @, vá em Configurações → Sua conta.</Text>
        <View style={{flexDirection:'row',gap:10}}>
          <Pressable disabled={busy} onPress={async()=>{ setBusy(true);
              try{ await updateProfile({avatar:''}); setAvatarPreview(null); setAvatar(''); setMsg('Foto de perfil removida.'); await refresh(); }
              catch(e:any){ setMsg(e?.message??'Não foi possível remover.'); } finally{ setBusy(false); } }}
            style={{flex:1,backgroundColor:theme.button,borderRadius:radius.pill,height:44,alignItems:'center',justifyContent:'center'}}>
            <Text style={{color:theme.buttonText,fontWeight:'700'}}>Remover foto</Text></Pressable>
          <Pressable disabled={busy} onPress={async()=>{ setBusy(true);
              try{ await updateProfile({banner:''}); setBannerPreview(null); setBanner(''); setMsg('Banner removido.'); await refresh(); }
              catch(e:any){ setMsg(e?.message??'Não foi possível remover.'); } finally{ setBusy(false); } }}
            style={{flex:1,backgroundColor:theme.button,borderRadius:radius.pill,height:44,alignItems:'center',justifyContent:'center'}}>
            <Text style={{color:theme.buttonText,fontWeight:'700'}}>Remover banner</Text></Pressable>
        </View>
        <Pressable onPress={saveEdit} disabled={busy}
          style={{backgroundColor:theme.publish,borderRadius:radius.pill,height:50,alignItems:'center',justifyContent:'center'}}>
          {busy?<ActivityIndicator color={theme.publishText}/>:<Text style={{color:theme.publishText,fontWeight:'800'}}>Salvar</Text>}</Pressable>
      </View>
    </Sheet>
    <Modal visible={!!full} transparent={false} animationType="fade" onRequestClose={()=>setFull(null)} statusBarTranslucent>
      <View style={{flex:1,backgroundColor:'#000'}}>
        <ScrollView style={{flex:1}} contentContainerStyle={{flexGrow:1,alignItems:'center',justifyContent:'center'}}
          maximumZoomScale={4} minimumZoomScale={1} centerContent>
          {full?<Pressable onPress={()=>setFull(null)}><Image source={{uri:full}} style={{width:win.width,height:win.height}} contentFit="contain"/></Pressable>:null}
        </ScrollView>
        <Pressable onPress={()=>setFull(null)} hitSlop={10} accessibilityLabel="Fechar imagem"
          style={{position:'absolute',top:48,left:16,backgroundColor:'rgba(0,0,0,0.55)',borderRadius:999,padding:9}}>
          <X size={24} color="#fff"/></Pressable>
      </View>
    </Modal>
    <Sheet visible={options} onClose={()=>setOptions(false)}>
      <View style={{gap:2}}>
        <Text style={{color:theme.muted,fontWeight:'700',fontSize:13,paddingBottom:8}}>@{user.username}</Text>
        {profileOpt(<ShareIcon size={21} color={theme.text}/>,'Compartilhar perfil',async()=>{
          await Share.share({message:`https://oneseek2-pixel.github.io/scorp-teste/#profile/${user.username}`}).catch(()=>{});
          return 'Link do perfil pronto para compartilhar.'; })}
        {profileOpt(<VolumeX size={21} color={theme.text}/>,`Silenciar @${user.username}`,
          async()=> (await toggleMuteUser(user.id))?`@${user.username} silenciado.`:`@${user.username} dessilenciado.`)}
        {profileOpt(<Flag size={21} color={theme.danger}/>,'Denunciar conta',
          async()=>{ await reportPost('',`Denúncia da conta @${user.username}`); return 'Denúncia enviada.'; },true)}
        {profileOpt(<Ban size={21} color={theme.danger}/>,'Bloquear conta',
          async()=> (await toggleBlockUser(user.id))?`@${user.username} bloqueado.`:`@${user.username} desbloqueado.`,true)}
      </View>
    </Sheet>
  </View>;
  function profileOpt(icon:React.ReactNode,label:string,fn:()=>Promise<string>,danger=false){
    return <Pressable key={label} onPress={async()=>{ setOptions(false);
        try{ setMsg(await fn()); refresh(true); }catch(e:any){ setMsg(e?.message??'Não foi possível agora.'); } }}
      style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:16,paddingVertical:13,opacity:pressed?0.6:1})}>
      {icon}<Text style={{color:danger?theme.danger:theme.text,fontWeight:'600',fontSize:15.5}}>{label}</Text></Pressable>;
  }
}
