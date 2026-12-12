import React, { useEffect, useMemo, useState } from 'react';
import { Brain, Flame, Play, Shuffle, Trash2 } from 'lucide-react';
import type { BankMeta, ChapterMeta, Question, QuestionRecord, SectionNote } from '../types';
import { shuffleArray } from '../utils/examGenerator';
import { computeWeakSections } from '../utils/questionUtils';
import { isDueForEbbinghaus } from '../utils/storage';
import { PracticeView } from './PracticeView';

interface ReviewModuleProps {
  banks: BankMeta[];
  chapters: ChapterMeta[];
  questions: Question[];
  notesMap: Record<string, SectionNote>;
  records: Record<string, QuestionRecord>;
  soundEnabled: boolean;
  autoAdvance: boolean;
  onToggleAutoAdvance: () => void;
  onCelebrate: () => void;
  onRecordAnswer: (
    questionId: string,
    isCorrect: boolean,
    durationSec: number,
    comboAfterAnswer?: number,
  ) => { removedFromWrongBook: boolean; record: QuestionRecord };
  onToggleBookmark: (questionId: string) => void;
  onRemoveFromWrongBook: (questionId: string) => void;
}

type ReviewSubTab = 'wrong' | 'special' | 'bookmarks';
type MultiScope = '1jikao' | 'all' | '5opts';

const InkBrushEmpty: React.FC<{ message: string }> = ({ message }) => (
  <div className="card-elevated flex flex-col items-center justify-center rounded-2xl border border-dashed border-amber-500/30 bg-[#FCFAF5]/80 px-6 py-12 text-center dark:bg-slate-900/60">
    <svg
      aria-hidden="true"
      viewBox="0 0 80 80"
      className="mb-3 h-14 w-14 text-amber-600/75 dark:text-amber-400/75"
    >
      <circle
        cx="40"
        cy="40"
        r="28"
        fill="none"
        stroke="currentColor"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeDasharray="140 24"
        opacity="0.35"
      />
      <path
        d="M27 42c6-9 13-15 26-17-4 8-8 16-14 23-4 4-9 6-12 4-3-2-2-6 0-10z"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
    <p className="font-serif-cn text-sm text-slate-600 dark:text-slate-300">{message}</p>
  </div>
);

