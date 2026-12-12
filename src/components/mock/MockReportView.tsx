import React, { useState } from 'react';
import { CheckCircle2, Timer, XCircle } from 'lucide-react';
import type { MockExamRecord, Question } from '../../types';
import { SINGLE_PACE_LIMIT_SECONDS } from '../../utils/examGenerator';
import { CircularProgress } from '../CircularProgress';

type ReviewFilter = 'all' | 'wrong' | 'multiple' | 'flagged';

interface MockReportViewProps {
  report: MockExamRecord;
  reportQuestions: Question[];
  onBackToLobby: () => void;
  onRestartExam: () => void;
}

export const MockReportView: React.FC<MockReportViewProps> = ({
  report,
  reportQuestions,
  onBackToLobby,
  onRestartExam,
}) => {
  const [reviewFilter, setReviewFilter] = useState<ReviewFilter>('wrong');

  const itemById = new Map(report.items.map((it) => [it.questionId, it]));
  const filteredReview = reportQuestions.filter((q) => {
    const it = itemById.get(q.id);
    if (!it) return false;
    if (reviewFilter === 'wrong') return !it.isCorrect;
    if (reviewFilter === 'multiple') return q.type === 'multiple';
    if (reviewFilter === 'flagged') return it.flagged;
    return true;
  });

  const totalWrong = report.items.filter((i) => !i.isCorrect).length;

  return (
    <div className="animate-enter mx-auto max-w-5xl space-y-5 px-4 py-6 sm:px-6">
      <div className="card-elevated rounded-2xl border bg-[#FCFAF5] p-6 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <CircularProgress
              size={68}
              strokeWidth={6}
              percent={report.score}
              colorClass={report.score >= 80 ? 'stroke-emerald-500' : 'stroke-amber-500'}
              trackClass="stroke-slate-200 dark:stroke-slate-800"
            >
              <span className="font-serif-cn text-base font-bold text-slate-900 dark:text-slate-100">
                {report.score}
              </span>
            </CircularProgress>
            <div>
              <h2 className="font-serif-cn text-xl font-bold">模考得分：{report.score} 分</h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                单选 {report.singleCorrect}/{report.singleTotal} · 多选 {report.multipleCorrect}/
                {report.multipleTotal} · 均题{' '}
                <span
                  className={
                    report.avgTimePerQuestionSec > SINGLE_PACE_LIMIT_SECONDS
                      ? 'font-semibold text-rose-600'
                      : 'font-semibold text-emerald-600'
                  }
                >
                  <Timer className="mr-0.5 inline h-3 w-3" />
                  {report.avgTimePerQuestionSec}s
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onBackToLobby}
              className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200"
            >
              返回
            </button>
            <button
              type="button"
              onClick={onRestartExam}
              className="rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700 dark:bg-amber-500 dark:text-slate-950"
            >
              再来一套
            </button>
          </div>
        </div>

        <div className="mt-5 space-y-2 border-t border-amber-500/15 pt-4 dark:border-slate-800">
          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            错题章节分布
          </div>
          {report.chapterStats.map((st) => {
            const wrongPct = st.total > 0 ? Math.round((st.wrong / st.total) * 100) : 0;
            return (
              <div
                key={st.chapterId}
                className="grid grid-cols-[64px_minmax(0,1fr)_72px] items-center gap-3 text-xs"
              >
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  {st.chapterTitle}
                </span>
                <div className="h-2 w-full overflow-hidden rounded-full bg-emerald-500/20">
                  <div
                    className="h-full rounded-full bg-rose-500 transition-all duration-500"
                    style={{ width: `${wrongPct}%` }}
                  />
                </div>
                <span className="text-right text-[11px] text-slate-500">
                  错 {st.wrong}/{st.total}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="card-elevated rounded-2xl border bg-[#FCFAF5] p-5 dark:bg-slate-900">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-serif-cn text-sm font-bold">逐题复盘</h3>
          <div className="flex flex-wrap gap-1.5 text-xs">
            {(
              [
                { id: 'wrong', label: `错题 (${totalWrong})` },
                { id: 'all', label: `全部 (${reportQuestions.length})` },
                { id: 'multiple', label: '多选' },
                { id: 'flagged', label: '疑难' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setReviewFilter(tab.id)}
                className={`rounded-lg px-3 py-1 font-medium transition ${
                  reviewFilter === tab.id
                    ? 'bg-amber-600 text-white dark:bg-amber-500 dark:text-slate-950'
                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-3">
          {filteredReview.map((q) => {
            const it = itemById.get(q.id)!;
            const origIdx = reportQuestions.findIndex((x) => x.id === q.id) + 1;
            return (
              <div
                key={q.id}
                className="rounded-xl border border-slate-200/80 bg-white/75 p-4 dark:border-slate-800 dark:bg-slate-800/40"
              >
                <div className="mb-1.5 flex items-center justify-between text-xs text-slate-500">
                  <span className="flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-200">
                    {it.isCorrect ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    ) : (
                      <XCircle className="h-4 w-4 text-rose-600" />
                    )}
                    第 {origIdx} 题 · {q.chapterTitle}
                  </span>
                  <span>
                    你的选择 {it.userAnswer.join('') || '未答'} · 参考答案{' '}
                    <strong className="text-emerald-700 dark:text-emerald-300">
                      {q.answerStr}
                    </strong>
                  </span>
                </div>
                <p className="font-serif-cn text-sm font-medium text-slate-900 dark:text-slate-100">
                  {q.stem}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
