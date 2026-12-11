import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bookmark,
  CheckCircle2,
  Flame,
  Info,
  RotateCcw,
  Timer,
  XCircle,
} from 'lucide-react';
import type { AnswerSource, Question, QuestionRecord } from '../types';
import {
  SINGLE_PACE_LIMIT_SECONDS,
  gradeMultipleChoice,
  isSingleCorrect,
} from '../utils/examGenerator';
import { playCorrectSound, playMilestoneSound, playWrongSound } from '../utils/sound';
import { CircularProgress } from './CircularProgress';

interface PracticeViewProps {
  title: string;
  subtitle?: string;
  questions: Question[];
  records: Record<string, QuestionRecord>;
  source: AnswerSource;
  wrongBookMode?: boolean;
  exitLabel?: string;
  soundEnabled?: boolean;
  onCelebrate?: () => void;
  onNextSection?: () => void;
  nextSectionLabel?: string;
  onRecordAnswer: (
    questionId: string,
    isCorrect: boolean,
    durationSec: number,
    comboAfterAnswer?: number,
  ) => { removedFromWrongBook: boolean; record: QuestionRecord };
  onToggleBookmark: (questionId: string) => void;
  onExit?: () => void;
}

interface GradedState {
  selected: string[];
  isCorrect: boolean;
  durationSec: number;
  removedFromWrongBook?: boolean;
}

