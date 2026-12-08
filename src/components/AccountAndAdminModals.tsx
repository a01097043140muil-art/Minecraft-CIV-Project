import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  Eraser,
  KeyRound,
  Link2,
  Lock,
  LogOut,
  MessageSquareWarning,
  Shield,
  SmilePlus,
  Sparkles,
  Trash2,
  Upload,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  DEFAULT_SITE_CONFIG,
  NATION_STANCES,
  formatTimeAgo,
  type BugReport,
  type ChatMessage,
  type ChatRoom,
  type CustomEmote,
  type FeedbackItem,
  type Nation,
  type NationStance,
  type Notice,
  type PublicProfile,
  type SiteConfig,
  type SurveyResponse,
} from '../types/asgard';
import { playWoodTap } from '../utils/sound';

async function sha256Hex(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

interface AccountModalProps {
  open: boolean;
  onClose: () => void;
  user: User | null;
  profile: PublicProfile | null;
  isAdmin: boolean;
  soundEnabled: boolean;
  particlesEnabled: boolean;
  onToggleSound: () => void;
  onToggleParticles: () => void;
  onLogout: () => void;
  onOpenAdmin: () => void;
  onReplayGuide: () => void;
  onJumpToProfile: () => void;
}

export const AccountModal: React.FC<AccountModalProps> = ({
  open,
  onClose,
  user,
  profile,
  isAdmin,
  soundEnabled,
  particlesEnabled,
  onToggleSound,
  onToggleParticles,
  onLogout,
  onOpenAdmin,
  onReplayGuide,
  onJumpToProfile,
}) => {
  if (!open || !user) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <section
        role="dialog"
        aria-modal="true"
        aria-label="내 계정 및 화면 설정"
        className="w-full max-w-md border border-slate-700 bg-[#0B111C] p-6 space-y-5"
      >
        <div className="flex items-start justify-between border-b border-slate-800 pb-4">
          <div>
            <p className="text-xs font-semibold text-sky-400">ASGARD ACCOUNT</p>
            <h3 className="mt-1 text-lg font-bold text-white">
              {profile?.displayName || user.displayName || 'ASGARD 멤버'}
            </h3>
            <p className="mt-0.5 text-xs text-slate-400">
              {profile?.nation || '무소속'} · {profile?.roleTag || '개척자'}
              {profile?.title ? ` · ${profile.title}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="창 닫기"
            className="p-1 text-slate-400 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={() => {
              onToggleSound();
            }}
            className="flex w-full items-center justify-between border border-slate-800 bg-[#0E1522] px-4 py-3 text-xs font-medium text-slate-200 hover:border-slate-700"
          >
            <span className="inline-flex items-center gap-2">
              {soundEnabled ? (
                <Volume2 className="h-4 w-4 text-sky-400" />
              ) : (
                <VolumeX className="h-4 w-4 text-slate-500" />
              )}
              인터랙션 효과음
            </span>
            <span className={soundEnabled ? 'text-sky-400' : 'text-slate-500'}>
              {soundEnabled ? '켜짐' : '꺼짐'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              playWoodTap('click');
              onToggleParticles();
            }}
            className="flex w-full items-center justify-between border border-slate-800 bg-[#0E1522] px-4 py-3 text-xs font-medium text-slate-200 hover:border-slate-700"
          >
            <span className="inline-flex items-center gap-2">
              <Sparkles
                className={`h-4 w-4 ${particlesEnabled ? 'text-sky-400' : 'text-slate-500'}`}
              />
              히어로 배경 입자 효과
            </span>
            <span className={particlesEnabled ? 'text-sky-400' : 'text-slate-500'}>
              {particlesEnabled ? '켜짐' : '절전 꺼짐'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              playWoodTap('click');
              onClose();
              onReplayGuide();
            }}
            className="flex w-full items-center justify-between border border-slate-800 bg-[#0E1522] px-4 py-3 text-xs font-medium text-slate-200 hover:border-sky-500/50"
          >
            <span className="inline-flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-sky-400" />
              사이트 기능 가이드 다시 보기
            </span>
            <span className="text-slate-400">실행 →</span>
          </button>
        </div>

        <div className="flex flex-col gap-2 pt-2">
          <button
            type="button"
            onClick={() => {
              playWoodTap('click');
              onClose();
              onJumpToProfile();
            }}
            className="w-full border border-slate-700 bg-[#0E1522] py-2.5 text-xs font-semibold text-white hover:border-sky-500/60"
          >
            닉네임·소속 국가 프로필 편집
          </button>

          {isAdmin && (
            <button
              type="button"
              onClick={() => {
                playWoodTap('click');
                onClose();
                onOpenAdmin();
              }}
              className="inline-flex w-full items-center justify-center gap-1.5 bg-sky-600 py-2.5 text-xs font-semibold text-white hover:bg-sky-500"
            >
              <Shield className="h-3.5 w-3.5" />
              암호키 관리자 방 열기
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              playWoodTap('click');
              onLogout();
              onClose();
            }}
            className="inline-flex w-full items-center justify-center gap-1.5 border border-rose-500/40 bg-rose-950/20 py-2.5 text-xs font-semibold text-rose-200 hover:bg-rose-950/40"
          >
            <LogOut className="h-3.5 w-3.5" />
            로그아웃
          </button>
        </div>
      </section>
    </div>
  );
};

interface AdminModalProps {
  open: boolean;
  onClose: () => void;
  user: User | null;
  isAdmin: boolean;
  siteConfig: SiteConfig;
  nations: Nation[];
  notices: Notice[];
  customEmotes: CustomEmote[];
  onRequireAuth: () => void;
  onNotify: (msg: string, tone?: 'info' | 'error') => void;
}

const PIXEL_PALETTE = [
  '#38BDF8',
  '#FBBF24',
  '#F43F5E',
  '#34D399',
  '#A78BFA',
  '#FFFFFF',
  '#0F172A',
  '#FB923C',
  '#F472B6',
  '#94A3B8',
];

const GRID_SIZE = 16;

function renderPixelGridToDataUrl(pixels: string[]): string {
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 32;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.clearRect(0, 0, 32, 32);
  const scale = 2;
  for (let i = 0; i < pixels.length; i += 1) {
    const color = pixels[i];
    if (!color) continue;
    const x = (i % GRID_SIZE) * scale;
    const y = Math.floor(i / GRID_SIZE) * scale;
    ctx.fillStyle = color;
    ctx.fillRect(x, y, scale, scale);
  }
  return canvas.toDataURL('image/png');
}

export const AdminConsoleModal: React.FC<AdminModalProps> = ({
  open,
  onClose,
  user,
  isAdmin,
  siteConfig,
  nations,
  notices,
  customEmotes,
  onRequireAuth,
  onNotify,
}) => {
  // Passkey lock state
  const [passkeyLoading, setPasskeyLoading] = useState(false);
  const [storedPasskeyHash, setStoredPasskeyHash] = useState<string | null>(null);
  const [unlocked, setUnlocked] = useState(false);
  const [passkeyInput, setPasskeyInput] = useState('');
  const [newPasskeyInput, setNewPasskeyInput] = useState('');
  const [newPasskeyConfirm, setNewPasskeyConfirm] = useState('');
  const [passkeyError, setPasskeyError] = useState('');

  const [tab, setTab] = useState<
    'links' | 'emotes' | 'chats' | 'titles' | 'world' | 'inbox'
  >('links');

  // All site links & config
  const [serverAddress, setServerAddress] = useState(siteConfig.serverAddress);
  const [discordUrl, setDiscordUrl] = useState(siteConfig.discordUrl);
  const [mapUrl, setMapUrl] = useState(siteConfig.mapUrl);
  const [modpackUrl, setModpackUrl] = useState(siteConfig.modpackUrl);
  const [trailerUrl, setTrailerUrl] = useState(siteConfig.trailerUrl);
  const [javaUrl, setJavaUrl] = useState(siteConfig.javaUrl);
  const [neoforgeUrl, setNeoforgeUrl] = useState(siteConfig.neoforgeUrl);
  const [jarfixUrl, setJarfixUrl] = useState(siteConfig.jarfixUrl);
  const [accessMode, setAccessMode] = useState<'public' | 'private'>(siteConfig.accessMode);

  // Custom Emote Studio
  const [pixels, setPixels] = useState<string[]>(() => Array(GRID_SIZE * GRID_SIZE).fill(''));
  const [activeColor, setActiveColor] = useState<string>('#38BDF8');
  const [isErasing, setIsErasing] = useState(false);
  const [painting, setPainting] = useState(false);
  const [uploadedDataUrl, setUploadedDataUrl] = useState<string>('');
  const [emoteToken, setEmoteToken] = useState('');
  const [emoteLabel, setEmoteLabel] = useState('');
  const [emoteSaving, setEmoteSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Chat moderation
  const [chatRooms, setChatRooms] = useState<ChatRoom[]>([]);
  const [selectedChatRoomId, setSelectedChatRoomId] = useState<string>('');
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatLoading, setChatLoading] = useState(false);

  // Rank/Title management
  const [titleQuery, setTitleQuery] = useState('');
  const [titleResults, setTitleResults] = useState<PublicProfile[]>([]);
  const [customTitles, setCustomTitles] = useState<Record<string, string>>({});

  // World (Nation & Notice creator)
  const [nationName, setNationName] = useState('');
  const [nationStance, setNationStance] = useState<NationStance>('모집중');
  const [nationLeader, setNationLeader] = useState('');
  const [nationMotto, setNationMotto] = useState('');
  const [nationCoords, setNationCoords] = useState('');
  const [nationMemberCount, setNationMemberCount] = useState(1);
  const [nationDesc, setNationDesc] = useState('');

  const [noticeTitle, setNoticeTitle] = useState('');
  const [noticeContent, setNoticeContent] = useState('');
  const [noticePinned, setNoticePinned] = useState(false);

  // Inbox (Surveys, Bugs, Feedback)
  const [surveys, setSurveys] = useState<SurveyResponse[]>([]);
  const [bugReports, setBugReports] = useState<BugReport[]>([]);
  const [feedbacks, setFeedbacks] = useState<FeedbackItem[]>([]);

  useEffect(() => {
    const merged = { ...DEFAULT_SITE_CONFIG, ...siteConfig };
    setServerAddress(merged.serverAddress);
    setDiscordUrl(merged.discordUrl);
    setMapUrl(merged.mapUrl);
    setModpackUrl(merged.modpackUrl);
    setTrailerUrl(merged.trailerUrl);
    setJavaUrl(merged.javaUrl);
    setNeoforgeUrl(merged.neoforgeUrl);
    setJarfixUrl(merged.jarfixUrl);
    setAccessMode(merged.accessMode);
  }, [siteConfig]);

  // Load passkey doc when admin opens modal
  useEffect(() => {
    if (!open || !isAdmin) return;
    setPasskeyError('');
    setPasskeyLoading(true);
    void getDoc(doc(db, 'adminSettings', 'passkey'))
      .then((snap) => {
        if (snap.exists()) {
          const data = snap.data() as { passkeyHash?: string };
          setStoredPasskeyHash(data.passkeyHash || null);
        } else {
          setStoredPasskeyHash(null);
        }
      })
      .catch((err) => {
        handleFirestoreError(err, OperationType.GET, 'adminSettings/passkey');
      })
      .finally(() => {
        setPasskeyLoading(false);
      });
  }, [open, isAdmin]);

  // Load recent profiles on Titles tab
  useEffect(() => {
    if (!open || !isAdmin || !unlocked || tab !== 'titles') return;
    void getDocs(query(collection(db, 'publicProfiles'), limit(25)))
      .then((snap) => {
        setTitleResults(snap.docs.map((d) => d.data() as PublicProfile));
      })
      .catch((error) => handleFirestoreError(error, OperationType.LIST, 'publicProfiles'));
  }, [open, isAdmin, unlocked, tab]);

  // Load chat rooms on Chats tab
  useEffect(() => {
    if (!open || !isAdmin || !unlocked || tab !== 'chats') return;
    setChatLoading(true);
    void getDocs(query(collection(db, 'chatRooms'), where('visibility', '==', 'public'), limit(30)))
      .then((snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<ChatRoom, 'id'>) }))
          .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));
        setChatRooms(list);
        if (list.length > 0 && !list.some((r) => r.id === selectedChatRoomId)) {
          setSelectedChatRoomId(list[0].id);
        }
      })
      .catch((error) => handleFirestoreError(error, OperationType.LIST, 'chatRooms'))
      .finally(() => setChatLoading(false));
  }, [open, isAdmin, unlocked, tab, selectedChatRoomId]);

  // Load messages for selected chat room
  useEffect(() => {
    if (!open || !isAdmin || !unlocked || tab !== 'chats' || !selectedChatRoomId) {
      setChatMessages([]);
      return;
    }
    void getDocs(
      query(
        collection(db, 'chatRooms', selectedChatRoomId, 'messages'),
        orderBy('createdAt', 'desc'),
        limit(40)
      )
    )
      .then((snap) => {
        setChatMessages(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ChatMessage, 'id'>) })).reverse()
        );
      })
      .catch((error) =>
        handleFirestoreError(error, OperationType.LIST, `chatRooms/${selectedChatRoomId}/messages`)
      );
  }, [open, isAdmin, unlocked, tab, selectedChatRoomId]);

  // Load Inbox (Surveys, Bugs, Feedback)
  useEffect(() => {
    if (!open || !isAdmin || !unlocked || tab !== 'inbox') return;
    const loadInbox = async () => {
      try {
        const [bugSnap, fbSnap, surveySnap] = await Promise.all([
          getDocs(query(collection(db, 'bugReports'), limit(30))),
          getDocs(query(collection(db, 'feedback'), limit(30))),
          getDocs(query(collection(db, 'surveyResponses'), orderBy('createdAt', 'desc'), limit(40))),
        ]);
        setBugReports(
          bugSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<BugReport, 'id'>) }))
        );
        setFeedbacks(
          fbSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FeedbackItem, 'id'>) }))
        );
        setSurveys(
          surveySnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SurveyResponse, 'id'>) }))
        );
      } catch (error) {
        handleFirestoreError(error, OperationType.LIST, 'inbox');
      }
    };
    void loadInbox();
  }, [open, isAdmin, unlocked, tab]);

  if (!open) return null;

  const handleVerifyPasskey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!storedPasskeyHash) return;
    const hash = await sha256Hex(passkeyInput.trim());
    if (hash === storedPasskeyHash) {
      playWoodTap('chime');
      setUnlocked(true);
      setPasskeyInput('');
      setPasskeyError('');
      onNotify('관리자 방 암호키 인증이 완료되었습니다.');
    } else {
      setPasskeyError('암호키가 일치하지 않습니다.');
    }
  };

  const handleCreateOrUpdatePasskey = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newPasskeyInput.trim();
    if (clean.length < 4 || clean.length > 32) {
      setPasskeyError('암호키는 4자 이상 32자 이하로 설정해 주세요.');
      return;
    }
    if (clean !== newPasskeyConfirm.trim()) {
      setPasskeyError('암호키 확인 입력이 일치하지 않습니다.');
      return;
    }
    try {
      const hash = await sha256Hex(clean);
      await setDoc(doc(db, 'adminSettings', 'passkey'), {
        passkeyHash: hash,
        updatedAt: serverTimestamp(),
      });
      setStoredPasskeyHash(hash);
      setNewPasskeyInput('');
      setNewPasskeyConfirm('');
      setPasskeyError('');
      setUnlocked(true);
      playWoodTap('chime');
      onNotify('관리자 방 암호키가 설정되었습니다.');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'adminSettings/passkey');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await setDoc(doc(db, 'siteConfig', 'public'), {
        serverAddress: (serverAddress.trim() || DEFAULT_SITE_CONFIG.serverAddress).slice(0, 120),
        discordUrl: discordUrl.trim().slice(0, 500),
        mapUrl: mapUrl.trim().slice(0, 500),
        modpackUrl: (modpackUrl.trim() || DEFAULT_SITE_CONFIG.modpackUrl).slice(0, 500),
        trailerUrl: trailerUrl.trim().slice(0, 500),
        javaUrl: (javaUrl.trim() || DEFAULT_SITE_CONFIG.javaUrl).slice(0, 500),
        neoforgeUrl: (neoforgeUrl.trim() || DEFAULT_SITE_CONFIG.neoforgeUrl).slice(0, 500),
        jarfixUrl: (jarfixUrl.trim() || DEFAULT_SITE_CONFIG.jarfixUrl).slice(0, 500),
        accessMode,
        updatedAt: serverTimestamp(),
      });
      playWoodTap('chime');
      onNotify('사이트 모든 링크 및 설정이 실시간 반영되었습니다.');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'siteConfig/public');
    }
  };

  const paintCell = (idx: number, forceErase = false) => {
    setUploadedDataUrl('');
    setPixels((prev) => {
      const next = [...prev];
      next[idx] = isErasing || forceErase ? '' : activeColor;
      return next;
    });
  };

  const handleUploadEmoteFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = 32;
        canvas.height = 32;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.clearRect(0, 0, 32, 32);
        ctx.drawImage(img, 0, 0, 32, 32);
        const pngData = canvas.toDataURL('image/png');
        if (pngData.length > 23500) {
          onNotify('이미지 용량이 너무 큽니다. 단순한 픽셀 이미지를 올려 주세요.', 'error');
          return;
        }
        setUploadedDataUrl(pngData);
        onNotify('32×32 PNG 이모티콘으로 변환되었습니다.');
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const currentEmotePreview = uploadedDataUrl || renderPixelGridToDataUrl(pixels);

  const handleSaveCustomEmote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const rawKey = emoteToken
      .trim()
      .toLowerCase()
      .replace(/^:+|:+$/g, '')
      .replace(/[^a-z0-9_]/g, '');
    if (rawKey.length < 2 || rawKey.length > 16) {
      onNotify('이모티콘 코드명(영문 소문자·숫자·_)을 2~16자로 입력해 주세요.', 'error');
      return;
    }
    const token = `:${rawKey}:`;
    const cleanLabel = emoteLabel.trim().slice(0, 20) || rawKey;
    const hasPaintedPixel = pixels.some(Boolean);
    if (!uploadedDataUrl && !hasPaintedPixel) {
      onNotify('픽셀 캔버스에 그림을 그리거나 PNG 이미지를 업로드해 주세요.', 'error');
      return;
    }
    const imageDataUrl = uploadedDataUrl || renderPixelGridToDataUrl(pixels);
    if (imageDataUrl.length < 10 || imageDataUrl.length > 24000) {
      onNotify('이모티콘 이미지 크기가 허용 범위를 초과했습니다.', 'error');
      return;
    }

    setEmoteSaving(true);
    try {
      await addDoc(collection(db, 'customEmotes'), {
        token,
        label: cleanLabel,
        imageDataUrl,
        createdBy: user.uid,
        createdAt: serverTimestamp(),
      });
      playWoodTap('chime');
      setEmoteToken('');
      setEmoteLabel('');
      setUploadedDataUrl('');
      setPixels(Array(GRID_SIZE * GRID_SIZE).fill(''));
      onNotify(`새 채팅 이모티콘 ${token}이 등록되었습니다.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'customEmotes');
    } finally {
      setEmoteSaving(false);
    }
  };

  const handleDeleteCustomEmote = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'customEmotes', id));
      onNotify('커스텀 이모티콘을 삭제했습니다.');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `customEmotes/${id}`);
    }
  };

  const handleDeleteChatMessage = async (roomId: string, msgId: string) => {
    try {
      await deleteDoc(doc(db, 'chatRooms', roomId, 'messages', msgId));
      setChatMessages((prev) => prev.filter((m) => m.id !== msgId));
      onNotify('채팅 메시지를 삭제했습니다.');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `chatRooms/${roomId}/messages/${msgId}`);
    }
  };

  const handleDeleteChatRoom = async (roomId: string) => {
    try {
      await deleteDoc(doc(db, 'chatRooms', roomId));
      setChatRooms((prev) => prev.filter((r) => r.id !== roomId));
      setChatMessages([]);
      setSelectedChatRoomId('');
      onNotify('채팅 채널을 삭제했습니다.');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `chatRooms/${roomId}`);
    }
  };

  const handleSearchTitles = async (e: React.FormEvent) => {
    e.preventDefault();
    const norm = titleQuery.trim().toLowerCase();
    if (!norm) {
      const snap = await getDocs(query(collection(db, 'publicProfiles'), limit(25)));
      setTitleResults(snap.docs.map((d) => d.data() as PublicProfile));
      return;
    }
    try {
      const snap = await getDocs(
        query(collection(db, 'publicProfiles'), where('normalizedName', '==', norm), limit(15))
      );
      setTitleResults(snap.docs.map((d) => d.data() as PublicProfile));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'publicProfiles');
    }
  };

  const handleSetUserTitle = async (uid: string, title: string) => {
    const cleanTitle = title.trim().slice(0, 16);
    try {
      await updateDoc(doc(db, 'publicProfiles', uid), {
        title: cleanTitle,
        updatedAt: serverTimestamp(),
      });
      setTitleResults((prev) => prev.map((p) => (p.uid === uid ? { ...p, title: cleanTitle } : p)));
      playWoodTap('chime');
      onNotify(cleanTitle ? `칭호 "${cleanTitle}"를 부여했습니다.` : '칭호를 해제했습니다.');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `publicProfiles/${uid}`);
    }
  };

  const handleAddNation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nationName.trim() || !nationLeader.trim()) return;
    try {
      await addDoc(collection(db, 'nations'), {
        name: nationName.trim().slice(0, 32),
        stance: nationStance,
        leader: nationLeader.trim().slice(0, 24),
        motto: nationMotto.trim().slice(0, 80),
        description: nationDesc.trim().slice(0, 400),
        coordinates: nationCoords.trim().slice(0, 40),
        memberCount: Math.max(1, Math.min(500, Number(nationMemberCount) || 1)),
        updatedAt: serverTimestamp(),
      });
      playWoodTap('chime');
      setNationName('');
      setNationLeader('');
      setNationMotto('');
      setNationCoords('');
      setNationDesc('');
      onNotify('국가가 등록되었습니다.');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'nations');
    }
  };

  const handleDeleteNation = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'nations', id));
      onNotify('국가를 삭제했습니다.');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `nations/${id}`);
    }
  };

  const handlePublishNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noticeTitle.trim() || noticeContent.trim().length < 2) return;
    try {
      await addDoc(collection(db, 'notices'), {
        title: noticeTitle.trim().slice(0, 80),
        content: noticeContent.trim().slice(0, 1500),
        author: 'KOREAN_Z',
        pinned: noticePinned,
        createdAt: serverTimestamp(),
      });
      playWoodTap('chime');
      setNoticeTitle('');
      setNoticeContent('');
      setNoticePinned(false);
      onNotify('공지가 게시되었습니다.');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'notices');
    }
  };

  const handleDeleteNotice = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'notices', id));
      onNotify('공지를 삭제했습니다.');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `notices/${id}`);
    }
  };

  const handleToggleBugStatus = async (report: BugReport) => {
    const nextStatus = report.status === 'open' ? 'resolved' : 'open';
    try {
      await updateDoc(doc(db, 'bugReports', report.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      setBugReports((prev) =>
        prev.map((r) => (r.id === report.id ? { ...r, status: nextStatus } : r))
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `bugReports/${report.id}`);
    }
  };

  const handleDeleteBug = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'bugReports', id));
      setBugReports((prev) => prev.filter((r) => r.id !== id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `bugReports/${id}`);
    }
  };

  const handleDeleteFeedback = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'feedback', id));
      setFeedbacks((prev) => prev.filter((f) => f.id !== id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `feedback/${id}`);
    }
  };

  const handleDeleteSurvey = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'surveyResponses', id));
      setSurveys((prev) => prev.filter((s) => s.id !== id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `surveyResponses/${id}`);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
      <section
        role="dialog"
        aria-modal="true"
        aria-label="ASGARD 암호키 관리자 방"
        className="flex max-h-[90vh] w-full max-w-4xl flex-col border border-slate-700 bg-[#0B111C]"
      >
        <header className="flex items-center justify-between border-b border-slate-800 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <Lock className="h-4 w-4 text-sky-400" />
            <div>
              <p className="text-[11px] font-semibold tracking-wider text-sky-400">
                ENCRYPTED CONTROL ROOM
              </p>
              <h3 className="text-lg font-bold text-white">ASGARD 암호키 관리자 방</h3>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {isAdmin && unlocked && (
              <button
                type="button"
                onClick={() => {
                  setUnlocked(false);
                  onNotify('관리자 방을 다시 잠갔습니다.');
                }}
                className="border border-slate-700 px-2.5 py-1 text-[11px] text-slate-300 hover:text-white"
              >
                잠그기
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="관리자 방 닫기"
              className="p-1 text-slate-400 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </header>

        {/* Gate 1: Non-admin or Signed-out */}
        {!isAdmin ? (
          <div className="p-8 text-center space-y-4">
            <div className="mx-auto flex h-12 w-12 items-center justify-center border border-slate-700 bg-[#070B12]">
              <KeyRound className="h-5 w-5 text-sky-400" />
            </div>
            <div>
              <h4 className="text-base font-bold text-white">운영진 인증이 필요합니다</h4>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                모든 사이트 링크, 칭호 권한, 커스텀 이모티콘 및 채팅을 관리하려면 지정된 관리자 Google 계정으로 로그인한 뒤 암호키를 입력해야 합니다.
              </p>
            </div>
            {!user ? (
              <button
                type="button"
                onClick={onRequireAuth}
                className="inline-flex items-center gap-2 bg-sky-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-sky-500"
              >
                Google 관리자 계정으로 로그인
              </button>
            ) : (
              <p className="text-xs text-rose-400">
                현재 로그인된 계정({user.email})에는 관리자 권한이 없습니다.
              </p>
            )}
          </div>
        ) : !unlocked ? (
          /* Gate 2: Passkey Entry or Initial Setup */
          <div className="p-8 mx-auto w-full max-w-md space-y-5">
            {passkeyLoading ? (
              <p className="text-center text-xs text-slate-400 py-8">암호키 보안 상태를 확인하는 중…</p>
            ) : storedPasskeyHash ? (
              <form onSubmit={handleVerifyPasskey} className="space-y-4">
                <div className="text-center space-y-1">
                  <KeyRound className="mx-auto h-7 w-7 text-sky-400" />
                  <h4 className="text-base font-bold text-white">관리자 방 암호키 입력</h4>
                  <p className="text-xs text-slate-400">
                    설정한 암호키를 입력하면 전체 제어 권한이 잠금 해제됩니다.
                  </p>
                </div>
                <input
                  type="password"
                  required
                  autoFocus
                  value={passkeyInput}
                  onChange={(e) => {
                    setPasskeyInput(e.target.value);
                    setPasskeyError('');
                  }}
                  placeholder="암호키를 입력하세요"
                  className="w-full border border-slate-700 bg-[#070B12] px-3.5 py-2.5 text-sm text-white text-center tracking-widest"
                />
                {passkeyError && <p className="text-xs text-rose-400 text-center">{passkeyError}</p>}
                <button
                  type="submit"
                  className="w-full bg-sky-600 py-2.5 text-xs font-semibold text-white hover:bg-sky-500"
                >
                  관리자 방 입장
                </button>
              </form>
            ) : (
              <form onSubmit={handleCreateOrUpdatePasskey} className="space-y-4">
                <div className="text-center space-y-1">
                  <KeyRound className="mx-auto h-7 w-7 text-sky-400" />
                  <h4 className="text-base font-bold text-white">초기 관리자 암호키 설정</h4>
                  <p className="text-xs text-slate-400">
                    최초 입장입니다. 앞으로 관리자 방 접속 시 사용할 암호키(4자 이상)를 등록해 주세요.
                  </p>
                </div>
                <input
                  type="password"
                  required
                  minLength={4}
                  maxLength={32}
                  value={newPasskeyInput}
                  onChange={(e) => setNewPasskeyInput(e.target.value)}
                  placeholder="새 암호키 (4~32자)"
                  className="w-full border border-slate-700 bg-[#070B12] px-3.5 py-2.5 text-sm text-white"
                />
                <input
                  type="password"
                  required
                  minLength={4}
                  maxLength={32}
                  value={newPasskeyConfirm}
                  onChange={(e) => setNewPasskeyConfirm(e.target.value)}
                  placeholder="암호키 확인"
                  className="w-full border border-slate-700 bg-[#070B12] px-3.5 py-2.5 text-sm text-white"
                />
                {passkeyError && <p className="text-xs text-rose-400">{passkeyError}</p>}
                <button
                  type="submit"
                  className="w-full bg-sky-600 py-2.5 text-xs font-semibold text-white hover:bg-sky-500"
                >
                  암호키 저장 후 입장
                </button>
              </form>
            )}
          </div>
        ) : (
          /* Unlocked Control Room */
          <>
            <div className="flex flex-wrap gap-1 border-b border-slate-800 bg-[#070B12] px-6 py-2">
              {[
                { id: 'links', label: '전체 링크·암호키', icon: Link2 },
                { id: 'emotes', label: '이모티콘 제작실', icon: SmilePlus },
                { id: 'chats', label: '유저 채팅 관리', icon: MessageSquareWarning },
                { id: 'titles', label: '칭호 권한', icon: Users },
                { id: 'world', label: '국가·공지', icon: Shield },
                { id: 'inbox', label: '설문·제보함', icon: BookOpen },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      playWoodTap('click');
                      setTab(item.id as typeof tab);
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold ${
                      tab === item.id ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {item.label}
                  </button>
                );
              })}
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {/* Tab 1: Site Links & Passkey Change */}
              {tab === 'links' && (
                <div className="space-y-8">
                  <form onSubmit={handleSaveSettings} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <label className="block text-xs font-medium text-slate-300">
                      마인크래프트 서버 주소
                      <input
                        type="text"
                        required
                        value={serverAddress}
                        onChange={(e) => setServerAddress(e.target.value)}
                        className="mt-1 w-full border border-slate-700 bg-[#070B12] px-3 py-2 text-sm text-white"
                      />
                    </label>
                    <label className="block text-xs font-medium text-slate-300">
                      공식 디스코드 초대 URL
                      <input
                        type="url"
                        value={discordUrl}
                        onChange={(e) => setDiscordUrl(e.target.value)}
                        className="mt-1 w-full border border-slate-700 bg-[#070B12] px-3 py-2 text-sm text-white"
                      />
                    </label>
                    <label className="block text-xs font-medium text-slate-300">
                      모드팩 다운로드 URL
                      <input
                        type="url"
                        required
                        value={modpackUrl}
                        onChange={(e) => setModpackUrl(e.target.value)}
                        className="mt-1 w-full border border-slate-700 bg-[#070B12] px-3 py-2 text-sm text-white"
                      />
                    </label>
                    <label className="block text-xs font-medium text-slate-300">
                      실시간 세계 지도 URL (비우면 아틀라스 표시)
                      <input
                        type="url"
                        value={mapUrl}
                        onChange={(e) => setMapUrl(e.target.value)}
                        placeholder="https://..."
                        className="mt-1 w-full border border-slate-700 bg-[#070B12] px-3 py-2 text-sm text-white"
                      />
                    </label>
                    <label className="block text-xs font-medium text-slate-300">
                      Java 25 다운로드 URL
                      <input
                        type="url"
                        value={javaUrl}
                        onChange={(e) => setJavaUrl(e.target.value)}
                        className="mt-1 w-full border border-slate-700 bg-[#070B12] px-3 py-2 text-sm text-white"
                      />
                    </label>
                    <label className="block text-xs font-medium text-slate-300">
                      NeoForge 다운로드 URL
                      <input
                        type="url"
                        value={neoforgeUrl}
                        onChange={(e) => setNeoforgeUrl(e.target.value)}
                        className="mt-1 w-full border border-slate-700 bg-[#070B12] px-3 py-2 text-sm text-white"
                      />
                    </label>
                    <label className="block text-xs font-medium text-slate-300">
                      Jarfix 다운로드 URL
                      <input
                        type="url"
                        value={jarfixUrl}
                        onChange={(e) => setJarfixUrl(e.target.value)}
                        className="mt-1 w-full border border-slate-700 bg-[#070B12] px-3 py-2 text-sm text-white"
                      />
                    </label>
                    <label className="block text-xs font-medium text-slate-300">
                      공식 트레일러 YouTube URL (선택)
                      <input
                        type="url"
                        value={trailerUrl}
                        onChange={(e) => setTrailerUrl(e.target.value)}
                        placeholder="https://youtu.be/..."
                        className="mt-1 w-full border border-slate-700 bg-[#070B12] px-3 py-2 text-sm text-white"
                      />
                    </label>
                    <div className="sm:col-span-2 flex justify-end">
                      <button
                        type="submit"
                        className="inline-flex items-center gap-1.5 bg-sky-600 px-5 py-2 text-xs font-semibold text-white hover:bg-sky-500"
                      >
                        <Check className="h-3.5 w-3.5" />
                        모든 사이트 링크 저장
                      </button>
                    </div>
                  </form>

                  <form
                    onSubmit={handleCreateOrUpdatePasskey}
                    className="border-t border-slate-800 pt-5 space-y-3"
                  >
                    <h4 className="text-sm font-semibold text-white">관리자 방 암호키 변경</h4>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <input
                        type="password"
                        required
                        minLength={4}
                        maxLength={32}
                        value={newPasskeyInput}
                        onChange={(e) => setNewPasskeyInput(e.target.value)}
                        placeholder="새 암호키 (4~32자)"
                        className="border border-slate-700 bg-[#070B12] px-3 py-2 text-xs text-white"
                      />
                      <input
                        type="password"
                        required
                        minLength={4}
                        maxLength={32}
                        value={newPasskeyConfirm}
                        onChange={(e) => setNewPasskeyConfirm(e.target.value)}
                        placeholder="새 암호키 확인"
                        className="border border-slate-700 bg-[#070B12] px-3 py-2 text-xs text-white"
                      />
                      <button
                        type="submit"
                        className="border border-sky-500/60 bg-sky-950/30 px-4 py-2 text-xs font-semibold text-sky-300 hover:bg-sky-950/60"
                      >
                        암호키 변경 적용
                      </button>
                    </div>
                    {passkeyError && <p className="text-xs text-rose-400">{passkeyError}</p>}
                  </form>
                </div>
              )}

              {/* Tab 2: Custom Emoticon Studio */}
              {tab === 'emotes' && (
                <div className="space-y-6">
                  <div className="grid grid-cols-1 gap-6 md:grid-cols-12">
                    {/* 16x16 Pixel Canvas */}
                    <div className="md:col-span-6 space-y-3">
                      <div className="flex items-center justify-between">
                        <h4 className="text-sm font-semibold text-white">16×16 픽셀 이모티콘 그리기</h4>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setIsErasing((p) => !p)}
                            className={`inline-flex items-center gap-1 border px-2 py-1 text-[11px] ${
                              isErasing
                                ? 'border-amber-400 bg-amber-950/40 text-amber-200'
                                : 'border-slate-700 text-slate-300'
                            }`}
                          >
                            <Eraser className="h-3 w-3" />
                            지우개
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setPixels(Array(GRID_SIZE * GRID_SIZE).fill(''));
                              setUploadedDataUrl('');
                            }}
                            className="border border-slate-700 px-2 py-1 text-[11px] text-slate-300 hover:text-white"
                          >
                            비우기
                          </button>
                        </div>
                      </div>

                      <div
                        className="grid grid-cols-16 gap-px border border-slate-700 bg-slate-800 p-px select-none touch-none"
                        onMouseLeave={() => setPainting(false)}
                        onMouseUp={() => setPainting(false)}
                      >
                        {pixels.map((color, idx) => (
                          <button
                            key={idx}
                            type="button"
                            aria-label={`픽셀 ${idx + 1}`}
                            onMouseDown={(e) => {
                              e.preventDefault();
                              setPainting(true);
                              paintCell(idx, e.button === 2);
                            }}
                            onMouseEnter={() => {
                              if (painting) paintCell(idx);
                            }}
                            onContextMenu={(e) => {
                              e.preventDefault();
                              paintCell(idx, true);
                            }}
                            className="aspect-square w-full"
                            style={{ backgroundColor: color || '#0B111C' }}
                          />
                        ))}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {PIXEL_PALETTE.map((hex) => (
                          <button
                            key={hex}
                            type="button"
                            onClick={() => {
                              setIsErasing(false);
                              setActiveColor(hex);
                            }}
                            aria-label={`색상 ${hex}`}
                            className={`h-6 w-6 border ${
                              !isErasing && activeColor === hex
                                ? 'border-white scale-110'
                                : 'border-slate-700'
                            }`}
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                        <label className="ml-1 inline-flex items-center gap-1 text-[11px] text-slate-400">
                          직접 선택
                          <input
                            type="color"
                            value={activeColor}
                            onChange={(e) => {
                              setIsErasing(false);
                              setActiveColor(e.target.value);
                            }}
                            className="h-6 w-6 cursor-pointer border-0 bg-transparent"
                          />
                        </label>
                      </div>
                    </div>

                    {/* Metadata & Upload */}
                    <form onSubmit={handleSaveCustomEmote} className="md:col-span-6 space-y-4">
                      <div className="border border-slate-800 bg-[#070B12] p-4 flex items-center gap-4">
                        <div className="flex h-14 w-14 items-center justify-center border border-slate-700 bg-[#0E1522] shrink-0">
                          {currentEmotePreview ? (
                            <img
                              src={currentEmotePreview}
                              alt="이모티콘 미리보기"
                              className="h-10 w-10 object-contain"
                            />
                          ) : (
                            <span className="text-[10px] text-slate-500">미리보기</span>
                          )}
                        </div>
                        <div className="space-y-1.5">
                          <p className="text-xs font-medium text-white">또는 이미지 파일 업로드</p>
                          <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/png,image/jpeg,image/webp,image/gif"
                            onChange={handleUploadEmoteFile}
                            className="hidden"
                          />
                          <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className="inline-flex items-center gap-1.5 border border-slate-700 bg-[#0E1522] px-3 py-1.5 text-xs text-slate-200 hover:border-sky-500"
                          >
                            <Upload className="h-3.5 w-3.5" />
                            PNG·이미지 불러오기 (32×32 자동 변환)
                          </button>
                        </div>
                      </div>

                      <label className="block text-xs font-medium text-slate-300">
                        채팅 명령 토큰 (영문 소문자·숫자·_)
                        <input
                          type="text"
                          required
                          maxLength={16}
                          value={emoteToken}
                          onChange={(e) => setEmoteToken(e.target.value)}
                          placeholder="예: asgard_king (저장 시 :asgard_king:)"
                          className="mt-1 w-full border border-slate-700 bg-[#070B12] px-3 py-2 text-xs text-white font-mono"
                        />
                      </label>

                      <label className="block text-xs font-medium text-slate-300">
                        이모티콘 이름 (한글 가능)
                        <input
                          type="text"
                          required
                          maxLength={20}
                          value={emoteLabel}
                          onChange={(e) => setEmoteLabel(e.target.value)}
                          placeholder="예: 아스가르드 왕관"
                          className="mt-1 w-full border border-slate-700 bg-[#070B12] px-3 py-2 text-xs text-white"
                        />
                      </label>

                      <button
                        type="submit"
                        disabled={emoteSaving}
                        className="w-full bg-sky-600 py-2.5 text-xs font-semibold text-white hover:bg-sky-500 disabled:opacity-50"
                      >
                        {emoteSaving ? '등록 중…' : '채팅 이모티콘으로 배포하기'}
                      </button>
                    </form>
                  </div>

                  {/* Registered Custom Emotes */}
                  <div className="border-t border-slate-800 pt-5">
                    <h4 className="text-xs font-semibold text-slate-300">
                      등록된 커스텀 채팅 이모티콘 ({customEmotes.length})
                    </h4>
                    {customEmotes.length === 0 ? (
                      <p className="mt-2 text-xs text-slate-500">아직 직접 만든 커스텀 이모티콘이 없습니다.</p>
                    ) : (
                      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
                        {customEmotes.map((em) => (
                          <div
                            key={em.id}
                            className="flex items-center justify-between border border-slate-800 bg-[#070B12] px-3 py-2 text-xs"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <img
                                src={em.imageDataUrl}
                                alt={em.label}
                                className="h-5 w-5 object-contain shrink-0"
                              />
                              <div className="min-w-0">
                                <p className="truncate font-medium text-white">{em.label}</p>
                                <p className="truncate font-mono text-[10px] text-sky-400">{em.token}</p>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => void handleDeleteCustomEmote(em.id)}
                              aria-label={`${em.label} 삭제`}
                              className="text-slate-500 hover:text-rose-400 shrink-0"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Tab 3: Chat Moderation */}
              {tab === 'chats' && (
                <div className="grid grid-cols-1 gap-5 md:grid-cols-12">
                  <div className="md:col-span-4 space-y-2">
                    <h4 className="text-xs font-semibold text-slate-300">
                      개설된 채팅 채널 ({chatRooms.length})
                    </h4>
                    {chatLoading ? (
                      <p className="text-xs text-slate-500">채널 목록 불러오는 중…</p>
                    ) : chatRooms.length === 0 ? (
                      <p className="text-xs text-slate-500">활성 채팅 채널이 없습니다.</p>
                    ) : (
                      <div className="divide-y divide-slate-800 border border-slate-800">
                        {chatRooms.map((room) => (
                          <div
                            key={room.id}
                            className={`flex items-center justify-between px-3 py-2.5 text-xs ${
                              room.id === selectedChatRoomId ? 'bg-[#131C2E]' : 'bg-[#070B12]'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => setSelectedChatRoomId(room.id)}
                              className="flex-1 text-left min-w-0"
                            >
                              <p className="truncate font-semibold text-white"># {room.name}</p>
                              <p className="truncate text-[11px] text-slate-400">
                                개설: {room.createdByName}
                              </p>
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteChatRoom(room.id)}
                              title="채팅방 삭제"
                              className="ml-2 text-slate-500 hover:text-rose-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="md:col-span-8 space-y-2">
                    <h4 className="text-xs font-semibold text-slate-300">
                      유저 채팅 내역 관리 ({chatMessages.length}건)
                    </h4>
                    <div className="max-h-80 overflow-y-auto divide-y divide-slate-800 border border-slate-800 bg-[#070B12]">
                      {chatMessages.length === 0 ? (
                        <p className="p-6 text-center text-xs text-slate-500">
                          선택된 채널에 메시지가 없습니다.
                        </p>
                      ) : (
                        chatMessages.map((msg) => (
                          <div
                            key={msg.id}
                            className="flex items-start justify-between gap-3 px-4 py-2.5 text-xs"
                          >
                            <div className="min-w-0">
                              <p className="text-slate-400">
                                <span className="font-semibold text-slate-200">{msg.name}</span> ·{' '}
                                <span className="tabular-nums">{formatTimeAgo(msg.createdAt)}</span>
                              </p>
                              <p className="mt-0.5 text-slate-200 break-words">{msg.text}</p>
                            </div>
                            <button
                              type="button"
                              onClick={() => void handleDeleteChatMessage(selectedChatRoomId, msg.id)}
                              className="inline-flex items-center gap-1 border border-rose-500/40 px-2 py-1 text-[11px] text-rose-300 hover:bg-rose-950/40 shrink-0"
                            >
                              <Trash2 className="h-3 w-3" />
                              삭제
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Tab 4: User Titles & Roles */}
              {tab === 'titles' && (
                <div className="space-y-4">
                  <form onSubmit={handleSearchTitles} className="flex gap-2">
                    <input
                      type="search"
                      value={titleQuery}
                      onChange={(e) => setTitleQuery(e.target.value)}
                      placeholder="닉네임 검색 (비우면 최근 멤버 25명 표시)"
                      className="flex-1 border border-slate-700 bg-[#070B12] px-3 py-2 text-xs text-white"
                    />
                    <button
                      type="submit"
                      className="bg-sky-600 px-4 py-2 text-xs font-semibold text-white"
                    >
                      검색
                    </button>
                  </form>

                  <div className="space-y-2.5">
                    {titleResults.map((p) => {
                      const draft = customTitles[p.uid] ?? p.title ?? '';
                      return (
                        <div
                          key={p.uid}
                          className="border border-slate-800 bg-[#0E1522] p-3.5 text-xs space-y-2.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <span className="font-semibold text-white">{p.displayName}</span>
                              <span className="ml-2 text-slate-400">
                                {p.nation} · 현재 칭호:{' '}
                                <strong className="text-amber-300">{p.title || '없음'}</strong>
                              </span>
                            </div>
                            <div className="flex flex-wrap gap-1">
                              {(['Level1', 'Level2', 'Level3', '운영진', '외교관', '명예시민', ''] as const).map(
                                (lvl) => (
                                  <button
                                    key={lvl || 'none'}
                                    type="button"
                                    onClick={() => void handleSetUserTitle(p.uid, lvl)}
                                    className={`border px-2 py-1 text-[11px] ${
                                      p.title === lvl
                                        ? 'border-sky-400 bg-sky-950/50 text-sky-200'
                                        : 'border-slate-700 text-slate-300 hover:border-sky-500'
                                    }`}
                                  >
                                    {lvl || '해제'}
                                  </button>
                                )
                              )}
                            </div>
                          </div>

                          <div className="flex gap-2">
                            <input
                              type="text"
                              maxLength={16}
                              value={draft}
                              onChange={(e) =>
                                setCustomTitles((prev) => ({ ...prev, [p.uid]: e.target.value }))
                              }
                              placeholder="직접 칭호 입력 (최대 16자)"
                              className="flex-1 border border-slate-700 bg-[#070B12] px-2.5 py-1.5 text-xs text-white"
                            />
                            <button
                              type="button"
                              onClick={() => void handleSetUserTitle(p.uid, draft)}
                              className="bg-slate-800 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-sky-600"
                            >
                              칭호 적용
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Tab 5: Nations & Notices */}
              {tab === 'world' && (
                <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
                  <div className="space-y-4">
                    <h4 className="text-sm font-semibold text-white">국가 등록 및 목록</h4>
                    <form onSubmit={handleAddNation} className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <input
                        type="text"
                        required
                        maxLength={32}
                        value={nationName}
                        onChange={(e) => setNationName(e.target.value)}
                        placeholder="국가명"
                        className="border border-slate-700 bg-[#070B12] px-3 py-2 text-xs text-white"
                      />
                      <select
                        value={nationStance}
                        onChange={(e) => setNationStance(e.target.value as NationStance)}
                        className="border border-slate-700 bg-[#070B12] px-3 py-2 text-xs text-white"
                      >
                        {NATION_STANCES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        required
                        maxLength={24}
                        value={nationLeader}
                        onChange={(e) => setNationLeader(e.target.value)}
                        placeholder="지도자 닉네임"
                        className="border border-slate-700 bg-[#070B12] px-3 py-2 text-xs text-white"
                      />
                      <input
                        type="text"
                        maxLength={40}
                        value={nationCoords}
                        onChange={(e) => setNationCoords(e.target.value)}
                        placeholder="수도 좌표"
                        className="border border-slate-700 bg-[#070B12] px-3 py-2 text-xs text-white"
                      />
                      <input
                        type="text"
                        maxLength={80}
                        value={nationMotto}
                        onChange={(e) => setNationMotto(e.target.value)}
                        placeholder="국가 표어"
                        className="border border-slate-700 bg-[#070B12] px-3 py-2 text-xs text-white"
                      />
                      <input
                        type="number"
                        min={1}
                        max={500}
                        value={nationMemberCount}
                        onChange={(e) => setNationMemberCount(Number(e.target.value))}
                        placeholder="인원수"
                        className="border border-slate-700 bg-[#070B12] px-3 py-2 text-xs text-white"
                      />
                      <textarea
                        rows={2}
                        maxLength={400}
                        value={nationDesc}
                        onChange={(e) => setNationDesc(e.target.value)}
                        placeholder="국가 소개"
                        className="sm:col-span-2 border border-slate-700 bg-[#070B12] px-3 py-2 text-xs text-white"
                      />
                      <button
                        type="submit"
                        className="sm:col-span-2 bg-sky-600 py-2 text-xs font-semibold text-white hover:bg-sky-500"
                      >
                        + 국가 등록
                      </button>
                    </form>

                    <div className="divide-y divide-slate-800 border border-slate-800">
                      {nations.map((n) => (
                        <div key={n.id} className="flex items-center justify-between px-3 py-2 text-xs">
                          <span>
                            <strong className="text-white">{n.name}</strong> ({n.stance} · {n.leader})
                          </span>
                          <button
                            type="button"
                            onClick={() => void handleDeleteNation(n.id)}
                            className="text-rose-400 hover:underline"
                          >
                            삭제
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-4">
                    <h4 className="text-sm font-semibold text-white">공식 공지방 관리</h4>
                    <form onSubmit={handlePublishNotice} className="space-y-2.5">
                      <input
                        type="text"
                        required
                        maxLength={80}
                        value={noticeTitle}
                        onChange={(e) => setNoticeTitle(e.target.value)}
                        placeholder="공지 제목"
                        className="w-full border border-slate-700 bg-[#070B12] px-3 py-2 text-xs text-white"
                      />
                      <textarea
                        rows={4}
                        required
                        maxLength={1500}
                        value={noticeContent}
                        onChange={(e) => setNoticeContent(e.target.value)}
                        placeholder="공지 내용"
                        className="w-full border border-slate-700 bg-[#070B12] px-3 py-2 text-xs text-white"
                      />
                      <label className="flex items-center gap-2 text-xs text-slate-300">
                        <input
                          type="checkbox"
                          checked={noticePinned}
                          onChange={(e) => setNoticePinned(e.target.checked)}
                          className="accent-sky-500"
                        />
                        상단 고정 공지로 게시
                      </label>
                      <button
                        type="submit"
                        className="w-full bg-sky-600 py-2 text-xs font-semibold text-white hover:bg-sky-500"
                      >
                        공지 게시
                      </button>
                    </form>

                    <div className="divide-y divide-slate-800 border border-slate-800">
                      {notices.map((n) => (
                        <div key={n.id} className="flex items-center justify-between px-3 py-2 text-xs">
                          <span className="truncate text-white">{n.title}</span>
                          <button
                            type="button"
                            onClick={() => void handleDeleteNotice(n.id)}
                            className="text-rose-400 hover:underline shrink-0"
                          >
                            삭제
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Tab 6: Survey Responses, Bug Reports & Feedback */}
              {tab === 'inbox' && (
                <div className="space-y-6">
                  <div>
                    <h4 className="text-sm font-semibold text-white tabular-nums">
                      방문자 환영 설문 응답 ({surveys.length})
                    </h4>
                    <div className="mt-2 divide-y divide-slate-800 border border-slate-800">
                      {surveys.length === 0 ? (
                        <p className="p-4 text-xs text-slate-500">아직 제출된 환영 설문이 없습니다.</p>
                      ) : (
                        surveys.map((s) => (
                          <div key={s.id} className="flex items-start justify-between gap-3 p-3 text-xs">
                            <div>
                              <p className="font-semibold text-sky-300">
                                {s.experience} · 관심: {s.interest} · 역할: {s.role}
                              </p>
                              {s.note && <p className="mt-1 text-slate-300">"{s.note}"</p>}
                            </div>
                            <button
                              type="button"
                              onClick={() => void handleDeleteSurvey(s.id)}
                              aria-label="설문 응답 삭제"
                              className="text-slate-500 hover:text-rose-400 shrink-0"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  <div>
                    <h4 className="text-sm font-semibold text-white tabular-nums">
                      버그 제보함 ({bugReports.length})
                    </h4>
                    <div className="mt-2 divide-y divide-slate-800 border border-slate-800">
                      {bugReports.map((r) => (
                        <div key={r.id} className="flex items-start justify-between gap-3 p-3 text-xs">
                          <div>
                            <p className="font-semibold text-white">
                              [{r.category}] {r.nickname} ·{' '}
                              <span
                                className={
                                  r.status === 'resolved' ? 'text-emerald-400' : 'text-amber-400'
                                }
                              >
                                {r.status}
                              </span>
                            </p>
                            <p className="mt-1 text-slate-300">{r.description}</p>
                          </div>
                          <div className="flex gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => void handleToggleBugStatus(r)}
                              className="border border-slate-700 px-2 py-1 text-[11px] text-slate-200"
                            >
                              상태 변경
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteBug(r.id)}
                              aria-label="제보 삭제"
                              className="text-rose-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div>
                    <h4 className="text-sm font-semibold text-white tabular-nums">
                      피드백함 ({feedbacks.length})
                    </h4>
                    <div className="mt-2 divide-y divide-slate-800 border border-slate-800">
                      {feedbacks.map((f) => (
                        <div key={f.id} className="flex items-start justify-between gap-3 p-3 text-xs">
                          <div>
                            <p className="font-semibold text-white">
                              [{f.category}] {f.name}
                            </p>
                            <p className="mt-1 text-slate-300">{f.text}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => void handleDeleteFeedback(f.id)}
                            aria-label="피드백 삭제"
                            className="text-rose-400 shrink-0"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </section>
    </div>
  );
};
