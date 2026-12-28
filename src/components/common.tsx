import React from 'react';
import { ActivityIndicator, Pressable, Text, TextInput, View } from 'react-native';
import { safePush } from '@/state/nav';
import { ChevronRight } from 'lucide-react-native';
import { Avatar, GlassSurface, Seals } from './ui';
import type { User } from '@/api/types';
import { radius, spacing, useTheme } from '@/theme';

export function Notice({text,onClose}:{text:string|null;onClose:()=>void}){
  const {theme}=useTheme();
  if(!text) return null;
  return <Pressable onPress={onClose} style={{backgroundColor:theme.surface,padding:12,marginHorizontal:spacing.lg,borderRadius:radius.md}}>
    <Text style={{color:theme.text,textAlign:'center',lineHeight:19}}>{text}</Text></Pressable>;
}
export function Field({label,value,set,ph,multiline,secure}:{label?:string;value:string;set:(v:string)=>void;ph:string;multiline?:boolean;secure?:boolean}){
  const {theme}=useTheme();
  return <View style={{gap:8}}>{label?<Text style={{color:theme.muted,fontWeight:'700',fontSize:13}}>{label}</Text>:null}
    <TextInput value={value} onChangeText={set} placeholder={ph} placeholderTextColor={theme.faint}
      multiline={multiline} secureTextEntry={secure} autoCapitalize="none"
      style={{backgroundColor:theme.input,color:theme.text,borderRadius:radius.md,paddingHorizontal:16,
        minHeight:multiline?96:48,paddingVertical:multiline?12:0,fontSize:15,textAlignVertical:multiline?'top':'center'}}/></View>;
}
export function PrimaryBtn({label,onPress,busy,disabled}:{label:string;onPress:()=>void;busy?:boolean;disabled?:boolean}){
  const {theme}=useTheme();
  return <Pressable onPress={onPress} disabled={busy||disabled}
    style={({pressed})=>({backgroundColor:theme.publish,borderRadius:radius.pill,height:54,alignItems:'center',justifyContent:'center',opacity:disabled?0.45:pressed?0.82:1})}>
    {busy?<ActivityIndicator color={theme.publishText}/>:<Text style={{color:theme.publishText,fontWeight:'800',fontSize:15}}>{label}</Text>}</Pressable>;
}
export function GrayBtn({label,onPress}:{label:string;onPress:()=>void}){
  const {theme,liquidGlass}=useTheme();
  if(liquidGlass) return <Pressable onPress={onPress} style={({pressed})=>({opacity:pressed?0.7:1})}>
    <GlassSurface style={{paddingVertical:14,paddingHorizontal:20,alignItems:'center',minHeight:50,justifyContent:'center'}}>
      <Text style={{color:theme.text,fontWeight:'700'}}>{label}</Text></GlassSurface></Pressable>;
  return <Pressable onPress={onPress} style={({pressed})=>({backgroundColor:theme.button,borderRadius:radius.pill,
    paddingVertical:14,paddingHorizontal:20,alignItems:'center',minHeight:50,justifyContent:'center',opacity:pressed?0.7:1})}>
    <Text style={{color:theme.buttonText,fontWeight:'700'}}>{label}</Text></Pressable>;
}
export function Row({icon,title,sub,onPress,right}:{icon:React.ReactNode;title:string;sub?:string;onPress?:()=>void;right?:React.ReactNode}){
  const {theme}=useTheme();
  return <Pressable onPress={onPress} disabled={!onPress}
    style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:16,paddingHorizontal:spacing.lg,paddingVertical:18,minHeight:64,opacity:pressed?0.65:1,backgroundColor:pressed?theme.surface:'transparent',borderRadius:16,marginHorizontal:8})}>
    <View style={{width:44,height:44,borderRadius:22,backgroundColor:theme.surfaceMuted,alignItems:'center',justifyContent:'center'}}>{icon}</View><View style={{flex:1,gap:3}}>
      <Text style={{color:theme.text,fontWeight:'700',fontSize:16}}>{title}</Text>
      {sub?<Text style={{color:theme.muted,fontSize:14,lineHeight:20}}>{sub}</Text>:null}</View>
    {right??(onPress?<ChevronRight size={20} color={theme.muted}/>:null)}</Pressable>;
}
export function SectionLabel({children}:{children:string}){
  const {theme}=useTheme();
  return <Text style={{color:theme.muted,fontWeight:'700',fontSize:13,letterSpacing:0.8,
    paddingHorizontal:spacing.lg,paddingTop:24,paddingBottom:8}}>{children}</Text>;
}
export function UserRow({user,sub,right}:{user:User;sub?:string;right?:React.ReactNode}){
  const {theme}=useTheme();
  if(!user) return null;
  const open=()=>{ if(user.username) safePush(`/perfil/${encodeURIComponent(user.username)}`); };
  return <View style={{flexDirection:'row',alignItems:'center',gap:12,paddingHorizontal:spacing.lg,paddingVertical:12}}>
    <Avatar user={user} size={44} onPress={open}/>
    <Pressable style={({pressed})=>({flex:1,opacity:pressed?0.7:1,paddingVertical:4})} onPress={open}>
      <View style={{flexDirection:'row',gap:4,alignItems:'center'}}>
        <Text style={{color:theme.text,fontWeight:'800',fontSize:15}}>{user.name}</Text><Seals user={user}/></View>
      <Text style={{color:theme.muted}}>@{user.username}{sub?` · ${sub}`:''}</Text>
      {user.bio?<Text style={{color:theme.muted,lineHeight:18}} numberOfLines={2}>{user.bio}</Text>:null}
    </Pressable>{right}</View>;
}
export function Tabs({items,value,set}:{items:string[];value:string;set:(v:string)=>void}){
  const {theme}=useTheme();
  // Sem linha indicadora nem divisória: ativa em pílula suave + texto forte.
  return <View style={{flexDirection:'row',gap:8,paddingHorizontal:spacing.lg,paddingVertical:8}}>
    {items.map(t=>{ const active=value===t; return <Pressable key={t} onPress={()=>set(t)}
      accessibilityRole="tab" accessibilityState={{selected:active}}
      style={{flex:1,alignItems:'center',justifyContent:'center',height:46,borderRadius:radius.pill,
        backgroundColor:active?theme.surfaceMuted:'transparent'}}>
      <Text style={{color:active?theme.text:theme.muted,fontWeight:active?'800':'500',fontSize:15}}>{t}</Text>
    </Pressable>; })}</View>;
}
