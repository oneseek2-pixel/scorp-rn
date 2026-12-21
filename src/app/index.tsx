import { Redirect } from 'expo-router';
import { View } from 'react-native';
import { useAppState } from '@/state/AppState';
import { useTheme } from '@/theme';
import { Logo } from '@/components/ui';
export default function Index(){
  const {signedIn,loading}=useAppState(); const {theme,ready}=useTheme();
  if(loading&&!ready) return <View style={{flex:1,backgroundColor:theme.bg,alignItems:'center',justifyContent:'center'}}><Logo size={64}/></View>;
  return <Redirect href={signedIn?'/(tabs)':'/login' as any}/>;
}
