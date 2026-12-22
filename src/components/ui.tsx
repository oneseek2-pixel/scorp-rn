import React, { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CircleUserRound, RotateCcw } from 'lucide-react-native';
import Svg, { Path } from 'react-native-svg';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withTiming, withRepeat, withSequence, withSpring } from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { durations, minTarget, ripple, springs, useReducedMotion } from '@/theme/motion';
import { ScorpButton } from './buttons';
import { radius, spacing, useTheme } from '@/theme';
import type { User } from '@/api/types';
export { GlassSurface } from './glass';

/** Logo oficial "S" geométrico (favicon.svg do APK original, viewBox 340x440, fill #fff1e7). */
export function Logo({size=30}:{size?:number}){
  const {theme}=useTheme();
  return <Svg width={size*0.773} height={size} viewBox="0 0 340 440" accessibilityLabel="Scørp">
    <Path fill={theme.logo} stroke={theme.bg} strokeWidth={7} strokeLinejoin="bevel"
      d="M 170 12 L 265 108 L 269 177 L 174 183 L 287 250 L 298 319 L 184 428 L 49 322 L 55 258 L 174 257 L 53 184 L 55 113 Z"/>
    <Path fill="none" stroke={theme.bg} strokeWidth={9} strokeLinecap="square"
      d="M 174 82 L 174 183 L 269 177"/>
    <Path fill="none" stroke={theme.bg} strokeWidth={9} strokeLinecap="square" d="M 181 257 L 181 328"/>
  </Svg>;
}
export function Avatar({user,size=42,onPress}:{user?:User|null;size?:number;onPress?:()=>void}){
  const {theme}=useTheme(); const [failed,setFailed]=useState(false);
  useEffect(()=>setFailed(false),[user?.avatarUrl]);
  const inner=user?.avatarUrl&&!failed
    ? <Image source={{uri:user.avatarUrl}} onError={()=>setFailed(true)} style={{width:size,height:size,borderRadius:size/2,backgroundColor:theme.surfaceMuted}} contentFit="cover"/>
    : <View style={{width:size,height:size,borderRadius:size/2,backgroundColor:theme.surfaceMuted,alignItems:'center',justifyContent:'center'}}>
        <CircleUserRound size={size*0.72} color={theme.muted}/></View>;
  const slop=Math.max(0,(minTarget-size)/2);
  return onPress?<Pressable onPress={onPress} hitSlop={slop} accessibilityRole="button" accessibilityLabel={user?.name?`Perfil de ${user.name}`:'Perfil'}>{inner}</Pressable>:inner;
}
/** Selo verificado desenhado: medalha preenchida com check vazado (igual ao site). */
export function SealIcon({color,size=16}:{color:string;size?:number}){
  return <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityLabel="Verificado">
    <Path fill={color} d="M12 1.7l2.5 2 3.1-.5 1.1 3 3 1.1-.5 3.1 2 2.5-2 2.5.5 3.1-3 1.1-1.1 3-3.1-.5-2.5 2-2.5-2-3.1.5-1.1-3-3-1.1.5-3.1-2-2.5 2-2.5-.5-3.1 3-1.1 1.1-3 3.1.5z"/>
    <Path fill="none" stroke="#fff" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" d="m8.6 12.4 2.3 2.3 4.5-4.9"/>
  </Svg>;
}
/** Verificado (azul/dourado/cinza) + selo roxo simples de humano real. */
export function Seals({user,size=16}:{user:User;size?:number}){
  const {theme}=useTheme();
  if(!user.verified&&!user.humanReal) return null;
  return <View style={{flexDirection:'row',gap:3,alignItems:'center'}}>
    {user.verified?<SealIcon size={size} color={user.verified==='gold'?'#E2B719':user.verified==='gray'?'#829AAB':theme.verifiedBlue}/>:null}
    {user.humanReal?<SealIcon size={size} color={theme.human}/>:null}
  </View>;
}
/**
 * Press state obrigatório (HIG) + feedback M3: iOS scale+bounce com spring
 * espacial rápido; Android ripple. Reduce Motion: sem escala.
 */
