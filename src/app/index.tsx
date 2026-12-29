import { Redirect } from 'expo-router';
import { Text, View } from 'react-native';
import { useAppState } from '@/state/AppState';
import { useTheme } from '@/theme';
import { LoadingLogo } from '@/components/ui';
export default function Index(){
  const {signedIn,authReady}=useAppState(); const {theme,ready}=useTheme();
  // Espera token+tema: antes redirecionava p/ login (ou quadro vazio)
  // enquanto o token ainda lia, e depois pulava p/ as abas.
  if(!authReady||!ready) return <View style={{flex:1,backgroundColor:theme.bg,alignItems:'center',justifyContent:'center'}}><LoadingLogo size={64}/><Text style={{color:theme.text,fontWeight:'700',fontSize:17,marginTop:14}}>Scorp</Text></View>;
  return <Redirect href={signedIn?'/(tabs)':'/login' as any}/>;
}
