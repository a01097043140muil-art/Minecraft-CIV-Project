import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, Copy, Radio } from 'lucide-react';
import type { SiteConfig } from '../types/asgard';
import { playWoodTap } from '../utils/sound';

interface HeroSectionProps {
  particlesEnabled: boolean;
  siteConfig: SiteConfig;
  onlineCount: number;
  postCount: number;
  memberCount: number;
  nationCount: number;
  onCopyAddress: (addr: string) => void;
  onEnterCommunity: () => void;
}

const HERO_SLIDES = [
  {
    src: '/assets/aistudio/image_39780c29.png',
    alt: '숲속 햇살이 비치는 ASGARD 돌계단',
  },
  {
    src: '/assets/aistudio/image_37ee3b64.png',
    alt: '노을 지는 부두에서 늑대와 함께 바다를 바라보는 모습',
  },
  {
    src: '/assets/aistudio/image_a4a30bae.png',
    alt: '벚꽃 나무와 등불이 어우러진 다리 풍경',
  },
  {
    src: '/assets/aistudio/image_61564751.png',
    alt: '푸른 이끼와 고대 석조 유적이 있는 마을 광장',
  },
];

function getNextKstRestartText(): string {
  const now = new Date();
  const kstString = now.toLocaleString('en-US', { timeZone: 'Asia/Seoul' });
  const kstNow = new Date(kstString);
  const year = kstNow.getFullYear();
  const month = kstNow.getMonth();
  const day = kstNow.getDate();

  const morning = new Date(year, month, day, 5, 0, 0);
  const evening = new Date(year, month, day, 17, 0, 0);
  const nextMorning = new Date(year, month, day + 1, 5, 0, 0);

  let target = morning;
  if (kstNow >= morning && kstNow < evening) {
    target = evening;
  } else if (kstNow >= evening) {
    target = nextMorning;
  }

  const diffMs = Math.max(0, target.getTime() - kstNow.getTime());
  const totalSec = Math.floor(diffMs / 1000);
  const hours = String(Math.floor(totalSec / 3600)).padStart(2, '0');
  const mins = String(Math.floor((totalSec % 3600) / 60)).padStart(2, '0');
  const secs = String(totalSec % 60).padStart(2, '0');
  return `${hours}:${mins}:${secs}`;
}

