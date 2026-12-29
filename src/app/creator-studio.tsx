import React, { useMemo } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';
import { BarChart3, Building2, ChartNoAxesColumn, ChevronRight, Heart, LayoutDashboard, Megaphone, MessageCircle, Newspaper, Repeat2, UsersRound } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Avatar, EmptyState, GrayButton, PremiumLogo, Seals } from '@/components/ui';
import { useAppState } from '@/state/AppState';
import { spacing, useTheme } from '@/theme';

/**
 * Creator Studio: estatísticas reais da sua conta (posts, curtidas,
 * seguidores, visualizações vindos do estado) e atalhos para Ads,
 * Premium, Empresas, análises e afiliados. Sem monetização/pagamentos.
 */
export default function CreatorStudio(){
  const {theme}=useTheme(); const {state,signedIn,loading}=useAppState();
  const me=state.me;
  const mine=useMemo(()=>me?state.allPosts.filter(p=>p.author.id===me.id&&!p.replyToId):[],[state.allPosts,me]);
  const sum=(k:'likes'|'reposts'|'comments'|'views'|'bookmarks')=>mine.reduce((a,p)=>a+p[k],0);
  const shorts=mine.filter(p=>p.videoUrl).length;
  const articles=mine.filter(p=>p.isArticle||p.articleTitle).length;
  const topPost=[...mine].sort((a,b)=>(b.views+b.likes*10)-(a.views+a.likes*10))[0];
  const recent=mine.slice(0,7);
  const maxViews=Math.max(1,...recent.map(p=>p.views));

  const stat=(label:string,value:string|number)=>(
    <View key={label} style={{flexBasis:'47%',flexGrow:1,paddingVertical:8,gap:2}}>
      <Text style={{color:theme.text,fontWeight:'800',fontSize:28}}>
        {typeof value==='number'?value.toLocaleString('pt-BR'):value}</Text>
      <Text style={{color:theme.muted,fontSize:15}}>{label}</Text>
    </View>);

  const shortcut=(Icon:any,label:string,href:string)=>(
    <Pressable key={label} onPress={()=>router.push(href as any)} accessibilityRole="button" accessibilityLabel={label}
      style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:16,paddingVertical:16,opacity:pressed?0.55:1})}>
      <Icon size={24} strokeWidth={1.8} color={theme.text}/>
      <Text style={{flex:1,color:theme.text,fontWeight:'500',fontSize:17}}>{label}</Text>
      <ChevronRight size={18} strokeWidth={1.8} color={theme.faint}/>
    </Pressable>);

  if((loading||signedIn)&&!me) return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:theme.bg}}>
    <ScreenHeader title="Estúdio do Criador" subtitle="Seus números"/>
    <View style={{padding:spacing.lg,alignItems:'center'}}>
      <EmptyState icon={<LayoutDashboard size={34} strokeWidth={1.5} color={theme.muted}/>}
        title="Carregando seu Studio" body="Buscando seus números no servidor."/>
    </View>
  </SafeAreaView>;
  if(!signedIn||!me) return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:theme.bg}}>
    <ScreenHeader title="Estúdio do Criador" subtitle="Seus números"/>
    <View style={{padding:spacing.lg,gap:16,alignItems:'center'}}>
      <EmptyState icon={<LayoutDashboard size={34} strokeWidth={1.5} color={theme.muted}/>}
        title="Entre para ver seu Studio"
        body="Posts e visualizações da sua conta aparecem aqui, com números reais."/>
      <GrayButton label="Entrar" primary onPress={()=>router.push('/login' as any)}/>
    </View>
  </SafeAreaView>;

  return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:theme.bg}}>
    <ScreenHeader title="Estúdio do Criador" subtitle={`@${me.username}`}/>
    <ScrollView contentContainerStyle={{padding:spacing.lg,gap:20,paddingBottom:48,maxWidth:560,width:'100%',alignSelf:'center'}}>
      <Pressable onPress={()=>router.navigate('/(tabs)/perfil' as any)} accessibilityRole="button"
        style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:12,opacity:pressed?0.6:1})}>
        <Avatar user={me} size={40}/>
        <View style={{flex:1,gap:1}}>
          <View style={{flexDirection:'row',gap:5,alignItems:'center'}}>
            <Text style={{color:theme.text,fontWeight:'700',fontSize:15}}>{me.name}</Text>
            <Seals user={me}/>
          </View>
          <Text style={{color:theme.muted,fontSize:13.5}}>
            @{me.username} · {(me.followers??0).toLocaleString('pt-BR')} seguidores</Text>
        </View>
      </Pressable>

      <View style={{flexDirection:'row',flexWrap:'wrap',gap:10}}>
        {stat('Visualizações',sum('views'))}
        {stat('Curtidas',sum('likes'))}
        {stat('Posts',mine.length)}
        {stat('Seguidores',me.followers??0)}
        {stat('Vídeos curtos',shorts)}
        {stat('Artigos',articles)}
      </View>

      {recent.length?<View style={{gap:14,paddingTop:8}}>
        <Text style={{color:theme.text,fontWeight:'600',fontSize:16}}>Visualizações dos últimos posts</Text>
        <View style={{flexDirection:'row',alignItems:'flex-end',gap:8,height:110}}>
          {[...recent].reverse().map(p=>(
            <Pressable key={p.id} onPress={()=>router.push(`/post/${p.id}` as any)}
              accessibilityRole="button" accessibilityLabel={`Post com ${p.views} visualizações`}
              style={{flex:1,alignItems:'center',gap:6,justifyContent:'flex-end',height:'100%'}}>
              <Text style={{color:theme.muted,fontSize:13}}>{p.views.toLocaleString('pt-BR')}</Text>
              <View style={{width:'100%',maxWidth:34,borderRadius:6,backgroundColor:theme.text,
                height:Math.max(6,Math.round((p.views/maxViews)*76))}}/>
              <Text style={{color:theme.faint,fontSize:13}}>
                {p.createdAt?new Date(p.createdAt).toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit'}):''}</Text>
            </Pressable>))}
        </View>
        <Text style={{color:theme.muted,fontSize:13,lineHeight:18}}>
          Toque numa barra para abrir o post. Os números são os reais do servidor.</Text>
      </View>:null}

      {topPost?<Pressable onPress={()=>router.push(`/post/${topPost.id}` as any)}
        accessibilityRole="button" accessibilityLabel="Abrir seu post em destaque"
        style={({pressed})=>({gap:8,paddingTop:8,opacity:pressed?0.75:1})}>
        <Text style={{color:theme.muted,fontSize:12.5,letterSpacing:0.8}}>POST EM DESTAQUE</Text>
        <Text style={{color:theme.text,lineHeight:20}} numberOfLines={3}>
          {topPost.articleTitle||topPost.text||'(mídia)'}</Text>
        <View style={{flexDirection:'row',gap:18}}>
          <View style={{flexDirection:'row',alignItems:'center',gap:5}}>
            <ChartNoAxesColumn size={15} strokeWidth={1.8} color={theme.faint}/>
            <Text style={{color:theme.muted,fontSize:13}}>{topPost.views.toLocaleString('pt-BR')}</Text></View>
          <View style={{flexDirection:'row',alignItems:'center',gap:5}}>
            <Heart size={15} strokeWidth={1.8} color={theme.faint}/>
            <Text style={{color:theme.muted,fontSize:13}}>{topPost.likes.toLocaleString('pt-BR')}</Text></View>
          <View style={{flexDirection:'row',alignItems:'center',gap:5}}>
            <MessageCircle size={15} strokeWidth={1.8} color={theme.faint}/>
            <Text style={{color:theme.muted,fontSize:13}}>{topPost.comments.toLocaleString('pt-BR')}</Text></View>
          <View style={{flexDirection:'row',alignItems:'center',gap:5}}>
            <Repeat2 size={15} strokeWidth={1.8} color={theme.faint}/>
            <Text style={{color:theme.muted,fontSize:13}}>{topPost.reposts.toLocaleString('pt-BR')}</Text></View>
        </View>
      </Pressable>
      :<EmptyState icon={<LayoutDashboard size={34} strokeWidth={1.5} color={theme.muted}/>}
        title="Sem posts ainda"
        body="Publique seu primeiro post ou vídeo curto e os números aparecem aqui."/>}

      {mine.length>1?<View style={{gap:2}}>
        <Text style={{color:theme.text,fontWeight:'600',fontSize:16,paddingBottom:6}}>Seus posts</Text>
        {[...mine].sort((a,b)=>(b.views+b.likes*10)-(a.views+a.likes*10)).slice(0,5).map(p=>(
          <Pressable key={p.id} onPress={()=>router.push(`/post/${p.id}` as any)}
            accessibilityRole="button"
            style={({pressed})=>({paddingVertical:12,gap:4,opacity:pressed?0.65:1})}>
            <Text style={{color:theme.text,lineHeight:20}} numberOfLines={2}>
              {p.articleTitle||p.text||(p.videoUrl?'Vídeo curto':'Mídia')}</Text>
            <Text style={{color:theme.muted,fontSize:13}}>
              {p.views.toLocaleString('pt-BR')} visualizações · {p.likes} curtidas · {p.comments} comentários</Text>
          </Pressable>))}
      </View>:null}

      <View style={{paddingVertical:6}}>
        {shortcut(Megaphone,'Ads','/ads')}
        {shortcut(PremiumLogo,'Premium','/premium')}
        {shortcut(Building2,'Empresas','/empresas')}
        {shortcut(BarChart3,'Análises','/analises')}
        {shortcut(UsersRound,'Afiliados','/afiliados')}
        {shortcut(Newspaper,'Artigos','/artigos')}
      </View>
    </ScrollView>
  </SafeAreaView>;
}
