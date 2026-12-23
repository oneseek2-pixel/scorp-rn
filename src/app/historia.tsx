import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Clapperboard, HandCoins, ShieldCheck, Sparkles, Users } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScreenHeader } from '@/components/ScreenHeader';
import { GrayButton, Logo } from '@/components/ui';
import { useAppState } from '@/state/AppState';
import { radius, spacing, useTheme } from '@/theme';

/**
 * História da Scørp: texto curto e linha do tempo simples, sem datas
 * inventadas — as fases que a rede já viveu e o que ela defende.
 */
const PHASES=[
  {Icon:Users,title:'O começo',
   body:'A Scørp nasceu no Brasil com uma ideia simples: uma rede social enxuta, rápida no celular e feita para pessoas reais postarem todos os dias — sem encher a tela de função que ninguém pediu.'},
  {Icon:Clapperboard,title:'Só vídeos curtos',
   body:'Em vez de tentar ser tudo, a Scørp escolheu um formato de vídeo: o curto. Post, vídeo curto, mensagem e Space ao vivo — cada coisa no seu lugar, com o mesmo design limpo em preto, cinza e branco.'},
  {Icon:ShieldCheck,title:'Humano real, sem porcentagem',
   body:'Nada de robô fingindo ser gente. O selo roxo simples marca contas de humano real, ao lado dos selos azul (pessoal), dourado (oficial e empresas) e cinza (governo e organizações).'},
  {Icon:Sparkles,title:'Oscix, a IA da casa',
   body:'O botão Ø no meio da barra abre o Oscix: uma IA própria que pesquisa na internet, mostra as fontes e responde menções — sem pedir chave no caminho de quem usa.'},
  {Icon:HandCoins,title:'Criador pequeno no centro',
   body:'Premium que não se compra (fila gratuita ou código único), gorjetas S9 para apoiar quem cria e o Creator Studio com os números reais de cada conta. A meta sempre foi a mesma: cerca de 20 pequenos criadores postando conteúdo de verdade todos os dias — e crescer a partir daí.'},
];

export default function Historia(){
  const {theme}=useTheme(); const {state}=useAppState();
  const stat=(label:string,value:number)=>(
    <View key={label} style={{flex:1,backgroundColor:theme.surface,borderRadius:16,padding:14,gap:2,alignItems:'center'}}>
      <Text style={{color:theme.text,fontWeight:'600',fontSize:20}}>{value.toLocaleString('pt-BR')}</Text>
      <Text style={{color:theme.muted,fontSize:12.5}}>{label}</Text>
    </View>);

  return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:theme.bg}}>
    <ScreenHeader title="História" subtitle="Como a Scørp chegou até aqui"/>
    <ScrollView contentContainerStyle={{padding:spacing.lg,gap:20,paddingBottom:48,maxWidth:560,width:'100%',alignSelf:'center'}}>
      <View style={{gap:10,paddingTop:4}}>
        <Logo size={40}/>
        <Text style={{color:theme.text,fontWeight:'600',fontSize:24,lineHeight:30}}>
          Uma rede brasileira, feita no celular</Text>
        <Text style={{color:theme.muted,lineHeight:21}}>
          A Scørp é construída em público, correção por correção, ouvindo quem usa.
          O design é minimalista de propósito: o conteúdo das pessoas é que tem que aparecer.</Text>
      </View>

      <View style={{flexDirection:'row',gap:10}}>
        {stat('contas',state.users.length)}
        {stat('posts',state.allPosts.length)}
        {stat('comunidades',state.communities.length)}
      </View>

      <View>
        {PHASES.map((p,i)=>(
          <View key={p.title} style={{flexDirection:'row',gap:16}}>
            <View style={{alignItems:'center',width:40}}>
              <View style={{width:40,height:40,borderRadius:20,backgroundColor:theme.surface,
                alignItems:'center',justifyContent:'center'}}>
                <p.Icon size={19} strokeWidth={1.7} color={theme.text}/>
              </View>
              {i<PHASES.length-1
                ?<View style={{width:2,flex:1,minHeight:24,backgroundColor:theme.border,borderRadius:1}}/>
                :null}
            </View>
            <View style={{flex:1,gap:4,paddingBottom:i<PHASES.length-1?28:0}}>
              <Text style={{color:theme.text,fontWeight:'600',fontSize:16,paddingTop:9}}>{p.title}</Text>
              <Text style={{color:theme.muted,lineHeight:20}}>{p.body}</Text>
            </View>
          </View>))}
      </View>

      <View style={{backgroundColor:theme.surface,borderRadius:20,padding:spacing.lg,gap:8}}>
        <Text style={{color:theme.text,fontWeight:'600',fontSize:16}}>E agora?</Text>
        <Text style={{color:theme.muted,lineHeight:20}}>
          A Scørp segue em construção: app nativo, Oscix mais inteligente e mais
          criadores postando todo dia. Se você cria conteúdo, seu lugar é aqui.</Text>
        <View style={{flexDirection:'row',gap:10,paddingTop:4}}>
          <View style={{flex:1}}><GrayButton label="Criar conta" primary
            onPress={()=>router.push('/cadastro' as any)}/></View>
          <View style={{flex:1}}><GrayButton label="Explorar"
            onPress={()=>router.push('/(tabs)/buscar' as any)}/></View>
        </View>
        <Pressable onPress={()=>router.push('/empresas' as any)} accessibilityRole="button"
          style={({pressed})=>({alignItems:'center',paddingVertical:6,opacity:pressed?0.6:1})}>
          <Text style={{color:theme.muted,fontSize:14}}>Tem uma empresa? Conheça o Empresarial Premium</Text>
        </Pressable>
      </View>
    </ScrollView>
  </SafeAreaView>;
}
