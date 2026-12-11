import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Check, Eye, EyeOff, Lightbulb } from 'lucide-react';
import type { SectionMeta, SectionNote } from '../types';
import { parseClozeSegments } from '../utils/notesLoader';
import { playSoftClick } from '../utils/sound';

interface NotesCardProps {
  chapterTitle?: string;
  section: SectionMeta;
  note: SectionNote | undefined;
  totalQuestions: number;
  masteredPoints: Record<string, boolean>;
  soundEnabled: boolean;
  onToggleMasteredPoint: (pointId: string) => void;
  onStartPractice: () => void;
}

const CN_NUMERALS = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二'];
const CN_WATERMARKS = ['零', '壹', '贰', '叁', '肆', '伍', '陆', '柒', '捌', '玖'];

export const NotesCard: React.FC<NotesCardProps> = ({
  chapterTitle,
  section,
  note,
  totalQuestions,
  masteredPoints,
  soundEnabled,
  onToggleMasteredPoint,
  onStartPractice,
}) => {
  const [clozeMode, setClozeMode] = useState(false);
  const [revealedKeys, setRevealedKeys] = useState<Record<string, boolean>>({});
  const [lastPoppedKey, setLastPoppedKey] = useState<string | null>(null);

  useEffect(() => {
    setRevealedKeys({});
    setLastPoppedKey(null);
  }, [section.id]);

  const { totalClozes, revealedCount } = useMemo(() => {
    if (!note) return { totalClozes: 0, revealedCount: 0 };
    let total = 0;
    let revealed = 0;
    for (const pt of note.points) {
      for (const seg of parseClozeSegments(pt.id, pt.content)) {
        if (seg.type === 'cloze') {
          total += 1;
          if (revealedKeys[seg.key]) revealed += 1;
        }
      }
    }
    return { totalClozes: total, revealedCount: revealed };
  }, [note, revealedKeys]);

  const pointsCount = note?.points.length ?? 0;
  const masteredCount = useMemo(
    () => (note?.points ?? []).filter((pt) => masteredPoints[pt.id]).length,
    [note, masteredPoints],
  );
  const allMastered = pointsCount > 0 && masteredCount === pointsCount;
  const masteryPct = pointsCount > 0 ? Math.round((masteredCount / pointsCount) * 100) : 0;

  const toggleToken = (key: string) => {
    playSoftClick(soundEnabled);
    setLastPoppedKey(key);
    setRevealedKeys((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const revealAll = () => {
    if (!note) return;
    playSoftClick(soundEnabled);
    const all: Record<string, boolean> = {};
    for (const pt of note.points) {
      for (const seg of parseClozeSegments(pt.id, pt.content)) {
        if (seg.type === 'cloze') all[seg.key] = true;
      }
    }
    setRevealedKeys(all);
  };

  const hideAll = () => {
    playSoftClick(soundEnabled);
    setRevealedKeys({});
  };

  const watermarkChar = CN_WATERMARKS[section.index] || String(section.index);
  const sectionLabel = chapterTitle
    ? `${chapterTitle} · 第${CN_NUMERALS[section.index] || section.index}节`
    : `第${CN_NUMERALS[section.index] || section.index}节`;

  return (
    <section
      key={section.id}
      className="card-elevated animate-enter relative overflow-hidden rounded-2xl border bg-[#FCFAF5] p-5 sm:p-8 dark:bg-slate-900"
    >
      {/* Decorative Giant Chinese Numeral Watermark */}
      <span
        aria-hidden="true"
        className="font-serif-cn pointer-events-none absolute -top-4 right-5 text-[120px] leading-none font-bold text-slate-900 opacity-[0.04] select-none dark:text-slate-100 dark:opacity-[0.05]"
      >
        {watermarkChar}
      </span>

      {/* Header */}
      <div className="relative z-10 flex flex-wrap items-start justify-between gap-3 pb-4">
        <div>
          <div className="text-[11px] font-semibold tracking-[0.22em] text-amber-700 uppercase dark:text-amber-400">
            {sectionLabel}
          </div>
          <h2 className="font-serif-cn mt-1 text-xl font-bold tracking-wide text-slate-900 dark:text-slate-50">
            {note?.title || section.title}
          </h2>
          {note?.overview && (
            <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              {note.overview}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              playSoftClick(soundEnabled);
              setClozeMode((v) => !v);
              setRevealedKeys({});
            }}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-all duration-200 ${
              clozeMode
                ? 'border-amber-500 bg-amber-50 text-amber-900 shadow-xs dark:border-amber-500/60 dark:bg-amber-500/20 dark:text-amber-200'
                : 'border-slate-200 bg-white text-slate-700 hover:border-amber-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
            }`}
          >
            {clozeMode ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            <span>{clozeMode ? '挖空模式：开' : '挖空背诵'}</span>
          </button>

          {totalQuestions > 0 && (
            <button
              type="button"
              onClick={onStartPractice}
              className={`inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:bg-amber-700 hover:shadow-md dark:bg-amber-500 dark:text-slate-950 dark:hover:bg-amber-400 ${
                allMastered ? 'ring-2 ring-amber-400/80 ring-offset-2 dark:ring-offset-slate-900' : ''
              }`}
            >
              <span>开始本节刷题 ({totalQuestions})</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      <div className="hairline-gold relative z-10" />

      {/* Point Mastery Bar */}
      {pointsCount > 0 && (
        <div className="relative z-10 mt-3.5 flex items-center justify-between gap-3">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-800">
            <div
              className={`h-full rounded-full transition-all duration-500 ease-out ${
                allMastered ? 'animate-shimmer bg-emerald-500' : 'bg-amber-500'
              }`}
              style={{ width: `${masteryPct}%` }}
            />
          </div>
          <span className="shrink-0 text-[11px] font-medium text-slate-500 dark:text-slate-400">
            已掌握 {masteredCount}/{pointsCount} 要点
          </span>
        </div>
      )}

      {/* Cloze Quick Controls */}
      {clozeMode && note && note.points.length > 0 && (
        <div className="relative z-10 mt-3 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span>
            点击遮罩色块自测（已揭晓 {revealedCount}/{totalClozes} 处）
          </span>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={revealAll}
              className="font-medium text-amber-700 hover:underline dark:text-amber-400"
            >
              全部显示
            </button>
            <button
              type="button"
              onClick={hideAll}
              className="font-medium text-slate-600 hover:underline dark:text-slate-300"
            >
              全部遮罩
            </button>
          </div>
        </div>
      )}

      {/* Editorial Points */}
      <div className="relative z-10 mt-5 space-y-4">
        {note && note.points.length > 0 ? (
          note.points.map((pt, idx) => {
            const segments = parseClozeSegments(pt.id, pt.content);
            const isMastered = Boolean(masteredPoints[pt.id]);
            const cnNum = CN_NUMERALS[idx + 1] || String(idx + 1);
            return (
              <div
                key={pt.id}
                className={`rounded-xl border px-4 py-3.5 transition-all duration-200 ${
                  isMastered
                    ? 'border-emerald-300/70 bg-emerald-50/40 dark:border-emerald-500/25 dark:bg-emerald-500/5'
                    : 'border-amber-500/15 bg-white/75 dark:border-slate-800 dark:bg-slate-800/40'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <h3 className="font-serif-cn text-sm font-bold text-slate-900 dark:text-slate-100">
                    <span className="mr-1.5 text-cinnabar-500 dark:text-cinnabar-400">
                      {cnNum}、
                    </span>
                    {pt.heading}
                  </h3>
                  <button
                    type="button"
                    onClick={() => {
                      playSoftClick(soundEnabled);
                      onToggleMasteredPoint(pt.id);
                    }}
                    className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition-all duration-200 ${
                      isMastered
                        ? 'animate-cloze-pop bg-emerald-600 text-white shadow-xs'
                        : 'border border-slate-200 bg-white text-slate-500 hover:border-emerald-500 hover:text-emerald-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400'
                    }`}
                  >
                    <Check className="h-3 w-3" />
                    <span>{isMastered ? '已记住' : '记住了'}</span>
                  </button>
                </div>
                <p className="mt-2 text-sm leading-7 text-slate-700 dark:text-slate-300">
                  {segments.map((seg) => {
                    if (seg.type === 'text') {
                      return <React.Fragment key={seg.key}>{seg.value}</React.Fragment>;
                    }
                    const revealed = !clozeMode || Boolean(revealedKeys[seg.key]);
                    const popped = lastPoppedKey === seg.key;
                    return (
                      <button
                        key={seg.key}
                        type="button"
                        onClick={() => toggleToken(seg.key)}
                        className={`mx-0.5 inline rounded px-1.5 py-0.5 font-semibold transition-all duration-150 ${
                          popped ? 'animate-cloze-pop' : ''
                        } ${
                          clozeMode
                            ? revealed
                              ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-500/20 dark:text-emerald-200'
                              : 'bg-amber-200/85 text-transparent select-none hover:bg-amber-300/85 dark:bg-amber-500/35 dark:hover:bg-amber-500/50'
                            : 'bg-amber-100/85 text-amber-950 dark:bg-amber-500/20 dark:text-amber-200'
                        }`}
                      >
                        {seg.value}
                      </button>
                    );
                  })}
                </p>
              </div>
            );
          })
        ) : (
          <p className="py-6 text-center text-sm text-slate-400">
            本节暂无背诵要点，可在右上角「备份与设置」中导入自定义笔记。
          </p>
        )}

        {/* Mnemonics styled as classical margin annotation (批注) */}
        {note?.mnemonics && note.mnemonics.length > 0 && (
          <div className="border-l-2 border-cinnabar-500/80 bg-cinnabar-50/45 py-2.5 pr-4 pl-4 text-xs leading-relaxed text-slate-800 dark:border-cinnabar-400/70 dark:bg-cinnabar-500/10 dark:text-slate-200">
            <div className="mb-1 flex items-center gap-1.5 font-serif-cn font-bold text-cinnabar-600 dark:text-cinnabar-400">
              <Lightbulb className="h-3.5 w-3.5" />
              <span>批注 · 易混速记</span>
            </div>
            <div className="font-serif-cn space-y-1">
              {note.mnemonics.map((m, i) => (
                <p key={i}>{m}</p>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
