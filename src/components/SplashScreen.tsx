import React, { useCallback, useEffect, useRef, useState } from 'react';

interface SplashScreenProps {
  daysLeft: number | null;
  streakDays: number;
  onFinish: () => void;
}

const TITLE_CHARS = Array.from('马克思主义基本原理');

export const SplashScreen: React.FC<SplashScreenProps> = ({
  daysLeft,
  streakDays,
  onFinish,
}) => {
  const [exiting, setExiting] = useState(false);
  const finishedRef = useRef(false);
  const exitTimerRef = useRef<number | null>(null);
  const doneTimerRef = useRef<number | null>(null);

  const reducedMotion =
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

  const complete = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    try {
      sessionStorage.setItem('mayuan_splash_seen', '1');
    } catch {
      // ignore
    }
    onFinish();
  }, [onFinish]);

  const startExit = useCallback(() => {
    if (finishedRef.current || exiting) return;
    if (exitTimerRef.current !== null) {
      window.clearTimeout(exitTimerRef.current);
      exitTimerRef.current = null;
    }
    setExiting(true);
    doneTimerRef.current = window.setTimeout(
      () => {
        complete();
      },
      reducedMotion ? 320 : 700,
    );
  }, [exiting, complete, reducedMotion]);

  useEffect(() => {
    exitTimerRef.current = window.setTimeout(
      () => {
        startExit();
      },
      reducedMotion ? 450 : 2900,
    );

    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      startExit();
    };
    window.addEventListener('keydown', onKey);

    return () => {
      window.removeEventListener('keydown', onKey);
      if (exitTimerRef.current !== null) window.clearTimeout(exitTimerRef.current);
      if (doneTimerRef.current !== null) window.clearTimeout(doneTimerRef.current);
    };
  }, [startExit, reducedMotion]);

  const statusParts: string[] = [];
  if (daysLeft !== null && daysLeft > 0) {
    statusParts.push(`距机考 ${daysLeft} 天`);
  } else if (daysLeft === 0) {
    statusParts.push('今日机考');
  }
  if (streakDays > 0) {
    statusParts.push(`连续学习第 ${streakDays} 天`);
  } else {
    statusParts.push('今天，从第一题开始');
  }
  const statusLine = statusParts.join(' · ');

  return (
    <div
      role="dialog"
      aria-label="开屏欢迎动画"
      onClick={startExit}
      className={`fixed inset-0 z-[60] flex cursor-pointer flex-col items-center justify-center overflow-hidden bg-[#F4EEE2] px-6 text-[#1C1A17] select-none dark:bg-[#12100E] dark:text-[#ECE6DC] ${
        exiting ? (reducedMotion ? 'opacity-0 transition-opacity duration-300' : 'splash-exit') : ''
      }`}
      style={{
        backgroundImage:
          'url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'160\' height=\'160\' viewBox=\'0 0 160 160\'%3E%3Cfilter id=\'n\'%3E%3CfeTurbulence type=\'fractalNoise\' baseFrequency=\'0.85\' numOctaves=\'3\' stitchTiles=\'stitch\'/%3E%3C/filter%3E%3Crect width=\'160\' height=\'160\' filter=\'url(%23n)\' opacity=\'0.05\'/%3E%3C/svg%3E")',
      }}
    >
      {/* 1. Ambient SVG ink wash blot spreading behind center */}
      <div className="ink-spread pointer-events-none absolute flex items-center justify-center">
        <svg
          aria-hidden="true"
          viewBox="0 0 420 420"
          className="h-[420px] w-[420px] opacity-[0.065] sm:h-[520px] sm:w-[520px] dark:opacity-[0.14]"
        >
          <defs>
            <filter id="splash-ink-blot" x="-20%" y="-20%" width="140%" height="140%">
              <feTurbulence type="fractalNoise" baseFrequency="0.022" numOctaves="4" result="noise" />
              <feDisplacementMap in="SourceGraphic" in2="noise" scale="28" />
            </filter>
          </defs>
          <circle
            cx="210"
            cy="210"
            r="150"
            fill="currentColor"
            filter="url(#splash-ink-blot)"
          />
        </svg>
      </div>

      {/* Center Ceremony Stack */}
      <div className="relative z-10 flex max-w-xl flex-col items-center text-center">
        {/* 2. Cinnabar Seal + Ink Bleed Ring */}
        <div className="relative mb-7 flex items-center justify-center">
          <span
            aria-hidden="true"
            className="seal-bleed pointer-events-none absolute h-[74px] w-[74px] rounded-md border-2 border-[#B83A2E]"
            style={{ animationDelay: '520ms' }}
          />
          <div
            className="seal seal-press h-[72px] w-[72px] flex-col text-[22px] leading-[1.08] tracking-widest"
            style={{ animationDelay: '450ms' }}
          >
            <span>马</span>
            <span>原</span>
          </div>
        </div>

        {/* 3. Character-by-character Serif Title */}
        <h1
          aria-label="马克思主义基本原理"
          className="font-serif-cn flex flex-wrap justify-center text-[28px] font-bold tracking-[0.26em] text-[#1C1A17] sm:text-[38px] sm:tracking-[0.3em] dark:text-[#ECE6DC]"
        >
          {TITLE_CHARS.map((ch, idx) => (
            <span
              key={idx}
              className="char-rise inline-block"
              style={{ animationDelay: `${800 + idx * 55}ms` }}
            >
              {ch}
            </span>
          ))}
        </h1>

        {/* 4. Subtitle + Gold Hairline Loader */}
        <p
          className="animate-enter mt-3 text-xs font-medium tracking-[0.36em] text-[#6B6358] sm:text-sm dark:text-[#988F82]"
          style={{ animationDelay: '1400ms' }}
        >
          期末机考 · 备考通
        </p>

        <div className="mt-5 w-52 overflow-hidden sm:w-64">
          <div
            className="hairline-gold line-draw"
            style={{ animationDelay: '1450ms' }}
          />
        </div>

        {/* 5. Marx Quote & Personalized Status */}
        <blockquote
          className="animate-enter font-serif-cn mt-7 max-w-md text-xs leading-relaxed text-[#4A443C] italic sm:text-sm dark:text-[#C2B9AB]"
          style={{ animationDelay: '1800ms' }}
        >
          “哲学家们只是用不同的方式解释世界，问题在于改变世界。”
          <footer className="mt-1 not-italic text-[11px] tracking-widest text-[#7C561A] dark:text-[#D2A145]">
            — 马克思
          </footer>
        </blockquote>

        <div
          className="animate-enter mt-5 inline-flex items-center gap-2 rounded-full border border-[#B8862B]/35 bg-[#FBF6EA]/80 px-4 py-1 text-xs font-medium text-[#7C561A] dark:border-[#D2A145]/30 dark:bg-[#221F1B]/80 dark:text-[#DFB96A]"
          style={{ animationDelay: '1950ms' }}
        >
          {statusLine}
        </div>
      </div>

      {/* Subtle Skip Hint */}
      <div
        className="animate-enter absolute bottom-8 text-[11px] tracking-[0.22em] text-[#988F82]"
        style={{ animationDelay: '1200ms' }}
      >
        点击任意处进入
      </div>
    </div>
  );
};
