import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Flag,
  Play,
  Send,
  Timer,
  XCircle,
} from 'lucide-react';
import type {
  ChapterMeta,
  MockExamItemResult,
  MockExamRecord,
  Question,
} from '../types';
import {
  MOCK_DURATION_SECONDS,
  type MockExamSource,
  SINGLE_PACE_LIMIT_SECONDS,
  buildChapterBreakdown,
  calculateExamScore,
  generateMockExam,
  gradeMultipleChoice,
  isSingleCorrect,
} from '../utils/examGenerator';
import { playMilestoneSound, playSoftClick } from '../utils/sound';
import { CircularProgress } from './CircularProgress';

interface MockExamModuleProps {
  chapters: ChapterMeta[];
  questions: Question[];
  examHistory: MockExamRecord[];
  soundEnabled: boolean;
  onCelebrate: () => void;
  onFinishExam: (record: MockExamRecord) => void;
}

type ExamPhase = 'lobby' | 'running' | 'report';
type ReviewFilter = 'all' | 'wrong' | 'multiple' | 'flagged';

const SOURCE_OPTIONS: { id: MockExamSource; label: string }[] = [
  { id: '1jikao', label: '1机考核心库 (推荐)' },
  { id: 'all_dedup', label: '三套合并去重' },
  { id: '103', label: '103综合库' },
];

function formatCountdown(sec: number): string {
  const s = Math.max(0, sec);
  const mm = Math.floor(s / 60)
    .toString()
    .padStart(2, '0');
  const ss = (s % 60).toString().padStart(2, '0');
  return `${mm}:${ss}`;
}

