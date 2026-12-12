import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, ArrowLeft, ArrowRight, Clock, Flag, Send } from 'lucide-react';
import { useFocusTrap } from '../hooks/useFocusTrap';
import type { ChapterMeta, MockExamItemResult, MockExamRecord, Question } from '../types';
import {
  MOCK_DURATION_SECONDS,
  type MockExamSource,
  buildChapterBreakdown,
  calculateExamScore,
  generateMockExam,
  gradeMultipleChoice,
  isSingleCorrect,
} from '../utils/examGenerator';
import { playMilestoneSound, playSoftClick } from '../utils/sound';
import { MockAnswerSheet } from './mock/MockAnswerSheet';
import { MockLobby } from './mock/MockLobby';
import { MockReportView } from './mock/MockReportView';
import { MOCK_SOURCE_OPTIONS, formatCountdown } from './mock/mockConstants';

interface MockExamModuleProps {
  chapters: ChapterMeta[];
  questions: Question[];
  examHistory: MockExamRecord[];
  soundEnabled: boolean;
  onCelebrate: () => void;
  onFinishExam: (record: MockExamRecord) => void;
}

type ExamPhase = 'lobby' | 'running' | 'report';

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

  const confirmDialogRef = useRef<HTMLDivElement | null>(null);
  useFocusTrap(confirmSubmitOpen, confirmDialogRef, () => setConfirmSubmitOpen(false));

  const questionMap = useMemo(() => new Map(questions.map((q) => [q.id, q])), [questions]);

  const latestStateRef = useRef({
    examQuestions,
    answers,
    flagged,
    timeSpentMap,
    remainingSec,
    examSource,
  });

  useEffect(() => {
    latestStateRef.current = {
      examQuestions,
      answers,
      flagged,
      timeSpentMap,
      remainingSec,
      examSource,
    };
  }, [examQuestions, answers, flagged, timeSpentMap, remainingSec, examSource]);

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
      let isCorrect: boolean;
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

    const srcMeta = MOCK_SOURCE_OPTIONS.find((s) => s.id === src);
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
    setPhase('report');
  };

  if (phase === 'lobby') {
    return (
      <MockLobby
        examSource={examSource}
        examHistory={examHistory}
        onChangeSource={setExamSource}
        onStartExam={startNewExam}
        onOpenHistory={openHistoryReport}
      />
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
                onClick={() =>
                  setFlagged((prev) => ({ ...prev, [currentQ.id]: !prev[currentQ.id] }))
                }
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

          <MockAnswerSheet
            examQuestions={examQuestions}
            answers={answers}
            flagged={flagged}
            currentIndex={currentIndex}
            onJump={setCurrentIndex}
          />
        </div>

        {confirmSubmitOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
            onClick={() => setConfirmSubmitOpen(false)}
          >
            <div
              ref={confirmDialogRef}
              role="dialog"
              aria-modal="true"
              aria-label="确认交卷"
              tabIndex={-1}
              onClick={(e) => e.stopPropagation()}
              className="animate-enter w-full max-w-sm rounded-2xl border border-amber-500/25 bg-[#FCFAF5] p-6 shadow-xl outline-none dark:border-slate-700 dark:bg-slate-900"
            >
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
    return (
      <MockReportView
        key={activeReport.id}
        report={activeReport}
        reportQuestions={reportQuestions}
        onBackToLobby={() => setPhase('lobby')}
        onRestartExam={startNewExam}
      />
    );
  }

  return null;
};
