import React, { useMemo, useState } from 'react';
import { Copy, ExternalLink } from 'lucide-react';
import { NATION_STANCES, type Nation, type NationStance, type SiteConfig } from '../types/asgard';
import { playWoodTap } from '../utils/sound';
import { Reveal } from './Reveal';

interface NationsAtlasProps {
  siteConfig: SiteConfig;
  nations: Nation[];
  isAdmin: boolean;
  onOpenAdmin: () => void;
  onNotify: (msg: string, tone?: 'info' | 'error') => void;
}

const STANCE_COLOR: Record<NationStance, string> = {
  우호: 'text-emerald-400',
  중립: 'text-slate-300',
  모집중: 'text-sky-400',
  전시: 'text-rose-400',
};

export const NationsAtlas: React.FC<NationsAtlasProps> = ({
  siteConfig,
  nations,
  isAdmin,
  onOpenAdmin,
  onNotify,
}) => {
  const [stanceFilter, setStanceFilter] = useState<'전체' | NationStance>('전체');

  const filteredNations = useMemo(() => {
    if (stanceFilter === '전체') return nations;
    return nations.filter((n) => n.stance === stanceFilter);
  }, [nations, stanceFilter]);

  const handleCopyCoords = async (coords: string) => {
    playWoodTap('click');
    try {
      await navigator.clipboard.writeText(coords);
      onNotify(`좌표 "${coords}"를 복사했습니다.`);
    } catch {
      onNotify('클립보드 복사에 실패했습니다.', 'error');
    }
  };

  const hasValidMap = siteConfig.mapUrl.startsWith('https://');

  return (
    <section id="nations" className="border-t border-slate-800/80 bg-[#080D16] py-14 sm:py-16">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 space-y-10">
        {/* Header */}
        <Reveal>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-semibold tracking-wide text-sky-400">ASGARD WORLD ATLAS</p>
              <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-white sm:text-3xl">
                세계 지도 및 국가 현황
              </h2>
              <p className="mt-1.5 text-sm text-slate-300">
                대륙의 판도와 현재 활동 중인 문명 국가들의 외교 성향을 확인하세요.
              </p>
            </div>
            {hasValidMap && (
            <a
              href={siteConfig.mapUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 border border-slate-700 bg-[#0E1522] px-4 py-2 text-xs font-semibold text-slate-100 hover:border-sky-500/60 whitespace-nowrap shrink-0"
            >
              전체 화면 지도 열기
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
          </div>
        </Reveal>

        {/* Map Canvas */}
        <div className="overflow-hidden border border-slate-800 bg-[#0B111C]">
          {hasValidMap ? (
            <iframe
              src={siteConfig.mapUrl}
              title="ASGARD 실시간 세계 지도"
              className="h-[420px] w-full border-0"
              loading="lazy"
            />
          ) : (
            <div className="relative h-[300px] sm:h-[360px]">
              <img
                src="/src/assets/images/asgard_world_map_1796727192273.jpg"
                alt="ASGARD 대륙 해도 및 아틀라스"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover opacity-80"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#070B12] via-[#070B12]/30 to-transparent" />
              <div className="absolute bottom-0 left-0 right-0 flex flex-col gap-2 p-6 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <p className="text-sm font-semibold text-white">실시간 웹 지도 연동 대기 중</p>
                  <p className="mt-0.5 text-xs text-slate-300">
                    관리자 콘솔에서 Dynmap 또는 BlueMap HTTPS 주소를 연결하면 이곳에 실시간 지도가 표시됩니다.
                  </p>
                </div>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={onOpenAdmin}
                    className="bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-500 whitespace-nowrap shrink-0"
                  >
                    지도 주소 연결
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Nations Registry */}
        <div className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h3 className="text-lg font-semibold text-white tabular-nums">
              등록된 국가 ({filteredNations.length})
            </h3>
            <div className="flex flex-wrap items-center gap-1 border border-slate-800 bg-[#0B111C] p-1">
              {(['전체', ...NATION_STANCES] as const).map((stance) => (
                <button
                  key={stance}
                  type="button"
                  onClick={() => {
                    playWoodTap('click');
                    setStanceFilter(stance);
                  }}
                  className={`px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    stanceFilter === stance
                      ? 'bg-sky-600 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {stance}
                </button>
              ))}
            </div>
          </div>

          {filteredNations.length === 0 ? (
            <div className="border border-slate-800 bg-[#0B111C] px-6 py-10 text-center">
              <p className="text-sm text-slate-300">
                {nations.length === 0
                  ? '아직 등록된 국가가 없습니다. 외교 광장에서 국가 건국을 선언하거나 관리자 콘솔에서 국가를 등록해 보세요.'
                  : '선택한 외교 성향에 해당하는 국가가 없습니다.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {filteredNations.map((nation) => (
                <article
                  key={nation.id}
                  className="flex flex-col justify-between border border-slate-800 bg-[#0E1522] p-5"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className={`font-semibold ${STANCE_COLOR[nation.stance]}`}>
                        외교 성향: {nation.stance}
                      </span>
                      <span className="text-slate-400 tabular-nums">인원 {nation.memberCount}명</span>
                    </div>

                    <h4 className="mt-2 text-lg font-bold text-white">{nation.name}</h4>
                    {nation.motto && (
                      <p className="mt-1 text-xs italic text-sky-300/90">"{nation.motto}"</p>
                    )}
                    <p className="mt-2.5 text-sm leading-relaxed text-slate-300">
                      {nation.description}
                    </p>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-slate-800 pt-3 text-xs text-slate-400">
                    <span>지도자: {nation.leader}</span>
                    {nation.coordinates && (
                      <button
                        type="button"
                        onClick={() => void handleCopyCoords(nation.coordinates)}
                        className="inline-flex items-center gap-1 font-mono text-slate-300 hover:text-white"
                      >
                        <Copy className="h-3 w-3" />
                        {nation.coordinates}
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
