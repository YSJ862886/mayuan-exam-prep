import React from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';

interface PracticeMobileBarProps {
  isFirst: boolean;
  isLast: boolean;
  isInstant: boolean;
  isGraded: boolean;
  draftCount: number;
  onPrev: () => void;
  onNext: () => void;
  onSubmitMulti: () => void;
}

export const PracticeMobileBar: React.FC<PracticeMobileBarProps> = ({
  isFirst,
  isLast,
  isInstant,
  isGraded,
  draftCount,
  onPrev,
  onNext,
  onSubmitMulti,
}) => {
  return (
    <div className="fixed inset-x-0 bottom-0 z-20 flex items-center gap-2 border-t border-amber-500/20 bg-[#F4EEE2]/95 px-4 py-2.5 backdrop-blur-md sm:hidden dark:border-slate-800 dark:bg-[#12100E]/95">
      <button
        type="button"
        disabled={isFirst}
        onClick={onPrev}
        className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl border border-slate-300 bg-white py-2.5 text-xs font-semibold text-slate-700 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>上一题</span>
      </button>
      {!isInstant && !isGraded ? (
        <button
          type="button"
          disabled={draftCount === 0}
          onClick={onSubmitMulti}
          className="flex-[2] rounded-xl bg-amber-600 py-2.5 text-xs font-bold text-white disabled:opacity-45 dark:bg-amber-500 dark:text-slate-950"
        >
          提交答案 ({draftCount}项)
        </button>
      ) : (
        <button
          type="button"
          onClick={onNext}
          className="inline-flex flex-[2] items-center justify-center gap-1 rounded-xl bg-[#1C1A17] py-2.5 text-xs font-bold text-white dark:bg-amber-500 dark:text-slate-950"
        >
          <span>{isLast ? '完成本组' : '下一题'}</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
};
