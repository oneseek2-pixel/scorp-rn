import { ProfileView } from '@/components/ProfileView';
import { useAppState } from '@/state/AppState';
export default function Perfil(){
  const {state,error}=useAppState();
  const mine=state.me?state.posts.filter(p=>p.author.username===state.me?.username):[];
  return <ProfileView user={state.me??null} posts={mine} isMe notice={error??undefined}/>;
}
