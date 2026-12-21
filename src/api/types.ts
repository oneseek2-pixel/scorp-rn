export interface User { id:string; name:string; username:string; avatarUrl?:string; bannerUrl?:string;
  bio?:string; location?:string; website?:string; joinedDate?:string; email?:string;
  followers?:number; following?:number; postsCount?:number;
  verified?:'blue'|'gold'|boolean; humanReal?:boolean; premium?:boolean; premiumExpiresAt?:string|null; }
export interface PostMedia { type:'image'|'video'|'file'; url:string; }
export interface Post { id:string; author:User; text:string; createdAt?:string;
  imageUrl?:string; videoUrl?:string; media:PostMedia[]; replyToId?:string; coAuthorIds:string[];
  likes:number; reposts:number; comments:number; bookmarks:number; views:number;
  liked?:boolean; reposted?:boolean; bookmarked?:boolean; highlighted?:boolean; }
export interface ShortVideo { id:string; author:User; caption?:string; videoUrl?:string; posterUrl?:string; likes:number; comments:number; liked?:boolean; }
export interface AppNotification { id:string; text:string; createdAt?:string; actor?:User; read?:boolean; postId?:string; }
export interface Message { id:string; text:string; mine:boolean; senderId?:string; createdAt?:string; read?:boolean; }
export interface Conversation { id:string; user:User; participantIds:string[]; messages:Message[];
  lastMessage?:string; updatedAt?:string; unread?:number; isRequest?:boolean; requestForUserId?:string; }
export interface ScorpState { me?:User|null; users:User[]; posts:Post[]; allPosts:Post[]; followingPosts:Post[];
  followEdges:Record<string,string[]>; shorts:ShortVideo[]; notifications:AppNotification[];
  conversations:Conversation[]; suggestedUsers:User[]; trends:string[];
  mutedUserIds:string[]; blockedUserIds:string[]; closeFriendIds:string[]; }
export const emptyState: ScorpState = { me:null, users:[], posts:[], allPosts:[], followingPosts:[],
  followEdges:{}, shorts:[], notifications:[], conversations:[], suggestedUsers:[], trends:[],
  mutedUserIds:[], blockedUserIds:[], closeFriendIds:[] };
