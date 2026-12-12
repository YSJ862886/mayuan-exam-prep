import React, { useMemo, useState } from 'react';
import { Menu, Shuffle, X } from 'lucide-react';
import type {
  BankFilter,
  BankMeta,
  ChapterMeta,
  Question,
  QuestionRecord,
  SectionMeta,
  SectionNote,
} from '../types';
import { shuffleArray } from '../utils/examGenerator';
import { type DailyStats, isDueForEbbinghaus } from '../utils/storage';
import { DailyMomentumBar } from './DailyMomentumBar';
import { NotesCard } from './NotesCard';
import { PracticeView } from './PracticeView';
import { SidebarTree } from './SidebarTree';

export type PracticeFilterMode = 'all' | 'unanswered' | 'judge' | 'single' | 'multiple' | 'wrong';

interface StudyModuleProps {
  chapters: ChapterMeta[];
  banks: BankMeta[];
  activeBank: BankFilter;
  onChangeBank: (bank: BankFilter) => void;
  dedupeEnabled: boolean;
  onToggleDedupe: () => void;
  rawAllCount: number;
  dedupedAllCount: number;
  questions: Question[];
  allQuestions: Question[];
  notesMap: Record<string, SectionNote>;
  records: Record<string, QuestionRecord>;
  dailyStats: DailyStats;
  masteredPoints: Record<string, boolean>;
  soundEnabled: boolean;
  autoAdvance: boolean;
  onToggleAutoAdvance: () => void;
  sectionCursors: Record<string, string>;
  onUpdateSectionCursor: (sectionId: string, questionId: string) => void;
  onCycleDailyGoal: () => void;
  onToggleMasteredPoint: (pointId: string) => void;
  onCelebrate: () => void;
  selectedSectionId: string;
  onSelectSection: (sectionId: string) => void;
  onRecordAnswer: (
    questionId: string,
    isCorrect: boolean,
    durationSec: number,
    comboAfterAnswer?: number,
  ) => { removedFromWrongBook: boolean; record: QuestionRecord };
  onToggleBookmark: (questionId: string) => void;
}

