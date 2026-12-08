import React, { useEffect, useRef, useState } from 'react';
import { ArrowUp, BookOpen, KeyRound, Play, Volume2, VolumeX } from 'lucide-react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getCountFromServer,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { AccountModal, AdminConsoleModal } from './components/AccountAndAdminModals';
import { CommunityHub, type CommunityTab } from './components/CommunityHub';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HeroSection } from './components/HeroSection';
import { NationsAtlas } from './components/NationsAtlas';
import { NoticesSupportSection } from './components/NoticesSupportSection';
import { OpeningIntro } from './components/OpeningIntro';
import { ServerGuideSection } from './components/ServerGuideSection';
import { TopNav } from './components/TopNav';
import { OneTimeGuideOverlay, WelcomeSurveyModal } from './components/WelcomeAndGuideModals';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from './lib/firebase';
import {
  ADMIN_EMAIL,
  DEFAULT_SITE_CONFIG,
  type CommunityPost,
  type CustomEmote,
  type Nation,
  type Notice,
  type PublicProfile,
  type SiteConfig,
} from './types/asgard';
import { getSoundEnabled, playWoodTap, setSoundEnabled } from './utils/sound';

const PARTICLES_STORAGE_KEY = 'asgard_particles_enabled';
const SURVEY_DONE_KEY = 'asgard_welcome_survey_done';
const GUIDE_DONE_KEY = 'asgard_tour_done';
const PRESENCE_SESSION_KEY = 'asgard_presence_session_id';