export const MockExamModule: React.FC<MockExamModuleProps> = ({
  chapters,
  questions,
  examHistory,
  soundEnabled,
  onCelebrate,
  onFinishExam,
}) => {
  const [phase, setPhase] = useState<ExamPhase>('lobby');
  const [examSource, setExamSource] = useState<MockExamSource>('1jikao');
  const [examQuestions, setExamQuestions] = useState<Question[]>([]);
  const [answers, setAnswers] = useState<Record<string, string[]>>({});
  const [flagged, setFlagged] = useState<Record<string, boolean>>({});
  const [timeSpentMap, setTimeSpentMap] = useState<Record<string, number>>({});
  const [currentIndex, setCurrentIndex] = useState(0);
  const [remainingSec, setRemainingSec] = useState(MOCK_DURATION_SECONDS);
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);
  const [activeReport, setActiveReport] = useState<MockExamRecord | null>(null);
  const [reportQuestions, setReportQuestions] = useState<Question[]>([]);
  const [reviewFilter, setReviewFilter] = useState<ReviewFilter>('all');

  const questionMap = useMemo(() => new Map(questions.map((q) => [q.id, q])), [questions]);

  const latestStateRef = useRef({
    examQuestions,
    answers,
    flagged,
    timeSpentMap,
    remainingSec,
    examSource,
  });
  latestStateRef.current = {
    examQuestions,
    answers,
    flagged,
    timeSpentMap,
    remainingSec,
    examSource,
  };

  const finalizeExam = useCallback(() => {
    const {
      examQuestions: qs,
      answers: ansMap,
      flagged: flagMap,
      timeSpentMap: spentMap,
      remainingSec: rem,
      examSource: src,
    } = latestStateRef.current;

    if (qs.length === 0) return;

    const usedSec = Math.max(1, MOCK_DURATION_SECONDS - rem);
    let singleTotal = 0;
    let singleCorrect = 0;
    let multipleTotal = 0;
    let multipleCorrect = 0;

    const items: MockExamItemResult[] = qs.map((q) => {
      const userAns = [...(ansMap[q.id] ?? [])].sort();
      let isCorrect = false;
      if (q.type === 'single') {
        singleTotal += 1;
        isCorrect = isSingleCorrect(userAns[0], q.answer);
        if (isCorrect) singleCorrect += 1;
      } else {
        multipleTotal += 1;
        isCorrect = gradeMultipleChoice(userAns, q.answer).isCorrect;
        if (isCorrect) multipleCorrect += 1;
      }

      return {
        questionId: q.id,
        userAnswer: userAns,
        correctAnswer: q.answer,
        isCorrect,
        flagged: Boolean(flagMap[q.id]),
        timeSpentSec: spentMap[q.id] ?? 0,
      };
    });

    const srcMeta = SOURCE_OPTIONS.find((s) => s.id === src);
    const score = calculateExamScore(singleCorrect, multipleCorrect);
    const record: MockExamRecord = {
      id: `exam-${Date.now()}`,
      sourceLabel: srcMeta?.label ?? src,
      createdAt: Date.now(),
      durationUsedSec: usedSec,
      totalLimitSec: MOCK_DURATION_SECONDS,
      singleTotal,
      singleCorrect,
      multipleTotal,
      multipleCorrect,
      score,
      maxScore: 100,
      avgTimePerQuestionSec: Number((usedSec / qs.length).toFixed(1)),
      chapterStats: buildChapterBreakdown(qs, items, chapters),
      items,
    };

    setConfirmSubmitOpen(false);
    setActiveReport(record);
    setReportQuestions(qs);
    setReviewFilter('wrong');
    setPhase('report');
    onFinishExam(record);

    if (score >= 80) {
      playMilestoneSound(soundEnabled);
      onCelebrate();
    } else {
      playSoftClick(soundEnabled);
    }
  }, [chapters, onFinishExam, soundEnabled, onCelebrate]);

  useEffect(() => {
    if (phase !== 'running') return;
    const id = window.setInterval(() => {
      setRemainingSec((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          window.setTimeout(() => finalizeExam(), 0);
          return 0;
        }
        return prev - 1;
      });
      const curQ = latestStateRef.current.examQuestions[currentIndex];
      if (curQ) {
        setTimeSpentMap((prev) => ({
          ...prev,
          [curQ.id]: (prev[curQ.id] ?? 0) + 1,
        }));
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase, currentIndex, finalizeExam]);

  const startNewExam = () => {
    const generated = generateMockExam({ chapters, questions }, examSource);
    setExamQuestions(generated.questions);
    setAnswers({});
    setFlagged({});
    setTimeSpentMap({});
    setCurrentIndex(0);
    setRemainingSec(MOCK_DURATION_SECONDS);
    setConfirmSubmitOpen(false);
    setPhase('running');
  };

  const currentQ = examQuestions[currentIndex];

  const selectOption = useCallback(
    (key: string) => {
      if (!currentQ) return;
      playSoftClick(soundEnabled);
      setAnswers((prev) => {
        if (currentQ.type === 'single') {
          return { ...prev, [currentQ.id]: [key] };
        }
        const cur = prev[currentQ.id] ?? [];
        const next = cur.includes(key) ? cur.filter((k) => k !== key) : [...cur, key].sort();
        return { ...prev, [currentQ.id]: next };
      });
    },
    [currentQ, soundEnabled],
  );

  useEffect(() => {
    if (phase !== 'running' || confirmSubmitOpen || !currentQ) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (['1', '2', '3', '4', '5'].includes(e.key)) {
        const opt = currentQ.options[Number(e.key) - 1];
        if (opt) {
          e.preventDefault();
          selectOption(opt.key);
        }
        return;
      }
      if (e.key === 'Enter' || e.key === 'ArrowRight') {
        e.preventDefault();
        if (currentIndex < examQuestions.length - 1) setCurrentIndex((i) => i + 1);
        return;
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        if (currentIndex > 0) setCurrentIndex((i) => i - 1);
        return;
      }
      if (e.key.toLowerCase() === 'f') {
        e.preventDefault();
        setFlagged((prev) => ({ ...prev, [currentQ.id]: !prev[currentQ.id] }));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, confirmSubmitOpen, currentQ, currentIndex, examQuestions.length, selectOption]);

  const openHistoryReport = (rec: MockExamRecord) => {
    const qs = rec.items
      .map((it) => questionMap.get(it.questionId))
      .filter((q): q is Question => Boolean(q));
    setActiveReport(rec);
    setReportQuestions(qs);
    setReviewFilter('wrong');
    setPhase('report');
  };

  if (phase === 'lobby') {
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
              {SOURCE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setExamSource(opt.id)}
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
                onClick={startNewExam}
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
                <div
                  key={h.id}
                  className="flex items-center justify-between gap-3 py-2.5 text-xs"
                >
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
                    onClick={() => openHistoryReport(h)}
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
  }

  if (phase === 'running' && currentQ) {
    const answeredCount = examQuestions.filter((q) => (answers[q.id]?.length ?? 0) > 0).length;
    const curSelected = answers[currentQ.id] ?? [];
    const curFlagged = Boolean(flagged[currentQ.id]);
    const isUrgent = remainingSec <= 120;
    const isWarn = remainingSec <= 300 && !isUrgent;

    return (
      <div className="animate-enter mx-auto max-w-6xl px-4 py-5 sm:px-6">
        <div className="card-elevated mb-4 flex items-center justify-between rounded-2xl border bg-[#FCFAF5] px-5 py-3 dark:bg-slate-900">
          <div className="flex items-center gap-3">
            <span
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1 text-sm font-bold tabular-nums ${
                isUrgent
                  ? 'animate-pulse bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300'
                  : isWarn
                    ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                    : 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-100'
              }`}
            >
              <Clock className="h-4 w-4" />
              {formatCountdown(remainingSec)}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              已答 {answeredCount} / {examQuestions.length}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setConfirmSubmitOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-amber-700 dark:bg-amber-500 dark:text-slate-950"
          >
            <Send className="h-3.5 w-3.5" />
            <span>交卷</span>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_270px]">
          <div className="card-elevated rounded-2xl border bg-[#FCFAF5] p-6 sm:p-8 dark:bg-slate-900">
            <div className="mb-3 flex items-center justify-between text-xs">
              <span className="font-semibold text-amber-800 dark:text-amber-300">
                {currentQ.type === 'single'
                  ? '单选题 (1.5分)'
                  : `多选题 (${currentQ.options.length}选 · 2.5分)`}{' '}
                · 第 {currentIndex + 1}/{examQuestions.length} 题
              </span>
              <button
                type="button"
                onClick={() => setFlagged((prev) => ({ ...prev, [currentQ.id]: !prev[currentQ.id] }))}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-medium transition ${
                  curFlagged
                    ? 'bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-200'
                    : 'text-slate-500 hover:bg-slate-100 dark:text-slate-400'
                }`}
              >
                <Flag className={`h-3.5 w-3.5 ${curFlagged ? 'fill-current' : ''}`} />
                <span>{curFlagged ? '已标疑难' : '标疑难'}</span>
              </button>
            </div>

            <div key={currentQ.id} className="animate-question-in">
              <h3 className="font-serif-cn text-[17px] leading-8 font-semibold text-slate-900 dark:text-slate-50">
                {currentIndex + 1}. {currentQ.stem}
              </h3>

              <div className="mt-5 space-y-2.5">
                {currentQ.options.map((opt) => {
                  const selected = curSelected.includes(opt.key);
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => selectOption(opt.key)}
                      className={`flex w-full items-start gap-3 rounded-xl border px-4 py-3 text-left transition-all duration-150 ${
                        selected
                          ? 'border-amber-500 bg-amber-50/90 shadow-xs dark:border-amber-500/60 dark:bg-amber-500/15'
                          : 'border-slate-200 bg-white/85 hover:-translate-y-0.5 hover:border-amber-300 dark:border-slate-700 dark:bg-slate-800/60'
                      }`}
                    >
                      <span
                        className={`font-serif-cn mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-[4px] text-xs font-bold ${
                          selected
                            ? 'bg-amber-500 text-white dark:text-slate-950'
                            : 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-200'
                        }`}
                      >
                        {opt.key}
                      </span>
                      <span className="text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                        {opt.text}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-6 flex items-center justify-between border-t border-amber-500/15 pt-4 dark:border-slate-800">
              <button
                type="button"
                disabled={currentIndex === 0}
                onClick={() => setCurrentIndex((i) => i - 1)}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:text-slate-200"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>上一题</span>
              </button>
              {currentIndex < examQuestions.length - 1 ? (
                <button
                  type="button"
                  onClick={() => setCurrentIndex((i) => i + 1)}
                  className="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-amber-500 dark:text-slate-950"
                >
                  <span>下一题</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmSubmitOpen(true)}
                  className="inline-flex items-center gap-1 rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700 dark:bg-amber-500 dark:text-slate-950"
                >
                  <span>交卷</span>
                  <Send className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          <aside className="card-elevated rounded-2xl border bg-[#FCFAF5] p-4 dark:bg-slate-900">
            <div className="font-serif-cn mb-3 text-xs font-bold text-slate-700 dark:text-slate-200">
              答题卡
            </div>
            <div className="space-y-3">
              <div>
                <div className="mb-1.5 text-[11px] text-slate-500">单选题 (1–50)</div>
                <div className="grid grid-cols-5 gap-1.5">
                  {examQuestions.slice(0, 50).map((q, idx) => {
                    const isAns = (answers[q.id]?.length ?? 0) > 0;
                    const isFlg = Boolean(flagged[q.id]);
                    const isCur = idx === currentIndex;
                    return (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => setCurrentIndex(idx)}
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
              </div>

              <div>
                <div className="mb-1.5 text-[11px] text-slate-500">多选题 (51–60)</div>
                <div className="grid grid-cols-5 gap-1.5">
                  {examQuestions.slice(50).map((q, offset) => {
                    const idx = 50 + offset;
                    const isAns = (answers[q.id]?.length ?? 0) > 0;
                    const isFlg = Boolean(flagged[q.id]);
                    const isCur = idx === currentIndex;
                    return (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => setCurrentIndex(idx)}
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
              </div>
            </div>
          </aside>
        </div>

        {confirmSubmitOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
            <div className="animate-enter w-full max-w-sm rounded-2xl border border-amber-500/25 bg-[#FCFAF5] p-6 shadow-xl dark:border-slate-700 dark:bg-slate-900">
              <div className="font-serif-cn flex items-center gap-2 text-base font-bold">
                <AlertCircle className="h-5 w-5 text-amber-600" />
                <span>确认交卷？</span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                已完成 {answeredCount}/{examQuestions.length} 题。交卷后自动算分并把错题写入错题本。
              </p>
              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmSubmitOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
                >
                  继续答题
                </button>
                <button
                  type="button"
                  onClick={finalizeExam}
                  className="rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700 dark:bg-amber-500 dark:text-slate-950"
                >
                  确认交卷
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (phase === 'report' && activeReport) {
    const itemById = new Map(activeReport.items.map((it) => [it.questionId, it]));
    const filteredReview = reportQuestions.filter((q) => {
      const it = itemById.get(q.id);
      if (!it) return false;
      if (reviewFilter === 'wrong') return !it.isCorrect;
      if (reviewFilter === 'multiple') return q.type === 'multiple';
      if (reviewFilter === 'flagged') return it.flagged;
      return true;
    });

    const totalWrong = activeReport.items.filter((i) => !i.isCorrect).length;

    return (
      <div className="animate-enter mx-auto max-w-5xl space-y-5 px-4 py-6 sm:px-6">
        <div className="card-elevated rounded-2xl border bg-[#FCFAF5] p-6 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <CircularProgress
                size={68}
                strokeWidth={6}
                percent={activeReport.score}
                colorClass={activeReport.score >= 80 ? 'stroke-emerald-500' : 'stroke-amber-500'}
                trackClass="stroke-slate-200 dark:stroke-slate-800"
              >
                <span className="font-serif-cn text-base font-bold text-slate-900 dark:text-slate-100">
                  {activeReport.score}
                </span>
              </CircularProgress>
              <div>
                <h2 className="font-serif-cn text-xl font-bold">
                  模考得分：{activeReport.score} 分
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  单选 {activeReport.singleCorrect}/{activeReport.singleTotal} · 多选{' '}
                  {activeReport.multipleCorrect}/{activeReport.multipleTotal} · 均题{' '}
                  <span
                    className={
                      activeReport.avgTimePerQuestionSec > SINGLE_PACE_LIMIT_SECONDS
                        ? 'font-semibold text-rose-600'
                        : 'font-semibold text-emerald-600'
                    }
                  >
                    <Timer className="mr-0.5 inline h-3 w-3" />
                    {activeReport.avgTimePerQuestionSec}s
                  </span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPhase('lobby')}
                className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200"
              >
                返回
              </button>
              <button
                type="button"
                onClick={startNewExam}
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
            {activeReport.chapterStats.map((st) => {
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
  }

  return null;
};
