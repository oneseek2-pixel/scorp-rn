import { useEffect, useState } from 'react';
import { Keyboard, Platform } from 'react-native';
/** Altura do teclado (0 fechado): barra de responder sobe colada nele,
 *  sem somar safe-area por cima quando o teclado está aberto. */
export function useKeyboardHeight(){
  const [h,setH]=useState(0);
  useEffect(()=>{
    const show=Keyboard.addListener(Platform.OS==='ios'?'keyboardWillShow':'keyboardDidShow',
      e=>setH(e.endCoordinates?.height??0));
    const hide=Keyboard.addListener(Platform.OS==='ios'?'keyboardWillHide':'keyboardDidHide',
      ()=>setH(0));
    return ()=>{ show.remove(); hide.remove(); };
  },[]);
  return h;
}
