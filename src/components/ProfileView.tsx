import React, { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, Share, Text, TextInput, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { safeBack } from '@/state/nav';
import { Ban, Bell, BellRing, CalendarDays, Camera, ChevronDown, ChevronLeft, Flag, Link2, MapPin, MessageCircle, MoreHorizontal, Search, Settings, Share as ShareIcon, VolumeX } from 'lucide-react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { reportPost, startConversation, toggleBlockUser, toggleFollow, toggleMuteUser, updateProfile, uploadMedia } from '@/api/client';
import type { Post, User } from '@/api/types';
import { useAppState } from '@/state/AppState';
import { radius, spacing, useTheme } from '@/theme';
import { Avatar, EmptyState, GlassSurface, Seals, Sheet, SkeletonPosts } from './ui';
import { PostCard } from './PostCard';
import { MediaFullscreen } from './MediaFullscreen';

const CATS=['Posts','Respostas','Mídia','Colab','Destaques'];
/** Perfil como o site: banner, avatar grande, nome/@/bio, contadores, categorias em botões cinza. */
export function ProfileView({user,posts,isMe,notice,loading,onRetry}:
  {user:User|null;posts:Post[];isMe?:boolean;notice?:string;loading?:boolean;onRetry?:()=>void}){
  const {theme,liquidGlass}=useTheme(); const {state,refresh,signedIn}=useAppState(); const insets=useSafeAreaInsets();
  const [scrolled,setScrolled]=useState(false);
  const [cat,setCat]=useState('Posts'); const [sort,setSort]=useState<'recentes'|'populares'>('recentes'); const [sortOpen,setSortOpen]=useState(false); const [msg,setMsg]=useState<string|null>(null);
  const [following,setFollowing]=useState(false); const [busy,setBusy]=useState(false);
  const [edit,setEdit]=useState(false);
  const [name,setName]=useState(''); const [bio,setBio]=useState('');
  const [avatar,setAvatar]=useState(''); const [banner,setBanner]=useState('');
  const [avatarPreview,setAvatarPreview]=useState<string|null>(null);
  const [bannerPreview,setBannerPreview]=useState<string|null>(null);
  const [location,setLocation]=useState(''); const [website,setWebsite]=useState('');
  const [options,setOptions]=useState(false);
  const [notify,setNotify]=useState(false);
  const notifyKey=user?`scorp.profileNotify.${user.username}`:null;
  useEffect(()=>{ if(!notifyKey) return; let alive=true;
    AsyncStorage.getItem(notifyKey)
      .then(v=>{ if(alive) setNotify(v==='1'); }).catch(()=>{});
    return ()=>{ alive=false; }; },[notifyKey]);
  const toggleNotify=()=>{ if(!user) return; const next=!notify; setNotify(next);
    AsyncStorage.setItem(`scorp.profileNotify.${user.username}`,next?'1':'0').catch(()=>{});
    setMsg(next?`Você vai receber avisos dos posts de @${user.username}.`
      :`Avisos de @${user.username} desligados.`); }; const [birthDate,setBirthDate]=useState(''); const [full,setFull]=useState<string|null>(null);
  useEffect(()=>{ if(user&&state.me) setFollowing((state.followEdges[state.me.id]??[]).includes(user.id)); },
    [user?.id,state.me?.id,state.followEdges]);
  if(!user) return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:theme.bg}}>
    <View style={{width:'100%',height:192,backgroundColor:theme.bannerEmpty}}>
      <View style={{position:'absolute',top:16,left:12,right:12,flexDirection:'row',justifyContent:'space-between'}}>
        <Pressable onPress={()=>safeBack()} hitSlop={8} style={{backgroundColor:'rgba(0,0,0,0.55)',borderRadius:999,padding:8}}><ChevronLeft size={22} color="#fff"/></Pressable>
        <Pressable onPress={()=>router.push('/(tabs)/buscar' as any)} hitSlop={8} style={{backgroundColor:'rgba(0,0,0,0.55)',borderRadius:999,padding:8}}><Search size={20} color="#fff"/></Pressable>
      </View>
    </View>
    <View style={{paddingHorizontal:spacing.lg,gap:8}}>
      <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'flex-end',marginTop:-34}}>
        <View style={{borderWidth:4,borderColor:theme.bg,borderRadius:44}}><Avatar size={80}/></View>
        {!signedIn?<Pressable onPress={()=>router.push('/login' as any)}
          style={{backgroundColor:theme.button,borderRadius:radius.pill,height:36,paddingHorizontal:16,justifyContent:'center'}}>
          <Text style={{color:theme.buttonText,fontWeight:'700',fontSize:13.5}}>Entrar</Text></Pressable>:null}
      </View>
      <Text style={{color:theme.text,fontWeight:'800',fontSize:20}}>{loading?'Carregando perfil…':'Perfil não encontrado'}</Text>
      <Text style={{color:theme.muted}}>{notice??'Confira o @ e tente de novo.'}</Text>
      {onRetry&&!loading?<Pressable onPress={onRetry} style={{alignSelf:'flex-start',backgroundColor:theme.button,borderRadius:radius.pill,paddingVertical:8,paddingHorizontal:16,marginTop:8}}>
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
    <View style={{gap:8}}><Text style={{color:theme.muted,fontWeight:'700',fontSize:13}}>{label}</Text>
      <TextInput value={value} onChangeText={set} placeholder={ph} placeholderTextColor={theme.faint}
        autoCapitalize="none" style={{backgroundColor:theme.input,color:theme.text,borderRadius:radius.md,paddingHorizontal:16,height:48,fontSize:15}}/></View>);
  const header=<View>
    <View>
      {user.bannerUrl?<Pressable onPress={()=>isMe?openEdit():setFull(user.bannerUrl!)}>
          <Image source={{uri:user.bannerUrl}} style={{width:'100%',height:192,backgroundColor:theme.bannerEmpty}} contentFit="cover"/></Pressable>
        :<View style={{width:'100%',height:192,backgroundColor:theme.bannerEmpty}}/>}
      <View style={{position:'absolute',top:insets.top+16,left:12,right:12,flexDirection:'row',justifyContent:'space-between'}}>
        <Pressable onPress={()=>safeBack()} hitSlop={8} style={{backgroundColor:'rgba(0,0,0,0.55)',borderRadius:999,padding:8}}><ChevronLeft size={22} color="#fff"/></Pressable>
        {isMe?<Pressable onPress={()=>router.push('/configuracoes' as any)} hitSlop={8} style={{backgroundColor:'rgba(0,0,0,0.55)',borderRadius:999,padding:8}}><Settings size={20} color="#fff"/></Pressable>
          :<Pressable onPress={()=>router.push('/(tabs)/buscar' as any)} hitSlop={8} style={{backgroundColor:'rgba(0,0,0,0.55)',borderRadius:999,padding:8}}><Search size={20} color="#fff"/></Pressable>}
      </View>
    </View>
    <View style={{paddingHorizontal:spacing.lg,gap:8}}>
      <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'flex-end',marginTop:-34}}>
        <Pressable onPress={isMe?openEdit:()=>user.avatarUrl&&setFull(user.avatarUrl)} style={{borderWidth:4,borderColor:theme.bg,borderRadius:44}}>
          <Avatar user={user} size={80}/>
          {isMe?<View style={{position:'absolute',right:-2,bottom:-2,backgroundColor:theme.button,borderRadius:999,padding:8,borderWidth:2,borderColor:theme.bg}}>
            <Camera size={14} color={theme.text}/></View>:null}
        </Pressable>
        <View style={{flexDirection:'row',gap:8,alignItems:'center'}}>
          {!isMe?<>
            <Pressable onPress={toggleNotify} hitSlop={6}
              accessibilityLabel={notify?'Desligar avisos deste perfil':'Ligar avisos deste perfil'}
              accessibilityState={{selected:notify}}
              style={{width:38,height:38,borderRadius:999,backgroundColor:theme.button,
                alignItems:'center',justifyContent:'center'}}>
              {notify?<BellRing size={18} color={theme.buttonText}/>
                :<Bell size={18} color={theme.buttonText}/>}</Pressable>
            <Pressable onPress={()=>setOptions(true)} hitSlop={6} accessibilityLabel="Opções do perfil"
              style={{width:38,height:38,borderRadius:999,backgroundColor:theme.button,
                alignItems:'center',justifyContent:'center'}}>
              <MoreHorizontal size={18} color={theme.buttonText}/></Pressable>
          </>:<Pressable onPress={openEdit} disabled={busy}
            style={{backgroundColor:theme.button,borderRadius:radius.pill,height:38,paddingHorizontal:16,justifyContent:'center'}}>
            <Text style={{color:theme.buttonText,fontWeight:'600',fontSize:14}}>Editar perfil</Text></Pressable>}
        </View>
      </View>
      <View style={{flexDirection:'row',gap:6,alignItems:'center'}}>
        <Text numberOfLines={1} style={{color:theme.text,fontWeight:'700',fontSize:20,flexShrink:1}}>{user.name}</Text>
        <Seals user={user}/>
      </View>
      <Text style={{color:theme.muted}}>@{user.username}</Text>
      {user.humanReal?<View style={{alignSelf:'flex-start',backgroundColor:theme.surface,borderRadius:radius.pill,paddingVertical:4,paddingHorizontal:12}}>
        <Text style={{color:theme.human,fontWeight:'700',fontSize:12}}>Humano real</Text></View>:null}
      {user.bio?<Text style={{color:theme.text,lineHeight:20}}>{user.bio}</Text>:null}
      <View style={{flexDirection:'row',flexWrap:'wrap',gap:16,paddingTop:4}}>
        {user.location?<Text style={{color:theme.muted}}><MapPin size={14} color={theme.muted}/> {user.location}</Text>:null}
        {user.website?<Text style={{color:theme.muted}}><Link2 size={14} color={theme.muted}/> {user.website}</Text>:null}
        {user.birthDate?<Text style={{color:theme.muted}}><CalendarDays size={14} color={theme.muted}/> Nasceu em {user.birthDate}</Text>:null}
        {user.joinedDate?<Text style={{color:theme.muted}}><CalendarDays size={14} color={theme.muted}/> Entrou em {user.joinedDate}</Text>:null}
      </View>
      <View style={{flexDirection:'row',gap:16,paddingVertical:4}}>
        <Pressable onPress={()=>router.push(`/seguidores/${user.username}` as any)}>
          <Text style={{color:theme.muted}}><Text style={{color:theme.text,fontWeight:'800'}}>{user.following??0}</Text> Seguindo</Text></Pressable>
        <Pressable onPress={()=>router.push(`/seguidores/${user.username}` as any)}>
          <Text style={{color:theme.muted}}><Text style={{color:theme.text,fontWeight:'800'}}>{user.followers??0}</Text> Seguidores</Text></Pressable>
        <Text style={{color:theme.muted}}><Text style={{color:theme.text,fontWeight:'800'}}>{mine.filter(p=>!p.replyToId).length}</Text> Posts</Text>
      </View>
      {!isMe?<View style={{flexDirection:'row',gap:10,paddingTop:6}}>
        <Pressable onPress={doMessage} disabled={busy} accessibilityLabel="Mensagem"
          style={{flex:1,height:44,borderRadius:radius.pill,backgroundColor:theme.button,
            flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8}}>
          <MessageCircle size={17} color={theme.buttonText}/>
          <Text style={{color:theme.buttonText,fontWeight:'600',fontSize:14.5}}>Mensagem</Text>
        </Pressable>
        <Pressable onPress={doFollow} disabled={busy}
          accessibilityLabel={following?'Seguindo':'Seguir'}
          style={{flex:1,height:44,borderRadius:radius.pill,
            backgroundColor:following?theme.button:theme.publish,
            alignItems:'center',justifyContent:'center'}}>
          {busy?<ActivityIndicator color={following?theme.muted:theme.publishText}/>
            :<Text style={{color:following?theme.buttonText:theme.publishText,
                fontWeight:'600',fontSize:14.5}}>{following?'Seguindo':'Seguir'}</Text>}
        </Pressable>
      </View>:null}
      {msg?<Pressable onPress={()=>setMsg(null)}><Text style={{color:theme.muted,lineHeight:19}}>{msg}</Text></Pressable>:null}
      <FlatList horizontal showsHorizontalScrollIndicator={false} data={CATS} keyExtractor={c=>c}
        contentContainerStyle={{gap:12,paddingVertical:12,alignItems:'center'}}
        renderItem={({item:c})=>{ const active=cat===c;
          const inner=<>
            <Text style={{color:liquidGlass&&active?theme.text:active?theme.publishText:theme.buttonText,fontWeight:'600',fontSize:13.5}}>{c}</Text>
            {c==='Posts'?<ChevronDown size={15} color={liquidGlass&&active?theme.text:active?theme.publishText:theme.buttonText}/>:null}</>;
          return <Pressable onPress={()=>c==='Posts'&&cat==='Posts'?setSortOpen(true):setCat(c)}>
            {liquidGlass&&active
              ?<GlassSurface style={{flexDirection:'row',alignItems:'center',gap:4,height:36,paddingHorizontal:16}}>{inner}</GlassSurface>
              :<View style={{flexDirection:'row',alignItems:'center',gap:4,height:36,paddingHorizontal:16,borderRadius:radius.pill,backgroundColor:active?theme.publish:theme.button}}>{inner}</View>}
          </Pressable>; }}/>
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
      <View style={{height:54,flexDirection:'row',alignItems:'center',gap:16,paddingHorizontal:12}}>
        <Pressable onPress={()=>safeBack()} hitSlop={8} accessibilityLabel="Voltar"
          style={{padding:8}}><ChevronLeft size={24} color={theme.text}/></Pressable>
        <View style={{flex:1,minWidth:0}}>
          <View style={{flexDirection:'row',gap:4,alignItems:'center'}}>
            <Text numberOfLines={1} style={{color:theme.text,fontWeight:'700',fontSize:17,flexShrink:1}}>{user.name}</Text>
            <Seals user={user}/>
          </View>
          <Text numberOfLines={1} style={{color:theme.muted,fontSize:13}}>{postTotal} {postTotal===1?'post':'posts'}</Text>
        </View>
        <Pressable onPress={()=>router.push('/(tabs)/buscar' as any)} hitSlop={8} accessibilityLabel="Buscar"
          style={{padding:8}}><Search size={21} color={theme.text}/></Pressable>
        {isMe?<Pressable onPress={()=>router.push('/configuracoes' as any)} hitSlop={8} accessibilityLabel="Configurações"
          style={{padding:8}}><Settings size={21} color={theme.text}/></Pressable>
          :<Pressable onPress={()=>setOptions(true)} hitSlop={8} accessibilityLabel="Opções do perfil"
            style={{padding:8}}><MoreHorizontal size={21} color={theme.text}/></Pressable>}
      </View>
    </View>:null}
    <Sheet visible={sortOpen} onClose={()=>setSortOpen(false)}><View style={{gap:8}}>
      <Text style={{color:theme.text,fontWeight:'800',fontSize:19,paddingBottom:8}}>Ordenar posts</Text>
      {([['recentes','Mais recentes'],['populares','Mais populares']] as const).map(([v,l])=>
        <Pressable key={v} onPress={()=>{ setSort(v); setSortOpen(false); }}
          style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center',backgroundColor:sort===v?theme.surfaceMuted:theme.button,borderRadius:16,paddingHorizontal:16,height:52}}>
          <Text style={{color:theme.text,fontWeight:'700',fontSize:15}}>{l}</Text>
          {sort===v?<Text style={{color:theme.text,fontWeight:'800'}}>✓</Text>:null}</Pressable>)}
    </View></Sheet>
    <Sheet visible={edit} onClose={()=>setEdit(false)}>
      <View style={{gap:16}}>
        <Text style={{color:theme.text,fontWeight:'800',fontSize:19}}>Editar perfil</Text>
        {field('Nome',name,setName,'Seu nome')}
        {field('Bio',bio,setBio,'Fale de você')}
        <Text style={{color:theme.muted,fontWeight:'700',fontSize:13}}>Banner</Text>
        <Pressable onPress={()=>pickPhoto('banner')} disabled={busy}>
          {bannerPreview?<Image source={{uri:bannerPreview}} style={{width:'100%',height:110,borderRadius:16,backgroundColor:theme.surface}} contentFit="cover"/>
            :<View style={{width:'100%',height:110,borderRadius:16,backgroundColor:theme.bannerEmpty,alignItems:'center',justifyContent:'center',gap:8}}>
              <Camera size={24} color={theme.muted}/><Text style={{color:theme.muted,fontWeight:'700'}}>Escolher banner da galeria</Text></View>}
        </Pressable>
        <Text style={{color:theme.muted,fontWeight:'700',fontSize:13}}>Foto de perfil</Text>
        <Pressable onPress={()=>pickPhoto('avatar')} disabled={busy} style={{alignSelf:'flex-start'}}>
          {avatarPreview?<Image source={{uri:avatarPreview}} style={{width:88,height:88,borderRadius:44,backgroundColor:theme.surface}} contentFit="cover"/>
            :<View style={{width:88,height:88,borderRadius:44,backgroundColor:theme.surfaceMuted,alignItems:'center',justifyContent:'center'}}>
              <Camera size={26} color={theme.muted}/></View>}
          <View style={{position:'absolute',right:0,bottom:0,backgroundColor:theme.button,borderRadius:999,padding:8,borderWidth:2,borderColor:theme.modal}}>
            <Camera size={15} color={theme.text}/></View>
        </Pressable>
        <Text style={{color:theme.muted,fontSize:13,lineHeight:18}}>Toque na foto ou no banner para escolher da galeria. A imagem sobe para o servidor e aparece no app e no site.</Text>
        {field('Localização',location,setLocation,'Cidade, Brasil')}
        {field('Site',website,setWebsite,'https://…')}
        {field('Data de nascimento',birthDate,setBirthDate,'DD/MM/AAAA')}
        <Text style={{color:theme.muted,fontSize:13}}>@{user.username} · para trocar o @, vá em Configurações → Sua conta.</Text>
        <View style={{flexDirection:'row',gap:12}}>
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
    <MediaFullscreen uri={full} user={user} onClose={()=>setFull(null)}/>
    <Sheet visible={options} onClose={()=>setOptions(false)}>
      <View style={{gap:4}}>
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
      style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:16,paddingVertical:12,opacity:pressed?0.6:1})}>
      {icon}<Text style={{color:danger?theme.danger:theme.text,fontWeight:'600',fontSize:15.5}}>{label}</Text></Pressable>;
  }
}