function getOrCreateSessionId(): string {
  try {
    const existing = sessionStorage.getItem(PRESENCE_SESSION_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) {
      return existing;
    }
    const created = `s_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
    sessionStorage.setItem(PRESENCE_SESSION_KEY, created);
    return created;
  } catch {
    return `s_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
  }
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState<PublicProfile | null>(null);

  const [showOpening, setShowOpening] = useState(true);
  const [surveyOpen, setSurveyOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const introHandledRef = useRef(false);

  const [activeTab, setActiveTab] = useState<CommunityTab>('feed');
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [postsLoading, setPostsLoading] = useState(true);
  const [nations, setNations] = useState<Nation[]>([]);
  const [notices, setNotices] = useState<Notice[]>([]);
  const [customEmotes, setCustomEmotes] = useState<CustomEmote[]>([]);
  const [memberCount, setMemberCount] = useState(0);
  const [onlineCount, setOnlineCount] = useState(1);

  const [siteConfig, setSiteConfig] = useState<SiteConfig>(DEFAULT_SITE_CONFIG);

  const [accountOpen, setAccountOpen] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);

  const [soundEnabled, setSoundState] = useState<boolean>(() => getSoundEnabled());
  const [particlesEnabled, setParticlesEnabled] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(PARTICLES_STORAGE_KEY);
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });

  const [toast, setToast] = useState<{ text: string; tone: 'info' | 'error' } | null>(null);
  const [showBackToTop, setShowBackToTop] = useState(false);

  const isAdmin = Boolean(user?.emailVerified && user.email === ADMIN_EMAIL);

  const notify = (text: string, tone: 'info' | 'error' = 'info') => {
    setToast({ text, tone });
    window.setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 3200);
  };

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (current) => {
      setUser(current);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Load current user's public profile
  useEffect(() => {
    if (!authReady || !user) {
      setProfile(null);
      return;
    }
    const path = `publicProfiles/${user.uid}`;
    const unsub = onSnapshot(
      doc(db, 'publicProfiles', user.uid),
      (snap) => {
        setProfile(snap.exists() ? (snap.data() as PublicProfile) : null);
      },
      (error) => handleFirestoreError(error, OperationType.GET, path)
    );
    return unsub;
  }, [authReady, user]);

  // Member count check (single aggregation read when authenticated)
  useEffect(() => {
    if (!authReady || !user) return;
    void getCountFromServer(collection(db, 'publicProfiles'))
      .then((snap) => setMemberCount(snap.data().count))
      .catch(() => {});
  }, [authReady, user]);

  // Real-time active site presence heartbeat & online count
  useEffect(() => {
    const sessionId = getOrCreateSessionId();
    const presenceRef = doc(db, 'presence', sessionId);

    const sendHeartbeat = () => {
      void setDoc(presenceRef, {
        sessionId,
        isMember: Boolean(user),
        lastSeen: serverTimestamp(),
      }).catch(() => {});
    };

    sendHeartbeat();
    const heartbeatTimer = window.setInterval(sendHeartbeat, 45000);

    const handleUnload = () => {
      void deleteDoc(presenceRef).catch(() => {});
    };
    window.addEventListener('pagehide', handleUnload);

    const unsubPresence = onSnapshot(
      query(collection(db, 'presence'), limit(100)),
      (snap) => {
        const now = Date.now();
        let active = 0;
        snap.docs.forEach((d) => {
          const data = d.data() as { lastSeen?: { toMillis?: () => number } };
          const ms = data.lastSeen?.toMillis ? data.lastSeen.toMillis() : now;
          if (now - ms <= 180000) {
            active += 1;
          }
        });
        setOnlineCount(Math.max(1, active));
      },
      () => {}
    );

    return () => {
      window.clearInterval(heartbeatTimer);
      window.removeEventListener('pagehide', handleUnload);
      unsubPresence();
    };
  }, [user]);

  // Public site config
  useEffect(() => {
    const unsub = onSnapshot(
      doc(db, 'siteConfig', 'public'),
      (snap) => {
        if (snap.exists()) {
          setSiteConfig({ ...DEFAULT_SITE_CONFIG, ...(snap.data() as Partial<SiteConfig>) });
        }
      },
      () => {}
    );
    return unsub;
  }, []);

  // Custom emotes collection
  useEffect(() => {
    const q = query(collection(db, 'customEmotes'), limit(40));
    const unsub = onSnapshot(
      q,
      (snap) => {
        setCustomEmotes(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CustomEmote, 'id'>) }))
        );
      },
      () => {}
    );
    return unsub;
  }, []);

  // Public community posts feed
  useEffect(() => {
    const q = query(collection(db, 'posts'), orderBy('createdAt', 'desc'), limit(40));
    const unsub = onSnapshot(
      q,
      (snap) => {
        setPosts(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CommunityPost, 'id'>) })));
        setPostsLoading(false);
      },
      (error) => {
        setPostsLoading(false);
        handleFirestoreError(error, OperationType.LIST, 'posts');
      }
    );
    return unsub;
  }, []);

  // Nations registry
  useEffect(() => {
    const q = query(collection(db, 'nations'), limit(30));
    const unsub = onSnapshot(
      q,
      (snap) => {
        setNations(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Nation, 'id'>) })));
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'nations')
    );
    return unsub;
  }, []);

  // Official notices
  useEffect(() => {
    const q = query(collection(db, 'notices'), orderBy('createdAt', 'desc'), limit(15));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Notice, 'id'>) }))
          .sort((a, b) => (a.pinned === b.pinned ? 0 : a.pinned ? -1 : 1));
        setNotices(list);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'notices')
    );
    return unsub;
  }, []);

  useEffect(() => {
    const onScroll = () => setShowBackToTop(window.scrollY > 420);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleOpeningComplete = () => {
    setShowOpening(false);
    if (introHandledRef.current) return;
    introHandledRef.current = true;
    try {
      const surveyDone = localStorage.getItem(SURVEY_DONE_KEY) === 'true';
      const guideDone = localStorage.getItem(GUIDE_DONE_KEY) === 'true';
      if (!surveyDone) {
        setSurveyOpen(true);
      } else if (!guideDone) {
        setGuideOpen(true);
      }
    } catch {
      // Ignore storage error
    }
  };

  const handleFinishSurvey = (startGuide: boolean) => {
    setSurveyOpen(false);
    try {
      localStorage.setItem(SURVEY_DONE_KEY, 'true');
      const guideDone = localStorage.getItem(GUIDE_DONE_KEY) === 'true';
      if (startGuide && !guideDone) {
        setGuideOpen(true);
      }
    } catch {
      if (startGuide) setGuideOpen(true);
    }
  };

  const handleCloseGuide = () => {
    setGuideOpen(false);
    try {
      localStorage.setItem(GUIDE_DONE_KEY, 'true');
    } catch {
      // Ignore storage error
    }
  };

  const handleLogin = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      playWoodTap('chime');
      notify('ASGARD 커뮤니티에 로그인했습니다.');
    } catch {
      notify('로그인이 취소되었거나 팝업이 차단되었습니다.', 'error');
    }
  };

  const handleLogout = async () => {
    await signOut(auth);
    notify('로그아웃되었습니다.');
  };

  const handleCopyAddress = async (addr: string) => {
    try {
      await navigator.clipboard.writeText(addr);
      notify(`서버 주소 "${addr}"가 복사되었습니다.`);
    } catch {
      notify('주소 복사에 실패했습니다.', 'error');
    }
  };

  const handleToggleSound = () => {
    const next = !soundEnabled;
    setSoundState(next);
    setSoundEnabled(next);
    if (next) playWoodTap('chime');
    notify(next ? '효과음을 켰습니다.' : '효과음을 껐습니다.');
  };

  const handleToggleParticles = () => {
    const next = !particlesEnabled;
    setParticlesEnabled(next);
    try {
      localStorage.setItem(PARTICLES_STORAGE_KEY, String(next));
    } catch {
      // Ignore storage errors
    }
  };

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-[#070B12] text-slate-100">
        {showOpening && <OpeningIntro onComplete={handleOpeningComplete} />}

        <TopNav
          user={user}
          profile={profile}
          onLogin={() => void handleLogin()}
          onOpenAccount={() => setAccountOpen(true)}
          onNavigateTab={(tab) => setActiveTab(tab)}
        />

        <main>
          <HeroSection
            particlesEnabled={particlesEnabled}
            siteConfig={siteConfig}
            onlineCount={onlineCount}
            postCount={posts.length}
            memberCount={memberCount}
            nationCount={nations.length}
            onCopyAddress={(addr) => void handleCopyAddress(addr)}
            onEnterCommunity={() => setActiveTab('feed')}
          />

          <CommunityHub
            activeTab={activeTab}
            onChangeTab={setActiveTab}
            user={user}
            profile={profile}
            isAdmin={isAdmin}
            onlineCount={onlineCount}
            posts={posts}
            customEmotes={customEmotes}
            postsLoading={postsLoading}
            nations={nations}
            onRequireAuth={() => void handleLogin()}
            onNotify={notify}
          />

          <NationsAtlas
            siteConfig={siteConfig}
            nations={nations}
            isAdmin={isAdmin}
            onOpenAdmin={() => setAdminOpen(true)}
            onNotify={notify}
          />

          <ServerGuideSection siteConfig={siteConfig} onNotify={notify} />

          <NoticesSupportSection
            user={user}
            profile={profile}
            notices={notices}
            discordUrl={siteConfig.discordUrl}
            onRequireAuth={() => void handleLogin()}
            onNotify={notify}
          />
        </main>

        <footer className="border-t border-slate-800/80 bg-[#070B12] py-10">
          <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <div className="flex items-center gap-3.5">
              <img
                src="/assets/aistudio/_____remove-the-white-asgard_28682539.jpg"
                alt="ASGARD 공식 서버 로고"
                referrerPolicy="no-referrer"
                className="h-11 w-11 shrink-0 border border-slate-800 object-cover"
              />
              <div>
                <p className="text-sm font-bold text-white">ASGARD · Minecraft CIV Project</p>
                <p className="mt-0.5 text-xs text-slate-400">
                  이 사이트는 팬 서버 커뮤니티 페이지이며 Mojang Studios 및 Microsoft와 관련이 없습니다.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  playWoodTap('click');
                  setShowOpening(true);
                }}
                className="inline-flex items-center gap-1.5 border border-slate-800 bg-[#0B111C] px-3 py-1.5 text-xs text-slate-300 hover:text-white"
              >
                <Play className="h-3 w-3" />
                오프닝
              </button>
              <button
                type="button"
                onClick={() => {
                  playWoodTap('click');
                  setGuideOpen(true);
                }}
                className="inline-flex items-center gap-1.5 border border-slate-800 bg-[#0B111C] px-3 py-1.5 text-xs text-slate-300 hover:text-white"
              >
                <BookOpen className="h-3.5 w-3.5" />
                기능 가이드
              </button>
              <button
                type="button"
                onClick={handleToggleSound}
                className="inline-flex items-center gap-1.5 border border-slate-800 bg-[#0B111C] px-3 py-1.5 text-xs text-slate-300 hover:text-white"
              >
                {soundEnabled ? (
                  <Volume2 className="h-3.5 w-3.5" />
                ) : (
                  <VolumeX className="h-3.5 w-3.5" />
                )}
                효과음 {soundEnabled ? 'ON' : 'OFF'}
              </button>
              <button
                type="button"
                onClick={() => {
                  playWoodTap('click');
                  setAdminOpen(true);
                }}
                className="inline-flex items-center gap-1.5 border border-slate-800 bg-[#0B111C] px-3 py-1.5 text-xs text-sky-400 hover:border-sky-500/60"
              >
                <KeyRound className="h-3.5 w-3.5" />
                암호키 관리자 방
              </button>
            </div>
          </div>
        </footer>

        {/* Subtle Back to Top */}
        {showBackToTop && (
          <button
            type="button"
            onClick={() => {
              playWoodTap('click');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            aria-label="페이지 맨 위로 이동"
            className="fixed bottom-5 right-5 z-30 inline-flex h-10 w-10 items-center justify-center border border-slate-700 bg-[#0E1522]/95 text-slate-200 hover:border-sky-500 hover:text-white"
          >
            <ArrowUp className="h-4 w-4" />
          </button>
        )}

        {/* Toast Notification */}
        {toast && (
          <div
            role="status"
            aria-live="polite"
            className={`fixed bottom-5 left-1/2 z-50 -translate-x-1/2 border px-4 py-2.5 text-xs font-medium shadow-lg ${
              toast.tone === 'error'
                ? 'border-rose-500/60 bg-rose-950/95 text-rose-100'
                : 'border-sky-500/50 bg-[#0E1522]/95 text-white'
            }`}
          >
            {toast.text}
          </div>
        )}

        <WelcomeSurveyModal
          open={surveyOpen}
          onFinish={handleFinishSurvey}
          onNotify={notify}
        />

        <OneTimeGuideOverlay
          open={guideOpen}
          onClose={handleCloseGuide}
          onNavigateTab={(tab) => setActiveTab(tab)}
        />

        <AccountModal
          open={accountOpen}
          onClose={() => setAccountOpen(false)}
          user={user}
          profile={profile}
          isAdmin={isAdmin}
          soundEnabled={soundEnabled}
          particlesEnabled={particlesEnabled}
          onToggleSound={handleToggleSound}
          onToggleParticles={handleToggleParticles}
          onLogout={() => void handleLogout()}
          onOpenAdmin={() => setAdminOpen(true)}
          onReplayGuide={() => setGuideOpen(true)}
          onJumpToProfile={() => {
            setActiveTab('friends');
            document.getElementById('community')?.scrollIntoView({ behavior: 'smooth' });
          }}
        />

        <AdminConsoleModal
          open={adminOpen}
          onClose={() => setAdminOpen(false)}
          user={user}
          isAdmin={isAdmin}
          siteConfig={siteConfig}
          nations={nations}
          notices={notices}
          customEmotes={customEmotes}
          onRequireAuth={() => void handleLogin()}
          onNotify={notify}
        />
      </div>
    </ErrorBoundary>
  );
}
