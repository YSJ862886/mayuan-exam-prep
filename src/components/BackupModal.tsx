import React, { useRef, useState } from 'react';
import { Download, FileUp, RotateCcw, Trash2, X } from 'lucide-react';
import { useFocusTrap } from '../hooks/useFocusTrap';
import type {
  BackupPayload,
  ChapterMeta,
  MockExamRecord,
  QuestionRecord,
  SectionNote,
} from '../types';
import { parseMarkdownToSectionNote } from '../utils/notesLoader';
import { buildBackupPayload, validateAndParseBackup } from '../utils/storage';

interface BackupModalProps {
  open: boolean;
  initialSectionId: string | null;
  chapters: ChapterMeta[];
  notesMap: Record<string, SectionNote>;
  customNotesMap: Record<string, SectionNote>;
  records: Record<string, QuestionRecord>;
  examHistory: MockExamRecord[];
  examDate: string;
  onClose: () => void;
  onRestoreBackup: (payload: BackupPayload) => void;
  onSaveCustomSectionNote: (sectionId: string, note: SectionNote) => void;
  onImportNotesJson: (sections: Record<string, SectionNote>) => void;
  onResetCustomNotes: () => void;
  onResetAllProgress: () => void;
  onNotify: (msg: string) => void;
}

const DEFAULT_NOTE_TEMPLATE = '## 核心考点\n在此输入背诵内容，用 {{关键词}} 标记挖空词。\n';

function sectionNoteToMarkdown(note: SectionNote): string {
  const lines: string[] = [`# ${note.title}`, '', `> 导语：${note.overview}`, ''];
  for (const pt of note.points) {
    lines.push(`## ${pt.heading}`, pt.content, '');
  }
  if (note.mnemonics) {
    for (const m of note.mnemonics) {
      lines.push(`> 口诀：${m}`);
    }
  }
  return lines.join('\n');
}

function getMarkdownForSection(notesMap: Record<string, SectionNote>, sectionId: string): string {
  const note = notesMap[sectionId];
  return note ? sectionNoteToMarkdown(note) : DEFAULT_NOTE_TEMPLATE;
}

