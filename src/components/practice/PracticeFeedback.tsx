import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Info,
  XCircle,
} from 'lucide-react';
import type { Question, SectionNote } from '../../types';
import { gradeMultipleChoice } from '../../utils/examGenerator';
import { parseClozeSegments } from '../../utils/notesLoader';
import { findRelevantNotePoints } from '../../utils/questionUtils';

export interface GradedState {
  selected: string[];
  isCorrect: boolean;
  durationSec: number;
  removedFromWrongBook?: boolean;
}

interface PracticeFeedbackProps {
  question: Question;
  graded: GradedState;
  sectionNote: SectionNote | undefined;
}

export const PracticeFeedback: React.FC<PracticeFeedbackProps> = ({
  question,
  graded,
  sectionNote,
}) => {
  const [showNoteDrawer, setShowNoteDrawer] = useState(false);

  const isJudge = question.type === 'judge';
  const isInstant = question.type === 'single' || isJudge;
  const multiResult =
    question.type === 'multiple' ? gradeMultipleChoice(graded.selected, question.answer) : null;

  const optionTextByKey = useMemo(
    () => new Map(question.options.map((o) => [o.key, o.text])),
    [question.options],
  );

  const relevantPoints = useMemo(() => {
    if (!sectionNote) return [];
    return findRelevantNotePoints(question, sectionNote);
  }, [question, sectionNote]);

  const formatSelectedDisplay = (keys: string[]) => {
    if (isJudge) return keys[0] === 'T' ? '对' : keys[0] === 'F' ? '错' : keys.join('');
    return keys.join('');
  };

  return (
    <div
      className={`animate-enter mt-5 rounded-xl border px-4 py-3 text-xs ${
        graded.isCorrect
          ? 'border-emerald-300 bg-emerald-50/75 text-emerald-900 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-200'
          : 'border-rose-300 bg-rose-50/75 text-rose-900 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-200'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-sm font-bold">
          {graded.isCorrect ? (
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
          参考答案：<span className="font-mono text-sm">{question.answerStr}</span>
          <span className="ml-3 opacity-80">已选：{formatSelectedDisplay(graded.selected)}</span>
        </div>
      </div>

      {/* Multiple-choice distractor / missed option text breakdown */}
      {multiResult && !multiResult.isCorrect && (
        <div className="mt-2 space-y-1 border-t border-current/10 pt-2 leading-relaxed">
          {multiResult.missingKeys.length > 0 && (
            <p>
              <strong className="text-amber-800 dark:text-amber-300">漏选应选：</strong>
              {multiResult.missingKeys
                .map((k) => `${k}.${optionTextByKey.get(k) ?? ''}`)
                .join('；')}
            </p>
          )}
          {multiResult.wrongKeys.length > 0 && (
            <p>
              <strong className="text-rose-700 dark:text-rose-300">误选排除：</strong>
              {multiResult.wrongKeys.map((k) => `${k}.${optionTextByKey.get(k) ?? ''}`).join('；')}
            </p>
          )}
        </div>
      )}

      {question.explanation && (
        <div className="mt-2 flex items-start gap-1.5 border-t border-current/10 pt-2 opacity-90">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>原题说明：{question.explanation}</span>
        </div>
      )}

      {question.answerNote && (
        <div className="mt-1.5 flex items-start gap-1.5 opacity-90">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{question.answerNote}</span>
        </div>
      )}

      {graded.removedFromWrongBook && (
        <div className="mt-2 font-semibold text-emerald-700 dark:text-emerald-300">
          🎉 连续答对 2 次，本题已自动移出错题本！
        </div>
      )}

      {/* Knowledge Point Closure Drawer Trigger */}
      {relevantPoints.length > 0 && (
        <div className="mt-2.5 border-t border-current/10 pt-2">
          <button
            type="button"
            onClick={() => setShowNoteDrawer((v) => !v)}
            className="inline-flex items-center gap-1 font-semibold text-amber-800 hover:underline dark:text-amber-300"
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>{showNoteDrawer ? '收起本节对应背诵点' : '查看本节对应背诵点（巩固考点）'}</span>
            {showNoteDrawer ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>

          {showNoteDrawer && (
            <div className="animate-enter mt-2.5 space-y-2 rounded-lg border border-amber-500/20 bg-white/90 p-3 text-slate-800 dark:border-slate-700 dark:bg-slate-900/90 dark:text-slate-200">
              {relevantPoints.slice(0, 2).map((pt) => (
                <div key={pt.id}>
                  <div className="font-serif-cn font-bold text-slate-900 dark:text-slate-100">
                    {pt.heading}
                  </div>
                  <p className="mt-0.5 leading-6">
                    {parseClozeSegments(pt.id, pt.content).map((seg) =>
                      seg.type === 'text' ? (
                        <React.Fragment key={seg.key}>{seg.value}</React.Fragment>
                      ) : (
                        <span
                          key={seg.key}
                          className="mx-0.5 rounded bg-amber-100/90 px-1 font-semibold text-amber-950 dark:bg-amber-500/20 dark:text-amber-200"
                        >
                          {seg.value}
                        </span>
                      ),
                    )}
                  </p>
                </div>
              ))}
              {sectionNote?.mnemonics && sectionNote.mnemonics.length > 0 && (
                <div className="border-l-2 border-cinnabar-500 pl-2.5 text-[11px] text-cinnabar-700 dark:text-cinnabar-300">
                  速记：{sectionNote.mnemonics[0]}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
