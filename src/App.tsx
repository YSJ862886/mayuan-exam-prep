import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import bundledQuestionsRaw from './data/questions.json';
import type {
  ActiveTab,
  BackupPayload,
  BankFilter,
  MockExamRecord,
  QuestionBank,
  QuestionRecord,
  SectionNote,
  ThemeMode,
} from './types';
import { fetchExternalNotes, getBundledNotes } from './utils/notesLoader';
import { playMilestoneSound, playSoftClick } from './utils/sound';
import {
  type DailyStats,
  applyAnswerRecord,
  isDueForEbbinghaus,
  loadActiveBank,
  loadCustomNotes,
  loadDailyStats,
  loadExamDate,
  loadExamHistory,
  loadLastSection,
  loadMasteredPoints,
  loadRecords,
  loadSoundEnabled,
  loadTheme,
  recordDailyActivity,
  saveActiveBank,
  saveCustomNotes,
  saveDailyStats,
  saveExamDate,
  saveExamHistory,
  saveLastSection,
  saveMasteredPoints,
  saveRecords,
  saveSoundEnabled,
  saveTheme,
  toggleBookmarkRecord,
} from './utils/storage';
import { BackupModal } from './components/BackupModal';
import { ConfettiBurst } from './components/ConfettiBurst';
import { Header } from './components/Header';
import { MockExamModule } from './components/MockExamModule';
import { ReviewModule } from './components/ReviewModule';
import { SplashScreen } from './components/SplashScreen';
import { StudyModule } from './components/StudyModule';

const questionBank = bundledQuestionsRaw as QuestionBank;
const GOAL_CYCLE = [20, 30, 50, 80] as const;

function shouldShowSplashOnBoot(): boolean {
  try {
    return sessionStorage.getItem('mayuan_splash_seen') !== '1';
  } catch {
    return false;
  }
}

