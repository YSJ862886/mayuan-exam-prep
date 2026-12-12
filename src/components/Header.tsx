import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Clock,
  Database,
  Moon,
  RotateCcw,
  Search,
  Sun,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { ActiveTab, ThemeMode } from '../types';

interface HeaderProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  examDate: string;
  onChangeExamDate: (date: string) => void;
  wrongBookCount: number;
  dueReviewCount: number;
  onOpenSearchModal: () => void;
  onOpenBackupModal: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  onTabChange,
  theme,
  onToggleTheme,
  soundEnabled,
  onToggleSound,
  examDate,
  onChangeExamDate,
  wrongBookCount,
  dueReviewCount,
  onOpenSearchModal,
  onOpenBackupModal,
}) => {
  const [editingDate, setEditingDate] = useState(false);

  const daysLeft = useMemo(() => {
    const [y, m, d] = examDate.split('-').map(Number);
    if (!y || !m || !d) return null;
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const target = new Date(y, m - 1, d).getTime();
    return Math.ceil((target - today) / (1000 * 60 * 60 * 24));
  }, [examDate]);

  const badgeCount = dueReviewCount > 0 ? dueReviewCount : wrongBookCount;

  const tabs: { id: ActiveTab; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'study', label: '学习刷题', icon: <BookOpen className="h-3.5 w-3.5" /> },
    { id: 'mock', label: '30分模考', icon: <Clock className="h-3.5 w-3.5" /> },
    {
      id: 'review',
      label: '错题本',
      icon: <RotateCcw className="h-3.5 w-3.5" />,
      badge: badgeCount > 0 ? badgeCount : undefined,
    },
  ];

  const activeIdx = Math.max(
    0,
    tabs.findIndex((t) => t.id === activeTab),
  );

  return (
    <header className="sticky top-0 z-30 bg-[#F4EEE2]/80 backdrop-blur-md dark:bg-[#12100E]/80">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-4 sm:px-6">
        {/* Left: Seal Brand + Serif Wordmark + Gold Countdown Pill */}
        <div className="flex items-center gap-2.5">
          <div className="seal h-8 w-8 shrink-0 flex-col text-[11px] leading-[1.05]">
            <span>马</span>
            <span>原</span>
          </div>
          <span className="font-serif-cn text-base font-bold tracking-wider text-slate-900 dark:text-slate-50">
            马原备考通
          </span>

          {editingDate ? (
            <input
              type="date"
              value={examDate}
              autoFocus
              onChange={(e) => {
                if (e.target.value) onChangeExamDate(e.target.value);
              }}
              onBlur={() => setEditingDate(false)}
              className="rounded-md border border-amber-500/40 bg-white px-1.5 py-0.5 text-xs text-slate-800 outline-none dark:bg-slate-800 dark:text-slate-100"
            />
          ) : (
            <button
              type="button"
              onClick={() => setEditingDate(true)}
              title="点击修改机考日期"
              className="hidden rounded-full border border-amber-500/40 bg-amber-50/70 px-2.5 py-0.5 text-[11px] font-medium text-amber-800 transition hover:border-amber-500 hover:bg-amber-100/70 md:inline-block dark:border-amber-400/30 dark:bg-amber-500/10 dark:text-amber-300"
            >
              {daysLeft === null
                ? '设置考期'
                : daysLeft > 0
                  ? `距机考 ${daysLeft} 天`
                  : daysLeft === 0
                    ? '今日机考'
                    : '重设考期'}
            </button>
          )}
        </div>

        {/* Center: Equal-width Tabs with Sliding Indicator */}
        <nav
          aria-label="主导航"
          className="relative flex items-center rounded-xl border border-amber-500/20 bg-slate-200/60 p-1 dark:border-amber-400/15 dark:bg-slate-800/80"
        >
          <div className="relative flex items-center">
            <span
              aria-hidden="true"
              className="tab-indicator pointer-events-none absolute top-0 bottom-0 left-0 w-24 rounded-lg bg-white shadow-xs sm:w-28 dark:bg-slate-700"
              style={{ transform: `translateX(${activeIdx * 100}%)` }}
            />
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onTabChange(tab.id)}
                  className={`relative z-10 flex w-24 items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-semibold transition-colors duration-200 sm:w-28 sm:gap-1.5 sm:text-sm ${
                    active
                      ? 'text-slate-900 dark:text-slate-50'
                      : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                  {tab.badge !== undefined && (
                    <span
                      className={`rounded-full px-1.5 py-0.2 text-[10px] font-bold ${
                        dueReviewCount > 0
                          ? 'bg-rose-500 text-white'
                          : 'bg-amber-500/20 text-amber-800 dark:text-amber-300'
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </nav>

        {/* Right: Search, Backup, Sound, Theme */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onOpenSearchModal}
            aria-label="全局搜题"
            title="全局搜题 (⌘K / Ctrl+K)"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 transition hover:bg-slate-200/60 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <Search className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onOpenBackupModal}
            title="备份与笔记设置"
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-200/60 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <Database className="h-4 w-4" />
            <span className="hidden sm:inline">备份与设置</span>
          </button>

          <button
            type="button"
            onClick={onToggleSound}
            aria-label={soundEnabled ? '关闭答题音效' : '开启答题音效'}
            title={soundEnabled ? '音效已开启（点击静音）' : '音效已静音（点击开启）'}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 transition hover:bg-slate-200/60 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {soundEnabled ? (
              <Volume2 className="h-4 w-4 text-amber-600 dark:text-amber-400" />
            ) : (
              <VolumeX className="h-4 w-4 text-slate-400" />
            )}
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label="切换浅色/深色主题"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 transition hover:bg-slate-200/60 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4 text-amber-400" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>

      {/* Gold Hairline Divider */}
      <div className="hairline-gold" />
    </header>
  );
};
