import React from 'react';
import { MessageSquare, Mic, Radio, ScrollText, Users } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { CommunityPost, CustomEmote, Nation, PublicProfile } from '../types/asgard';
import { playWoodTap } from '../utils/sound';
import { Reveal } from './Reveal';
import { DiplomaticFeed } from './community/DiplomaticFeed';
import { FriendsAndMembers } from './community/FriendsAndMembers';
import { LiveChatRooms } from './community/LiveChatRooms';
import { VoiceLounge } from './community/VoiceLounge';

export type CommunityTab = 'feed' | 'chat' | 'friends' | 'voice';

interface CommunityHubProps {
  activeTab: CommunityTab;
  onChangeTab: (tab: CommunityTab) => void;
  user: User | null;
  profile: PublicProfile | null;
  isAdmin: boolean;
  onlineCount: number;
  posts: CommunityPost[];
  customEmotes: CustomEmote[];
  postsLoading: boolean;
  nations: Nation[];
  onRequireAuth: () => void;
  onNotify: (msg: string, tone?: 'info' | 'error') => void;
}

const TABS: { id: CommunityTab; label: string; icon: React.ComponentType<{ className?: string }> }[] =
  [
    { id: 'feed', label: '외교 광장 · 연대기', icon: ScrollText },
    { id: 'chat', label: '실시간 채널', icon: MessageSquare },
    { id: 'friends', label: '동맹 · 멤버', icon: Users },
    { id: 'voice', label: '음성 라운지', icon: Mic },
  ];

export const CommunityHub: React.FC<CommunityHubProps> = ({
  activeTab,
  onChangeTab,
  user,
  profile,
  isAdmin,
  onlineCount,
  posts,
  customEmotes,
  postsLoading,
  nations,
  onRequireAuth,
  onNotify,
}) => {
  return (
    <section id="community" className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
      <Reveal>
        <div className="flex flex-col gap-5 border-b border-slate-800 pb-6 md:flex-row md:items-end md:justify-between">
          <div>
            <div className="flex items-center gap-3 text-xs font-semibold tracking-wide text-sky-400">
              <span>ASGARD COMMUNITY CENTER</span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className="inline-flex items-center gap-1.5 text-emerald-400 tabular-nums">
                <Radio className="h-3.5 w-3.5" />
                현재 접속자 {onlineCount}명
              </span>
            </div>
            <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-white sm:text-3xl">
              아스가르드 커뮤니티 허브
            </h2>
            <p className="mt-1.5 text-sm text-slate-300">
              국가 외교 선언과 실시간 대화, 동맹 네트워크, 음성 작전실이 한곳에 모여 있습니다.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="커뮤니티 허브 탭"
            className="flex flex-wrap items-center gap-1 border border-slate-800 bg-[#0B111C] p-1"
          >
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  role="tab"
                  type="button"
                  aria-selected={active}
                  onClick={() => {
                    playWoodTap('click');
                    onChangeTab(tab.id);
                  }}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-sky-600 text-white'
                      : 'text-slate-400 hover:bg-slate-900 hover:text-slate-100'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>
      </Reveal>

      {user && !profile && activeTab !== 'friends' && (
        <div className="mt-6 flex flex-col gap-3 border border-sky-500/40 bg-[#0E1522] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-white">
              인게임 닉네임과 소속 국가를 설정해 보세요
            </p>
            <p className="mt-0.5 text-xs text-slate-300">
              프로필을 등록하면 외교 게시글 작성, 멤버 디렉토리 노출, 친구 요청 기능을 모두 이용할 수 있습니다.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              playWoodTap('click');
              onChangeTab('friends');
            }}
            className="bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-500 whitespace-nowrap shrink-0"
          >
            프로필 설정하기
          </button>
        </div>
      )}

      <div className="mt-6">
        {activeTab === 'feed' && (
          <DiplomaticFeed
            user={user}
            profile={profile}
            isAdmin={isAdmin}
            posts={posts}
            customEmotes={customEmotes}
            loading={postsLoading}
            onRequireAuth={onRequireAuth}
            onNotify={onNotify}
          />
        )}

        {activeTab === 'chat' && (
          <LiveChatRooms
            user={user}
            profile={profile}
            isAdmin={isAdmin}
            customEmotes={customEmotes}
            onRequireAuth={onRequireAuth}
            onNotify={onNotify}
          />
        )}

        {activeTab === 'friends' && (
          <FriendsAndMembers
            user={user}
            profile={profile}
            nations={nations}
            onRequireAuth={onRequireAuth}
            onNotify={onNotify}
          />
        )}

        {activeTab === 'voice' && (
          <VoiceLounge
            user={user}
            profile={profile}
            isAdmin={isAdmin}
            onRequireAuth={onRequireAuth}
            onNotify={onNotify}
          />
        )}
      </div>
    </section>
  );
};
