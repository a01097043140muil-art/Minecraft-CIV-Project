import React, { useEffect, useState } from 'react';
import { Check, ChevronDown, Copy, ExternalLink, RotateCcw } from 'lucide-react';
import {
  DEFAULT_JARFIX_URL,
  DEFAULT_JAVA_URL,
  DEFAULT_MODPACK_URL,
  DEFAULT_NEOFORGE_URL,
  SERVER_ADDRESS,
  type SiteConfig,
} from '../types/asgard';
import { JVM_PROFILES } from '../utils/jvm';
import { playWoodTap } from '../utils/sound';
import { Reveal } from './Reveal';

interface ServerGuideSectionProps {
  siteConfig: SiteConfig;
  onNotify: (msg: string, tone?: 'info' | 'error') => void;
}

const CHECKLIST_STORAGE_KEY = 'asgard_setup_checklist_v1';

function getChecklistItems(serverAddr: string) {
  return [
    { id: 'java25', label: 'Java 25 (Windows x64 JDK) 설치 완료' },
    { id: 'mc1211', label: 'Minecraft 1.21.1 클라이언트 실행 준비' },
    { id: 'neoforge', label: 'NeoForge 21.1.265 Install client 설치' },
    { id: 'mods', label: 'ASGARD 모드팩 .minecraft/mods 폴더 적용' },
    { id: 'jvm', label: 'PC 사양에 맞는 JVM G1GC 인수 설정' },
    { id: 'server', label: `멀티플레이 서버 주소 (${serverAddr}) 등록` },
  ];
}

const FAQ_ITEMS = [
  {
    q: 'Minecraft와 NeoForge는 어떤 버전을 설치해야 하나요?',
    a: 'Minecraft 1.21.1, NeoForge 21.1.265를 선택해 Install client로 설치하세요. .jar 실행 오류가 날 경우 Jarfix를 한 번 실행한 뒤 다시 시도하면 해결됩니다.',
  },
  {
    q: '모드 파일은 어느 폴더에 넣어야 하나요?',
    a: 'Win + R을 눌러 %appdata%를 실행한 뒤 .minecraft/mods 폴더에 모드 파일을 넣으세요. mods 폴더가 보이지 않는다면 NeoForge 프로필로 게임을 한 번 실행하면 자동 생성됩니다.',
  },
  {
    q: 'JVM 인수는 어떤 프로필을 선택해야 하나요?',
    a: '실제 RAM 여유량에 맞춰 선택하세요. 일반 환경(RAM 16GB 이상)은 표준 G1GC 6GB를, GTX 시리즈 및 8GB 이하 환경은 저사양 G1GC를 권장합니다. 변경 전 기존 인수를 백업해 두세요.',
  },
  {
    q: '서버 정기 재시작 시간은 언제인가요?',
    a: '매일 한국 시간(KST) 기준 오전 5:00과 오후 5:00에 자동 재시작됩니다. 재시작 직전에는 안전한 거점에 머물러 주세요.',
  },
  {
    q: '음성 라운지에서 마이크가 작동하지 않을 때는 어떻게 하나요?',
    a: '브라우저 주소창 왼쪽의 사이트 권한 설정에서 마이크 허용 여부를 확인해 주세요. 학교나 사내 방화벽 환경에서는 WebRTC 연결이 제한될 수 있습니다.',
  },
];

function extractYoutubeEmbedUrl(url: string): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.hostname.includes('youtu.be')) {
      const id = parsed.pathname.replace('/', '').trim();
      return id ? `https://www.youtube-nocookie.com/embed/${id}` : null;
    }
    if (parsed.hostname.includes('youtube.com')) {
      const id = parsed.searchParams.get('v');
      return id ? `https://www.youtube-nocookie.com/embed/${id}` : null;
    }
  } catch {
    return null;
  }
  return null;
}