const BackupModalInner: React.FC<Omit<BackupModalProps, 'open'>> = ({
  initialSectionId,
  chapters,
  notesMap,
  customNotesMap,
  records,
  examHistory,
  examDate,
  onClose,
  onRestoreBackup,
  onSaveCustomSectionNote,
  onImportNotesJson,
  onResetCustomNotes,
  onResetAllProgress,
  onNotify,
}) => {
  const initialSec = initialSectionId || 'ch0-s1';
  const [tab, setTab] = useState<'backup' | 'notes'>(initialSectionId ? 'notes' : 'backup');
  const [selectedSecId, setSelectedSecId] = useState<string>(initialSec);
  const [markdownText, setMarkdownText] = useState<string>(() =>
    getMarkdownForSection(notesMap, initialSec),
  );
  const [confirmResetProgress, setConfirmResetProgress] = useState(false);

  const dialogRef = useRef<HTMLDivElement | null>(null);
  useFocusTrap(true, dialogRef, onClose);

  const allSections = chapters.flatMap((ch) =>
    ch.sections.map((sec) => ({ ...sec, chapterTitle: ch.title })),
  );

  const handleSelectSection = (secId: string) => {
    setSelectedSecId(secId);
    setMarkdownText(getMarkdownForSection(notesMap, secId));
  };

  const handleExportProgress = () => {
    const payload = buildBackupPayload({
      examDate,
      records,
      examHistory,
      customNotes: customNotesMap,
    });
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mayuan-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify('已导出学习进度备份 JSON');
  };

  const handleImportProgressFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const payload = validateAndParseBackup(text);
      onRestoreBackup(payload);
      onNotify(`已恢复备份：包含 ${Object.keys(payload.records).length} 题学习记录`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '导入失败');
    }
  };

  const handleImportNotesJsonFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      if (file.name.toLowerCase().endsWith('.md')) {
        const secMeta = allSections.find((s) => s.id === selectedSecId);
        const parsed = parseMarkdownToSectionNote(
          text,
          selectedSecId,
          secMeta?.title ?? selectedSecId,
        );
        onSaveCustomSectionNote(selectedSecId, parsed);
        setMarkdownText(text);
        onNotify(`已导入本节 Markdown 笔记：${secMeta?.title ?? selectedSecId}`);
      } else {
        const json = JSON.parse(text) as { sections?: Record<string, SectionNote> };
        if (!json.sections || typeof json.sections !== 'object') {
          throw new Error('JSON 缺少 sections 字段');
        }
        onImportNotesJson(json.sections);
        if (json.sections[selectedSecId]) {
          setMarkdownText(sectionNoteToMarkdown(json.sections[selectedSecId]));
        }
        onNotify(`已导入 ${Object.keys(json.sections).length} 个小节的知识点笔记`);
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '笔记导入失败');
    }
  };

  const handleSaveMarkdown = () => {
    const secMeta = allSections.find((s) => s.id === selectedSecId);
    const parsed = parseMarkdownToSectionNote(
      markdownText,
      selectedSecId,
      secMeta?.title ?? selectedSecId,
    );
    onSaveCustomSectionNote(selectedSecId, parsed);
    onNotify('本节背诵笔记已保存！');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="进度备份与知识点管理"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className="card-elevated animate-enter flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border bg-[#FCFAF5] shadow-xl outline-none dark:border-slate-700 dark:bg-slate-900"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTab('backup')}
              className={`font-serif-cn rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                tab === 'backup'
                  ? 'bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-200'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              进度备份与恢复
            </button>
            <button
              type="button"
              onClick={() => setTab('notes')}
              className={`font-serif-cn rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                tab === 'notes'
                  ? 'bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-200'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              背诵知识点编辑 / 导入
            </button>
          </div>

          <div className="flex items-center gap-2">
            <span className="rounded bg-amber-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-amber-800 dark:text-amber-300">
              v{__APP_VERSION__}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="关闭弹窗"
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
        <div className="hairline-gold" />

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {tab === 'backup' ? (
            <div className="space-y-5">
              <div className="rounded-xl border border-stone-200 bg-stone-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/40">
                <h3 className="text-sm font-bold text-stone-900 dark:text-slate-100">
                  导出 / 导入学习进度 JSON
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-stone-500 dark:text-slate-400">
                  所有刷题记录、错题本、艾宾浩斯复习计划、收藏与模考历史默认保存在浏览器
                  localStorage 中。建议定期导出备份以防清理浏览器缓存丢失数据。
                </p>

                <div className="mt-4 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={handleExportProgress}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700 dark:bg-amber-500 dark:text-slate-950"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>导出完整进度备份 (.json)</span>
                  </button>

                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-4 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-100 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200">
                    <FileUp className="h-3.5 w-3.5" />
                    <span>导入并恢复备份 (.json)</span>
                    <input
                      type="file"
                      accept=".json,application/json"
                      onChange={handleImportProgressFile}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              <div className="rounded-xl border border-rose-200/80 bg-rose-50/40 p-4 dark:border-rose-500/30 dark:bg-rose-500/10">
                <h3 className="text-sm font-bold text-rose-800 dark:text-rose-200">清空学习数据</h3>
                <p className="mt-1 text-xs text-rose-700/80 dark:text-rose-300/80">
                  将重置全部做题进度、错题本与模考记录（不会删除内置题库和知识点）。
                </p>
                {!confirmResetProgress ? (
                  <button
                    type="button"
                    onClick={() => setConfirmResetProgress(true)}
                    className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-rose-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 dark:border-rose-500/40 dark:bg-slate-900 dark:text-rose-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>重置全部学习记录</span>
                  </button>
                ) : (
                  <div className="mt-3 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onResetAllProgress();
                        setConfirmResetProgress(false);
                        onNotify('已清空全部学习进度');
                      }}
                      className="rounded-xl bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
                    >
                      确定清空（不可撤销）
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmResetProgress(false)}
                      className="rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs text-stone-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                    >
                      取消
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <select
                  value={selectedSecId}
                  onChange={(e) => handleSelectSection(e.target.value)}
                  className="max-w-full rounded-lg border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs text-stone-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  {allSections.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.chapterTitle} · {s.title}
                    </option>
                  ))}
                </select>

                <div className="flex items-center gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                    <FileUp className="h-3.5 w-3.5" />
                    <span>导入 .md / .json</span>
                    <input
                      type="file"
                      accept=".md,.markdown,.json"
                      onChange={handleImportNotesJsonFile}
                      className="hidden"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      onResetCustomNotes();
                      onNotify('已恢复全部内置背诵知识点');
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-2.5 py-1.5 text-xs text-stone-600 hover:bg-stone-100 dark:border-slate-700 dark:text-slate-300"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>恢复默认</span>
                  </button>
                </div>
              </div>

              <div className="text-[11px] text-stone-500 dark:text-slate-400">
                语法说明：用{' '}
                <code className="rounded bg-stone-100 px-1 dark:bg-slate-800">## 标题</code>{' '}
                分条，用{' '}
                <code className="rounded bg-stone-100 px-1 dark:bg-slate-800">{'{{关键词}}'}</code>{' '}
                或 <code className="rounded bg-stone-100 px-1 dark:bg-slate-800">==关键词==</code>{' '}
                标记挖空词。
              </div>

              <textarea
                value={markdownText}
                onChange={(e) => setMarkdownText(e.target.value)}
                rows={12}
                className="w-full rounded-xl border border-stone-200 bg-stone-50 p-3 font-mono text-xs leading-relaxed text-stone-800 outline-none focus:border-amber-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={handleSaveMarkdown}
                  className="rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700 dark:bg-amber-500 dark:text-slate-950"
                >
                  保存本节笔记
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const BackupModal: React.FC<BackupModalProps> = ({ open, ...rest }) => {
  if (!open) return null;
  return <BackupModalInner {...rest} />;
};