export const PracticeView: React.FC<PracticeViewProps> = ({
  title,
  questions,
  records,
  wrongBookMode = false,
  exitLabel = '返回',
  soundEnabled = true,
  onCelebrate,
  onNextSection,
  nextSectionLabel,
  onRecordAnswer,
  onToggleBookmark,
  onExit,
}) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [draftMulti, setDraftMulti] = useState<string[]>([]);
  const [gradedMap, setGradedMap] = useState<Record<string, GradedState>>({});
  const [elapsedSec, setElapsedSec] = useState(0);
  const [showNavGrid, setShowNavGrid] = useState(false);
  const [finished, setFinished] = useState(false);
  const [combo, setCombo] = useState(0);
  const [floatBadge, setFloatBadge] = useState<{ id: number; text: string } | null>(null);

  const currentQuestion = questions[currentIndex];
  const currentGraded = currentQuestion ? gradedMap[currentQuestion.id] : undefined;

  const batchSignature = useMemo(() => questions.map((q) => q.id).join(','), [questions]);
  useEffect(() => {
    setCurrentIndex(0);
    setDraftMulti([]);
    setGradedMap({});
    setElapsedSec(0);
    setFinished(false);
    setCombo(0);
    setFloatBadge(null);
  }, [batchSignature]);

  useEffect(() => {
    if (!currentQuestion || currentGraded || finished) return;
    setElapsedSec(0);
    const id = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [currentQuestion?.id, currentGraded, finished]);

  useEffect(() => {
    if (!currentQuestion) return;
    const g = gradedMap[currentQuestion.id];
    setDraftMulti(g ? g.selected : []);
  }, [currentIndex, currentQuestion, gradedMap]);

  const handleGradeFeedback = useCallback(
    (isCorrect: boolean, removedFromWrongBook: boolean) => {
      if (isCorrect) {
        const nextCombo = combo + 1;
        setCombo(nextCombo);
        setFloatBadge({
          id: Date.now(),
          text: nextCombo >= 3 ? `🔥 连击 ×${nextCombo}` : '+1 答对',
        });
        if (removedFromWrongBook || nextCombo === 5 || nextCombo === 10 || nextCombo === 20) {
          playMilestoneSound(soundEnabled);
          onCelebrate?.();
        } else {
          playCorrectSound(nextCombo, soundEnabled);
        }
        return nextCombo;
      }
      setCombo(0);
      setFloatBadge(null);
      playWrongSound(soundEnabled);
      return 0;
    },
    [combo, soundEnabled, onCelebrate],
  );

  const submitInstant = useCallback(
    (optionKey: string) => {
      if (!currentQuestion || currentQuestion.type === 'multiple' || currentGraded) return;
      const correct = isSingleCorrect(optionKey, currentQuestion.answer);
      const nextCombo = correct ? combo + 1 : 0;
      const outcome = onRecordAnswer(currentQuestion.id, correct, elapsedSec, nextCombo);
      handleGradeFeedback(correct, outcome.removedFromWrongBook);
      setGradedMap((prev) => ({
        ...prev,
        [currentQuestion.id]: {
          selected: [optionKey],
          isCorrect: correct,
          durationSec: elapsedSec,
          removedFromWrongBook: outcome.removedFromWrongBook,
        },
      }));
    },
    [currentQuestion, currentGraded, combo, elapsedSec, onRecordAnswer, handleGradeFeedback],
  );

  const toggleMultiOption = useCallback(
    (optionKey: string) => {
      if (!currentQuestion || currentQuestion.type !== 'multiple' || currentGraded) return;
      setDraftMulti((prev) =>
        prev.includes(optionKey) ? prev.filter((k) => k !== optionKey) : [...prev, optionKey].sort(),
      );
    },
    [currentQuestion, currentGraded],
  );

  const submitMulti = useCallback(() => {
    if (!currentQuestion || currentQuestion.type !== 'multiple' || currentGraded) return;
    if (draftMulti.length === 0) return;
    const result = gradeMultipleChoice(draftMulti, currentQuestion.answer);
    const nextCombo = result.isCorrect ? combo + 1 : 0;
    const outcome = onRecordAnswer(currentQuestion.id, result.isCorrect, elapsedSec, nextCombo);
    handleGradeFeedback(result.isCorrect, outcome.removedFromWrongBook);
    setGradedMap((prev) => ({
      ...prev,
      [currentQuestion.id]: {
        selected: [...draftMulti].sort(),
        isCorrect: result.isCorrect,
        durationSec: elapsedSec,
        removedFromWrongBook: outcome.removedFromWrongBook,
      },
    }));
  }, [
    currentQuestion,
    currentGraded,
    draftMulti,
    combo,
    elapsedSec,
    onRecordAnswer,
    handleGradeFeedback,
  ]);

  const goNext = useCallback(() => {
    if (currentIndex < questions.length - 1) {
      setCurrentIndex((i) => i + 1);
    } else {
      const values = Object.values(gradedMap);
      const done = values.length;
      const ok = values.filter((g) => g.isCorrect).length;
      if (done > 0 && ok / done >= 0.8) {
        playMilestoneSound(soundEnabled);
        onCelebrate?.();
      }
      setFinished(true);
    }
  }, [currentIndex, questions.length, gradedMap, soundEnabled, onCelebrate]);

  const goPrev = useCallback(() => {
    if (currentIndex > 0) {
      setCurrentIndex((i) => i - 1);
    }
  }, [currentIndex]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (finished || !currentQuestion) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (['1', '2', '3', '4', '5'].includes(e.key)) {
        const idx = Number(e.key) - 1;
        const opt = currentQuestion.options[idx];
        if (!opt || currentGraded) return;
        e.preventDefault();
        if (currentQuestion.type === 'multiple') {
          toggleMultiOption(opt.key);
        } else {
          submitInstant(opt.key);
        }
        return;
      }

      if (e.key === 'Enter') {
        e.preventDefault();
        if (currentQuestion.type === 'multiple' && !currentGraded) {
          if (draftMulti.length > 0) submitMulti();
        } else if (currentGraded) {
          goNext();
        }
        return;
      }

      if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (currentIndex < questions.length - 1) goNext();
        return;
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goPrev();
        return;
      }
      if (e.key.toLowerCase() === 's') {
        e.preventDefault();
        onToggleBookmark(currentQuestion.id);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    finished,
    currentQuestion,
    currentGraded,
    draftMulti.length,
    currentIndex,
    questions.length,
    submitInstant,
    toggleMultiOption,
    submitMulti,
    goNext,
    goPrev,
    onToggleBookmark,
  ]);

  if (questions.length === 0) {
    return (
      <div className="card-elevated animate-enter rounded-2xl border bg-[#FCFAF5] p-8 text-center dark:bg-slate-900">
        <p className="text-sm text-slate-500 dark:text-slate-400">当前筛选下没有题目。</p>
        {onExit && (
          <button
            type="button"
            onClick={onExit}
            className="mt-4 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white dark:bg-slate-100 dark:text-slate-900"
          >
            {exitLabel}
          </button>
        )}
      </div>
    );
  }

  const gradedValues = Object.values(gradedMap);
  const doneCount = gradedValues.length;
  const correctCount = gradedValues.filter((g) => g.isCorrect).length;
  const graduatedCount = gradedValues.filter((g) => g.removedFromWrongBook).length;

  if (finished) {
    const accuracy = doneCount > 0 ? Math.round((correctCount / doneCount) * 100) : 0;
    const avgSec =
      doneCount > 0
        ? (gradedValues.reduce((s, g) => s + g.durationSec, 0) / doneCount).toFixed(1)
        : '0.0';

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
            <div className="text-xs text-slate-500">
              {wrongBookMode ? '已移出错题' : '最高连击'}
            </div>
            <div className="font-serif-cn mt-1 text-lg font-bold text-amber-600 dark:text-amber-400">
              {wrongBookMode ? graduatedCount : `${combo} 连击`}
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap justify-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setFinished(false);
              setGradedMap({});
              setDraftMulti([]);
              setCombo(0);
              setCurrentIndex(0);
            }}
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
  }

  const qRec = records[currentQuestion.id];
  const isBookmarked = qRec?.bookmarked ?? false;
  const multiResult =
    currentGraded && currentQuestion.type === 'multiple'
      ? gradeMultipleChoice(currentGraded.selected, currentQuestion.answer)
      : null;

  const isJudge = currentQuestion.type === 'judge';
  const isSingle = currentQuestion.type === 'single';
  const isInstant = isSingle || isJudge;

  const paceColor =
    elapsedSec > SINGLE_PACE_LIMIT_SECONDS
      ? 'bg-rose-100 text-rose-700 animate-pulse dark:bg-rose-500/20 dark:text-rose-300'
      : elapsedSec >= 18
        ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
        : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300';

  const formatSelectedDisplay = (keys: string[]) => {
    if (isJudge) return keys[0] === 'T' ? '对' : keys[0] === 'F' ? '错' : keys.join('');
    return keys.join('');
  };

  return (
    <div className="card-elevated animate-enter relative rounded-2xl border bg-[#FCFAF5] dark:bg-slate-900">
      {/* Compact Top Bar */}
      <div className="flex items-center justify-between px-5 py-3">
        <div className="flex items-center gap-2">
          {onExit && (
            <button
              type="button"
              onClick={onExit}
              className="rounded-lg px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              ← {exitLabel}
            </button>
          )}
          {combo >= 2 && (
            <span
              key={combo}
              className="animate-combo-pop inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-cinnabar-500 to-amber-500 px-2.5 py-0.5 text-[11px] font-bold text-white shadow-xs"
            >
              <Flame className="h-3 w-3 fill-current" />
              {combo} 连击
            </span>
          )}
        </div>

        <div className="relative flex items-center gap-2">
          {floatBadge && (
            <span
              key={floatBadge.id}
              className="animate-float-up pointer-events-none absolute -top-5 right-12 text-xs font-bold whitespace-nowrap text-emerald-600 dark:text-emerald-400"
            >
              {floatBadge.text}
            </span>
          )}

          <span
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold tabular-nums ${
              currentGraded
                ? 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                : isInstant
                  ? paceColor
                  : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            <Timer className="h-3.5 w-3.5" />
            {currentGraded ? `${currentGraded.durationSec}s` : `${elapsedSec}s`}
            {isInstant && !currentGraded && `/${SINGLE_PACE_LIMIT_SECONDS}s`}
          </span>

          <button
            type="button"
            onClick={() => onToggleBookmark(currentQuestion.id)}
            title="收藏本题 (S)"
            className={`rounded-lg p-1.5 transition ${
              isBookmarked
                ? 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300'
                : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800'
            }`}
          >
            <Bookmark className={`h-4 w-4 ${isBookmarked ? 'fill-current' : ''}`} />
          </button>

          <button
            type="button"
            onClick={() => setShowNavGrid((v) => !v)}
            className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold tabular-nums text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200"
          >
            {currentIndex + 1} / {questions.length}
          </button>
        </div>
      </div>

      <div className="hairline-gold" />

      {/* Optional Grid */}
      {showNavGrid && (
        <div className="border-b border-slate-200/70 bg-slate-50/70 px-5 py-3 dark:border-slate-800 dark:bg-slate-800/40">
          <div className="flex max-h-40 flex-wrap gap-1.5 overflow-y-auto">
            {questions.map((q, idx) => {
              const g = gradedMap[q.id];
              const isCur = idx === currentIndex;
              let cls =
                'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300';
              if (g) {
                cls = g.isCorrect
                  ? 'border-emerald-400 bg-emerald-50 text-emerald-700 dark:border-emerald-500/40 dark:bg-emerald-500/20 dark:text-emerald-300'
                  : 'border-rose-400 bg-rose-50 text-rose-700 dark:border-rose-500/40 dark:bg-rose-500/20 dark:text-rose-300';
              }
              if (isCur) cls += ' ring-2 ring-amber-500';
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setCurrentIndex(idx)}
                  className={`h-7 min-w-7 rounded-lg border px-1.5 text-xs font-semibold ${cls}`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Question Body */}
      <div key={currentQuestion.id} className="animate-question-in px-5 py-6 sm:px-8">
        <div className="mb-3 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span className="rounded bg-amber-100/90 px-2 py-0.5 font-semibold text-amber-900 dark:bg-amber-500/20 dark:text-amber-200">
            {isJudge
              ? '判断题'
              : isSingle
                ? '单选题'
                : `多选题 (${currentQuestion.options.length}选)`}
          </span>
          <span>
            {currentQuestion.bankName} · {currentQuestion.chapterTitle}
          </span>
          {qRec?.inWrongBook && (
            <span className="rounded bg-rose-100 px-2 py-0.5 font-medium text-rose-700 dark:bg-rose-500/20 dark:text-rose-300">
              错题连对 {qRec.consecutiveCorrect}/2 移出
            </span>
          )}
        </div>

        <h3 className="font-serif-cn text-[17px] leading-8 font-semibold text-slate-900 dark:text-slate-50">
          {currentIndex + 1}. {currentQuestion.stem}
        </h3>

        {/* Options */}
        <div className="mt-5 space-y-2.5">
          {currentQuestion.options.map((opt, optIdx) => {
            const isSelected = currentGraded
              ? currentGraded.selected.includes(opt.key)
              : draftMulti.includes(opt.key);
            const isAnswer = currentQuestion.answer.includes(opt.key);

            let cardCls =
              'border-slate-200/90 bg-white/85 hover:-translate-y-0.5 hover:border-amber-400 hover:bg-amber-50/40 hover:shadow-xs dark:border-slate-700 dark:bg-slate-800/60 dark:hover:border-amber-500/50';
            let keyCls =
              'border border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-200';
            let statusTag: React.ReactNode = null;

            if (!currentGraded && !isInstant && isSelected) {
              cardCls =
                'border-amber-500 bg-amber-50/85 shadow-xs dark:border-amber-500/70 dark:bg-amber-500/15';
              keyCls = 'border-amber-500 bg-amber-500 text-white dark:text-slate-950';
            }

            if (currentGraded) {
              if (isAnswer && isSelected) {
                cardCls =
                  'animate-option-pop border-emerald-400 bg-emerald-50/75 dark:border-emerald-500/50 dark:bg-emerald-500/15';
                keyCls = 'border-emerald-600 bg-emerald-600 text-white';
                statusTag = (
                  <span className="shrink-0 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                    正确
                  </span>
                );
              } else if (isAnswer && !isSelected) {
                cardCls =
                  'border-amber-400 bg-amber-50/75 dark:border-amber-500/50 dark:bg-amber-500/15';
                keyCls = 'border-amber-500 bg-amber-500 text-white dark:text-slate-950';
                statusTag = (
                  <span className="shrink-0 text-xs font-semibold text-amber-800 dark:text-amber-300">
                    {isInstant ? '正确答案' : '漏选'}
                  </span>
                );
              } else if (!isAnswer && isSelected) {
                cardCls =
                  'animate-shake border-rose-400 bg-rose-50/75 dark:border-rose-500/50 dark:bg-rose-500/15';
                keyCls = 'border-rose-600 bg-rose-600 text-white';
                statusTag = (
                  <span className="shrink-0 text-xs font-semibold text-rose-700 dark:text-rose-300">
                    错选
                  </span>
                );
              } else {
                cardCls = 'border-slate-200/60 opacity-60 dark:border-slate-800';
              }
            }

            const badgeLabel = isJudge ? (opt.key === 'T' ? '对' : '错') : opt.key;

            return (
              <button
                key={opt.key}
                type="button"
                disabled={Boolean(currentGraded)}
                onClick={() => (isInstant ? submitInstant(opt.key) : toggleMultiOption(opt.key))}
                className={`group relative flex w-full items-center justify-between gap-3 overflow-hidden rounded-xl border px-4 py-3 text-left transition-all duration-150 ${cardCls}`}
              >
                {!currentGraded && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute top-2 bottom-2 left-0 w-0 rounded-r bg-amber-500 transition-all duration-150 group-hover:w-[3px]"
                  />
                )}
                <div className="flex items-start gap-3">
                  <span
                    className={`font-serif-cn mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-[4px] text-xs font-bold transition-colors ${keyCls}`}
                  >
                    {badgeLabel}
                  </span>
                  <span className="text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                    {opt.text}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {statusTag}
                  {!currentGraded && (
                    <span className="hidden text-[11px] text-slate-400 sm:inline">{optIdx + 1}</span>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* Multi-select submit */}
        {!isInstant && !currentGraded && (
          <div className="mt-4 flex items-center justify-between">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              已选：{draftMulti.length > 0 ? draftMulti.join('、') : '请选择'}
            </span>
            <button
              type="button"
              disabled={draftMulti.length === 0}
              onClick={submitMulti}
              className="rounded-xl bg-amber-600 px-5 py-2 text-xs font-semibold text-white transition hover:bg-amber-700 disabled:opacity-45 dark:bg-amber-500 dark:text-slate-950"
            >
              提交答案 (Enter)
            </button>
          </div>
        )}

        {/* Crisp Feedback */}
        {currentGraded && (
          <div
            className={`animate-enter mt-5 rounded-xl border px-4 py-3 text-xs ${
              currentGraded.isCorrect
                ? 'border-emerald-300 bg-emerald-50/75 text-emerald-900 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-200'
                : 'border-rose-300 bg-rose-50/75 text-rose-900 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-200'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-sm font-bold">
                {currentGraded.isCorrect ? (
                  <>
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                    <span>回答正确</span>
                  </>
                ) : (
                  <>
                    {multiResult?.status === 'missed' ? (
                      <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                    ) : (
                      <XCircle className="h-4 w-4 text-rose-600 dark:text-rose-400" />
                    )}
                    <span>
                      {isInstant
                        ? '回答错误'
                        : multiResult?.status === 'missed'
                          ? `漏选（少选 ${multiResult.missingKeys.join('、')}）`
                          : multiResult?.status === 'missed_and_wrong'
                            ? `错选 ${multiResult.wrongKeys.join('、')} 且漏选 ${multiResult.missingKeys.join('、')}`
                            : `错选（多选 ${multiResult?.wrongKeys.join('、')}）`}
                    </span>
                  </>
                )}
              </div>
              <div className="font-semibold">
                参考答案：<span className="font-mono text-sm">{currentQuestion.answerStr}</span>
                <span className="ml-3 opacity-80">
                  已选：{formatSelectedDisplay(currentGraded.selected)}
                </span>
              </div>
            </div>

            {currentQuestion.explanation && (
              <div className="mt-2 flex items-start gap-1.5 border-t border-current/10 pt-2 opacity-90">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>原题说明：{currentQuestion.explanation}</span>
              </div>
            )}

            {currentQuestion.answerNote && (
              <div className="mt-1.5 flex items-start gap-1.5 opacity-90">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{currentQuestion.answerNote}</span>
              </div>
            )}

            {currentGraded.removedFromWrongBook && (
              <div className="mt-2 font-semibold text-emerald-700 dark:text-emerald-300">
                🎉 连续答对 2 次，本题已自动移出错题本！
              </div>
            )}
          </div>
        )}
      </div>

      {/* Minimal Footer */}
      <div className="flex items-center justify-between border-t border-amber-500/15 px-5 py-3 dark:border-slate-800">
        <span className="hidden text-[11px] text-slate-400 sm:inline">
          1-5 选 · Enter 提交/下一题 · ←/→ 切题
        </span>
        <div className="ml-auto flex items-center gap-2">
          <button
            type="button"
            disabled={currentIndex === 0}
            onClick={goPrev}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:text-slate-200"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>上一题</span>
          </button>
          <button
            type="button"
            onClick={goNext}
            className="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800 dark:bg-amber-500 dark:text-slate-950"
          >
            <span>{currentIndex === questions.length - 1 ? '完成' : '下一题'}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
