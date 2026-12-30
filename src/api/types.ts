/** Selos da Scorp (fonte única em components/ui SEAL_CATALOG):
 * empresa = dourado, politico = branco, premium = roxo. O servidor
 * ainda manda gold/gray/blue; normalizeUser traduz p/ estes nomes. */
export type SealKind='empresa'|'politico'|'premium';
export interface User { id:string; name:string; username:string; avatarUrl?:string; bannerUrl?:string;
  bio?:string; location?:string; website?:string; joinedDate?:string; email?:string; birthDate?:string;
  followers?:number; following?:number; postsCount?:number;
  verified?:SealKind|boolean; verifiedHidden?:boolean; humanReal?:boolean; premium?:boolean; premiumExpiresAt?:string|null;
  profileSticker?:{type:'logo'|'star'|'affiliate';handle?:string}|null; fanTeam?:{name:string;color:string}|null;
  /** Afiliacao oficial (ex.: 's'); servidor v38+ manda affiliatedTo/affiliateHandle. */
  affiliatedTo?:string|null; }
export interface PostMedia { type:'image'|'video'|'file'; url:string; }
export interface PollOption { id:string; text:string; votes:number; voterIds:string[]; }
export interface PostPoll { options:PollOption[]; votedOptionId?:string; endsAt?:string; }
export interface Post { id:string; author:User; text:string; createdAt?:string;
  imageUrl?:string; videoUrl?:string; media:PostMedia[]; replyToId?:string; coAuthorIds:string[]; pendingCoAuthorIds:string[]; declinedCoAuthorIds:string[];
  likes:number; reposts:number; comments:number; bookmarks:number; views:number; dislikes:number;
  liked?:boolean; reposted?:boolean; bookmarked?:boolean; disliked?:boolean;
  likedByIds:string[]; repostedByIds:string[]; bookmarkedByIds:string[]; viewedByIds:string[];
  highlighted?:boolean; pinned?:boolean; communityId?:string; audience?:string;
  poll?:PostPoll; quotePostId?:string; boosted?:boolean; isArticle?:boolean;
  /** Vídeo original anexado pelo servidor ao postar link da Scorp. */
  originalPostId?:string; originalAuthorId?:string;
  articleTitle?:string; articleSubtitle?:string; articleBody?:string; articleCover?:string; location?:string; visibility?:string; }
export interface ShortVideo { id:string; author:User; caption?:string; videoUrl?:string; posterUrl?:string; likes:number; comments:number; reposts:number; views?:number; liked?:boolean; reposted?:boolean; bookmarked?:boolean;
  originalPostId?:string; originalAuthorId?:string; }
export interface AppNotification { id:string; text:string; createdAt?:string; actor?:User; read?:boolean; postId?:string; collabPostId?:string; }
export interface Message { id:string; text:string; mine:boolean; senderId?:string; createdAt?:string; read?:boolean;
  mediaUrl?:string; mediaType?:'image'|'video'; replyToId?:string;
  reactions:{userId:string;emoji:string}[]; deleted?:boolean; }
export interface Conversation { id:string; user:User; participantIds:string[]; messages:Message[];
  lastMessage?:string; updatedAt?:string; unread?:number; isRequest?:boolean; requestForUserId?:string;
  mutedByIds:string[]; }
export interface Room { id:string; kind:'group'|'channel'; name:string; handle?:string; description?:string;
  avatarUrl?:string; ownerId?:string; memberIds:string[]; memberCount?:number; isMember?:boolean;
  myRole?:string; verified?:string; pinnedMessageId?:string; lastMessage?:string; updatedAt?:string; unread?:number;
  messages?:{id:string;text:string;senderId?:string;mine?:boolean;createdAt?:string;deleted?:boolean;
    mediaUrl?:string;mediaType?:string;reactions?:{userId:string;emoji:string}[]}[]; }
export interface Community { id:string; name:string; description?:string; ownerId?:string; memberIds:string[]; createdAt?:string; bannerUrl?:string; avatarUrl?:string; rules?:string; privacy?:string; category?:string; }
export interface SpaceSharedPost { id:string; postId:string; senderId?:string; createdAt?:string; }
export interface SpaceRoom { id:string; title:string; hostId?:string; participantIds:string[]; speakerIds:string[]; requestedSpeakerIds:string[];
  status:string; createdAt?:string; sharedPosts:SpaceSharedPost[];
  messages:{id:string;senderId?:string;text:string;createdAt?:string}[]; }
export interface UserList { id:string; name:string; description?:string; ownerId?:string; memberIds:string[]; pinned?:boolean; }
export interface Draft { id:string; text:string; createdAt?:string; scheduledAt?:string; }
export interface ScorpState { me?:User|null; users:User[]; posts:Post[]; allPosts:Post[]; followingPosts:Post[];
  followEdges:Record<string,string[]>; shorts:ShortVideo[]; notifications:AppNotification[];
  conversations:Conversation[]; suggestedUsers:User[]; trends:string[];
  mutedUserIds:string[]; blockedUserIds:string[]; closeFriendIds:string[]; hiddenPostIds:string[];
  communities:Community[]; spaces:SpaceRoom[]; lists:UserList[]; drafts:Draft[]; scheduledPosts:Draft[];
  settings:Record<string,any>; creatorSubscriptions:any[]; creatorTips:any[]; creatorPayouts:any[]; bookmarkFolders:any[];
  recentSearches:string[]; liveStudio:Record<string,any>;
  /** Preferências do usuário no servidor (sync): fundo da DM por conversa. */
  userPreferences:{ dmBackgrounds?:Record<string,string>; [k:string]:any }; }
export const emptyState: ScorpState = { me:null, users:[], posts:[], allPosts:[], followingPosts:[],
  followEdges:{}, shorts:[], notifications:[], conversations:[], suggestedUsers:[], trends:[],
  mutedUserIds:[], blockedUserIds:[], closeFriendIds:[], hiddenPostIds:[], communities:[], spaces:[], lists:[], drafts:[], scheduledPosts:[], settings:{}, creatorSubscriptions:[], creatorTips:[], creatorPayouts:[], bookmarkFolders:[], recentSearches:[], liveStudio:{}, userPreferences:{} };
