import React, { useMemo, useState } from 'react';
import { Image } from 'expo-image';
import { FlatList, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowLeft } from 'lucide-react-native';
import { safeBack } from '@/state/nav';
import { useAppState } from '@/state/AppState';
import { PostCard } from '@/components/PostCard';
import { useTheme } from '@/theme';
const PAISES=[['brasil','🇧🇷 Brasil'],['china','🇨🇳 China'],['russia','🇷🇺 Rússia'],['argentina','🇦🇷 Argentina'],['mexico','🇲🇽 México'],['colombia','🇨🇴 Colômbia'],['chile','🇨🇱 Chile'],['peru','🇵🇪 Peru'],['uruguai','🇺🇾 Uruguai'],['paraguai','🇵🇾 Paraguai']] as const;
export default function Mundo(){
  const {theme}=useTheme(); const {state}=useAppState(); const [pais,setPais]=useState<string>('brasil');
  const posts=useMemo(()=>state.allPosts.filter(p=>!p.replyToId&&!p.shortsOnly&&
    ((p.category??'').toLowerCase()===pais||p.author.username.toLowerCase()==='scorp'+pais)),[state.allPosts,pais]);
  return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:theme.bg}}>
    <View style={{flexDirection:'row',alignItems:'center',gap:12,padding:16}}>
      <Pressable onPress={()=>safeBack()} accessibilityLabel="Voltar"><ArrowLeft size={24} color={theme.text}/></Pressable>
      <Text style={{color:theme.text,fontSize:20,fontWeight:'700'}}>No mundo</Text></View>
    <FlatList data={posts} keyExtractor={p=>p.id} renderItem={({item})=><PostCard post={item} feed/>}
      ListHeaderComponent={<View>
        <Image source={require('../../assets/mundo-banner.jpg')} contentFit="cover" style={{width:'100%',aspectRatio:16/9}}/>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{padding:12,gap:8}}>
          {PAISES.map(([id,label])=><Pressable key={id} onPress={()=>setPais(id)} accessibilityLabel={label}
            style={{paddingHorizontal:14,height:36,borderRadius:999,justifyContent:'center',
              backgroundColor:pais===id?theme.text:theme.surface}}>
            <Text style={{color:pais===id?theme.bg:theme.text,fontWeight:'700'}}>{label}</Text></Pressable>)}
        </ScrollView></View>}
      ListEmptyComponent={<Text style={{color:theme.muted,textAlign:'center',padding:24}}>Sem posts deste país agora. Os vídeos dele estão nos Curtos.</Text>}/>
  </SafeAreaView>;
}
