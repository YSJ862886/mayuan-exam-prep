import React from 'react';
import type { Question } from '../../types';

interface MockAnswerSheetProps {
  examQuestions: Question[];
  answers: Record<string, string[]>;
  flagged: Record<string, boolean>;
  currentIndex: number;
  onJump: (index: number) => void;
}

export const MockAnswerSheet: React.FC<MockAnswerSheetProps> = ({
  examQuestions,
  answers,
  flagged,
  currentIndex,
  onJump,
}) => {
  const renderGrid = (slice: Question[], startIdx: number) => (
    <div className="grid grid-cols-5 gap-1.5">
      {slice.map((q, offset) => {
        const idx = startIdx + offset;
        const isAns = (answers[q.id]?.length ?? 0) > 0;
        const isFlg = Boolean(flagged[q.id]);
        const isCur = idx === currentIndex;
        return (
          <button
            key={q.id}
            type="button"
            onClick={() => onJump(idx)}
            className={`h-8 rounded-lg border text-xs font-semibold transition ${
              isFlg
                ? 'border-amber-400 bg-amber-100 text-amber-900 dark:bg-amber-500/25 dark:text-amber-200'
                : isAns
                  ? 'border-amber-500/40 bg-amber-50 text-amber-900 dark:bg-amber-500/15 dark:text-amber-200'
                  : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
            } ${isCur ? 'ring-2 ring-cinnabar-500' : ''}`}
          >
            {idx + 1}
          </button>
        );
      })}
    </div>
  );

  return (
    <aside className="card-elevated rounded-2xl border bg-[#FCFAF5] p-4 dark:bg-slate-900">
      <div className="font-serif-cn mb-3 text-xs font-bold text-slate-700 dark:text-slate-200">
        答题卡
      </div>
      <div className="space-y-3">
        <div>
          <div className="mb-1.5 text-[11px] text-slate-500">单选题 (1–50)</div>
          {renderGrid(examQuestions.slice(0, 50), 0)}
        </div>
        <div>
          <div className="mb-1.5 text-[11px] text-slate-500">多选题 (51–60)</div>
          {renderGrid(examQuestions.slice(50), 50)}
        </div>
      </div>
    </aside>
  );
};
