import React from 'react';
import { Flame, Sparkles, Zap } from 'lucide-react';
import type { DailyStats } from '../utils/storage';
import { CircularProgress } from './CircularProgress';

interface DailyMomentumBarProps {
  stats: DailyStats;
  onCycleGoal: () => void;
  onQuickSprint: () => void;
}

export const DailyMomentumBar: React.FC<DailyMomentumBarProps> = ({
  stats,
  onCycleGoal,
  onQuickSprint,
}) => {
  const pct = Math.min(100, Math.round((stats.answered / stats.dailyGoal) * 100));
  const goalDone = stats.answered >= stats.dailyGoal;
  const remaining = Math.max(0, stats.dailyGoal - stats.answered);

  let motivation = '先来 3 分钟热热身，轻松进入状态';
  if (goalDone) {
    motivation = '今日小目标已达成！多刷的每道题都是稳赚的分数';
  } else if (stats.answered > 0 && remaining <= 5) {
    motivation = `冲刺！再刷 ${remaining} 题就完成今日目标`;
  } else if (stats.answered > 0) {
    motivation = `状态不错！再刷 ${remaining} 题达成今日目标`;
  }

  return (
    <div className="card-elevated animate-enter flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-[#FCFAF5]/95 px-4 py-3 dark:bg-slate-900/95">
      <div className="flex items-center gap-3.5">
        <button
          type="button"
          onClick={onCycleGoal}
          title="点击切换每日目标 (20 / 30 / 50 / 80 题)"
          className="group flex items-center gap-3 text-left"
        >
          <CircularProgress
            size={48}
            strokeWidth={4.5}
            percent={pct}
            colorClass={
              goalDone ? 'stroke-emerald-600 dark:stroke-emerald-500' : 'stroke-amber-500'
            }
            trackClass="stroke-slate-200 dark:stroke-slate-800"
          >
            <span className="font-serif-cn text-[11px] font-bold tabular-nums text-slate-900 dark:text-slate-100">
              {pct}%
            </span>
          </CircularProgress>

          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-serif-cn text-sm font-bold text-slate-900 dark:text-slate-100">
                今日 <span className="tabular-nums">{stats.answered}</span> /{' '}
                <span className="tabular-nums">{stats.dailyGoal}</span> 题
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-cinnabar-500/25 bg-cinnabar-50 px-2.5 py-0.5 text-[11px] font-semibold text-cinnabar-600 dark:border-cinnabar-400/25 dark:bg-cinnabar-500/15 dark:text-cinnabar-400">
                <Flame className="h-3 w-3 text-cinnabar-500 dark:text-cinnabar-400" />
                连续 {stats.streakDays} 天
              </span>
              {goalDone && (
                <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300">
                  <Sparkles className="h-3 w-3" />
                  已达标
                </span>
              )}
            </div>
            <p className="mt-0.5 text-[11px] text-slate-500 transition-colors group-hover:text-amber-700 dark:text-slate-400 dark:group-hover:text-amber-300">
              {motivation}
            </p>
          </div>
        </button>
      </div>

      <button
        type="button"
        onClick={onQuickSprint}
        className="group relative inline-flex items-center gap-1.5 overflow-hidden rounded-full bg-[#1C1A17] px-4 py-2 text-xs font-semibold text-[#FCFAF5] shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 dark:bg-amber-500 dark:text-slate-950"
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-3 top-0 h-px bg-gradient-to-r from-transparent via-amber-400/80 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        />
        <Zap className="h-3.5 w-3.5 fill-current text-amber-400 dark:text-slate-950" />
        <span>3分钟智能快刷 (10题)</span>
      </button>
    </div>
  );
};
