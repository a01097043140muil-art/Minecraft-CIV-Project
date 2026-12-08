import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Compass, X } from 'lucide-react';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { playWoodTap } from '../utils/sound';

interface WelcomeSurveyModalProps {
  open: boolean;
  onFinish: (startGuide: boolean) => void;
  onNotify: (msg: string, tone?: 'info' | 'error') => void;
}

const EXP_OPTIONS = ['처음이에요', '조금 경험 있어요', 'CIV 서버 베테랑이에요'];
const INTEREST_OPTIONS = ['국가 건국·정치', '외교·무역 협상', '전쟁·영토 확장', '건축·연대기 기록'];
const ROLE_OPTIONS = ['개척자', '외교관', '건축가', '상인', '전사'];

export const WelcomeSurveyModal: React.FC<WelcomeSurveyModalProps> = ({
  open,
  onFinish,
  onNotify,
}) => {
  const [experience, setExperience] = useState(EXP_OPTIONS[0]);
  const [interest, setInterest] = useState(INTEREST_OPTIONS[0]);
  const [role, setRole] = useState(ROLE_OPTIONS[0]);
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await addDoc(collection(db, 'surveyResponses'), {
        experience,
        interest,
        role,
        note: note.trim().slice(0, 300),
        createdAt: serverTimestamp(),
      });
      playWoodTap('chime');
      onNotify('설문에 참여해 주셔서 감사합니다! 이어서 기능 가이드를 안내해 드릴게요.');
    } catch {
      // Do not block onboarding if offline or rules reject
    } finally {
      setSubmitting(false);
      onFinish(true);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="welcomeTitle"
        className="w-full max-w-lg border border-slate-700 bg-[#0B111C] p-6 sm:p-7 space-y-5"
      >
        <div className="flex items-start justify-between border-b border-slate-800 pb-4">
          <div>
            <p className="text-xs font-semibold tracking-wide text-sky-400">ASGARD WELCOME</p>
            <h2 id="welcomeTitle" className="mt-1 text-2xl font-bold text-white">
              환영합니다!
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-300">
              ASGARD 문명 커뮤니티에 처음 오셨군요. 간단한 설문에 답해주시면 더 나은 서버와 커뮤니티를 만드는 데 활용됩니다.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onFinish(true)}
            aria-label="설문 건너뛰기"
            className="p-1 text-slate-400 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <p className="text-xs font-semibold text-slate-200">
              1. 마인크래프트 문명(CIV) 서버 경험이 있으신가요?
            </p>
            <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-3">
              {EXP_OPTIONS.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => {
                    playWoodTap('click');
                    setExperience(opt);
                  }}
                  className={`border px-3 py-2 text-xs font-medium text-left transition-colors ${
                    experience === opt
                      ? 'border-sky-500 bg-sky-600/20 text-white'
                      : 'border-slate-800 bg-[#070B12] text-slate-300 hover:border-slate-700'
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold text-slate-200">
              2. ASGARD에서 가장 기대하는 콘텐츠는 무엇인가요?
            </p>
            <div className="mt-2 grid grid-cols-2 gap-1.5">
              {INTEREST_OPTIONS.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => {
                    playWoodTap('click');
                    setInterest(opt);
                  }}
                  className={`border px-3 py-2 text-xs font-medium text-left transition-colors ${
                    interest === opt
                      ? 'border-sky-500 bg-sky-600/20 text-white'
                      : 'border-slate-800 bg-[#070B12] text-slate-300 hover:border-slate-700'
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold text-slate-200">
              3. 서버에서 맡고 싶은 주 역할은 무엇인가요?
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {ROLE_OPTIONS.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => {
                    playWoodTap('click');
                    setRole(opt);
                  }}
                  className={`border px-3 py-1.5 text-xs font-medium transition-colors ${
                    role === opt
                      ? 'border-sky-500 bg-sky-600/20 text-white'
                      : 'border-slate-800 bg-[#070B12] text-slate-300 hover:border-slate-700'
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>

          <label className="block text-xs font-semibold text-slate-200">
            4. 운영진에게 바라는 점이나 첫인상 (선택)
            <input
              type="text"
              maxLength={300}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="자유롭게 적어 주세요"
              className="mt-1.5 w-full border border-slate-700 bg-[#070B12] px-3 py-2 text-xs font-normal text-white placeholder:text-slate-500"
            />
          </label>

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={() => onFinish(true)}
              className="text-xs text-slate-400 hover:text-white"
            >
              건너뛰고 가이드 보기
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 bg-sky-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-sky-500 disabled:opacity-50"
            >
              <Check className="h-3.5 w-3.5" />
              {submitting ? '제출 중…' : '설문 완료'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
};

interface GuideStep {
  title: string;
  description: string;
  targetId: string;
  tab?: 'feed' | 'chat' | 'friends' | 'voice';
}

const GUIDE_STEPS: GuideStep[] = [
  {
    title: '01. 실시간 접속 현황 & 서버 정보',
    description:
      '상단 히어로 아래 바에서 서버 주소 복사, KST 기준 다음 재시작 카운트다운, 그리고 현재 사이트에 접속 중인 실시간 인원을 확인할 수 있습니다.',
    targetId: 'top',
  },
  {
    title: '02. 외교 광장 및 연대기 게시판',
    description:
      '국가 건국 선언, 동맹 조약, 건축 스크린샷, 질문 글을 올리고 추천·댓글·북마크로 소통할 수 있는 커뮤니티 중심 공간입니다.',
    targetId: 'community',
    tab: 'feed',
  },
  {
    title: '03. 실시간 외교 채널 & 커스텀 이모티콘',
    description:
      '주제별 공개 채팅방을 만들거나 참여해 대화할 수 있으며, 관리자가 제작해 등록한 커스텀 픽셀 이모티콘도 채팅에 사용할 수 있습니다.',
    targetId: 'community',
    tab: 'chat',
  },
  {
    title: '04. 동맹·친구 & 음성 라운지',
    description:
      '인게임 닉네임과 소속 국가를 등록해 친구 요청을 주고받고, 브라우저 마이크를 통한 공개·비밀 음성 라운지에서 작전을 논의하세요.',
    targetId: 'community',
    tab: 'voice',
  },
  {
    title: '05. 국가 아틀라스 & 설치 체크리스트',
    description:
      '대륙 지도와 국가 성향을 살펴보고, 6단계 접속 체크리스트와 JVM G1GC 최적화 인수를 복사해 바로 서버에 합류해 보세요.',
    targetId: 'guide',
  },
];

interface OneTimeGuideOverlayProps {
  open: boolean;
  onClose: () => void;
  onNavigateTab: (tab: 'feed' | 'chat' | 'friends' | 'voice') => void;
}

export const OneTimeGuideOverlay: React.FC<OneTimeGuideOverlayProps> = ({
  open,
  onClose,
  onNavigateTab,
}) => {
  const [stepIndex, setStepIndex] = useState(0);

  useEffect(() => {
    if (!open) return;
    const step = GUIDE_STEPS[stepIndex];
    if (step.tab) {
      onNavigateTab(step.tab);
    }
    const el = document.getElementById(step.targetId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [open, stepIndex, onNavigateTab]);

  if (!open) return null;

  const current = GUIDE_STEPS[stepIndex];
  const isLast = stepIndex === GUIDE_STEPS.length - 1;

  return (
    <aside
      role="dialog"
      aria-label="ASGARD 1회 기능 가이드"
      className="fixed bottom-5 left-5 right-5 z-50 mx-auto max-w-md border border-sky-500/60 bg-[#0B111C]/95 p-5 shadow-2xl backdrop-blur-md sm:left-auto sm:right-6"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-sky-400">
          <Compass className="h-4 w-4" />
          <span>
            ASGARD 기능 가이드 ({stepIndex + 1} / {GUIDE_STEPS.length})
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="가이드 닫기"
          className="text-slate-400 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <h3 className="mt-2 text-base font-bold text-white">{current.title}</h3>
      <p className="mt-1.5 text-xs leading-relaxed text-slate-300">{current.description}</p>

      <div className="mt-4 flex items-center justify-between border-t border-slate-800 pt-3">
        <button
          type="button"
          onClick={onClose}
          className="text-xs text-slate-400 hover:text-white"
        >
          가이드 건너뛰기
        </button>
        <div className="flex items-center gap-2">
          {stepIndex > 0 && (
            <button
              type="button"
              onClick={() => {
                playWoodTap('click');
                setStepIndex((i) => i - 1);
              }}
              className="inline-flex items-center gap-1 border border-slate-700 px-3 py-1.5 text-xs text-slate-200 hover:border-slate-500"
            >
              <ArrowLeft className="h-3 w-3" />
              이전
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              playWoodTap(isLast ? 'chime' : 'click');
              if (isLast) {
                onClose();
              } else {
                setStepIndex((i) => i + 1);
              }
            }}
            className="inline-flex items-center gap-1 bg-sky-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-sky-500"
          >
            {isLast ? '가이드 완료' : '다음'}
            {!isLast && <ArrowRight className="h-3 w-3" />}
          </button>
        </div>
      </div>
    </aside>
  );
};
