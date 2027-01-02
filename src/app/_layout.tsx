import React from 'react';
import { Stack } from 'expo-router';
import { View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider, useTheme } from '@/theme';
import { AppStateProvider } from '@/state/AppState';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { ToastHost } from '@/components/Toast';
import { SpaceAudio } from '@/components/CallScreen';
import { useBackgroundSpace } from '@/state/spaceBackground';

function BackgroundSpaceAudio(){
  const bg=useBackgroundSpace();
  if(!bg) return null;
  return <SpaceAudio room={`space:${bg.spaceId}`} canSpeak={bg.canSpeak} muted={bg.muted}/>;
}

function Nav(){
  const {theme}=useTheme();
  return <>
    <StatusBar style={theme.dark?'light':'dark'}/>
    {/* Sem fade: fade entre telas passava por um quadro preto/vazio
        (rejeicao 29/12 "tela preta ao navegar"). Troca instantanea,
        fundo sempre na cor do tema, conteudo ja montado por baixo. */}
    <Stack screenOptions={{headerShown:false,contentStyle:{backgroundColor:theme.bg},animation:'none',gestureEnabled:true,fullScreenGestureEnabled:true,gestureDirection:'horizontal'}}>
      <Stack.Screen name="index"/>
      <Stack.Screen name="login"/>
      <Stack.Screen name="cadastro"/>
      <Stack.Screen name="(tabs)"/>
      <Stack.Screen name="notificacoes"/>
      <Stack.Screen name="shorts" options={{animation:'none',contentStyle:{backgroundColor:'#111214'}}}/>
      <Stack.Screen name="configuracoes"/>
      <Stack.Screen name="premium"/>
      {/* Menu opaco na cor do tema: transparentModal sobre raiz preta
          virava pagina preta se a tela de baixo desmontasse. */}
      <Stack.Screen name="menu" options={{animation:'slide_from_left',contentStyle:{backgroundColor:'transparent'}}}/>
      <Stack.Screen name="compor" options={{presentation:'modal',animation:'slide_from_bottom'}}/>
      <Stack.Screen name="conversa/[id]"/>
      <Stack.Screen name="perfil/[username]"/>
      <Stack.Screen name="seguidores/[username]"/>
      <Stack.Screen name="artigo/[id]"/>
      <Stack.Screen name="artigo-editor" options={{presentation:'modal',animation:'slide_from_bottom'}}/>
    </Stack></>;
}
export default function RootLayout(){
  // ErrorBoundary por fora dos providers: se um provider quebrar ao
  // renderizar, o fallback (leve, com contexto padrão) ainda aparece
  // em vez de o app fechar.
  return <ThemeProvider><Root/></ThemeProvider>;
}
function Root(){
  const {theme}=useTheme();
  return <GestureHandlerRootView style={{flex:1,backgroundColor:theme.bg}}>
    <ErrorBoundary><SafeAreaProvider><AppStateProvider>
      <View style={{flex:1,backgroundColor:theme.bg}}><Nav/><ToastHost/><BackgroundSpaceAudio/></View>
    </AppStateProvider></SafeAreaProvider></ErrorBoundary>
  </GestureHandlerRootView>;
}