export function PressableScale({onPress,children,style,disabled,accessibilityLabel}:
  {onPress?:()=>void;children:React.ReactNode;style?:any;disabled?:boolean;accessibilityLabel?:string}){
  const {theme}=useTheme(); const reduced=useReducedMotion();
  const s=useSharedValue(1);
  const anim=useAnimatedStyle(()=>({transform:[{scale:s.value}]}));
  return <Animated.View style={anim}><Pressable onPress={onPress} disabled={disabled}
    accessibilityRole={onPress?'button':undefined} accessibilityLabel={accessibilityLabel}
    accessibilityState={{disabled:!!disabled}}
    android_ripple={ripple(theme.dark?'rgba(255,255,255,0.16)':'rgba(0,0,0,0.10)')}
    onPressIn={()=>{ if(!reduced) s.value=withSpring(0.96,springs.spatialFast); }}
    onPressOut={()=>{ if(!reduced) s.value=withSpring(1,springs.spatialFast); }}
    style={style}>{children}</Pressable></Animated.View>;
}
/** Botão padrão: primary = filled/prominent (um por tela); resto = tonal. */
export function GrayButton({label,onPress,primary}:{label:string;onPress:()=>void;primary?:boolean}){
  return <ScorpButton label={label} onPress={onPress} variant={primary?'filled':'tonal'} role={primary?'primary':'normal'}/>;
}
export function EmptyState({title,body,icon}:{title:string;body?:string;icon?:React.ReactNode}){
  const {theme}=useTheme();
  return <View style={{paddingHorizontal:spacing.xxl,paddingVertical:36,alignItems:'center',gap:10}}>
    {icon??<Logo size={36}/>}<Text style={{color:theme.text,fontWeight:'800',fontSize:20,textAlign:'center'}}>{title}</Text>
    {body?<Text style={{color:theme.muted,textAlign:'center',lineHeight:20}}>{body}</Text>:null}</View>;
}
export function ErrorState({message,onRetry}:{message:string;onRetry:()=>void}){
  const {theme}=useTheme();
  return <View style={{padding:spacing.xl,alignItems:'center',gap:12}}>
    <Text style={{color:theme.text,fontWeight:'800',fontSize:17,textAlign:'center'}}>Não deu para carregar</Text>
    <Text style={{color:theme.muted,textAlign:'center',lineHeight:20}}>{message}</Text>
    <ScorpButton label="Tentar de novo" onPress={onRetry} variant="tonal"
      icon={<RotateCcw size={16} color={theme.buttonText}/>}/>
  </View>;
}
export function SkeletonPosts({count=3}:{count?:number}){
  const {theme}=useTheme(); const o=useSharedValue(0.45); const reduced=useReducedMotion();
  useEffect(()=>{ if(reduced){o.value=0.6;return;} o.value=withRepeat(withSequence(withTiming(0.9,{duration:650}),withTiming(0.45,{duration:650})),-1);},[o,reduced]);
  const anim=useAnimatedStyle(()=>({opacity:o.value}));
  return <Animated.View style={anim}>{Array.from({length:count}).map((_,i)=>(
    <View key={i} style={{flexDirection:'row',gap:12,padding:spacing.lg,borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:theme.border}}>
      <View style={{width:48,height:48,borderRadius:24,backgroundColor:theme.skeleton}}/>
      <View style={{flex:1,gap:9}}>
        <View style={{height:13,width:'55%',borderRadius:7,backgroundColor:theme.skeleton}}/>
        <View style={{height:13,width:'92%',borderRadius:7,backgroundColor:theme.skeleton}}/>
        <View style={{height:13,width:'70%',borderRadius:7,backgroundColor:theme.skeleton}}/>
        {i===1?<View style={{height:190,borderRadius:radius.md,backgroundColor:theme.skeleton}}/>:null}
      </View></View>))}</Animated.View>;
}
/**
 * Sheet igual ao site (cinza opaco, arredondado, backdrop escurecido+blur)
 * nas guidelines: sobe de baixo com spring espacial expressive (M3/HIG),
 * swipe para baixo fecha (arrastar a alça/topo, interativo e cancelável —
 * soltou antes do limiar, volta com spring), saída mais rápida que a
 * entrada (emphasized accelerate, 200ms), Reduce Motion = sem deslize.
 * Fecha tocando fora ou no voltar do Android; teclado sobe junto.
 */