export const StudyModule: React.FC<StudyModuleProps> = ({
  chapters,
  banks,
  activeBank,
  onChangeBank,
  dedupeEnabled,
  onToggleDedupe,
  rawAllCount,
  dedupedAllCount,
  questions,
  allQuestions,
  notesMap,
  records,
  dailyStats,
  masteredPoints,
  soundEnabled,
  autoAdvance,
  onToggleAutoAdvance,
  sectionCursors,
  onUpdateSectionCursor,
  onCycleDailyGoal,
  onToggleMasteredPoint,
  onCelebrate,
  selectedSectionId,
  onSelectSection,
  onRecordAnswer,
  onToggleBookmark,
}) => {
  const [viewMode, setViewMode] = useState<'notes' | 'practice'>('notes');
  const [filterMode, setFilterMode] = useState<PracticeFilterMode>('all');
  const [shuffleOrder, setShuffleOrder] = useState(false);
  const [mobileTreeOpen, setMobileTreeOpen] = useState(false);
  const [sprintQuestions, setSprintQuestions] = useState<Question[] | null>(null);

  const questionsBySection = useMemo(() => {
    const map = new Map<string, Question[]>();
    for (const q of questions) {
      const list = map.get(q.sectionId);
      if (list) list.push(q);
      else map.set(q.sectionId, [q]);
    }
    return map;
  }, [questions]);

  const orderedSections = useMemo(
    () => chapters.flatMap((ch) => ch.sections.map((sec) => ({ chapter: ch, section: sec }))),
    [chapters],
  );

  const sectionLookup = useMemo(() => {
    const map = new Map<string, { chapter: ChapterMeta; section: SectionMeta; idx: number }>();
    orderedSections.forEach((item, idx) => {
      map.set(item.section.id, { ...item, idx });
    });
    return map;
  }, [orderedSections]);

  const currentInfo = sectionLookup.get(selectedSectionId) ?? { ...orderedSections[0], idx: 0 };

  const nextSectionItem =
    currentInfo.idx + 1 < orderedSections.length ? orderedSections[currentInfo.idx + 1] : null;

  const sectionQuestions = useMemo(
    () => questionsBySection.get(currentInfo.section.id) ?? [],
    [questionsBySection, currentInfo.section.id],
  );

  const counts = useMemo(() => {
    let unanswered = 0;
    let judge = 0;
    let single = 0;
    let multiple = 0;
    let wrong = 0;
    for (const q of sectionQuestions) {
      const rec = records[q.id];
      if (!rec || rec.attempts === 0) unanswered += 1;
      if (q.type === 'judge') judge += 1;
      else if (q.type === 'single') single += 1;
      else multiple += 1;
      if (rec?.inWrongBook) wrong += 1;
    }
    return { unanswered, judge, single, multiple, wrong };
  }, [sectionQuestions, records]);

  const practiceQuestions = useMemo(() => {
    let list = sectionQuestions;
    if (filterMode === 'unanswered') {
      list = sectionQuestions.filter((q) => !records[q.id] || records[q.id].attempts === 0);
    } else if (filterMode === 'judge') {
      list = sectionQuestions.filter((q) => q.type === 'judge');
    } else if (filterMode === 'single') {
      list = sectionQuestions.filter((q) => q.type === 'single');
    } else if (filterMode === 'multiple') {
      list = sectionQuestions.filter((q) => q.type === 'multiple');
    } else if (filterMode === 'wrong') {
      list = sectionQuestions.filter((q) => records[q.id]?.inWrongBook);
    }
    return shuffleOrder ? shuffleArray(list) : list;
  }, [sectionQuestions, filterMode, shuffleOrder, records]);

  // Resume cursor: only in ordered 'all' mode
  const initialQuestionId = useMemo(() => {
    if (filterMode !== 'all' || shuffleOrder || practiceQuestions.length === 0) return undefined;
    const savedId = sectionCursors[currentInfo.section.id];
    if (savedId) {
      const match = practiceQuestions.find((q) => q.id === savedId);
      if (match && (!records[match.id] || records[match.id].attempts === 0)) {
        return match.id;
      }
    }
    const firstUnattempted = practiceQuestions.find(
      (q) => !records[q.id] || records[q.id].attempts === 0,
    );
    return firstUnattempted?.id;
  }, [
    filterMode,
    shuffleOrder,
    practiceQuestions,
    sectionCursors,
    currentInfo.section.id,
    records,
  ]);

  const handleSelectSection = (secId: string) => {
    onSelectSection(secId);
    setSprintQuestions(null);
    setViewMode('notes');
    setFilterMode('all');
    setMobileTreeOpen(false);
  };

  const handleQuickSprint = () => {
    const now = Date.now();
    const picked: Question[] = [];
    const seen = new Set<string>();

    const addFrom = (pool: Question[]) => {
      for (const q of pool) {
        if (picked.length >= 10) break;
        if (seen.has(q.id)) continue;
        seen.add(q.id);
        picked.push(q);
      }
    };

    addFrom(shuffleArray(allQuestions.filter((q) => isDueForEbbinghaus(records[q.id], now))));
    addFrom(shuffleArray(allQuestions.filter((q) => records[q.id]?.inWrongBook)));
    addFrom(
      shuffleArray(
        allQuestions.filter(
          (q) => q.bankId === '1jikao' && (!records[q.id] || records[q.id].attempts === 0),
        ),
      ),
    );
    addFrom(
      shuffleArray(allQuestions.filter((q) => !records[q.id] || records[q.id].attempts === 0)),
    );
    addFrom(shuffleArray(allQuestions));

    setSprintQuestions(picked);
  };

  const filterChips: { id: PracticeFilterMode; label: string; count: number }[] = [
    { id: 'all', label: '全部', count: sectionQuestions.length },
    ...(counts.unanswered > 0 && counts.unanswered < sectionQuestions.length
      ? [{ id: 'unanswered' as const, label: '未做', count: counts.unanswered }]
      : []),
    ...(counts.multiple > 0
      ? [{ id: 'multiple' as const, label: '多选', count: counts.multiple }]
      : []),
    ...(counts.judge > 0 ? [{ id: 'judge' as const, label: '判断', count: counts.judge }] : []),
    ...(counts.wrong > 0 ? [{ id: 'wrong' as const, label: '错题', count: counts.wrong }] : []),
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-4 px-4 py-5 sm:px-6">
      <DailyMomentumBar
        stats={dailyStats}
        onCycleGoal={onCycleDailyGoal}
        onQuickSprint={handleQuickSprint}
      />

      {sprintQuestions ? (
        <div className="mx-auto max-w-3xl">
          <PracticeView
            title="3 分钟智能快刷（精选 10 题）"
            questions={sprintQuestions}
            records={records}
            notesMap={notesMap}
            source="practice"
            soundEnabled={soundEnabled}
            autoAdvance={autoAdvance}
            onToggleAutoAdvance={onToggleAutoAdvance}
            onCelebrate={onCelebrate}
            onRecordAnswer={onRecordAnswer}
            onToggleBookmark={onToggleBookmark}
            exitLabel="返回章节学习"
            onExit={() => setSprintQuestions(null)}
          />
        </div>
      ) : (
        <>
          {/* Mobile Drawer Button */}
          <div className="flex items-center justify-between lg:hidden">
            <button
              type="button"
              onClick={() => setMobileTreeOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <Menu className="h-4 w-4" />
              <span>目录</span>
            </button>
            <span className="truncate pl-3 text-xs text-slate-500 dark:text-slate-400">
              {currentInfo.chapter.title} · {currentInfo.section.title}
            </span>
          </div>

          {/* Mobile Drawer */}
          {mobileTreeOpen && (
            <div className="fixed inset-0 z-50 flex lg:hidden">
              <div
                className="fixed inset-0 bg-black/40 backdrop-blur-xs"
                onClick={() => setMobileTreeOpen(false)}
              />
              <div className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col bg-[#F4EEE2] p-3 dark:bg-[#12100E]">
                <div className="mb-2 flex items-center justify-between">
                  <span className="font-serif-cn text-sm font-bold">选择章节</span>
                  <button
                    type="button"
                    onClick={() => setMobileTreeOpen(false)}
                    className="rounded-lg p-1 text-slate-500 hover:bg-slate-200 dark:text-slate-400"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <div className="min-h-0 flex-1">
                  <SidebarTree
                    chapters={chapters}
                    banks={banks}
                    activeBank={activeBank}
                    onChangeBank={onChangeBank}
                    dedupeEnabled={dedupeEnabled}
                    onToggleDedupe={onToggleDedupe}
                    rawAllCount={rawAllCount}
                    dedupedAllCount={dedupedAllCount}
                    questionsBySection={questionsBySection}
                    records={records}
                    selectedSectionId={currentInfo.section.id}
                    onSelectSection={handleSelectSection}
                  />
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-[260px_minmax(0,1fr)]">
            {/* Desktop Sidebar */}
            <div className="hidden lg:sticky lg:top-20 lg:block lg:h-[calc(100vh-6.5rem)]">
              <SidebarTree
                chapters={chapters}
                banks={banks}
                activeBank={activeBank}
                onChangeBank={onChangeBank}
                dedupeEnabled={dedupeEnabled}
                onToggleDedupe={onToggleDedupe}
                rawAllCount={rawAllCount}
                dedupedAllCount={dedupedAllCount}
                questionsBySection={questionsBySection}
                records={records}
                selectedSectionId={currentInfo.section.id}
                onSelectSection={handleSelectSection}
              />
            </div>

            {/* Main Focus Area: 1 Mode at a Time */}
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex rounded-xl border border-amber-500/20 bg-slate-200/60 p-1 dark:bg-slate-800/80">
                  <button
                    type="button"
                    onClick={() => setViewMode('notes')}
                    className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all duration-200 ${
                      viewMode === 'notes'
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-slate-100'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
                    }`}
                  >
                    背诵要点
                  </button>
                  <button
                    type="button"
                    disabled={sectionQuestions.length === 0}
                    onClick={() => setViewMode('practice')}
                    className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all duration-200 disabled:opacity-40 ${
                      viewMode === 'practice'
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-slate-100'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
                    }`}
                  >
                    刷题练习 ({sectionQuestions.length})
                  </button>
                </div>

                {viewMode === 'practice' && sectionQuestions.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {filterChips.map((chip) => (
                      <button
                        key={chip.id}
                        type="button"
                        onClick={() => setFilterMode(chip.id)}
                        className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                          filterMode === chip.id
                            ? 'bg-amber-600 text-white dark:bg-amber-500 dark:text-slate-950'
                            : 'bg-white text-slate-600 hover:bg-slate-100 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        {chip.label} {chip.count}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setShuffleOrder((v) => !v)}
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                        shuffleOrder
                          ? 'bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-200'
                          : 'bg-white text-slate-600 hover:bg-slate-100 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      <Shuffle className="h-3 w-3" />
                      <span>随机</span>
                    </button>
                  </div>
                )}
              </div>

              {viewMode === 'notes' || sectionQuestions.length === 0 ? (
                <NotesCard
                  key={currentInfo.section.id}
                  chapterTitle={currentInfo.chapter.title}
                  section={currentInfo.section}
                  note={notesMap[currentInfo.section.id]}
                  totalQuestions={sectionQuestions.length}
                  masteredPoints={masteredPoints}
                  soundEnabled={soundEnabled}
                  onToggleMasteredPoint={onToggleMasteredPoint}
                  onStartPractice={() => {
                    setFilterMode('all');
                    setViewMode('practice');
                  }}
                />
              ) : (
                <PracticeView
                  title={`${currentInfo.chapter.title} · ${currentInfo.section.title}`}
                  questions={practiceQuestions}
                  records={records}
                  notesMap={notesMap}
                  source="practice"
                  wrongBookMode={filterMode === 'wrong'}
                  soundEnabled={soundEnabled}
                  autoAdvance={autoAdvance}
                  onToggleAutoAdvance={onToggleAutoAdvance}
                  initialQuestionId={initialQuestionId}
                  onIndexChange={(qid) => onUpdateSectionCursor(currentInfo.section.id, qid)}
                  onCelebrate={onCelebrate}
                  onNextSection={
                    nextSectionItem
                      ? () => handleSelectSection(nextSectionItem.section.id)
                      : undefined
                  }
                  nextSectionLabel={
                    nextSectionItem ? `下一节：${nextSectionItem.section.title}` : undefined
                  }
                  onRecordAnswer={onRecordAnswer}
                  onToggleBookmark={onToggleBookmark}
                  exitLabel="回看笔记"
                  onExit={() => setViewMode('notes')}
                />
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
