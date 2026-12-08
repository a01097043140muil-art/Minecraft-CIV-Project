import React from 'react';
import type { CustomEmote } from '../types/asgard';

export interface PixelEmote {
  token: string;
  label: string;
  render: () => React.ReactNode;
}

export const PIXEL_EMOTES: PixelEmote[] = [
  {
    token: ':sword:',
    label: '검',
    render: () => (
      <svg viewBox="0 0 16 16" className="inline-block h-4 w-4 align-text-bottom" shapeRendering="crispEdges" aria-label="검">
        <path fill="#cbe4ff" d="M12 1h3v3h-3zM9 4h3v3H9zM6 7h3v3H6z" />
        <path fill="#7fb5f0" d="M11 1h1v3h-1zM8 4h1v3H8zM5 7h1v3H5z" />
        <path fill="#b4834c" d="M3 10h3v3H3zM1 13h2v2H1zM4 9h2v1H4z" />
      </svg>
    ),
  },
  {
    token: ':shield:',
    label: '방패',
    render: () => (
      <svg viewBox="0 0 16 16" className="inline-block h-4 w-4 align-text-bottom" shapeRendering="crispEdges" aria-label="방패">
        <path fill="#94a3b8" d="M2 1h12v7H2zM3 8h10v3H3zM5 11h6v2H5zM7 13h2v2H7z" />
        <path fill="#38bdf8" d="M4 3h8v5H4zM5 8h6v2H5z" />
      </svg>
    ),
  },
  {
    token: ':crown:',
    label: '왕관',
    render: () => (
      <svg viewBox="0 0 16 16" className="inline-block h-4 w-4 align-text-bottom" shapeRendering="crispEdges" aria-label="왕관">
        <path fill="#fbbf24" d="M1 4h2v7H1zM7 3h2v8H7zM13 4h2v7h-2zM3 7h4v4H3zM9 7h4v4H9zM2 11h12v2H2z" />
        <path fill="#38bdf8" d="M7 8h2v2H7z" />
      </svg>
    ),
  },
  {
    token: ':diamond:',
    label: '다이아몬드',
    render: () => (
      <svg viewBox="0 0 16 16" className="inline-block h-4 w-4 align-text-bottom" shapeRendering="crispEdges" aria-label="다이아몬드">
        <path fill="#38bdf8" d="M5 2h6v2H5zM3 4h10v4H3zM5 8h6v3H5zM7 11h2v3H7z" />
        <path fill="#bae6fd" d="M5 4h3v3H5z" />
      </svg>
    ),
  },
  {
    token: ':emerald:',
    label: '에메랄드',
    render: () => (
      <svg viewBox="0 0 16 16" className="inline-block h-4 w-4 align-text-bottom" shapeRendering="crispEdges" aria-label="에메랄드">
        <path fill="#10b981" d="M5 2h6v2H5zM3 4h10v7H3zM5 11h6v3H5z" />
        <path fill="#6ee7b7" d="M5 4h3v4H5z" />
      </svg>
    ),
  },
  {
    token: ':gold:',
    label: '금괴',
    render: () => (
      <svg viewBox="0 0 16 16" className="inline-block h-4 w-4 align-text-bottom" shapeRendering="crispEdges" aria-label="금괴">
        <path fill="#f59e0b" d="M3 5h10v6H3zM2 7h12v4H2z" />
        <path fill="#fde68a" d="M4 6h6v2H4z" />
      </svg>
    ),
  },
  {
    token: ':pickaxe:',
    label: '곡괭이',
    render: () => (
      <svg viewBox="0 0 16 16" className="inline-block h-4 w-4 align-text-bottom" shapeRendering="crispEdges" aria-label="곡괭이">
        <path fill="#7dd3fc" d="M3 2h7v2H3zM10 4h3v3h-3zM2 4h2v2H2z" />
        <path fill="#a16207" d="M8 5h2v2H8zM6 7h2v2H6zM4 9h2v2H4zM2 11h2v3H2z" />
      </svg>
    ),
  },
  {
    token: ':scroll:',
    label: '두루마리',
    render: () => (
      <svg viewBox="0 0 16 16" className="inline-block h-4 w-4 align-text-bottom" shapeRendering="crispEdges" aria-label="두루마리">
        <path fill="#e2d1a7" d="M3 2h10v12H3z" />
        <path fill="#b9975b" d="M2 2h12v2H2zM2 12h12v2H2zM5 6h6v1H5zM5 8h5v1H5z" />
      </svg>
    ),
  },
  {
    token: ':castle:',
    label: '성채',
    render: () => (
      <svg viewBox="0 0 16 16" className="inline-block h-4 w-4 align-text-bottom" shapeRendering="crispEdges" aria-label="성채">
        <path fill="#94a3b8" d="M2 2h2v2H2zM7 2h2v2H7zM12 2h2v2h-2zM2 4h12v10H2z" />
        <path fill="#334155" d="M6 9h4v5H6z" />
      </svg>
    ),
  },
  {
    token: ':fire:',
    label: '불꽃',
    render: () => (
      <svg viewBox="0 0 16 16" className="inline-block h-4 w-4 align-text-bottom" shapeRendering="crispEdges" aria-label="불꽃">
        <path fill="#f97316" d="M7 1h2v3H7zM5 4h6v3H5zM4 7h8v6H4z" />
        <path fill="#fde047" d="M6 8h4v4H6z" />
      </svg>
    ),
  },
  {
    token: ':heart:',
    label: '하트',
    render: () => (
      <svg viewBox="0 0 16 16" className="inline-block h-4 w-4 align-text-bottom" shapeRendering="crispEdges" aria-label="하트">
        <path fill="#f43f5e" d="M2 4h4v2H2zM10 4h4v2h-4zM1 6h14v4H1zM3 10h10v2H3zM5 12h6v2H5zM7 14h2v1H7z" />
      </svg>
    ),
  },
  {
    token: ':tree:',
    label: '나무',
    render: () => (
      <svg viewBox="0 0 16 16" className="inline-block h-4 w-4 align-text-bottom" shapeRendering="crispEdges" aria-label="나무">
        <path fill="#22c55e" d="M5 2h6v3H5zM3 5h10v5H3z" />
        <path fill="#92400e" d="M7 10h2v5H7z" />
      </svg>
    ),
  },
];

const BUILTIN_MAP = new Map(PIXEL_EMOTES.map((e) => [e.token, e]));
const EMOTE_REGEX = /(:[a-z0-9_]+:)/g;

export function renderTextWithEmotes(
  text: string,
  customEmotes: CustomEmote[] = []
): React.ReactNode {
  const customMap = new Map(customEmotes.map((e) => [e.token, e]));
  const parts = text.split(EMOTE_REGEX);
  return parts.map((part, idx) => {
    const custom = customMap.get(part);
    if (custom) {
      return (
        <img
          key={`${part}-${idx}`}
          src={custom.imageDataUrl}
          alt={custom.label}
          title={`${custom.label} (${custom.token})`}
          className="mx-0.5 inline-block h-[18px] w-[18px] align-text-bottom object-contain"
          style={{ imageRendering: 'pixelated' }}
        />
      );
    }
    const found = BUILTIN_MAP.get(part);
    if (found) {
      return (
        <span key={`${part}-${idx}`} className="mx-0.5 inline-flex items-center" title={found.label}>
          {found.render()}
        </span>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}
