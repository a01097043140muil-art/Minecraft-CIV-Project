import React, { useEffect, useState } from 'react';

interface OpeningIntroProps {
  onComplete: () => void;
}

export const OpeningIntro: React.FC<OpeningIntroProps> = ({ onComplete }) => {
  const [fadingOut, setFadingOut] = useState(false);

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const fadeTimer = window.setTimeout(() => setFadingOut(true), reduced ? 200 : 1850);
    const doneTimer = window.setTimeout(() => onComplete(), reduced ? 350 : 2300);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        setFadingOut(true);
        window.setTimeout(onComplete, 200);
      }
    };
    window.addEventListener('keydown', onKey);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
      window.removeEventListener('keydown', onKey);
    };
  }, [onComplete]);

  return (
    <div
      onClick={() => {
        setFadingOut(true);
        window.setTimeout(onComplete, 220);
      }}
      role="presentation"
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-black transition-opacity duration-500 cursor-pointer ${
        fadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <div className="flex flex-col items-center text-center px-6">
        <div className="asgard-opening-word font-[family-name:var(--font-display)] text-4xl font-bold tracking-[0.24em] text-white sm:text-6xl">
          ASGARD
        </div>
        <div className="asgard-opening-rule mt-4 h-px w-36 origin-center bg-white/80" />
        <p className="mt-4 text-xs font-medium tracking-[0.28em] text-white/60 uppercase">
          Minecraft CIV Project
        </p>
      </div>
    </div>
  );
};
