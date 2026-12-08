import React, { useState } from 'react';
import { Menu, X } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { PublicProfile } from '../types/asgard';
import { playWoodTap } from '../utils/sound';

interface TopNavProps {
  user: User | null;
  profile: PublicProfile | null;
  onLogin: () => void;
  onOpenAccount: () => void;
  onNavigateTab: (tab: 'feed' | 'chat' | 'friends' | 'voice') => void;
}

export const TopNav: React.FC<TopNavProps> = ({
  user,
  profile,
  onLogin,
  onOpenAccount,
  onNavigateTab,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLinkClick = (tab?: 'feed' | 'chat' | 'friends' | 'voice') => {
    playWoodTap('click');
    setMobileOpen(false);
    if (tab) onNavigateTab(tab);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-[#070B12]/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-4 sm:px-6">
        {/* Zone 1: Brand Wordmark */}
        <a
          href="#top"
          onClick={() => playWoodTap('click')}
          className="font-[family-name:var(--font-display)] text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0"
        >
          ASGARD
        </a>

        {/* Zone 2: Primary Navigation Links */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-300" aria-label="주요 메뉴">
          <a
            href="#community"
            onClick={() => handleLinkClick('feed')}
            className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            커뮤니티 허브
          </a>
          <a
            href="#community"
            onClick={() => handleLinkClick('chat')}
            className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            실시간 광장
          </a>
          <a
            href="#nations"
            onClick={() => handleLinkClick()}
            className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            국가·지도
          </a>
          <a
            href="#guide"
            onClick={() => handleLinkClick()}
            className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            접속·자료실
          </a>
          <a
            href="#support"
            onClick={() => handleLinkClick()}
            className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            공지·지원
          </a>
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="flex items-center gap-3 shrink-0">
          {user ? (
            <button
              type="button"
              onClick={() => {
                playWoodTap('click');
                onOpenAccount();
              }}
              className="inline-flex items-center border border-slate-700 bg-[#0E1522] px-4 py-2 text-xs font-semibold text-slate-100 transition-colors hover:border-sky-500/60 hover:text-white whitespace-nowrap shrink-0 max-w-[160px] truncate"
            >
              {profile?.displayName || user.displayName || '내 프로필'}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                playWoodTap('chime');
                onLogin();
              }}
              className="inline-flex items-center bg-sky-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-sky-500 whitespace-nowrap shrink-0"
            >
              Google 로그인
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              playWoodTap('click');
              setMobileOpen((prev) => !prev);
            }}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? '메뉴 닫기' : '메뉴 열기'}
            className="inline-flex h-10 w-10 items-center justify-center border border-slate-800 text-slate-300 hover:text-white md:hidden"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav
          className="border-t border-slate-800 bg-[#070B12] px-4 py-3 md:hidden"
          aria-label="모바일 메뉴"
        >
          <div className="flex flex-col gap-1 text-sm font-medium text-slate-200">
            <a
              href="#community"
              onClick={() => handleLinkClick('feed')}
              className="px-2 py-2.5 hover:bg-slate-900"
            >
              커뮤니티 허브
            </a>
            <a
              href="#community"
              onClick={() => handleLinkClick('chat')}
              className="px-2 py-2.5 hover:bg-slate-900"
            >
              실시간 광장
            </a>
            <a
              href="#nations"
              onClick={() => handleLinkClick()}
              className="px-2 py-2.5 hover:bg-slate-900"
            >
              국가·지도
            </a>
            <a
              href="#guide"
              onClick={() => handleLinkClick()}
              className="px-2 py-2.5 hover:bg-slate-900"
            >
              접속·자료실
            </a>
            <a
              href="#support"
              onClick={() => handleLinkClick()}
              className="px-2 py-2.5 hover:bg-slate-900"
            >
              공지·지원
            </a>
          </div>
        </nav>
      )}
    </header>
  );
};