export const HeroSection: React.FC<HeroSectionProps> = ({
  particlesEnabled,
  siteConfig,
  onlineCount,
  postCount,
  memberCount,
  nationCount,
  onCopyAddress,
  onEnterCommunity,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [countdown, setCountdown] = useState<string>(() => getNextKstRestartText());
  const [copied, setCopied] = useState(false);
  const [slideIndex, setSlideIndex] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setCountdown(getNextKstRestartText());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  // Rotate 4 hero photos every 3 seconds
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = window.setInterval(() => {
      setSlideIndex((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 3000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !particlesEnabled) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let lastTime = 0;
    const width = (canvas.width = canvas.offsetWidth);
    const height = (canvas.height = canvas.offsetHeight);

    const particles = Array.from({ length: 28 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 1 + Math.random() * 2,
      vy: 0.3 + Math.random() * 0.55,
      vx: (Math.random() - 0.5) * 0.25,
      alpha: 0.22 + Math.random() * 0.5,
    }));

    const render = (time: number) => {
      animId = window.requestAnimationFrame(render);
      if (document.hidden || time - lastTime < 34) return;
      lastTime = time;

      ctx.clearRect(0, 0, width, height);
      for (const p of particles) {
        p.y -= p.vy;
        p.x += p.vx;
        if (p.y < -8) {
          p.y = height + 8;
          p.x = Math.random() * width;
        }
        ctx.fillStyle = `rgba(125, 211, 252, ${p.alpha})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    animId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(animId);
  }, [particlesEnabled]);

  const handleCopy = () => {
    playWoodTap('chime');
    onCopyAddress(siteConfig.serverAddress);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <section id="top" className="relative overflow-hidden border-b border-slate-800/80 bg-[#070B12]">
      {/* Rotating 4-Photo Hero Background */}
      <div className="relative min-h-[450px] sm:min-h-[510px] flex items-end">
        <div className="absolute inset-0 bg-[#0A101B]">
          {HERO_SLIDES.map((slide, idx) => {
            const active = idx === slideIndex;
            return (
              <img
                key={slide.src}
                src={slide.src}
                alt={slide.alt}
                referrerPolicy="no-referrer"
                className={`absolute inset-0 h-full w-full object-cover object-center transition-all duration-1000 ease-out ${
                  active ? 'opacity-75 scale-100' : 'opacity-0 scale-105'
                }`}
              />
            );
          })}
          <div className="absolute inset-0 bg-gradient-to-t from-[#070B12] via-[#070B12]/70 to-[#070B12]/35" />
          {particlesEnabled && (
            <canvas
              ref={canvasRef}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full"
            />
          )}
        </div>

        <div className="relative z-10 mx-auto w-full max-w-6xl px-4 pb-10 pt-20 sm:px-6 sm:pb-12">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-sky-300/95">
                <span>ASGARD Minecraft CIV Project</span>
                <span aria-hidden="true">·</span>
                <span>NeoForge 1.21.1</span>
                <span aria-hidden="true">·</span>
                <span>비영리 문명 커뮤니티</span>
              </div>

              <h1 className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-5xl leading-[1.15]">
                당신의 선택이 곧 역사가 되는 문명 광장
              </h1>

              <p className="mt-4 max-w-xl text-sm leading-relaxed text-slate-200 sm:text-base">
                국가를 세우고 외교 조약을 맺으며 실시간으로 동료들과 소통하세요.
                연대기 게시판부터 외교 채널, 친구 네트워크, 음성 라운지까지 ASGARD의 모든 이야기가 이곳에서 이어집니다.
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <a
                  href="#community"
                  onClick={() => {
                    playWoodTap('click');
                    onEnterCommunity();
                  }}
                  className="inline-flex items-center gap-2 bg-sky-600 px-5 py-2.5 text-sm font-semibold text-white transition-all hover:bg-sky-500 active:scale-[0.98] whitespace-nowrap shrink-0"
                >
                  커뮤니티 허브 입장
                  <ArrowRight className="h-4 w-4" />
                </a>

                <a
                  href={siteConfig.discordUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => playWoodTap('click')}
                  className="inline-flex items-center border border-slate-700 bg-[#0E1522]/90 px-4 py-2.5 text-sm font-medium text-slate-200 transition-colors hover:border-slate-500 hover:text-white whitespace-nowrap shrink-0"
                >
                  공식 디스코드 참가
                </a>
              </div>
            </div>

            {/* Subtle Slide Progress Indicator */}
            <div className="flex items-center gap-2" aria-label="배경 사진 전환 선택">
              {HERO_SLIDES.map((slide, idx) => (
                <button
                  key={slide.src}
                  type="button"
                  onClick={() => {
                    playWoodTap('click');
                    setSlideIndex(idx);
                  }}
                  aria-label={`${idx + 1}번 배경 사진 보기`}
                  className={`h-1.5 transition-all ${
                    idx === slideIndex ? 'w-8 bg-sky-400' : 'w-4 bg-slate-600 hover:bg-slate-400'
                  }`}
                />
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Live Server & Online Presence Strip */}
      <div className="border-t border-slate-800/80 bg-[#0B111C]">
        <div className="mx-auto grid max-w-6xl grid-cols-1 divide-y divide-slate-800/80 sm:grid-cols-2 sm:divide-y-0 sm:divide-x lg:grid-cols-4 px-4 sm:px-6">
          <div className="flex items-center justify-between gap-3 py-4 sm:pr-5">
            <div className="min-w-0">
              <p className="text-xs text-slate-400">서버 접속 주소 (1.21.1)</p>
              <p className="mt-0.5 truncate font-mono text-sm font-medium text-white">
                {siteConfig.serverAddress}
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 border border-slate-700 bg-[#131C2E] px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-sky-500/60 hover:text-white whitespace-nowrap shrink-0"
              aria-label="서버 주소 복사"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? '복사됨' : '복사'}
            </button>
          </div>

          <div className="py-4 sm:px-5">
            <p className="text-xs text-slate-400">다음 정기 재시작 (05:00 · 17:00 KST)</p>
            <p className="mt-0.5 font-mono text-sm font-semibold text-sky-300 tabular-nums">
              {countdown} 남음
            </p>
          </div>

          <div className="py-4 sm:pr-5 lg:px-5">
            <p className="flex items-center gap-1.5 text-xs text-slate-400">
              <Radio className="h-3.5 w-3.5 text-emerald-400" />
              실시간 사이트 접속 현황
            </p>
            <p className="mt-0.5 text-sm font-semibold text-white tabular-nums">
              현재 접속자 {onlineCount}명 <span className="text-slate-500">·</span> 등록 멤버 {memberCount}명
            </p>
          </div>

          <div className="py-4 sm:pl-5">
            <p className="text-xs text-slate-400">광장 & 아틀라스</p>
            <p className="mt-0.5 text-sm font-semibold text-white tabular-nums">
              연대기 {postCount}건 <span className="text-slate-500">·</span> 국가 {nationCount}개
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};
