import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Dimensions, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Image } from 'expo-image';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Building2, Check, Headset, Radar, ShieldCheck, TrendingUp, UsersRound } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Avatar, Logo, SealIcon, Seals, Sheet } from '@/components/ui';
import { useAppState } from '@/state/AppState';
import { radius, spacing, useTheme } from '@/theme';

/**
 * Empresas — Empresarial Premium igual ao site: alternador mensal/anual
 * (ECONOMIZE 16%), Básico, Acesso total (Mais popular) e Grande porte,
 * benefícios, comparação de planos e carrossel de exemplos com rolagem
 * automática suave. Inscreva-se abre o formulário da organização em
 * sheet cinza; registra localmente e mostra recibo, sem cobrança real.
 */
type Cycle='mensal'|'anual';
interface Plan{ key:string; name:string; tagline:string; monthly:number|null; annual:number|null;
  popular?:boolean; benefits:string[]; }
const PLANS:Plan[]=[
  {key:'basico',name:'Básico',tagline:'Para marcas começando na Scørp',monthly:990,annual:830,
   benefits:['Selo dourado de organização','Crédito de anúncios de US$ 200/mês',
     'Estatísticas da conta e dos posts','Radar de menções e tendências',
     'Suporte da equipe Scørp','Contas afiliadas','Identificadores da marca',
     'Defesa contra conta falsa','Proteção avançada da conta','Limites ampliados de uso']},
  {key:'total',name:'Acesso total',tagline:'Para quem quer crescer rápido',monthly:5300,annual:4450,popular:true,
   benefits:['Tudo do Básico','Selo dourado de organização',
     'Crédito de anúncios de US$ 1.000/mês','Estatísticas completas e Radar avançado',
     'Suporte prioritário','Afiliadas sem limite prático','Identificadores da marca',
     'Defesa contra conta falsa reforçada','Proteção avançada da conta',
     'Limites máximos de uso']},
  {key:'grande',name:'Grande porte',tagline:'Para operações grandes e grupos',monthly:null,annual:null,
   benefits:['Tudo do Acesso total','Crédito de anúncios sob medida',
     'Estatísticas e Radar para o grupo inteiro','Suporte dedicado',
     'Afiliadas e identificadores sob medida','Defesa contra conta falsa reforçada',
     'Proteção avançada da conta','Limites máximos, ajustados ao seu tamanho']},
];
const COMPARE:{label:string;values:[string,string,string]}[]=[
  {label:'Selo dourado',values:['Sim','Sim','Sim']},
  {label:'Crédito de anúncios',values:['US$ 200/mês','US$ 1.000/mês','Sob medida']},
  {label:'Estatísticas',values:['Sim','Completas','Do grupo']},
  {label:'Radar',values:['Sim','Avançado','Avançado']},
  {label:'Suporte',values:['Equipe','Prioritário','Dedicado']},
  {label:'Afiliadas',values:['Sim','Sem limite prático','Sob medida']},
  {label:'Identificadores',values:['Sim','Sim','Sob medida']},
  {label:'Defesa conta falsa',values:['Sim','Reforçada','Reforçada']},
  {label:'Proteção avançada',values:['Sim','Sim','Sim']},
  {label:'Limites de uso',values:['Ampliados','Máximos','Máximos']},
];
const ORG_TYPES=['Empresa','Marca','Organização','Governo','Outro'];
const SIGNUP_KEY='scorp.empresas.inscricoes';
const brl=(v:number)=>`R$ ${v.toLocaleString('pt-BR')}`;

