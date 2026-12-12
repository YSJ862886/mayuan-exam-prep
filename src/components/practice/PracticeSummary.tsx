import React from 'react';
import { ArrowRight, RotateCcw } from 'lucide-react';
import { CircularProgress } from '../CircularProgress';

interface PracticeSummaryProps {
  title: string;
  doneCount: number;
  correctCount: number;
  graduatedCount: number;
  avgSec: string;
  combo: number;
  wrongBookMode: boolean;
  exitLabel: string;
  onRestart: () => void;
  onNextSection?: () => void;
  nextSectionLabel?: string;
  onExit?: () => void;
}

export const PracticeSummary: React.FC<PracticeSummaryProps> = ({
  title,
  doneCount,
  correctCount,
  graduatedCount,
  avgSec,
  combo,
  wrongBookMode,
  exitLabel,
  onRestart,
  onNextSection,
  nextSectionLabel,
  onExit,
}) => {
  const accuracy = doneCount > 0 ? Math.round((correctCount / doneCount) * 100) : 0;

  const headline =
    accuracy >= 90
      ? '状态极佳！这节稳稳拿下'
      : accuracy >= 75
        ? '表现不错！错题已自动收录巩固'
        : '完成本轮！重刷一遍错题效果更好';

  return (
    <div className="card-elevated animate-enter rounded-2xl border bg-[#FCFAF5] p-8 text-center dark:bg-slate-900">
      <div className="flex justify-center">
        <CircularProgress
          size={88}
          strokeWidth={7}
          percent={accuracy}
          colorClass={accuracy >= 80 ? 'stroke-emerald-500' : 'stroke-amber-500'}
        >
          <span className="font-serif-cn text-lg font-bold text-slate-900 dark:text-slate-100">
            {accuracy}%
          </span>
        </CircularProgress>
      </div>

      <h3 className="font-serif-cn mt-4 text-xl font-bold text-slate-900 dark:text-slate-100">
        {headline}
      </h3>
      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{title}</p>

      <div className="mx-auto mt-5 grid max-w-md grid-cols-3 gap-3">
        <div className="rounded-xl bg-white/80 p-3 dark:bg-slate-800">
          <div className="text-xs text-slate-500">答对题数</div>
          <div className="font-serif-cn mt-1 text-lg font-bold text-emerald-600 dark:text-emerald-400">
            {correctCount}/{doneCount}
          </div>
        </div>
        <div className="rounded-xl bg-white/80 p-3 dark:bg-slate-800">
          <div className="text-xs text-slate-500">均题耗时</div>
          <div className="font-serif-cn mt-1 text-lg font-bold">{avgSec}s</div>
        </div>
        <div className="rounded-xl bg-white/80 p-3 dark:bg-slate-800">
          <div className="text-xs text-slate-500">{wrongBookMode ? '已移出错题' : '最高连击'}</div>
          <div className="font-serif-cn mt-1 text-lg font-bold text-amber-600 dark:text-amber-400">
            {wrongBookMode ? graduatedCount : `${combo} 连击`}
          </div>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap justify-center gap-2.5">
        <button
          type="button"
          onClick={onRestart}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>再刷一遍</span>
        </button>
        {onNextSection && (
          <button
            type="button"
            onClick={onNextSection}
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700 dark:bg-amber-500 dark:text-slate-950"
          >
            <span>{nextSectionLabel || '进入下一节'}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        )}
        {onExit && (
          <button
            type="button"
            onClick={onExit}
            className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200"
          >
            {exitLabel}
          </button>
        )}
      </div>
    </div>
  );
};