export function Sheet({visible,onClose,children}:{visible:boolean;onClose:()=>void;children:React.ReactNode}){
  const {theme,liquidGlass}=useTheme(); const insets=useSafeAreaInsets();
  const reduced=useReducedMotion();
  const [mounted,setMounted]=useState(visible);
  const y=useSharedValue(560); const backdrop=useSharedValue(0);
  useEffect(()=>{
    if(visible){ setMounted(true);
      y.value=reduced?0:560; backdrop.value=reduced?1:0;
      if(!reduced){ y.value=withSpring(0,springs.spatialExpressive);
        backdrop.value=withSpring(1,springs.effects); }
    } else if(mounted){
      if(reduced){ setMounted(false); return; }
      backdrop.value=withTiming(0,{duration:durations.emphasizedOut});
      y.value=withTiming(560,{duration:durations.emphasizedOut},(done)=>{
        if(done) runOnJS(setMounted)(false); });
    }
  },[visible]); // eslint-disable-line react-hooks/exhaustive-deps
  const anim=useAnimatedStyle(()=>({transform:[{translateY:y.value}]}));
  const fade=useAnimatedStyle(()=>({opacity:backdrop.value}));
  const close=()=>onClose();
  const pan=Gesture.Pan()
    .onUpdate((e)=>{ y.value=Math.max(0,e.translationY); })
    .onEnd((e)=>{
      if(e.translationY>110||e.velocityY>900){
        backdrop.value=withTiming(0,{duration:durations.emphasizedOut});
        y.value=withTiming(560,{duration:durations.emphasizedOut},(done)=>{
          if(done) runOnJS(close)(); });
      } else { y.value=withSpring(0,springs.spatialStandard); }
    });
  if(!mounted) return null;
  return <Modal visible={mounted} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
    <KeyboardAvoidingView behavior={Platform.OS==='ios'?'padding':'height'} keyboardVerticalOffset={0} style={{flex:1,justifyContent:'flex-end'}}>
      <Animated.View style={[{position:'absolute',top:0,left:0,right:0,bottom:0},fade]}>
        <BlurView intensity={theme.dark?36:28} tint={theme.dark?'dark':'light'}
          style={{position:'absolute',top:0,left:0,right:0,bottom:0}}/>
        <Pressable style={{position:'absolute',top:0,left:0,right:0,bottom:0,backgroundColor:theme.overlay}}
          onPress={onClose} accessibilityLabel="Fechar" accessibilityRole="button"/>
      </Animated.View>
      <Animated.View style={[{maxHeight:'88%',
        ...(liquidGlass
          ? {marginHorizontal:10,marginBottom:insets.bottom+10,borderRadius:34,overflow:'hidden' as const,
             borderWidth:1,borderColor:theme.dark?'rgba(255,255,255,0.28)':'rgba(255,255,255,0.65)'}
          : {backgroundColor:theme.modal,borderTopLeftRadius:28,borderTopRightRadius:28})},anim]}>
        {liquidGlass?<BlurView intensity={theme.dark?48:60} tint={theme.dark?'dark':'light'}
          style={{position:'absolute',top:0,left:0,right:0,bottom:0,
            backgroundColor:theme.dark?'rgba(36,38,43,0.55)':'rgba(255,255,255,0.45)'}}/>:null}
        <GestureDetector gesture={pan}>
          <View style={{paddingTop:10,paddingBottom:14,alignItems:'center'}} accessibilityLabel="Arraste para fechar">
            <View style={{width:42,height:5,borderRadius:3,
              backgroundColor:theme.dark?'rgba(255,255,255,0.28)':'rgba(0,0,0,0.22)'}}/>
          </View>
        </GestureDetector>
        <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
          contentContainerStyle={{paddingHorizontal:spacing.xl,paddingBottom:spacing.xl+insets.bottom}}>
          {children}
        </ScrollView>
      </Animated.View>
    </KeyboardAvoidingView></Modal>;
}
/** Confirmação no mesmo sheet: ação filled (ou destructive) + cancelar tonal. */
export function ConfirmSheet({visible,title,body,confirmLabel,danger,onConfirm,onClose,busy}:
  {visible:boolean;title:string;body?:string;confirmLabel:string;danger?:boolean;
   onConfirm:()=>void;onClose:()=>void;busy?:boolean}){
  const {theme}=useTheme();
  return <Sheet visible={visible} onClose={onClose}>
    <View style={{gap:12}}>
      <Text style={{color:theme.text,fontWeight:'800',fontSize:19,lineHeight:25}}>{title}</Text>
      {body?<Text style={{color:theme.muted,lineHeight:20}}>{body}</Text>:null}
      <ScorpButton label={confirmLabel} onPress={onConfirm} busy={busy}
        variant="filled" role={danger?'destructive':'primary'}/>
      <ScorpButton label="Cancelar" onPress={onClose} disabled={busy} variant="tonal" role="cancel"/>
    </View>
  </Sheet>;
}
export const styles=StyleSheet.create({ row:{flexDirection:'row',alignItems:'center'} });
