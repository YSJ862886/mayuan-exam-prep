import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Play, Search, X } from 'lucide-react';
import { useFocusTrap } from '../hooks/useFocusTrap';
import type { Question } from '../types';
import { searchQuestions } from '../utils/questionUtils';

interface SearchModalProps {
  open: boolean;
  questions: Question[];
  onClose: () => void;
  onStartDrill: (title: string, questions: Question[]) => void;
}

const SearchModalInner: React.FC<Omit<SearchModalProps, 'open'>> = ({
  questions,
  onClose,
  onStartDrill,
}) => {
  const [keyword, setKeyword] = useState('');
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useFocusTrap(true, dialogRef, onClose);

  useEffect(() => {
    const id = window.setTimeout(() => inputRef.current?.focus(), 30);
    return () => window.clearTimeout(id);
  }, []);

  const matches = useMemo(() => searchQuestions(questions, keyword, 60), [questions, keyword]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 px-4 pt-16 backdrop-blur-xs sm:pt-24"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="全局搜题"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className="card-elevated animate-enter flex max-h-[75vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border bg-[#FCFAF5] shadow-2xl outline-none dark:border-slate-700 dark:bg-slate-900"
      >
        {/* Search Input */}
        <div className="flex items-center gap-3 px-4 py-3.5">
          <Search className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <input
            ref={inputRef}
            type="text"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="输入概念关键词全局搜题（如：剩余价值、实践、群众路线）..."
            className="w-full bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400 dark:text-slate-100"
          />
          {keyword && (
            <button
              type="button"
              onClick={() => setKeyword('')}
              className="rounded p-1 text-xs text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            >
              清空
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭搜索弹窗"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="hairline-gold" />

        {/* Results */}
        <div className="flex-1 overflow-y-auto p-3">
          {!keyword.trim() ? (
            <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
              支持多关键词空格组合搜索，检索范围涵盖三套题库共 {questions.length} 题。
              <div className="mt-3 flex flex-wrap justify-center gap-1.5">
                {['剩余价值', '物质统一性', '真理', '垄断', '社会主义', '按需分配'].map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setKeyword(tag)}
                    className="rounded-full border border-amber-500/25 bg-amber-50/70 px-2.5 py-1 text-[11px] font-medium text-amber-900 hover:bg-amber-100 dark:bg-amber-500/15 dark:text-amber-200"
                  >
                    {tag}
                  </button>
                ))}
              </div>
            </div>
          ) : matches.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
              未找到包含「{keyword}」的题目，试试更换关键词。
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center justify-between px-2 py-1 text-xs text-slate-500 dark:text-slate-400">
                <span>
                  找到 <strong>{matches.length}</strong> 道匹配题目
                  {matches.length === 60 ? '（最多展示前 60 题）' : ''}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onStartDrill(`关键词专练：「${keyword.trim()}」`, matches);
                    onClose();
                  }}
                  className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-3 py-1 text-xs font-semibold text-white hover:bg-amber-700 dark:bg-amber-500 dark:text-slate-950"
                >
                  <Play className="h-3 w-3 fill-current" />
                  <span>集中刷这 {matches.length} 题</span>
                </button>
              </div>

              {matches.map((q) => (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => {
                    onStartDrill(`搜题定位：「${keyword.trim()}」`, [q]);
                    onClose();
                  }}
                  className="w-full rounded-xl border border-slate-200/80 bg-white/85 p-3 text-left transition hover:border-amber-400 hover:bg-amber-50/40 dark:border-slate-800 dark:bg-slate-800/60 dark:hover:border-amber-500/50"
                >
                  <div className="mb-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                    <span className="rounded bg-amber-100/80 px-1.5 py-0.2 font-semibold text-amber-900 dark:bg-amber-500/20 dark:text-amber-200">
                      {q.type === 'judge' ? '判断' : q.type === 'single' ? '单选' : '多选'}
                    </span>
                    <span>{q.mergedBankNames ? q.mergedBankNames.join(' · ') : q.bankName}</span>
                    <span>· {q.chapterTitle}</span>
                    <span className="ml-auto font-semibold text-emerald-700 dark:text-emerald-400">
                      答案 {q.answerStr}
                    </span>
                  </div>
                  <p className="font-serif-cn text-sm leading-relaxed text-slate-900 dark:text-slate-100">
                    {q.stem}
                  </p>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const SearchModal: React.FC<SearchModalProps> = ({
  open,
  questions,
  onClose,
  onStartDrill,
}) => {
  if (!open) return null;
  return <SearchModalInner questions={questions} onClose={onClose} onStartDrill={onStartDrill} />;
};
