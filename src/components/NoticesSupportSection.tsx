import React, { useEffect, useState } from 'react';
import { Bell, Bug, MessageCircleHeart, Pin } from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  addDoc,
  collection,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  DISCORD_INVITE,
  formatTimeAgo,
  type BugReport,
  type FeedbackItem,
  type Notice,
  type PublicProfile,
} from '../types/asgard';
import { playWoodTap } from '../utils/sound';
import { Reveal } from './Reveal';

interface NoticesSupportSectionProps {
  user: User | null;
  profile: PublicProfile | null;
  notices: Notice[];
  discordUrl?: string;
  onRequireAuth: () => void;
  onNotify: (msg: string, tone?: 'info' | 'error') => void;
}

const TEAM_DEVS = [
  { role: '부 개발자', name: 'KOREAN_X' },
  { role: '부 개발자', name: 'KOREAN_Y' },
  { role: '부 개발자', name: 'KOREAN_S' },
  { role: '부 개발자', name: 'KOREAN_L' },
];

export const NoticesSupportSection: React.FC<NoticesSupportSectionProps> = ({
  user,
  profile,
  notices,
  discordUrl,
  onRequireAuth,
  onNotify,
}) => {
  const activeDiscordHref = discordUrl?.startsWith('https://') ? discordUrl : DISCORD_INVITE;
  const [deskTab, setDeskTab] = useState<'feedback' | 'bug'>('feedback');

  // Feedback form
  const [fbCategory, setFbCategory] = useState('아이디어');
  const [fbText, setFbText] = useState('');
  const [fbSubmitting, setFbSubmitting] = useState(false);

  // Bug report form
  const [bugCategory, setBugCategory] = useState('사이트 화면');
  const [bugDesc, setBugDesc] = useState('');
  const [bugSubmitting, setBugSubmitting] = useState(false);

  // User's own bug reports & feedback
  const [myBugs, setMyBugs] = useState<BugReport[]>([]);
  const [myFeedbacks, setMyFeedbacks] = useState<FeedbackItem[]>([]);

  useEffect(() => {
    if (!user) {
      setMyBugs([]);
      setMyFeedbacks([]);
      return;
    }

    const unsubBugs = onSnapshot(
      query(collection(db, 'bugReports'), where('uid', '==', user.uid), limit(15)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<BugReport, 'id'>) }))
          .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));
        setMyBugs(list);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'bugReports')
    );

    const unsubFb = onSnapshot(
      query(collection(db, 'feedback'), where('uid', '==', user.uid), limit(15)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<FeedbackItem, 'id'>) }))
          .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));
        setMyFeedbacks(list);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'feedback')
    );

    return () => {
      unsubBugs();
      unsubFb();
    };
  }, [user]);

  const handleSubmitFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    const cleanText = fbText.trim().slice(0, 1500);
    if (cleanText.length < 10) {
      onNotify('피드백 내용은 10자 이상 입력해 주세요.', 'error');
      return;
    }
    const authorName = (profile?.displayName || user.displayName || 'ASGARD 유저').trim().slice(0, 16);

    setFbSubmitting(true);
    try {
      await addDoc(collection(db, 'feedback'), {
        uid: user.uid,
        category: fbCategory,
        name: authorName,
        text: cleanText,
        status: 'new',
        createdAt: serverTimestamp(),
      });
      playWoodTap('chime');
      setFbText('');
      onNotify('소중한 의견이 운영진에게 전달되었습니다.');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'feedback');
    } finally {
      setFbSubmitting(false);
    }
  };

  const handleSubmitBug = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    const cleanDesc = bugDesc.trim().slice(0, 1200);
    if (cleanDesc.length < 10) {
      onNotify('문제 설명은 10자 이상 자세히 적어 주세요.', 'error');
      return;
    }
    const nickname = (profile?.displayName || user.displayName || 'ASGARD 유저').trim().slice(0, 16);

    setBugSubmitting(true);
    try {
      await addDoc(collection(db, 'bugReports'), {
        uid: user.uid,
        nickname,
        category: bugCategory,
        description: cleanDesc,
        status: 'open',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      playWoodTap('chime');
      setBugDesc('');
      onNotify('버그 제보가 접수되었습니다. 처리 상태는 아래 내역에서 확인할 수 있습니다.');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'bugReports');
    } finally {
      setBugSubmitting(false);
    }
  };

  return (
    <section id="support" className="border-t border-slate-800/80 bg-[#080D16] py-14 sm:py-16">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 space-y-14">
        {/* Notices & Support Desk Split */}
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Official Notices */}
          <div className="lg:col-span-6 space-y-4">
            <Reveal>
              <div className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-sky-400" />
                <h2 className="text-xl font-bold text-white">공식 공지방</h2>
              </div>
              <p className="text-xs text-slate-400">
                서버 점검, 모드 업데이트, 주요 규칙 공지가 실시간으로 게시됩니다.
              </p>
            </Reveal>

            {notices.length === 0 ? (
              <div className="border border-slate-800 bg-[#0B111C] px-5 py-10 text-center text-sm text-slate-400">
                현재 등록된 공지가 없습니다. 최신 소식은 공식 디스코드에서도 안내됩니다.
              </div>
            ) : (
              <div className="divide-y divide-slate-800 border border-slate-800 bg-[#0B111C]">
                {notices.map((notice) => (
                  <article key={notice.id} className="p-5">
                    <div className="flex items-center gap-2 text-xs text-slate-400">
                      {notice.pinned && (
                        <span className="inline-flex items-center gap-1 font-semibold text-amber-400">
                          <Pin className="h-3 w-3" />
                          고정 공지
                        </span>
                      )}
                      <span>작성자 {notice.author}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{formatTimeAgo(notice.createdAt)}</span>
                    </div>
                    <h3 className="mt-1.5 text-base font-semibold text-white">{notice.title}</h3>
                    <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-300">
                      {notice.content}
                    </p>
                  </article>
                ))}
              </div>
            )}
          </div>

          {/* Feedback & Bug Report Desk */}
          <div className="lg:col-span-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold text-white">피드백 및 버그 제보</h2>
                <p className="mt-1 text-xs text-slate-400">
                  아이디어 제안이나 오류 신고를 보내면 처리 현황을 바로 추적할 수 있습니다.
                </p>
              </div>
              <div className="flex border border-slate-800 bg-[#0B111C] p-0.5">
                <button
                  type="button"
                  onClick={() => {
                    playWoodTap('click');
                    setDeskTab('feedback');
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium ${
                    deskTab === 'feedback'
                      ? 'bg-sky-600 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <MessageCircleHeart className="h-3.5 w-3.5" />
                  피드백 광장
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playWoodTap('click');
                    setDeskTab('bug');
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium ${
                    deskTab === 'bug' ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Bug className="h-3.5 w-3.5" />
                  버그 제보
                </button>
              </div>
            </div>

            {deskTab === 'feedback' ? (
              <form
                onSubmit={handleSubmitFeedback}
                className="border border-slate-800 bg-[#0B111C] p-5 space-y-3"
              >
                <label className="block text-xs font-medium text-slate-300">
                  의견 유형
                  <select
                    value={fbCategory}
                    onChange={(e) => setFbCategory(e.target.value)}
                    className="mt-1 w-full border border-slate-700 bg-[#070B12] px-3 py-2 text-xs text-white"
                  >
                    <option value="아이디어">새로운 아이디어</option>
                    <option value="사이트 개선">사이트 개선</option>
                    <option value="서버 운영">서버 운영</option>
                    <option value="칭찬 및 응원">칭찬 및 응원</option>
                    <option value="기타">기타</option>
                  </select>
                </label>

                <label className="block text-xs font-medium text-slate-300">
                  들려주실 이야기 (10자 이상)
                  <textarea
                    rows={4}
                    maxLength={1500}
                    required
                    value={fbText}
                    onChange={(e) => setFbText(e.target.value)}
                    placeholder="ASGARD가 더 나은 문명 커뮤니티가 되도록 의견을 적어 주세요."
                    className="mt-1 w-full border border-slate-700 bg-[#070B12] px-3 py-2 text-sm text-white placeholder:text-slate-500"
                  />
                </label>

                <div className="flex items-center justify-between pt-1">
                  <span className="text-[11px] text-slate-400">
                    {user ? '로그인된 계정으로 접수됩니다.' : 'Google 로그인 후 제출할 수 있습니다.'}
                  </span>
                  <button
                    type="submit"
                    disabled={fbSubmitting}
                    className="bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-500 disabled:opacity-50"
                  >
                    {fbSubmitting ? '전송 중…' : '의견 보내기'}
                  </button>
                </div>

                {myFeedbacks.length > 0 && (
                  <div className="border-t border-slate-800 pt-3">
                    <p className="text-xs font-semibold text-slate-300">내가 보낸 피드백</p>
                    <ul className="mt-2 space-y-1.5 text-xs text-slate-400">
                      {myFeedbacks.slice(0, 3).map((item) => (
                        <li key={item.id} className="flex items-center justify-between gap-2">
                          <span className="truncate">
                            [{item.category}] {item.text}
                          </span>
                          <span className="shrink-0 text-sky-400">
                            {item.status === 'reviewed' ? '확인 완료' : '접수됨'}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </form>
            ) : (
              <form
                onSubmit={handleSubmitBug}
                className="border border-slate-800 bg-[#0B111C] p-5 space-y-3"
              >
                <label className="block text-xs font-medium text-slate-300">
                  문제 영역
                  <select
                    value={bugCategory}
                    onChange={(e) => setBugCategory(e.target.value)}
                    className="mt-1 w-full border border-slate-700 bg-[#070B12] px-3 py-2 text-xs text-white"
                  >
                    <option value="사이트 화면">사이트 화면</option>
                    <option value="로그인 및 계정">로그인 및 계정</option>
                    <option value="커뮤니티·채팅">커뮤니티·채팅</option>
                    <option value="음성 라운지">음성 라운지</option>
                    <option value="기타">기타</option>
                  </select>
                </label>

                <label className="block text-xs font-medium text-slate-300">
                  재현 방법 및 설명 (10자 이상)
                  <textarea
                    rows={4}
                    maxLength={1200}
                    required
                    value={bugDesc}
                    onChange={(e) => setBugDesc(e.target.value)}
                    placeholder="발생한 화면과 증상, 재현 방법을 구체적으로 적어 주세요."
                    className="mt-1 w-full border border-slate-700 bg-[#070B12] px-3 py-2 text-sm text-white placeholder:text-slate-500"
                  />
                </label>

                <div className="flex items-center justify-between pt-1">
                  <span className="text-[11px] text-slate-400">
                    {user ? '이메일은 제보 기록에 저장되지 않습니다.' : 'Google 로그인 후 제보할 수 있습니다.'}
                  </span>
                  <button
                    type="submit"
                    disabled={bugSubmitting}
                    className="bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-500 disabled:opacity-50"
                  >
                    {bugSubmitting ? '접수 중…' : '제보 제출'}
                  </button>
                </div>

                {myBugs.length > 0 && (
                  <div className="border-t border-slate-800 pt-3">
                    <p className="text-xs font-semibold text-slate-300">내 버그 제보 현황</p>
                    <ul className="mt-2 space-y-1.5 text-xs text-slate-400">
                      {myBugs.slice(0, 3).map((item) => (
                        <li key={item.id} className="flex items-center justify-between gap-2">
                          <span className="truncate">
                            [{item.category}] {item.description}
                          </span>
                          <span
                            className={`shrink-0 ${
                              item.status === 'resolved' ? 'text-emerald-400' : 'text-amber-400'
                            }`}
                          >
                            {item.status === 'resolved' ? '해결됨' : '확인 중'}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </form>
            )}
          </div>
        </div>

        {/* Team Credits + Manifesto */}
        <div className="grid grid-cols-1 gap-8 border-t border-slate-800 pt-12 lg:grid-cols-12 items-center">
          <div className="lg:col-span-5 space-y-4">
            <p className="text-xs font-semibold tracking-wide text-sky-400">ASGARD STAFF</p>
            <h3 className="text-xl font-bold text-white">운영진</h3>
            <div className="border border-slate-800 bg-[#0B111C] p-4">
              <p className="text-xs text-slate-400">서버장</p>
              <p className="mt-1 text-base font-bold text-white">
                KOREAN_Z <span className="ml-1 text-xs font-normal text-slate-400">손동건</span>
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {TEAM_DEVS.map((dev) => (
                <div key={dev.name} className="border border-slate-800 bg-[#0B111C] p-3">
                  <p className="text-[11px] text-slate-400">{dev.role}</p>
                  <p className="mt-0.5 text-sm font-semibold text-slate-100">{dev.name}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-7 flex flex-col gap-6 border border-slate-800 bg-[#0B111C] p-6 sm:flex-row sm:items-center">
            <img
              src="/src/assets/images/asgard_crest_emblem_1796727190580.jpg"
              alt="ASGARD 문장"
              referrerPolicy="no-referrer"
              className="h-28 w-28 object-cover border border-slate-800 shrink-0"
            />
            <div className="space-y-2.5">
              <p className="text-xs font-semibold tracking-wide text-sky-400">
                A WORLD BUILT BY ITS PEOPLE
              </p>
              <h3 className="text-lg font-bold text-white">
                상상력과 무한한 가능성을 품은 세계, ASGARD CIV Project
              </h3>
              <p className="text-sm leading-relaxed text-slate-300">
                아스가르드에 탄생한 인류는 직접 역사를 쓰고 가치를 만들어가는 창조자입니다.
                비영리로 시작된 문명 프로젝트로서 열망과 집념으로 함께 운영됩니다.
              </p>
              <div className="pt-1">
                <a
                  href={activeDiscordHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-semibold text-sky-400 hover:underline"
                >
                  공식 디스코드에서 더 많은 소식 보기 →
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
