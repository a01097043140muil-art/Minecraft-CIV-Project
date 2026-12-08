import type { Timestamp } from 'firebase/firestore';

export const SERVER_ADDRESS = 'chords-trainer.tun.ply.gg';
export const DISCORD_INVITE = 'https://discord.gg/5cCmmJNDmy';
export const ADMIN_EMAIL = 'a01097043140muil@gmail.com';
export const DEFAULT_MODPACK_URL =
  'https://drive.google.com/drive/folders/1MqHJhi0W1pWsF3ScRxhEZcfSEPRC_nMD?usp=sharing';
export const DEFAULT_JAVA_URL = 'https://www.oracle.com/java/technologies/downloads/';
export const DEFAULT_NEOFORGE_URL = 'https://neoforged.net/';
export const DEFAULT_JARFIX_URL = 'https://jarfix.softonic.kr/';

export const POST_CATEGORIES = [
  '외교 선언',
  '국가 홍보',
  '전쟁·조약',
  '자유 게시판',
  '건축·스크린샷',
  '질문·도움',
] as const;

export type PostCategory = (typeof POST_CATEGORIES)[number];

export const NATION_STANCES = ['우호', '중립', '모집중', '전시'] as const;
export type NationStance = (typeof NATION_STANCES)[number];

export interface PublicProfile {
  uid: string;
  displayName: string;
  normalizedName: string;
  nation: string;
  roleTag: string;
  bio: string;
  title: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface SiteConfig {
  serverAddress: string;
  discordUrl: string;
  mapUrl: string;
  modpackUrl: string;
  trailerUrl: string;
  javaUrl: string;
  neoforgeUrl: string;
  jarfixUrl: string;
  accessMode: 'public' | 'private';
  updatedAt?: Timestamp | null;
}

export const DEFAULT_SITE_CONFIG: SiteConfig = {
  serverAddress: SERVER_ADDRESS,
  discordUrl: DISCORD_INVITE,
  mapUrl: '',
  modpackUrl: DEFAULT_MODPACK_URL,
  trailerUrl: '',
  javaUrl: DEFAULT_JAVA_URL,
  neoforgeUrl: DEFAULT_NEOFORGE_URL,
  jarfixUrl: DEFAULT_JARFIX_URL,
  accessMode: 'public',
};

export interface CustomEmote {
  id: string;
  token: string;
  label: string;
  imageDataUrl: string;
  createdBy: string;
  createdAt?: Timestamp | null;
}

export interface SurveyResponse {
  id: string;
  experience: string;
  interest: string;
  role: string;
  note: string;
  createdAt?: Timestamp | null;
}

export interface Nation {
  id: string;
  name: string;
  stance: NationStance;
  leader: string;
  motto: string;
  description: string;
  coordinates: string;
  memberCount: number;
  updatedAt?: Timestamp | null;
}

export interface Notice {
  id: string;
  title: string;
  content: string;
  author: string;
  pinned: boolean;
  createdAt?: Timestamp | null;
}

export interface CommunityPost {
  id: string;
  authorUid: string;
  authorName: string;
  authorNation: string;
  authorTitle: string;
  category: PostCategory;
  title: string;
  content: string;
  likeCount: number;
  commentCount: number;
  pinned: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface PostComment {
  id: string;
  authorUid: string;
  authorName: string;
  content: string;
  createdAt?: Timestamp | null;
}

export interface ChatRoom {
  id: string;
  name: string;
  topic: string;
  createdBy: string;
  createdByName: string;
  visibility: 'public';
  createdAt?: Timestamp | null;
}

export interface ChatMessage {
  id: string;
  authorUid: string;
  name: string;
  text: string;
  createdAt?: Timestamp | null;
}

export interface FriendRequest {
  id: string;
  fromUid: string;
  fromName: string;
  toUid: string;
  toName: string;
  status: 'pending' | 'accepted' | 'declined';
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface FriendRecord {
  friendUid: string;
  displayName: string;
  since?: Timestamp | null;
}

export interface VoiceRoom {
  id: string;
  name: string;
  createdBy: string;
  createdByName: string;
  visibility: 'public' | 'private';
  accessCodeHash: string;
  createdAt?: Timestamp | null;
}

export interface VoiceMember {
  uid: string;
  displayName: string;
  muted: boolean;
  joinedAt?: Timestamp | null;
}

export interface VoiceSignal {
  id: string;
  fromUid: string;
  toUid: string;
  roomId: string;
  type: 'offer' | 'answer' | 'ice';
  payload: string;
  createdAt?: Timestamp | null;
}

export interface BugReport {
  id: string;
  uid: string;
  nickname: string;
  category: string;
  description: string;
  status: 'open' | 'resolved';
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface FeedbackItem {
  id: string;
  uid: string;
  category: string;
  name: string;
  text: string;
  status: 'new' | 'reviewed';
  createdAt?: Timestamp | null;
}

export function formatTimeAgo(ts?: Timestamp | null): string {
  if (!ts) return '방금 전';
  const date = ts.toDate();
  const diffSec = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (diffSec < 60) return '방금 전';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}분 전`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}시간 전`;
  if (diffSec < 604800) return `${Math.floor(diffSec / 86400)}일 전`;
  return date.toLocaleDateString('ko-KR', { year: 'numeric', month: '2-digit', day: '2-digit' });
}

export function formatClockTime(ts?: Timestamp | null): string {
  if (!ts) return '';
  return ts.toDate().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' });
}
