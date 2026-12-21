import { useLocalSearchParams } from 'expo-router';
import { ProfileView } from '@/components/ProfileView';
import { useAppState } from '@/state/AppState';
export default function PerfilPublico(){
  const {username}=useLocalSearchParams<{username:string}>(); const {state}=useAppState();
  const posts=state.posts.filter(p=>p.author.username===username);
  const user=state.suggestedUsers.find(u=>u.username===username)??posts[0]?.author
    ??(state.me?.username===username?state.me:null);
  return <ProfileView user={user??null} posts={posts} isMe={state.me?.username===username}
    notice="Este perfil ainda não veio da API. Quando ela voltar, ele carrega aqui."/>;
}
