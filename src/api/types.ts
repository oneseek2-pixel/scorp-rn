export interface User { id:string; name:string; username:string; avatarUrl?:string; bannerUrl?:string;
  bio?:string; followers?:number; following?:number; postsCount?:number;
  verified?:'blue'|'gold'|boolean; humanReal?:boolean; premium?:boolean; }
export interface Post { id:string; author:User; text:string; createdAt?:string;
  imageUrl?:string; videoUrl?:string; likes:number; reposts:number; comments:number;
  liked?:boolean; reposted?:boolean; }
export interface ShortVideo { id:string; author:User; caption?:string; videoUrl?:string; posterUrl?:string; likes:number; comments:number; }
export interface AppNotification { id:string; text:string; createdAt?:string; actor?:User; read?:boolean; }
export interface Conversation { id:string; user:User; lastMessage?:string; updatedAt?:string; unread?:number; }
export interface Message { id:string; text:string; mine:boolean; createdAt?:string; }
export interface ScorpState { me?:User|null; posts:Post[]; followingPosts:Post[]; shorts:ShortVideo[];
  notifications:AppNotification[]; conversations:Conversation[]; suggestedUsers:User[]; }
export const emptyState: ScorpState = { me:null, posts:[], followingPosts:[], shorts:[], notifications:[], conversations:[], suggestedUsers:[] };
