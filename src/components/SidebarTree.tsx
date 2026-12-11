import React, { useMemo, useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronRight } from 'lucide-react';
import type { BankFilter, BankMeta, ChapterMeta, Question, QuestionRecord } from '../types';

interface SidebarTreeProps {
  chapters: ChapterMeta[];
  banks: BankMeta[];
  activeBank: BankFilter;
  onChangeBank: (bank: BankFilter) => void;
  dedupeEnabled?: boolean;
  onToggleDedupe?: () => void;
  rawAllCount?: number;
  dedupedAllCount?: number;
  questionsBySection: Map<string, Question[]>;
  records: Record<string, QuestionRecord>;
  selectedSectionId: string;
  onSelectSection: (sectionId: string) => void;
}

export const SidebarTree: React.FC<SidebarTreeProps> = ({
  chapters,
  banks,
  activeBank,
  onChangeBank,
  dedupeEnabled = true,
  onToggleDedupe,
  rawAllCount,
  dedupedAllCount,
  questionsBySection,
  records,
  selectedSectionId,
  onSelectSection,
}) => {
  const [expandedChapters, setExpandedChapters] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    for (const ch of chapters) init[ch.id] = true;
    return init;
  });

  const sectionStats = useMemo(() => {
    const map = new Map<
      string,
      { total: number; attempted: number; wrongCount: number; accuracy: number | null; pct: number }
    >();

    for (const ch of chapters) {
      for (const sec of ch.sections) {
        const qs = questionsBySection.get(sec.id) ?? [];
        let attempted = 0;
        let correct = 0;
        let wrongCount = 0;

        for (const q of qs) {
          const rec = records[q.id];
          if (rec && rec.attempts > 0) {
            attempted += 1;
            if (rec.lastResult === 'correct') correct += 1;
          }
          if (rec?.inWrongBook) wrongCount += 1;
        }
        const total = qs.length;
        const pct = total > 0 ? Math.round((attempted / total) * 100) : 0;
        const accuracy = attempted > 0 ? Math.round((correct / attempted) * 100) : null;
        map.set(sec.id, { total, attempted, wrongCount, accuracy, pct });
      }
    }
    return map;
  }, [chapters, questionsBySection, records]);

  const allTotal = banks.reduce((sum, b) => sum + b.totalCount, 0);
  const savedDuplicates =
    rawAllCount !== undefined && dedupedAllCount !== undefined
      ? Math.max(0, rawAllCount - dedupedAllCount)
      : 0;

  const toggleChapter = (chapterId: string) => {
    setExpandedChapters((prev) => ({ ...prev, [chapterId]: !prev[chapterId] }));
  };

  return (
    <aside className="card-elevated flex h-full flex-col rounded-2xl border bg-[#FCFAF5]/95 p-3 dark:bg-slate-900/95">
      {/* Single Bank Selector */}
      <div className="mb-3 space-y-2">
        <select
          value={activeBank}
          onChange={(e) => onChangeBank(e.target.value as BankFilter)}
          aria-label="选择题库"
          className="w-full rounded-xl border border-amber-500/25 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 transition outline-none focus:border-amber-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
        >
          <option value="all">
            全部三套 ({dedupeEnabled && dedupedAllCount ? dedupedAllCount : allTotal}题)
          </option>
          {banks.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name} ({b.totalCount}题)
            </option>
          ))}
        </select>

        {activeBank === 'all' && onToggleDedupe && savedDuplicates > 0 && (
          <label className="flex cursor-pointer items-center justify-between px-1 text-[11px] text-slate-500 dark:text-slate-400">
            <span>合并重复题（省去 {savedDuplicates} 道）</span>
            <input
              type="checkbox"
              checked={dedupeEnabled}
              onChange={onToggleDedupe}
              className="accent-amber-600"
            />
          </label>
        )}
      </div>

      {/* Chapter & Section Tree */}
      <div className="flex-1 space-y-2 overflow-y-auto pr-1">
        {chapters.map((ch) => {
          const isExpanded = expandedChapters[ch.id] ?? true;

          return (
            <div key={ch.id} className="space-y-1">
              <button
                type="button"
                onClick={() => toggleChapter(ch.id)}
                className="font-serif-cn flex w-full items-center gap-1.5 rounded-lg px-2 py-1.5 text-left text-xs font-bold tracking-wide text-slate-800 transition hover:bg-slate-100/80 dark:text-slate-100 dark:hover:bg-slate-800/60"
              >
                {isExpanded ? (
                  <ChevronDown className="h-3.5 w-3.5 shrink-0 text-amber-600/80 dark:text-amber-400/80" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5 shrink-0 text-amber-600/80 dark:text-amber-400/80" />
                )}
                <span className="truncate">
                  {ch.title}
                  {ch.index > 0 && ch.subtitle ? ` ${ch.subtitle}` : ''}
                </span>
              </button>

              {isExpanded && (
                <div className="space-y-1 pl-3">
                  {ch.sections.map((sec) => {
                    const st = sectionStats.get(sec.id)!;
                    const active = sec.id === selectedSectionId;
                    const completed = st.total > 0 && st.pct === 100;

                    return (
                      <button
                        key={sec.id}
                        type="button"
                        onClick={() => onSelectSection(sec.id)}
                        title={
                          st.accuracy !== null
                            ? `正确率 ${st.accuracy}%（已刷 ${st.attempted}/${st.total}）`
                            : undefined
                        }
                        className={`group relative w-full rounded-xl py-2 pr-2.5 pl-3 text-left transition-all duration-200 ${
                          active
                            ? 'text-slate-900 dark:text-slate-50'
                            : 'text-slate-600 hover:translate-x-0.5 hover:bg-slate-100/60 dark:text-slate-300 dark:hover:bg-slate-800/50'
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className={`absolute top-2 bottom-2 left-0 w-[2.5px] rounded-full bg-cinnabar-500 transition-all duration-200 ${
                            active ? 'scale-y-100 opacity-100' : 'scale-y-0 opacity-0'
                          }`}
                        />

                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`truncate text-xs ${
                              active ? 'font-bold text-slate-900 dark:text-slate-50' : 'font-medium'
                            }`}
                          >
                            {sec.title}
                          </span>
                          <div className="flex shrink-0 items-center gap-1.5">
                            {completed && (
                              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                            )}
                            {st.wrongCount > 0 && (
                              <span
                                title={`错题 ${st.wrongCount} 道`}
                                className="h-1.5 w-1.5 rounded-full bg-rose-500"
                              />
                            )}
                            <span className="text-[11px] tabular-nums text-slate-400 dark:text-slate-500">
                              {st.total === 0 ? '—' : `${st.attempted}/${st.total}`}
                            </span>
                          </div>
                        </div>

                        {st.total > 0 && (
                          <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-800">
                            <div
                              className={`h-full rounded-full transition-all duration-500 ease-out ${
                                completed
                                  ? 'animate-shimmer bg-emerald-500'
                                  : active
                                    ? 'bg-amber-500'
                                    : 'bg-amber-400/75'
                              }`}
                              style={{ width: `${st.pct}%` }}
                            />
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </aside>
  );
};