export default function App() {
  const [showSplash, setShowSplash] = useState<boolean>(() => shouldShowSplashOnBoot());
  const [activeTab, setActiveTab] = useState<ActiveTab>('study');
  const [activeBank, setActiveBank] = useState<BankFilter>(() => loadActiveBank('all'));
  const [theme, setTheme] = useState<ThemeMode>(() => loadTheme());
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => loadSoundEnabled());
  const [examDate, setExamDate] = useState<string>(() => loadExamDate());
  const [selectedSectionId, setSelectedSectionId] = useState<string>(() =>
    loadLastSection(questionBank.chapters[0]?.sections[0]?.id ?? 'ch0-s1'),
  );

  const [records, setRecords] = useState<Record<string, QuestionRecord>>(() => loadRecords());
  const recordsRef = useRef(records);
  recordsRef.current = records;

  const [dailyStats, setDailyStats] = useState<DailyStats>(() => loadDailyStats());
  const dailyStatsRef = useRef(dailyStats);
  dailyStatsRef.current = dailyStats;

  const [masteredPoints, setMasteredPoints] = useState<Record<string, boolean>>(() =>
    loadMasteredPoints(),
  );

  const [examHistory, setExamHistory] = useState<MockExamRecord[]>(() => loadExamHistory());
  const [baseNotes, setBaseNotes] = useState<Record<string, SectionNote>>(() => getBundledNotes());
  const [customNotes, setCustomNotes] = useState<Record<string, SectionNote>>(() => loadCustomNotes());

  const [backupModalOpen, setBackupModalOpen] = useState(false);
  const [confettiTrigger, setConfettiTrigger] = useState(0);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    saveTheme(theme);
  }, [theme]);

  useEffect(() => {
    fetchExternalNotes().then((ext) => {
      if (ext) setBaseNotes(ext);
    });
  }, []);

  const daysLeft = useMemo(() => {
    const [y, m, d] = examDate.split('-').map(Number);
    if (!y || !m || !d) return null;
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const target = new Date(y, m - 1, d).getTime();
    return Math.ceil((target - today) / (1000 * 60 * 60 * 24));
  }, [examDate]);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((cur) => (cur === msg ? null : cur));
    }, 3200);
  }, []);

  const triggerCelebrate = useCallback(() => {
    setConfettiTrigger((n) => n + 1);
  }, []);

  const mergedNotes = useMemo(
    () => ({ ...baseNotes, ...customNotes }),
    [baseNotes, customNotes],
  );

  const studyQuestions = useMemo(() => {
    if (activeBank === 'all') return questionBank.questions;
    return questionBank.questions.filter((q) => q.bankId === activeBank);
  }, [activeBank]);

  const handleChangeBank = useCallback((bank: BankFilter) => {
    setActiveBank(bank);
    saveActiveBank(bank);
  }, []);

  const handleSelectSection = useCallback((sectionId: string) => {
    setSelectedSectionId(sectionId);
    saveLastSection(sectionId);
  }, []);

  const handleToggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      saveSoundEnabled(next);
      if (next) playSoftClick(true);
      return next;
    });
  }, []);

  const handleCycleDailyGoal = useCallback(() => {
    playSoftClick(soundEnabled);
    setDailyStats((prev) => {
      const idx = GOAL_CYCLE.indexOf(prev.dailyGoal as (typeof GOAL_CYCLE)[number]);
      const nextGoal = GOAL_CYCLE[(idx + 1) % GOAL_CYCLE.length];
      const next = { ...prev, dailyGoal: nextGoal };
      dailyStatsRef.current = next;
      saveDailyStats(next);
      notify(`已将今日小目标调整为 ${nextGoal} 题`);
      return next;
    });
  }, [soundEnabled, notify]);

  const handleToggleMasteredPoint = useCallback((pointId: string) => {
    setMasteredPoints((prev) => {
      const next = { ...prev, [pointId]: !prev[pointId] };
      saveMasteredPoints(next);
      return next;
    });
  }, []);

  const handleRecordAnswer = useCallback(
    (questionId: string, isCorrect: boolean, durationSec: number, comboAfterAnswer = 0) => {
      const outcome = applyAnswerRecord(recordsRef.current, questionId, isCorrect, durationSec);
      recordsRef.current = outcome.nextRecords;
      setRecords(outcome.nextRecords);
      saveRecords(outcome.nextRecords);

      const daily = recordDailyActivity(dailyStatsRef.current, isCorrect, comboAfterAnswer);
      dailyStatsRef.current = daily.nextStats;
      setDailyStats(daily.nextStats);
      saveDailyStats(daily.nextStats);

      if (daily.justReachedDailyGoal) {
        triggerCelebrate();
        playMilestoneSound(soundEnabled);
        notify(`🎉 今日目标达成！已连续学习 ${daily.nextStats.streakDays} 天`);
      }

      return {
        removedFromWrongBook: outcome.removedFromWrongBook,
        record: outcome.record,
      };
    },
    [soundEnabled, triggerCelebrate, notify],
  );

  const handleToggleBookmark = useCallback((questionId: string) => {
    setRecords((prev) => {
      const next = toggleBookmarkRecord(prev, questionId);
      recordsRef.current = next;
      saveRecords(next);
      return next;
    });
  }, []);

  const handleRemoveFromWrongBook = useCallback((questionId: string) => {
    setRecords((prev) => {
      const cur = prev[questionId];
      if (!cur) return prev;
      const next = {
        ...prev,
        [questionId]: { ...cur, inWrongBook: false },
      };
      recordsRef.current = next;
      saveRecords(next);
      return next;
    });
  }, []);

  const handleFinishExam = useCallback((examRecord: MockExamRecord) => {
    setExamHistory((prev) => {
      const next = [examRecord, ...prev].slice(0, 30);
      saveExamHistory(next);
      return next;
    });

    let next = recordsRef.current;
    let dStats = dailyStatsRef.current;
    for (const item of examRecord.items) {
      const outcome = applyAnswerRecord(
        next,
        item.questionId,
        item.isCorrect,
        item.timeSpentSec,
      );
      next = outcome.nextRecords;
      dStats = recordDailyActivity(dStats, item.isCorrect, 0).nextStats;
    }
    recordsRef.current = next;
    setRecords(next);
    saveRecords(next);

    dailyStatsRef.current = dStats;
    setDailyStats(dStats);
    saveDailyStats(dStats);
  }, []);

  const handleRestoreBackup = useCallback((payload: BackupPayload) => {
    recordsRef.current = payload.records;
    setRecords(payload.records);
    saveRecords(payload.records);
    setExamHistory(payload.examHistory);
    saveExamHistory(payload.examHistory);
    setCustomNotes(payload.customNotes);
    saveCustomNotes(payload.customNotes);
    setExamDate(payload.examDate);
    saveExamDate(payload.examDate);
  }, []);

  const handleSaveCustomSectionNote = useCallback((sectionId: string, note: SectionNote) => {
    setCustomNotes((prev) => {
      const next = { ...prev, [sectionId]: note };
      saveCustomNotes(next);
      return next;
    });
  }, []);

  const handleImportNotesJson = useCallback((sections: Record<string, SectionNote>) => {
    setCustomNotes((prev) => {
      const next = { ...prev, ...sections };
      saveCustomNotes(next);
      return next;
    });
  }, []);

  const handleResetCustomNotes = useCallback(() => {
    setCustomNotes({});
    saveCustomNotes({});
  }, []);

  const handleResetAllProgress = useCallback(() => {
    recordsRef.current = {};
    setRecords({});
    saveRecords({});
    setExamHistory([]);
    saveExamHistory([]);
  }, []);

  const { wrongBookCount, dueReviewCount } = useMemo(() => {
    const now = Date.now();
    let wrong = 0;
    let due = 0;
    for (const q of questionBank.questions) {
      const r = records[q.id];
      if (!r) continue;
      if (r.inWrongBook) wrong += 1;
      if (isDueForEbbinghaus(r, now)) due += 1;
    }
    return { wrongBookCount: wrong, dueReviewCount: due };
  }, [records]);

  return (
    <div className="relative min-h-screen text-slate-900 transition-colors dark:text-slate-100">
      {/* Ambient Ink Background Layer */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div
          className="ink-drift absolute -top-32 -left-24 h-[460px] w-[460px] rounded-full opacity-[0.07] dark:opacity-[0.09]"
          style={{
            background: 'radial-gradient(circle, #B8862B 0%, transparent 70%)',
          }}
        />
        <div
          className="ink-drift absolute -right-28 bottom-10 h-[520px] w-[520px] rounded-full opacity-[0.05] dark:opacity-[0.07]"
          style={{
            background: 'radial-gradient(circle, #B83A2E 0%, transparent 70%)',
            animationDelay: '-16s',
          }}
        />
      </div>

      {showSplash && (
        <SplashScreen
          daysLeft={daysLeft}
          streakDays={dailyStats.streakDays}
          onFinish={() => setShowSplash(false)}
        />
      )}

      <div className={`transition-opacity duration-500 ${showSplash ? 'opacity-95' : 'opacity-100'}`}>
        <Header
          activeTab={activeTab}
          onTabChange={setActiveTab}
          theme={theme}
          onToggleTheme={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
          soundEnabled={soundEnabled}
          onToggleSound={handleToggleSound}
          examDate={examDate}
          onChangeExamDate={(d) => {
            setExamDate(d);
            saveExamDate(d);
          }}
          wrongBookCount={wrongBookCount}
          dueReviewCount={dueReviewCount}
          onOpenBackupModal={() => setBackupModalOpen(true)}
        />

        <main className="pb-12">
          <div key={activeTab} className="animate-page-in">
            {activeTab === 'study' && (
              <StudyModule
                chapters={questionBank.chapters}
                banks={questionBank.banks}
                activeBank={activeBank}
                onChangeBank={handleChangeBank}
                questions={studyQuestions}
                allQuestions={questionBank.questions}
                notesMap={mergedNotes}
                records={records}
                dailyStats={dailyStats}
                masteredPoints={masteredPoints}
                soundEnabled={soundEnabled}
                onCycleDailyGoal={handleCycleDailyGoal}
                onToggleMasteredPoint={handleToggleMasteredPoint}
                onCelebrate={triggerCelebrate}
                selectedSectionId={selectedSectionId}
                onSelectSection={handleSelectSection}
                onRecordAnswer={handleRecordAnswer}
                onToggleBookmark={handleToggleBookmark}
              />
            )}

            {activeTab === 'mock' && (
              <MockExamModule
                chapters={questionBank.chapters}
                questions={questionBank.questions}
                examHistory={examHistory}
                soundEnabled={soundEnabled}
                onCelebrate={triggerCelebrate}
                onFinishExam={handleFinishExam}
              />
            )}

            {activeTab === 'review' && (
              <ReviewModule
                banks={questionBank.banks}
                chapters={questionBank.chapters}
                questions={questionBank.questions}
                records={records}
                soundEnabled={soundEnabled}
                onCelebrate={triggerCelebrate}
                onRecordAnswer={handleRecordAnswer}
                onToggleBookmark={handleToggleBookmark}
                onRemoveFromWrongBook={handleRemoveFromWrongBook}
              />
            )}
          </div>
        </main>
      </div>

      <BackupModal
        open={backupModalOpen}
        initialSectionId={null}
        chapters={questionBank.chapters}
        notesMap={mergedNotes}
        customNotesMap={customNotes}
        records={records}
        examHistory={examHistory}
        examDate={examDate}
        onClose={() => setBackupModalOpen(false)}
        onRestoreBackup={handleRestoreBackup}
        onSaveCustomSectionNote={handleSaveCustomSectionNote}
        onImportNotesJson={handleImportNotesJson}
        onResetCustomNotes={handleResetCustomNotes}
        onResetAllProgress={handleResetAllProgress}
        onNotify={notify}
      />

      <ConfettiBurst trigger={confettiTrigger} />

      {toast && (
        <div className="animate-enter fixed right-5 bottom-5 z-50 rounded-xl border border-amber-500/30 bg-slate-900 px-4 py-2.5 text-xs font-medium text-slate-50 shadow-lg dark:bg-slate-100 dark:text-slate-900">
          {toast}
        </div>
      )}
    </div>
  );
}
