import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Switch, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { Image } from 'expo-image';
import { BadgeCheck, Bell, Camera, ImagePlus, ChevronDown, ChevronRight, CircleHelp, EyeOff, FileLock2, Globe, Hand, Lock, LogOut, Palette, Search, ShieldCheck, UserRound, Users, UsersRound } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Avatar, Seals } from '@/components/ui';
import { changePassword, changeUsername, getCloseFriends, logout, saveSettings, setCloseFriends, updateProfile, uploadMedia } from '@/api/client';
import { useAppState } from '@/state/AppState';
import { radius, spacing, useTheme, type ThemeName } from '@/theme';

const THEME_LABELS:{key:ThemeName;label:string}[]=[{key:'preto',label:'Preto'},{key:'cinza',label:'Cinza'},{key:'branco',label:'Branco'}];
/** Configurações como o site, com cada seção funcionando de verdade. */
export default function Configuracoes(){
  const {theme,themeName,setThemeName,swipeGestures,setSwipeGestures,hideFeedMetrics,setHideFeedMetrics}=useTheme();
  const {state,setSignedIn,refresh}=useAppState();
  const [notice,setNotice]=useState<string|null>(null); const [q,setQ]=useState('');
  const [open,setOpen]=useState<string|null>(null); const [busy,setBusy]=useState(false);
  const [newUsername,setNewUsername]=useState(''); const [curPw,setCurPw]=useState(''); const [newPw,setNewPw]=useState('');
  const [closeIds,setCloseIds]=useState<string[]>(state.closeFriendIds);
  const [prefs,setPrefs]=useState<Record<string,any>>({});
  useEffect(()=>{ setPrefs(state.settings??{}); },[state.settings]);
  const setPref=(key:string,v:any)=>{ const next={...prefs,[key]:v}; setPrefs(next);
    run(async()=>{ await saveSettings({[key]:v}); return 'Preferência salva no servidor.'; }); };
  const prefRow=(key:string,title:string,sub:string)=>(
    <View style={{flexDirection:'row',alignItems:'center',gap:12,paddingVertical:8}}>
      <View style={{flex:1,gap:2}}><Text style={{color:theme.text,fontWeight:'700'}}>{title}</Text>
        <Text style={{color:theme.muted,fontSize:13,lineHeight:17}}>{sub}</Text></View>
      <Switch value={!!prefs[key]} onValueChange={v=>setPref(key,v)}
        trackColor={{false:theme.button,true:theme.text}} thumbColor={prefs[key]?theme.bg:'#fff'}/></View>);
  const me=state.me;
  useEffect(()=>{ getCloseFriends().then(setCloseIds).catch(()=>{}); },[]);
  const run=async(fn:()=>Promise<string>)=>{ setBusy(true); setNotice(null);
    try{ setNotice(await fn()); }catch(e:any){ setNotice(e?.message??'Não foi possível agora.'); }
    finally{ setBusy(false); } };
  const pickProfileImage=async(kind:'avatar'|'banner')=>{
    if(!me){ router.push('/login' as any); return; }
    const perm=await ImagePicker.requestMediaLibraryPermissionsAsync();
    if(!perm.granted){ setNotice('Permita o acesso às fotos para escolher a imagem.'); return; }
    const r=await ImagePicker.launchImageLibraryAsync({mediaTypes:['images'],quality:0.85,allowsEditing:true,aspect:kind==='avatar'?[1,1]:[3,1]});
    if(r.canceled||!r.assets?.[0]) return; const a=r.assets[0];
    run(async()=>{ const url=await uploadMedia(a.uri,a.mimeType??'image/jpeg',a.fileName??`${kind}-${Date.now()}.jpg`);
      await updateProfile(kind==='avatar'?{avatar:url}:{banner:url}); await refresh();
      return kind==='avatar'?'Foto de perfil atualizada.':'Banner atualizado.'; }); };
  const field=(ph:string,value:string,set:(v:string)=>void,secure=false)=>(
    <TextInput value={value} onChangeText={set} placeholder={ph} placeholderTextColor={theme.faint}
      autoCapitalize="none" secureTextEntry={secure}
      style={{backgroundColor:theme.input,color:theme.text,borderRadius:radius.md,paddingHorizontal:14,height:48,fontSize:15}}/>);
  const actionBtn=(label:string,onPress:()=>void)=>(
    <Pressable onPress={onPress} disabled={busy} style={{backgroundColor:theme.publish,borderRadius:radius.pill,height:46,alignItems:'center',justifyContent:'center'}}>
      {busy?<ActivityIndicator color={theme.publishText}/>:<Text style={{color:theme.publishText,fontWeight:'800'}}>{label}</Text>}</Pressable>);
  const userRow=(id:string,right?:React.ReactNode)=>{
    const u=state.users.find(x=>x.id===id); if(!u) return null;
    return <View key={id} style={{flexDirection:'row',alignItems:'center',gap:12,paddingVertical:8}}>
      <Avatar user={u} size={40} onPress={()=>router.push(`/perfil/${u.username}` as any)}/>
      <View style={{flex:1}}><View style={{flexDirection:'row',gap:5,alignItems:'center'}}>
        <Text style={{color:theme.text,fontWeight:'700'}}>{u.name}</Text><Seals user={u}/></View>
        <Text style={{color:theme.muted}}>@{u.username}</Text></View>{right}</View>;
  };
  const sections:{key:string;icon:React.ReactNode;title:string;sub:string;body?:React.ReactNode;href?:string}[]=[
    {key:'perfil',icon:<ImagePlus size={24} color={theme.text}/>,title:'Foto e banner do perfil',
      sub:'Adicionar imagem de banner e foto de perfil',
      body:<View style={{gap:12}}>
        {me?.bannerUrl?<Image source={{uri:me.bannerUrl}} style={{width:'100%',height:110,borderRadius:16,backgroundColor:theme.surface}} contentFit="cover"/>
          :<View style={{width:'100%',height:110,borderRadius:16,backgroundColor:theme.bannerEmpty,alignItems:'center',justifyContent:'center',gap:6}}>
            <Camera size={24} color={theme.muted}/><Text style={{color:theme.muted,fontWeight:'700'}}>Sem banner ainda</Text></View>}
        <Pressable onPress={()=>pickProfileImage('banner')} disabled={busy}
          style={{flexDirection:'row',gap:8,alignItems:'center',justifyContent:'center',backgroundColor:theme.publish,borderRadius:radius.pill,height:48}}>
          <ImagePlus size={19} color={theme.publishText}/>
          <Text style={{color:theme.publishText,fontWeight:'800'}}>Adicionar imagem de banner</Text></Pressable>
        <View style={{flexDirection:'row',gap:12,alignItems:'center'}}>
          <Avatar user={me} size={56}/>
          <Pressable onPress={()=>pickProfileImage('avatar')} disabled={busy}
            style={{flex:1,flexDirection:'row',gap:8,alignItems:'center',justifyContent:'center',backgroundColor:theme.button,borderRadius:radius.pill,height:48}}>
            <Camera size={18} color={theme.buttonText}/>
            <Text style={{color:theme.buttonText,fontWeight:'800'}}>Adicionar foto de perfil</Text></Pressable>
        </View>
      </View>},
  ]; const sectionsAll:{key:string;icon:React.ReactNode;title:string;sub:string;body?:React.ReactNode;href?:string}[]=[
    {key:'conta',icon:<UserRound size={24} color={theme.text}/>,title:'Sua conta',sub:'Dados, @ exclusivo, senha e sair',
      body:<View style={{gap:12}}>
        <Text style={{color:theme.muted,lineHeight:20}}>{me?`${me.name} · @${me.username}${me.email?` · ${me.email}`:''}`:'Você está como visitante.'}</Text>
        {me?<>{field('Novo @usuário',newUsername,setNewUsername)}
          {actionBtn('Trocar @usuário',()=>run(async()=>{
            if(!newUsername.trim()) throw new Error('Digite o novo @usuário.');
            await changeUsername(newUsername.trim().replace(/^@/,''));
            await refresh(); return '@usuário atualizado.'; }))}
          {field('Senha atual',curPw,setCurPw,true)}
          {field('Nova senha',newPw,setNewPw,true)}
          {actionBtn('Trocar senha',()=>run(async()=>{
            if(!curPw||newPw.length<6) throw new Error('Preencha a senha atual e uma nova com 6+ caracteres.');
            await changePassword(curPw,newPw); setCurPw(''); setNewPw(''); return 'Senha atualizada.'; }))}</>
        :actionBtn('Entrar',()=>router.push('/login' as any))}
      </View>},
    {key:'premium',icon:<BadgeCheck size={24} color={theme.verifiedBlue}/>,title:'Verificação e planos',
      sub:me?.premium?'Premium ativo nesta conta':'Assinatura Premium e selos oficiais',href:'/premium'},
    {key:'amigos',icon:<Users size={24} color={theme.text}/>,title:'Amigos próximos',sub:'Quem vê seus posts só para amigos próximos',
      body:<View style={{gap:4}}>
        {state.suggestedUsers.length===0?<Text style={{color:theme.muted}}>Nenhuma outra conta por aqui ainda.</Text>:null}
        {state.suggestedUsers.map(u=>userRow(u.id,
          <Switch key={u.id} value={closeIds.includes(u.id)}
            onValueChange={v=>{ const next=v?[...closeIds,u.id]:closeIds.filter(i=>i!==u.id);
              setCloseIds(next); run(async()=>{ await setCloseFriends(next); return 'Amigos próximos atualizados.'; }); }}
            trackColor={{false:theme.button,true:theme.text}} thumbColor={closeIds.includes(u.id)?theme.bg:'#fff'}/>))}
      </View>},
    {key:'seguranca',icon:<ShieldCheck size={24} color={theme.text}/>,title:'Segurança e sessões',sub:'Encerrar sessões em outros aparelhos',
      body:<View style={{gap:12}}>
        <Text style={{color:theme.muted,lineHeight:20}}>Sua sessão fica guardada neste aparelho. Encerrar em todos os lugares pede login de novo em cada um.</Text>
        {actionBtn('Encerrar todas as sessões',()=>run(async()=>{
          await logout(true); setSignedIn(false); router.replace('/login' as any); return 'Sessões encerradas.'; }))}
      </View>},
    {key:'privacidade',icon:<Lock size={24} color={theme.text}/>,title:'Privacidade',sub:'Contas silenciadas e bloqueadas',
      body:<View style={{gap:8}}>
        <Text style={{color:theme.text,fontWeight:'700'}}>Silenciadas</Text>
        {state.mutedUserIds.length?state.mutedUserIds.map(id=>userRow(id))
          :<Text style={{color:theme.muted}}>Nenhuma conta silenciada.</Text>}
        <Text style={{color:theme.text,fontWeight:'700',paddingTop:8}}>Bloqueadas</Text>
        {state.blockedUserIds.length?state.blockedUserIds.map(id=>userRow(id))
          :<Text style={{color:theme.muted}}>Nenhuma conta bloqueada.</Text>}
      </View>},
    {key:'afiliados',icon:<UsersRound size={24} color={theme.text}/>,title:'Afiliados e conta secundária',
      sub:'Conta vinculada ao lado do seu selo',href:'/afiliados'},
    {key:'notificacoes',icon:<Bell size={24} color={theme.text}/>,title:'Notificações',
      sub:'Interações, Spaces e alertas',
      body:<View>{prefRow('notifPush','Avisos no aparelho','Seguidores, curtidas, mensagens e recomendações')}
        {prefRow('notifSpaces','Spaces ao vivo','Quando contas que você segue abrirem Spaces')}
        {prefRow('notifSounds','Sinais sonoros','Sons sutis nos Spaces e interações')}</View>},
    {key:'privacidade2',icon:<Lock size={24} color={theme.text}/>,title:'Privacidade e chat',
      sub:'Conta privada, DMs e status',
      body:<View>{prefRow('privateAccount','Conta privada','Só seguidores aprovados veem seus posts')}
        {prefRow('dmRequests','Solicitações de DM','Quem não te segue cai em Solicitações')}
        {prefRow('showActive','Mostrar atividade','Exibe quando você está ativo em Mensagens e Spaces')}
        {prefRow('closeFriendsOnly','Posts só para amigos próximos','Novos posts visíveis só para a lista')}</View>},
    {key:'seguranca2',icon:<ShieldCheck size={24} color={theme.text}/>,title:'Segurança e criptografia',
      sub:'2FA, confirmação extra e sessões',
      body:<View>{prefRow('twoFactor','Verificação em duas etapas','Exige confirmação extra por e-mail ou telefone')}
        {prefRow('loginAlerts','Alertas de login','Avisar quando entrarem na sua conta')}
        <Text style={{color:theme.muted,lineHeight:19,paddingTop:6}}>
          Mensagens usam a chave pública da sua conta (publicKeyJwk) quando disponível.</Text></View>},
    {key:'idioma',icon:<Globe size={24} color={theme.text}/>,title:'Idioma e região',
      sub:'Português (Brasil)',
      body:<View style={{gap:10}}>{['Português (Brasil)','English','Español'].map(l=>(
        <Pressable key={l} onPress={()=>setPref('language',l)}
          style={{backgroundColor:(prefs.language??'Português (Brasil)')===l?theme.publish:theme.button,borderRadius:radius.pill,height:44,alignItems:'center',justifyContent:'center'}}>
          <Text style={{color:(prefs.language??'Português (Brasil)')===l?theme.publishText:theme.buttonText,fontWeight:'700'}}>{l}</Text></Pressable>))}
        {prefRow('approxLocation','Localização aproximada','Para idioma e região do conteúdo')}</View>},
    {key:'lgpd',icon:<FileLock2 size={24} color={theme.text}/>,title:'Privacidade e seus dados (LGPD)',
      sub:'Exportar dados e consentimentos',href:'/lgpd'},
    {key:'ajuda',icon:<CircleHelp size={24} color={theme.text}/>,title:'Central de Ajuda',
      sub:'FAQ, status e chamados',href:'/ajuda'},
  ];
  const shown=[...sections,...sectionsAll].filter(r=>!q||r.title.toLowerCase().includes(q.toLowerCase()));
  return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:theme.bg}}>
    <ScreenHeader title="Configurações" subtitle={me?`@${me.username}`:'@visitante'}/>
    <ScrollView contentContainerStyle={{paddingBottom:60}}>
      <View style={{paddingHorizontal:spacing.lg,paddingBottom:14}}>
        <View style={{flexDirection:'row',alignItems:'center',gap:8,backgroundColor:theme.input,borderRadius:radius.pill,paddingHorizontal:14}}>
          <Search size={17} color={theme.muted}/>
          <TextInput value={q} onChangeText={setQ} placeholder="Buscar configurações…" placeholderTextColor={theme.faint}
            style={{flex:1,color:theme.text,paddingVertical:10,fontSize:14.5}}/>
        </View>
      </View>
      <Pressable onPress={()=>router.push('/(tabs)/perfil' as any)}
        style={{flexDirection:'row',alignItems:'center',gap:12,paddingHorizontal:spacing.lg,paddingVertical:10}}>
        <Avatar user={me} size={40}/>
        <View style={{flex:1}}>
          <Text style={{color:theme.text,fontWeight:'700',fontSize:15}}>{me?.name??'Visitante Scørp'}</Text>
          <Text style={{color:theme.muted,fontSize:13}}>{me?`@${me.username}`:'@visitante'} · {me?.premium?'Premium':'Plano gratuito'}</Text>
        </View>
        <ChevronRight size={20} color={theme.muted}/>
      </Pressable>
      <Text style={{color:theme.muted,fontWeight:'700',fontSize:12,letterSpacing:0.8,paddingHorizontal:spacing.lg,paddingTop:18,paddingBottom:6}}>CONTA</Text>
      {shown.map(r=>(
        <View key={r.key}>
          <Pressable onPress={()=>r.href?router.push(r.href as any):setOpen(open===r.key?null:r.key)}
            style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:16,paddingHorizontal:spacing.lg,paddingVertical:14,opacity:pressed?0.6:1})}>
            {r.icon}
            <View style={{flex:1,gap:2}}>
              <Text style={{color:theme.text,fontWeight:'700',fontSize:15}}>{r.title}</Text>
              <Text style={{color:theme.muted,fontSize:13.5,lineHeight:18}}>{r.sub}</Text>
            </View>
            {open===r.key?<ChevronDown size={20} color={theme.muted}/>:<ChevronRight size={20} color={theme.muted}/>}
          </Pressable>
          {open===r.key&&r.body?<View style={{paddingHorizontal:spacing.lg,paddingLeft:spacing.lg+40,paddingBottom:16}}>{r.body}</View>:null}
        </View>))}
      <Text style={{color:theme.muted,fontWeight:'700',fontSize:12,letterSpacing:0.8,paddingHorizontal:spacing.lg,paddingTop:22,paddingBottom:6}}>EXIBIÇÃO E ACESSIBILIDADE</Text>
      <View style={{paddingHorizontal:spacing.lg,gap:18,paddingTop:8}}>
        <View style={{gap:10}}>
          <View style={{flexDirection:'row',gap:10,alignItems:'center'}}><Palette size={20} color={theme.text}/>
            <Text style={{color:theme.text,fontWeight:'700',fontSize:15}}>Tema</Text></View>
          <View style={{flexDirection:'row',gap:8}}>{THEME_LABELS.map(t=>(
            <Pressable key={t.key} onPress={()=>setThemeName(t.key)}
              style={{backgroundColor:themeName===t.key?theme.publish:theme.button,borderRadius:radius.pill,height:38,paddingHorizontal:18,justifyContent:'center'}}>
              <Text style={{color:themeName===t.key?theme.publishText:theme.buttonText,fontWeight:'700'}}>{t.label}</Text></Pressable>))}</View>
        </View>
        <View style={{flexDirection:'row',alignItems:'center',gap:12}}>
          <Hand size={20} color={theme.text}/>
          <View style={{flex:1,gap:2}}>
            <Text style={{color:theme.text,fontWeight:'700',fontSize:15}}>Gestos nos posts</Text>
            <Text style={{color:theme.muted,fontSize:13.5,lineHeight:18}}>Deslizar um post para curtir (direita) ou repostar (esquerda). Só no app.</Text>
          </View>
          <Switch value={swipeGestures} onValueChange={setSwipeGestures}
            trackColor={{false:theme.button,true:theme.text}} thumbColor={swipeGestures?theme.bg:'#fff'}/>
        </View>
        <View style={{flexDirection:'row',alignItems:'center',gap:12}}>
          <EyeOff size={20} color={theme.text}/>
          <View style={{flex:1,gap:2}}>
            <Text style={{color:theme.text,fontWeight:'700',fontSize:15}}>Remover métricas do feed</Text>
            <Text style={{color:theme.muted,fontSize:13.5,lineHeight:18}}>Esconde curtir, repostar, comentar e os contadores embaixo dos posts do feed. Ao abrir um post, tudo continua lá.</Text>
          </View>
          <Switch value={hideFeedMetrics} onValueChange={setHideFeedMetrics}
            trackColor={{false:theme.button,true:theme.text}} thumbColor={hideFeedMetrics?theme.bg:'#fff'}/>
        </View>
        <Pressable onPress={async()=>{await logout();setSignedIn(false);router.replace('/login' as any);}}
          style={{flexDirection:'row',gap:12,alignItems:'center',paddingVertical:6}}>
          <LogOut size={20} color={theme.danger}/><Text style={{color:theme.danger,fontWeight:'700',fontSize:15}}>Sair da conta</Text></Pressable>
        {notice?<Pressable onPress={()=>setNotice(null)}><Text style={{color:theme.muted,lineHeight:19}}>{notice}</Text></Pressable>:null}
        <Text style={{color:theme.faint,fontSize:12}}>SCØRP 6.0.9 · app React Native (sem WebView)</Text>
      </View>
    </ScrollView>
  </SafeAreaView>;
}
