import React from 'react';
import { Play } from 'lucide-react';
import type { MockExamRecord } from '../../types';
import type { MockExamSource } from '../../utils/examGenerator';
import { MOCK_SOURCE_OPTIONS, formatCountdown } from './mockConstants';

interface MockLobbyProps {
  examSource: MockExamSource;
  examHistory: MockExamRecord[];
  onChangeSource: (src: MockExamSource) => void;
  onStartExam: () => void;
  onOpenHistory: (rec: MockExamRecord) => void;
}

export const MockLobby: React.FC<MockLobbyProps> = ({
  examSource,
  examHistory,
  onChangeSource,
  onStartExam,
  onOpenHistory,
}) => {
  return (
    <div className="animate-enter mx-auto max-w-2xl space-y-6 px-4 py-10 sm:px-6">
      <div className="card-elevated relative overflow-hidden rounded-2xl border bg-[#FCFAF5] p-8 text-center dark:bg-slate-900">
        {/* Decorative faint ink circle */}
        <svg
          aria-hidden="true"
          viewBox="0 0 240 240"
          className="pointer-events-none absolute -top-12 -right-10 h-56 w-56 text-slate-900 opacity-[0.045] dark:text-slate-100 dark:opacity-[0.06]"
        >
          <circle
            cx="120"
            cy="120"
            r="96"
            fill="none"
            stroke="currentColor"
            strokeWidth="12"
            strokeDasharray="460 60"
          />
        </svg>

        <div className="relative z-10">
          <div className="mb-3 flex justify-center">
            <span className="seal h-10 w-10 flex-col text-[11px] leading-[1.08]">
              <span>模</span>
              <span>考</span>
            </span>
          </div>

          <h2 className="font-serif-cn text-2xl font-bold tracking-wider text-slate-900 sm:text-3xl dark:text-slate-50">
            三十分钟 · 全真模考
          </h2>
          <p className="mt-2 text-xs tracking-wider text-slate-500 dark:text-slate-400">
            按章节题量分层抽卷 · 仿真考场计时 · 交卷自动同步错题本
          </p>

          {/* 3 Elegant Stat Columns separated by gold vertical hairlines */}
          <div className="mx-auto mt-6 grid max-w-lg grid-cols-3 divide-x divide-amber-500/30 rounded-xl border border-amber-500/20 bg-white/75 py-3.5 dark:bg-slate-800/50">
            <div>
              <div className="font-serif-cn text-lg font-bold text-slate-900 dark:text-slate-100">
                50 + 10
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">单选 · 多选</div>
            </div>
            <div>
              <div className="font-serif-cn text-lg font-bold text-slate-900 dark:text-slate-100">
                30:00
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">考场倒计时</div>
            </div>
            <div>
              <div className="font-serif-cn text-lg font-bold text-amber-700 dark:text-amber-400">
                100 分
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">满分标准</div>
            </div>
          </div>

          <div className="mt-6 inline-flex flex-wrap justify-center gap-1 rounded-xl border border-amber-500/20 bg-slate-100/80 p-1 dark:bg-slate-800">
            {MOCK_SOURCE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeSource(opt.id)}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                  examSource === opt.id
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="mt-7">
            <button
              type="button"
              onClick={onStartExam}
              className="inline-flex items-center gap-2 rounded-full bg-[#1C1A17] px-8 py-3 text-sm font-bold text-[#FCFAF5] shadow-md transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg dark:bg-amber-500 dark:text-slate-950"
            >
              <Play className="h-4 w-4 fill-current text-amber-400 dark:text-slate-950" />
              <span>开始模拟考试</span>
            </button>
          </div>
        </div>
      </div>

      {examHistory.length > 0 && (
        <div className="card-elevated rounded-2xl border bg-[#FCFAF5] p-5 dark:bg-slate-900">
          <h3 className="font-serif-cn mb-3 text-xs font-bold tracking-wider text-slate-600 uppercase dark:text-slate-400">
            历史模考记录 ({examHistory.length})
          </h3>
          <div className="divide-y divide-amber-500/15 dark:divide-slate-800">
            {examHistory.map((h) => (
              <div key={h.id} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                <div>
                  <span className="font-serif-cn text-sm font-bold text-slate-900 dark:text-slate-100">
                    {h.score} 分
                  </span>
                  <span className="ml-2 text-slate-500 dark:text-slate-400">
                    单选 {h.singleCorrect}/{h.singleTotal} · 多选 {h.multipleCorrect}/
                    {h.multipleTotal} · {formatCountdown(h.durationUsedSec)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenHistory(h)}
                  className="font-semibold text-amber-700 hover:underline dark:text-amber-400"
                >
                  查看复盘
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