export default function Empresas(){
  const {theme}=useTheme(); const {state}=useAppState();
  const [cycle,setCycle]=useState<Cycle>('mensal');
  const [formPlan,setFormPlan]=useState<Plan|null>(null);
  const [org,setOrg]=useState(''); const [orgType,setOrgType]=useState('Empresa');
  const [site,setSite]=useState(''); const [fullName,setFullName]=useState('');
  const [email,setEmail]=useState(''); const [accepted,setAccepted]=useState(false);
  const [formError,setFormError]=useState<string|null>(null);
  const [receipt,setReceipt]=useState<string|null>(null);
  const [busy,setBusy]=useState(false);

  /* Carrossel de exemplos: rolagem automática suave, pausa ao tocar. */
  const examples=useMemo(()=>{
    const find=(handles:string[])=>state.users.find(u=>handles.includes(u.username.toLowerCase()));
    return [
      {key:'scorp',name:'Scørp',handle:'scorp',user:find(['scorp']),
       body:'A conta oficial da rede, com selo dourado e afiliadas.'},
      {key:'oscix',name:'Oscix',handle:'oscix',user:find(['oscix']),
       body:'A IA da Scørp respondendo menções com fontes.'},
      {key:'blive',name:'Blive',handle:'blivebr',user:find(['blivebr','blive']),
       body:'Plataforma de lives brasileira crescendo na Scørp.'},
      {key:'sua',name:'Sua empresa',handle:'suaempresa',user:undefined,
       body:'Seu selo dourado, suas afiliadas e seu crédito de anúncios aqui.'},
    ];
  },[state.users]);
  const cardW=Math.min(320,Dimensions.get('window').width*0.78);
  const carouselRef=useRef<any>(null);
  const indexRef=useRef(0);
  const pausedRef=useRef(false);
  useEffect(()=>{
    const t=setInterval(()=>{
      if(pausedRef.current) return;
      indexRef.current=(indexRef.current+1)%examples.length;
      carouselRef.current?.scrollTo({x:indexRef.current*(cardW+12),animated:true});
    },3600);
    return ()=>clearInterval(t);
  },[examples.length,cardW]);

  const priceOf=(p:Plan)=>cycle==='mensal'?p.monthly:p.annual;

  const openForm=(p:Plan)=>{ setFormPlan(p); setReceipt(null); setFormError(null); };
  const submit=async()=>{
    if(!formPlan) return;
    if(!org.trim()) return setFormError('Digite o nome da organização.');
    if(!fullName.trim()) return setFormError('Digite seu nome completo.');
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setFormError('Digite um e-mail válido.');
    if(!accepted) return setFormError('Aceite os termos para continuar.');
    setBusy(true); setFormError(null);
    const protocol=`EMP-${Date.now().toString(36).toUpperCase()}`;
    const entry={protocol,plan:formPlan.key,planName:formPlan.name,cycle,
      price:priceOf(formPlan),org:org.trim(),orgType,site:site.trim(),
      fullName:fullName.trim(),email:email.trim(),at:new Date().toISOString()};
    try{
      const raw=await AsyncStorage.getItem(SIGNUP_KEY);
      const list=raw?JSON.parse(raw):[];
      await AsyncStorage.setItem(SIGNUP_KEY,JSON.stringify([...(Array.isArray(list)?list:[]),entry]));
    }catch{}
    setBusy(false); setReceipt(protocol);
  };

  const cycleBtn=(key:Cycle,label:string,badge?:string)=>(
    <Pressable key={key} onPress={()=>setCycle(key)} accessibilityRole="button" accessibilityLabel={label}
      style={{flex:1,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8,
        backgroundColor:cycle===key?theme.publish:theme.button,borderRadius:radius.pill,paddingVertical:12}}>
      <Text style={{color:cycle===key?theme.publishText:theme.buttonText,fontWeight:'500',fontSize:15}}>{label}</Text>
      {badge?<View style={{backgroundColor:cycle===key?theme.button:theme.surfaceMuted,
          borderRadius:radius.pill,paddingVertical:3,paddingHorizontal:8}}>
        <Text style={{color:cycle===key?theme.buttonText:theme.muted,fontSize:10.5,fontWeight:'600'}}>{badge}</Text>
      </View>:null}
    </Pressable>);

  const field=(label:string,ph:string,value:string,set:(v:string)=>void,keyboard?:'email-address'|'url')=>(
    <View style={{gap:6}}>
      <Text style={{color:theme.muted,fontSize:13}}>{label}</Text>
      <TextInput value={value} onChangeText={set} placeholder={ph} placeholderTextColor={theme.faint}
        autoCapitalize={keyboard?'none':'words'} keyboardType={keyboard??'default'}
        style={{backgroundColor:theme.input,color:theme.text,borderRadius:14,
          paddingHorizontal:16,height:50,fontSize:15}}/>
    </View>);

  return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:theme.bg}}>
    <ScreenHeader title="Empresas" subtitle="Empresarial Premium"/>
    <ScrollView contentContainerStyle={{paddingBottom:48}} keyboardShouldPersistTaps="handled">
      <View style={{paddingHorizontal:spacing.lg,gap:10,paddingTop:8,maxWidth:640,width:'100%',alignSelf:'center'}}>
        <Text style={{color:theme.text,fontWeight:'600',fontSize:27,lineHeight:34}}>
          A maneira mais rápida de crescer na Scørp</Text>
        <Text style={{color:theme.muted,lineHeight:21}}>
          Selo dourado, crédito de anúncios todo mês, estatísticas, Radar e proteção
          contra conta falsa — para sua marca ser encontrada e levada a sério.</Text>
      </View>

      {/* Carrossel de exemplos */}
      <ScrollView ref={carouselRef} horizontal showsHorizontalScrollIndicator={false}
        snapToInterval={cardW+12} decelerationRate="fast"
        onScrollBeginDrag={()=>{pausedRef.current=true;}}
        onScrollEndDrag={()=>{setTimeout(()=>{pausedRef.current=false;},4000);}}
        onMomentumScrollEnd={e=>{
          indexRef.current=Math.round(e.nativeEvent.contentOffset.x/(cardW+12))%examples.length;}}
        contentContainerStyle={{paddingHorizontal:spacing.lg,paddingVertical:20,gap:12}}>
        {examples.map(ex=>(
          <Pressable key={ex.key} accessibilityRole="button"
            accessibilityLabel={ex.user?`Perfil de @${ex.user.username}`:'Inscrever sua empresa'}
            onPress={()=>ex.user?router.push(`/perfil/${ex.user.username}` as any):openForm(PLANS[1])}
            style={({pressed})=>({width:cardW,backgroundColor:theme.surface,borderRadius:20,
              overflow:'hidden',opacity:pressed?0.8:1})}>
            {ex.user?.bannerUrl
              ?<Image source={{uri:ex.user.bannerUrl}} style={{width:'100%',height:86,backgroundColor:theme.surfaceMuted}} contentFit="cover"/>
              :<View style={{width:'100%',height:86,backgroundColor:theme.surfaceMuted,
                  alignItems:'center',justifyContent:'center'}}>
                {ex.key==='scorp'?<Logo size={40}/>
                  :ex.key==='oscix'?<Text style={{color:theme.text,fontSize:34,fontWeight:'500'}}>Ø</Text>
                  :<Building2 size={32} strokeWidth={1.5} color={theme.faint}/>}</View>}
            <View style={{padding:16,gap:5}}>
              <View style={{flexDirection:'row',alignItems:'center',gap:10}}>
                {ex.user?<Avatar user={ex.user} size={38}/>:null}
                <View style={{flex:1,gap:1}}>
                  <View style={{flexDirection:'row',gap:5,alignItems:'center'}}>
                    <Text style={{color:theme.text,fontWeight:'500',fontSize:15.5}}>{ex.user?.name??ex.name}</Text>
                    {ex.user?<Seals user={ex.user} size={15}/>:<SealIcon color="#E2B719" size={15}/>}
                  </View>
                  <Text style={{color:theme.muted,fontSize:13}}>@{ex.user?.username??ex.handle}</Text>
                </View>
              </View>
              <Text style={{color:theme.muted,lineHeight:19,fontSize:13.5}}>{ex.body}</Text>
            </View>
          </Pressable>))}
      </ScrollView>

      <View style={{paddingHorizontal:spacing.lg,gap:16,maxWidth:640,width:'100%',alignSelf:'center'}}>
        <View style={{flexDirection:'row',gap:8}}>
          {cycleBtn('mensal','Mensalmente')}
          {cycleBtn('anual','Anualmente','ECONOMIZE 16%')}
        </View>

        {PLANS.map(p=>{
          const price=priceOf(p);
          return <View key={p.key} style={{backgroundColor:theme.surface,borderRadius:20,padding:spacing.lg,gap:12}}>
            <View style={{flexDirection:'row',alignItems:'center',gap:10}}>
              <Text style={{color:theme.text,fontWeight:'600',fontSize:19,flex:1}}>{p.name}</Text>
              {p.popular?<View style={{backgroundColor:theme.publish,borderRadius:radius.pill,
                  paddingVertical:4,paddingHorizontal:12}}>
                <Text style={{color:theme.publishText,fontSize:12,fontWeight:'600'}}>Mais popular</Text>
              </View>:null}
            </View>
            <Text style={{color:theme.muted,lineHeight:19}}>{p.tagline}</Text>
            {price!==null
              ?<View style={{gap:2}}>
                <View style={{flexDirection:'row',alignItems:'flex-end',gap:6}}>
                  <Text style={{color:theme.text,fontWeight:'600',fontSize:30}}>{brl(price)}</Text>
                  <Text style={{color:theme.muted,fontSize:14,paddingBottom:5}}>/mês</Text>
                </View>
                <Text style={{color:theme.muted,fontSize:13}}>
                  {cycle==='anual'?`Cobrado anualmente: ${brl(price*12)}/ano`:'Cobrado mensalmente, cancele quando quiser'}</Text>
              </View>
              :<View style={{gap:2}}>
                <Text style={{color:theme.text,fontWeight:'600',fontSize:30}}>Personalizado</Text>
                <Text style={{color:theme.muted,fontSize:13}}>Preço sob medida para o tamanho da sua operação</Text>
              </View>}
            <View style={{gap:9}}>
              {p.benefits.map(b=>(
                <View key={b} style={{flexDirection:'row',gap:10,alignItems:'flex-start'}}>
                  <Check size={17} strokeWidth={2} color={theme.text}/>
                  <Text style={{flex:1,color:theme.text,lineHeight:19,fontSize:14.5}}>{b}</Text>
                </View>))}
            </View>
            <Pressable onPress={()=>openForm(p)} accessibilityRole="button"
              accessibilityLabel={`Inscreva-se no plano ${p.name}`}
              style={({pressed})=>({backgroundColor:p.popular?theme.publish:theme.button,
                borderRadius:radius.pill,height:50,alignItems:'center',justifyContent:'center',
                opacity:pressed?0.7:1})}>
              <Text style={{color:p.popular?theme.publishText:theme.buttonText,
                fontWeight:'600',fontSize:15}}>Inscreva-se</Text>
            </Pressable>
          </View>;
        })}

        <View style={{flexDirection:'row',gap:14,paddingVertical:4}}>
          {[{Icon:TrendingUp,t:'Estatísticas'},{Icon:Radar,t:'Radar'},
            {Icon:UsersRound,t:'Afiliadas'},{Icon:ShieldCheck,t:'Proteção avançada'},
            {Icon:Headset,t:'Suporte'}].map(x=>(
            <View key={x.t} style={{flex:1,alignItems:'center',gap:6}}>
              <x.Icon size={21} strokeWidth={1.6} color={theme.text}/>
              <Text style={{color:theme.muted,fontSize:11.5,textAlign:'center',lineHeight:15}}>{x.t}</Text>
            </View>))}
        </View>

        {/* Comparar planos */}
        <View style={{backgroundColor:theme.surface,borderRadius:20,padding:spacing.lg,gap:12}}>
          <Text style={{color:theme.text,fontWeight:'600',fontSize:17}}>Comparar planos</Text>
          <View style={{flexDirection:'row',gap:8}}>
            <Text style={{flex:1.4,color:theme.muted,fontSize:12}}>Recurso</Text>
            {['Básico','Acesso total','Grande porte'].map(h=>(
              <Text key={h} style={{flex:1,color:theme.muted,fontSize:12,textAlign:'center'}}>{h}</Text>))}
          </View>
          {COMPARE.map(row=>(
            <View key={row.label} style={{flexDirection:'row',gap:8,alignItems:'center',
              borderTopWidth:0.5,borderTopColor:theme.border,paddingTop:10}}>
              <Text style={{flex:1.4,color:theme.text,fontSize:13.5,lineHeight:17}}>{row.label}</Text>
              {row.values.map((v,i)=>(
                <View key={i} style={{flex:1,alignItems:'center'}}>
                  {v==='Sim'
                    ?<Check size={16} strokeWidth={2} color={theme.text}/>
                    :<Text style={{color:theme.muted,fontSize:12,textAlign:'center',lineHeight:15}}>{v}</Text>}
                </View>))}
            </View>))}
        </View>

        <Text style={{color:theme.muted,fontSize:13,lineHeight:18,textAlign:'center'}}>
          Nesta fase a inscrição só registra seu interesse neste aparelho:
          nenhuma cobrança é feita agora. A equipe confirma tudo com você antes.</Text>
      </View>
    </ScrollView>

    {/* Formulário da organização */}
    <Sheet visible={!!formPlan} onClose={()=>setFormPlan(null)}>
      {formPlan&&!receipt?<View style={{gap:14}}>
        <View style={{gap:4}}>
          <Text style={{color:theme.text,fontWeight:'600',fontSize:19}}>
            Inscrever organização · {formPlan.name}</Text>
          <Text style={{color:theme.muted,lineHeight:19}}>
            {priceOf(formPlan)!==null
              ?`${brl(priceOf(formPlan)! )}/mês no plano ${cycle==='anual'?'anual':'mensal'}. `
              :'Plano personalizado. '}
            Sem cobrança agora: a equipe confirma com você antes de qualquer pagamento.</Text>
        </View>
        {field('Nome da organização','Ex.: Minha Empresa LTDA',org,setOrg)}
        <View style={{gap:6}}>
          <Text style={{color:theme.muted,fontSize:13}}>Tipo</Text>
          <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>
            {ORG_TYPES.map(t=>(
              <Pressable key={t} onPress={()=>setOrgType(t)} accessibilityRole="button" accessibilityLabel={t}
                style={{backgroundColor:orgType===t?theme.publish:theme.button,borderRadius:radius.pill,
                  paddingVertical:9,paddingHorizontal:16}}>
                <Text style={{color:orgType===t?theme.publishText:theme.buttonText,fontWeight:'500',fontSize:14}}>{t}</Text>
              </Pressable>))}
          </View>
        </View>
        {field('Site (opcional)','Ex.: minhaempresa.com.br',site,setSite,'url')}
        {field('Seu nome completo','Quem responde pela organização',fullName,setFullName)}
        {field('E-mail de trabalho','voce@minhaempresa.com.br',email,setEmail,'email-address')}
        <Pressable onPress={()=>setAccepted(!accepted)} accessibilityRole="checkbox"
          accessibilityState={{checked:accepted}} accessibilityLabel="Aceito os termos do Empresarial Premium"
          style={{flexDirection:'row',gap:12,alignItems:'flex-start',paddingVertical:4}}>
          <View style={{width:24,height:24,borderRadius:7,alignItems:'center',justifyContent:'center',
            backgroundColor:accepted?theme.publish:theme.button}}>
            {accepted?<Check size={16} strokeWidth={2.4} color={theme.publishText}/>:null}
          </View>
          <Text style={{flex:1,color:theme.muted,lineHeight:19,fontSize:13.5}}>
            Aceito os termos do Empresarial Premium e confirmo que respondo por esta organização.</Text>
        </Pressable>
        {formError?<Text style={{color:theme.danger,lineHeight:19}}>{formError}</Text>:null}
        <Pressable onPress={submit} disabled={busy} accessibilityRole="button" accessibilityLabel="Enviar inscrição"
          style={({pressed})=>({backgroundColor:theme.publish,borderRadius:radius.pill,height:50,
            alignItems:'center',justifyContent:'center',opacity:pressed||busy?0.7:1})}>
          <Text style={{color:theme.publishText,fontWeight:'600',fontSize:15}}>Enviar inscrição</Text>
        </Pressable>
      </View>:null}

      {formPlan&&receipt?<View style={{gap:12,alignItems:'center',paddingVertical:8}}>
        <View style={{width:52,height:52,borderRadius:26,backgroundColor:theme.button,
          alignItems:'center',justifyContent:'center'}}>
          <Check size={26} strokeWidth={2} color={theme.buttonText}/>
        </View>
        <Text style={{color:theme.text,fontWeight:'600',fontSize:19,textAlign:'center'}}>Inscrição registrada</Text>
        <View style={{alignSelf:'stretch',backgroundColor:theme.surface,borderRadius:16,padding:16,gap:6}}>
          <Text style={{color:theme.text,lineHeight:20}}>Organização: {org.trim()} ({orgType})</Text>
          <Text style={{color:theme.text,lineHeight:20}}>
            Plano: {formPlan.name} · {cycle==='anual'?'Anualmente':'Mensalmente'}
            {priceOf(formPlan)!==null?` · ${brl(priceOf(formPlan)! )}/mês`:''}</Text>
          <Text style={{color:theme.text,lineHeight:20}}>Responsável: {fullName.trim()}</Text>
          <Text style={{color:theme.text,lineHeight:20}}>E-mail: {email.trim()}</Text>
          <Text style={{color:theme.muted,lineHeight:20}}>Protocolo local: {receipt}</Text>
        </View>
        <Text style={{color:theme.muted,lineHeight:20,textAlign:'center'}}>
          Recibo guardado neste aparelho. Nenhuma cobrança foi feita —
          a equipe da Scørp entra em contato pelo e-mail informado.</Text>
        <Pressable onPress={()=>setFormPlan(null)} accessibilityRole="button" accessibilityLabel="Fechar"
          style={({pressed})=>({alignSelf:'stretch',backgroundColor:theme.button,borderRadius:radius.pill,
            height:50,alignItems:'center',justifyContent:'center',opacity:pressed?0.7:1})}>
          <Text style={{color:theme.buttonText,fontWeight:'600',fontSize:15}}>Fechar</Text>
        </Pressable>
      </View>:null}
    </Sheet>
  </SafeAreaView>;
}