export const ReviewModule: React.FC<ReviewModuleProps> = ({
  chapters,
  questions,
  notesMap,
  records,
  soundEnabled,
  autoAdvance,
  onToggleAutoAdvance,
  onCelebrate,
  onRecordAnswer,
  onToggleBookmark,
  onRemoveFromWrongBook,
}) => {
  const [subTab, setSubTab] = useState<ReviewSubTab>('wrong');
  const [chapterFilter, setChapterFilter] = useState<string>('all');
  const [multiScope, setMultiScope] = useState<MultiScope>('1jikao');

  const [drillSession, setDrillSession] = useState<{
    title: string;
    wrongBookMode: boolean;
    source: 'wrong_book' | 'ebbinghaus' | 'multi_drill' | 'judge_drill' | 'bookmark';
    questions: Question[];
  } | null>(null);

  const wrongQuestions = useMemo(() => {
    return questions
      .filter((q) => {
        if (!records[q.id]?.inWrongBook) return false;
        if (chapterFilter !== 'all' && q.chapterId !== chapterFilter) return false;
        return true;
      })
      .sort((a, b) => (records[b.id]?.wrongCount ?? 0) - (records[a.id]?.wrongCount ?? 0));
  }, [questions, records, chapterFilter]);

  const redListQuestions = useMemo(
    () =>
      questions
        .filter((q) => (records[q.id]?.wrongCount ?? 0) >= 2 && records[q.id]?.inWrongBook)
        .sort((a, b) => (records[b.id]?.wrongCount ?? 0) - (records[a.id]?.wrongCount ?? 0)),
    [questions, records],
  );

  const weakSections = useMemo(
    () => computeWeakSections(chapters, questions, records).slice(0, 3),
    [chapters, questions, records],
  );

  const [nowTs, setNowTs] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNowTs(Date.now()), 30000);
    return () => window.clearInterval(id);
  }, []);

  const dueEbbinghaus = useMemo(() => {
    return questions.filter((q) => isDueForEbbinghaus(records[q.id], nowTs));
  }, [questions, records, nowTs]);

  const multiPool = useMemo(() => {
    return questions.filter((q) => {
      if (q.type !== 'multiple') return false;
      if (multiScope === '1jikao' && q.bankId !== '1jikao') return false;
      if (multiScope === '5opts' && q.options.length !== 5) return false;
      return true;
    });
  }, [questions, multiScope]);

  const judgePool = useMemo(() => questions.filter((q) => q.type === 'judge'), [questions]);

  const bookmarkedQuestions = useMemo(
    () => questions.filter((q) => records[q.id]?.bookmarked),
    [questions, records],
  );

  if (drillSession) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6">
        <PracticeView
          title={drillSession.title}
          questions={drillSession.questions}
          records={records}
          notesMap={notesMap}
          source={drillSession.source}
          wrongBookMode={drillSession.wrongBookMode}
          soundEnabled={soundEnabled}
          autoAdvance={autoAdvance}
          onToggleAutoAdvance={onToggleAutoAdvance}
          onCelebrate={onCelebrate}
          onRecordAnswer={onRecordAnswer}
          onToggleBookmark={onToggleBookmark}
          onExit={() => {
            setDrillSession(null);
            setNowTs(Date.now());
          }}
        />
      </div>
    );
  }

  const subTabs: { id: ReviewSubTab; label: string }[] = [
    { id: 'wrong', label: `错题本 (${wrongQuestions.length})` },
    { id: 'special', label: '专项突击' },
    { id: 'bookmarks', label: `收藏夹 (${bookmarkedQuestions.length})` },
  ];
  const activeSubIdx = subTabs.findIndex((t) => t.id === subTab);

  return (
    <div className="animate-enter mx-auto max-w-5xl space-y-5 px-4 py-6 sm:px-6">
      {/* Sliding Sub-tab Bar */}
      <div className="inline-flex rounded-xl border border-amber-500/20 bg-slate-200/60 p-1 dark:bg-slate-800/80">
        <div className="relative flex items-center">
          <span
            aria-hidden="true"
            className="tab-indicator pointer-events-none absolute top-0 bottom-0 left-0 w-28 rounded-lg bg-white shadow-xs sm:w-32 dark:bg-slate-700"
            style={{ transform: `translateX(${activeSubIdx * 100}%)` }}
          />
          {subTabs.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSubTab(item.id)}
              className={`relative z-10 w-28 rounded-lg py-1.5 text-center text-xs font-semibold transition-colors sm:w-32 ${
                subTab === item.id
                  ? 'text-slate-900 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {subTab === 'wrong' && (
        <div className="space-y-4">
          {/* Compact Weak Section Diagnosis & Red-List Strip */}
          {(weakSections.length > 0 || redListQuestions.length > 0) && (
            <div className="card-elevated flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-[#FCFAF5] px-4 py-3 dark:bg-slate-900">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-serif-cn font-bold text-slate-700 dark:text-slate-200">
                  薄弱诊断：
                </span>
                {weakSections.map((ws) => (
                  <button
                    key={ws.sectionId}
                    type="button"
                    onClick={() => {
                      const pool = questions.filter(
                        (q) =>
                          q.sectionId === ws.sectionId &&
                          (records[q.id]?.inWrongBook || records[q.id]?.lastResult !== 'correct'),
                      );
                      setDrillSession({
                        title: `薄弱小节突击 · ${ws.sectionTitle}`,
                        wrongBookMode: true,
                        source: 'wrong_book',
                        questions:
                          pool.length > 0
                            ? pool
                            : questions.filter((q) => q.sectionId === ws.sectionId),
                      });
                    }}
                    className="rounded-full border border-amber-500/30 bg-amber-50/75 px-2.5 py-1 text-[11px] font-medium text-amber-950 transition hover:bg-amber-100 dark:bg-amber-500/15 dark:text-amber-200"
                  >
                    {ws.chapterTitle}·{ws.sectionTitle.replace(/^第[一二三]节\s+/, '')}{' '}
                    <strong className="text-cinnabar-600 dark:text-cinnabar-400">
                      {ws.accuracy}%
                    </strong>
                  </button>
                ))}
              </div>

              {redListQuestions.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    setDrillSession({
                      title: '考前红榜突击（错 ≥ 2 次顽固题）',
                      wrongBookMode: true,
                      source: 'wrong_book',
                      questions: [...redListQuestions],
                    })
                  }
                  className="inline-flex items-center gap-1 rounded-full bg-cinnabar-500 px-3 py-1 text-[11px] font-bold text-white shadow-xs transition hover:bg-cinnabar-600"
                >
                  <Flame className="h-3 w-3 fill-current" />
                  <span>考前红榜突击 ({redListQuestions.length})</span>
                </button>
              )}
            </div>
          )}

          <div className="card-elevated flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-[#FCFAF5] p-4 dark:bg-slate-900">
            <select
              value={chapterFilter}
              onChange={(e) => setChapterFilter(e.target.value)}
              className="rounded-xl border border-amber-500/25 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              <option value="all">全部章节</option>
              {chapters.map((ch) => (
                <option key={ch.id} value={ch.id}>
                  {ch.title} {ch.index > 0 ? ch.subtitle : ''}
                </option>
              ))}
            </select>

            <div className="flex flex-wrap items-center gap-2">
              {dueEbbinghaus.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    setDrillSession({
                      title: '艾宾浩斯到期复习',
                      wrongBookMode: true,
                      source: 'ebbinghaus',
                      questions: shuffleArray(dueEbbinghaus),
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl bg-cinnabar-500 px-4 py-2 text-xs font-semibold text-white transition hover:-translate-y-0.5 hover:bg-cinnabar-600"
                >
                  <Brain className="h-3.5 w-3.5" />
                  <span>艾宾浩斯到期复习 ({dueEbbinghaus.length})</span>
                </button>
              )}

              <button
                type="button"
                disabled={wrongQuestions.length === 0}
                onClick={() =>
                  setDrillSession({
                    title: '错题重刷（连对 2 次自动移出）',
                    wrongBookMode: true,
                    source: 'wrong_book',
                    questions: [...wrongQuestions],
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white transition hover:-translate-y-0.5 hover:bg-amber-700 disabled:opacity-40 dark:bg-amber-500 dark:text-slate-950"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                <span>重刷全部错题 ({wrongQuestions.length})</span>
              </button>
            </div>
          </div>

          {wrongQuestions.length === 0 ? (
            <InkBrushEmpty message="云淡风轻，暂无错题。做错的题目会自动收入此处，连续答对两次即可自动移出。" />
          ) : (
            <div className="space-y-2">
              {wrongQuestions.map((q) => {
                const rec = records[q.id]!;
                return (
                  <div
                    key={q.id}
                    className="card-elevated flex items-start justify-between gap-3 rounded-xl border bg-[#FCFAF5] p-4 transition hover:-translate-y-0.5 dark:bg-slate-900"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="mb-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-semibold text-slate-700 dark:text-slate-200">
                          {q.type === 'judge' ? '判断' : q.type === 'single' ? '单选' : '多选'}
                        </span>
                        <span>· {q.bankName}</span>
                        <span>· 错 {rec.wrongCount} 次</span>
                        <span className="text-emerald-700 dark:text-emerald-400">
                          · 连对 {rec.consecutiveCorrect}/2 移出
                        </span>
                      </div>
                      <p className="font-serif-cn text-sm font-medium text-slate-900 dark:text-slate-100">
                        {q.stem}
                      </p>
                      <p className="mt-1 text-xs text-emerald-700 dark:text-emerald-400">
                        答案：{q.answerStr}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setDrillSession({
                            title: '错题重刷',
                            wrongBookMode: true,
                            source: 'wrong_book',
                            questions: [q],
                          })
                        }
                        className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200"
                      >
                        重刷
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveFromWrongBook(q.id)}
                        title="移出错题本"
                        className="rounded-lg p-1.5 text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {subTab === 'special' && (
        <div className="grid gap-5 md:grid-cols-2">
          <div className="card-elevated flex flex-col justify-between rounded-2xl border bg-[#FCFAF5] p-6 dark:bg-slate-900">
            <div>
              <h3 className="font-serif-cn text-lg font-bold text-slate-900 dark:text-slate-100">
                多选题专项突击
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                专攻机考最易失分的漏选/错选题目，支持 A-D 四选项与 A-E 五选项。
              </p>

              <div className="mt-4 inline-flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
                {(
                  [
                    { id: '1jikao', label: '1机考 (232题)' },
                    { id: 'all', label: '全部三套 (316题)' },
                    { id: '5opts', label: '仅五选项' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setMultiScope(opt.id)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      multiScope === opt.id
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-slate-100'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-6 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  setDrillSession({
                    title: '多选题专项训练',
                    wrongBookMode: false,
                    source: 'multi_drill',
                    questions: [...multiPool],
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white transition hover:-translate-y-0.5 hover:bg-amber-700 dark:bg-amber-500 dark:text-slate-950"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                <span>顺序开刷 ({multiPool.length})</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  setDrillSession({
                    title: '多选题随机突击',
                    wrongBookMode: false,
                    source: 'multi_drill',
                    questions: shuffleArray(multiPool),
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200"
              >
                <Shuffle className="h-3.5 w-3.5" />
                <span>随机开刷</span>
              </button>
            </div>
          </div>

          <div className="card-elevated flex flex-col justify-between rounded-2xl border bg-[#FCFAF5] p-6 dark:bg-slate-900">
            <div>
              <h3 className="font-serif-cn text-lg font-bold text-slate-900 dark:text-slate-100">
                概念辨析判断题 ({judgePool.length} 题)
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                来自「103·期末综合库」，快速排除易混概念干扰（快捷键 1 对 / 2 错）。
              </p>
            </div>

            <div className="mt-6 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  setDrillSession({
                    title: '判断题专项训练',
                    wrongBookMode: false,
                    source: 'judge_drill',
                    questions: [...judgePool],
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white transition hover:-translate-y-0.5 hover:bg-amber-700 dark:bg-amber-500 dark:text-slate-950"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                <span>顺序开刷 ({judgePool.length})</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  setDrillSession({
                    title: '判断题随机快刷',
                    wrongBookMode: false,
                    source: 'judge_drill',
                    questions: shuffleArray(judgePool),
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200"
              >
                <Shuffle className="h-3.5 w-3.5" />
                <span>随机开刷</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {subTab === 'bookmarks' && (
        <div className="space-y-3">
          <div className="card-elevated flex items-center justify-between rounded-2xl border bg-[#FCFAF5] p-4 dark:bg-slate-900">
            <span className="font-serif-cn text-sm font-bold">
              收藏题目 ({bookmarkedQuestions.length})
            </span>
            <button
              type="button"
              disabled={bookmarkedQuestions.length === 0}
              onClick={() =>
                setDrillSession({
                  title: '收藏夹练习',
                  wrongBookMode: false,
                  source: 'bookmark',
                  questions: [...bookmarkedQuestions],
                })
              }
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-40 dark:bg-amber-500 dark:text-slate-950"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              <span>刷收藏题</span>
            </button>
          </div>

          {bookmarkedQuestions.length === 0 ? (
            <InkBrushEmpty message="尚未收藏题目，刷题时点击右上角书签或按 S 键即可收录。" />
          ) : (
            bookmarkedQuestions.map((q) => (
              <div
                key={q.id}
                className="card-elevated flex items-start justify-between gap-3 rounded-xl border bg-[#FCFAF5] p-4 dark:bg-slate-900"
              >
                <div>
                  <p className="font-serif-cn text-sm font-medium text-slate-900 dark:text-slate-100">
                    {q.stem}
                  </p>
                  <p className="mt-1 text-xs text-emerald-700 dark:text-emerald-400">
                    答案：{q.answerStr} · {q.bankName}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onToggleBookmark(q.id)}
                  className="text-xs text-slate-400 hover:text-rose-600"
                >
                  取消收藏
                </button>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