export const ServerGuideSection: React.FC<ServerGuideSectionProps> = ({
  siteConfig,
  onNotify,
}) => {
  const [checks, setChecks] = useState<Record<string, boolean>>(() => {
    try {
      const raw = localStorage.getItem(CHECKLIST_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
    } catch {
      return {};
    }
  });

  const [selectedJvm, setSelectedJvm] = useState<'standard' | 'low'>('standard');
  const [copiedJvm, setCopiedJvm] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(checks));
    } catch {
      // Ignore storage error
    }
  }, [checks]);

  const serverAddress = siteConfig.serverAddress?.trim() || SERVER_ADDRESS;
  const checklistItems = getChecklistItems(serverAddress);
  const completedCount = checklistItems.filter((item) => checks[item.id]).length;
  const activeJvm = JVM_PROFILES.find((p) => p.id === selectedJvm) ?? JVM_PROFILES[0];
  const javaHref = siteConfig.javaUrl?.startsWith('https://') ? siteConfig.javaUrl : DEFAULT_JAVA_URL;
  const neoforgeHref = siteConfig.neoforgeUrl?.startsWith('https://')
    ? siteConfig.neoforgeUrl
    : DEFAULT_NEOFORGE_URL;
  const jarfixHref = siteConfig.jarfixUrl?.startsWith('https://')
    ? siteConfig.jarfixUrl
    : DEFAULT_JARFIX_URL;
  const modpackHref = siteConfig.modpackUrl?.startsWith('https://')
    ? siteConfig.modpackUrl
    : DEFAULT_MODPACK_URL;
  const trailerEmbed = extractYoutubeEmbedUrl(siteConfig.trailerUrl);

  const handleCopyJvm = async () => {
    playWoodTap('chime');
    try {
      await navigator.clipboard.writeText(activeJvm.args);
      setCopiedJvm(true);
      onNotify(`${activeJvm.label} JVM 인수가 복사되었습니다.`);
      window.setTimeout(() => setCopiedJvm(false), 1800);
    } catch {
      onNotify('JVM 인수 복사에 실패했습니다.', 'error');
    }
  };

  return (
    <section id="guide" className="border-t border-slate-800/80 bg-[#070B12] py-14 sm:py-16">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 space-y-12">
        <Reveal>
          <div>
            <p className="text-xs font-semibold tracking-wide text-sky-400">
              CONNECTION & TECHNICAL ARCHIVE
            </p>
            <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-white sm:text-3xl">
              접속 가이드 및 JVM 자료실
            </h2>
            <p className="mt-1.5 text-sm text-slate-300">
              아래 순서대로 설치를 점검하면 바로 ASGARD 서버에 입장할 수 있습니다.
            </p>
          </div>
        </Reveal>

        {/* Optional Trailer Embed */}
        {trailerEmbed && (
          <div className="overflow-hidden border border-slate-800 bg-[#0B111C]">
            <iframe
              src={trailerEmbed}
              title="ASGARD 공식 트레일러"
              className="aspect-video w-full border-0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
        )}

        {/* Two-column Guide + Checklist */}
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* 5-Step Installation */}
          <div className="lg:col-span-7 space-y-4">
            <h3 className="text-lg font-semibold text-white">단계별 클라이언트 설치</h3>
            <ol className="divide-y divide-slate-800/80 border border-slate-800 bg-[#0B111C]">
              <li className="p-4 sm:p-5">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-mono text-sky-400">01. JAVA 25</p>
                    <h4 className="mt-1 text-sm font-semibold text-white">
                      Windows x64용 JDK 25 설치
                    </h4>
                    <p className="mt-1 text-xs leading-relaxed text-slate-300">
                      Oracle 공식 다운로드 페이지에서 Java 25 설치 파일(jdk-25_windows-x64_bin.exe)을 받아 설치하세요.
                    </p>
                  </div>
                  <a
                    href={javaHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 border border-slate-700 bg-[#0E1522] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-sky-500/60 whitespace-nowrap shrink-0"
                  >
                    Java 다운로드
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </li>

              <li className="p-4 sm:p-5">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-mono text-sky-400">02. NEOFORGE 21.1.265</p>
                    <h4 className="mt-1 text-sm font-semibold text-white">
                      Minecraft 1.21.1 · NeoForge 클라이언트 설치
                    </h4>
                    <p className="mt-1 text-xs leading-relaxed text-slate-300">
                      installer 실행 후 Install client를 선택하세요. jar 실행 오류가 발생하면 Jarfix를 먼저 실행하세요.
                    </p>
                  </div>
                  <div className="flex flex-col gap-1.5 shrink-0">
                    <a
                      href={neoforgeHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 border border-slate-700 bg-[#0E1522] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-sky-500/60 whitespace-nowrap"
                    >
                      NeoForge
                      <ExternalLink className="h-3 w-3" />
                    </a>
                    <a
                      href={jarfixHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 border border-slate-800 px-3 py-1 text-[11px] text-slate-400 hover:text-white whitespace-nowrap"
                    >
                      Jarfix 안내
                    </a>
                  </div>
                </div>
              </li>

              <li className="p-4 sm:p-5">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-mono text-sky-400">03. MODPACK</p>
                    <h4 className="mt-1 text-sm font-semibold text-white">
                      모드 파일 적용 (.minecraft/mods)
                    </h4>
                    <p className="mt-1 text-xs leading-relaxed text-slate-300">
                      Win + R → <code className="text-sky-300">%appdata%</code> → .minecraft/mods 폴더에 모드팩을 복사하세요.
                    </p>
                  </div>
                  <a
                    href={modpackHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-500 whitespace-nowrap shrink-0"
                  >
                    모드팩 받기
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </li>

              <li className="p-4 sm:p-5">
                <p className="text-xs font-mono text-sky-400">04. JVM & SERVER</p>
                <h4 className="mt-1 text-sm font-semibold text-white">
                  JVM 인수 적용 후 멀티플레이 서버 접속
                </h4>
                <p className="mt-1 text-xs leading-relaxed text-slate-300">
                  아래 JVM G1GC 인수를 런처 프로필에 붙여넣고 서버 주소{' '}
                  <code className="font-mono text-sky-300">{serverAddress}</code>로 접속하면 완료됩니다.
                </p>
              </li>
            </ol>
          </div>

          {/* Interactive Checklist */}
          <div className="lg:col-span-5">
            <div className="border border-slate-800 bg-[#0B111C] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-semibold text-white">접속 준비 체크리스트</h3>
                  <p className="mt-0.5 text-xs text-slate-400">현재 브라우저에 자동 저장됩니다.</p>
                </div>
                <span className="font-mono text-xs font-semibold text-sky-300 tabular-nums">
                  {completedCount} / {checklistItems.length}
                </span>
              </div>

              <div className="h-1.5 w-full bg-slate-900 overflow-hidden">
                <div
                  className="h-full bg-sky-500 transition-all duration-200"
                  style={{ width: `${(completedCount / checklistItems.length) * 100}%` }}
                />
              </div>

              <div className="space-y-2">
                {checklistItems.map((item) => {
                  const checked = Boolean(checks[item.id]);
                  return (
                    <label
                      key={item.id}
                      className={`flex cursor-pointer items-center gap-3 border px-3.5 py-2.5 text-xs transition-colors ${
                        checked
                          ? 'border-sky-500/40 bg-[#131C2E] text-slate-200'
                          : 'border-slate-800 bg-[#0E1522] text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          playWoodTap('click');
                          setChecks((prev) => ({ ...prev, [item.id]: e.target.checked }));
                        }}
                        className="h-4 w-4 accent-sky-500"
                      />
                      <span className={checked ? 'line-through text-slate-400' : ''}>
                        {item.label}
                      </span>
                    </label>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => {
                  playWoodTap('click');
                  setChecks({});
                }}
                className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                체크리스트 초기화
              </button>
            </div>
          </div>
        </div>

        {/* JVM Archive + FAQ */}
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="lg:col-span-6 border border-slate-800 bg-[#0B111C] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-white">JVM G1GC 최적화 인수</h3>
                <p className="mt-0.5 text-xs text-slate-400">{activeJvm.subtitle}</p>
              </div>
              <div className="flex items-center border border-slate-800 bg-[#070B12] p-0.5">
                {JVM_PROFILES.map((profile) => (
                  <button
                    key={profile.id}
                    type="button"
                    onClick={() => {
                      playWoodTap('click');
                      setSelectedJvm(profile.id);
                    }}
                    className={`px-3 py-1 text-xs font-medium ${
                      selectedJvm === profile.id
                        ? 'bg-sky-600 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {profile.label}
                  </button>
                ))}
              </div>
            </div>

            <pre className="max-h-56 overflow-auto border border-slate-800 bg-[#070B12] p-3.5 font-mono text-xs leading-relaxed text-sky-200">
              {activeJvm.args}
            </pre>

            <div className="flex items-center justify-between gap-3">
              <p className="text-[11px] text-slate-400">
                적용 전 기존 런처 JVM 인수를 별도로 백업해 두세요.
              </p>
              <button
                type="button"
                onClick={() => void handleCopyJvm()}
                className="inline-flex items-center gap-1.5 bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-500 whitespace-nowrap shrink-0"
              >
                {copiedJvm ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedJvm ? '복사됨' : '인수 복사'}
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 space-y-3">
            <h3 className="text-base font-semibold text-white">자주 묻는 질문</h3>
            <div className="divide-y divide-slate-800 border border-slate-800 bg-[#0B111C]">
              {FAQ_ITEMS.map((item) => (
                <details key={item.q} className="group p-4">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-medium text-white">
                    <span>{item.q}</span>
                    <ChevronDown className="h-4 w-4 text-slate-400 transition-transform group-open:rotate-180 shrink-0" />
                  </summary>
                  <p className="mt-2.5 text-xs leading-relaxed text-slate-300">{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
