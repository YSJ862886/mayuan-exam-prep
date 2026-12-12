import { Component, type ErrorInfo, type ReactNode } from 'react';
import {
  STORAGE_KEYS,
  buildBackupPayload,
  loadCustomNotes,
  loadExamDate,
  loadExamHistory,
  loadRecords,
} from '../utils/storage';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  confirmReset: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
    confirmReset: false,
  };

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return {
      hasError: true,
      errorMessage: error?.message || '未知运行时异常',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[ErrorBoundary]', error, info.componentStack);
  }

  private handleEmergencyExport = () => {
    try {
      const payload = buildBackupPayload({
        examDate: loadExamDate(),
        records: loadRecords(),
        examHistory: loadExamHistory(),
        customNotes: loadCustomNotes(),
      });
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `mayuan-emergency-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Emergency backup export failed', err);
    }
  };

  private handleResetAndReload = () => {
    try {
      for (const key of Object.values(STORAGE_KEYS)) {
        localStorage.removeItem(key);
      }
    } catch {
      // ignore
    }
    window.location.reload();
  };

  render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F4EEE2] px-4 py-10 text-[#1C1A17] dark:bg-[#12100E] dark:text-[#ECE6DC]">
        <div className="card-elevated w-full max-w-lg rounded-2xl border border-amber-500/25 bg-[#FCFAF5] p-7 shadow-xl dark:border-slate-700 dark:bg-slate-900">
          <div className="mb-4 flex items-center gap-3">
            <span className="seal h-10 w-10 flex-col text-[11px] leading-[1.08]">
              <span>修</span>
              <span>复</span>
            </span>
            <div>
              <h1 className="font-serif-cn text-lg font-bold">页面渲染遇到意外中断</h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                你的本地刷题记录仍然安全，可先导出存档再恢复。
              </p>
            </div>
          </div>

          <details className="mb-5 rounded-xl border border-amber-500/20 bg-slate-100/70 p-3 text-xs dark:border-slate-800 dark:bg-slate-800/60">
            <summary className="cursor-pointer font-medium text-slate-700 dark:text-slate-300">
              查看错误详情
            </summary>
            <pre className="mt-2 overflow-x-auto font-mono text-[11px] whitespace-pre-wrap text-rose-700 dark:text-rose-300">
              {this.state.errorMessage}
            </pre>
          </details>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-xl bg-[#1C1A17] px-4 py-2 text-xs font-semibold text-[#FCFAF5] hover:opacity-90 dark:bg-amber-500 dark:text-slate-950"
            >
              立即重新加载
            </button>

            <button
              type="button"
              onClick={this.handleEmergencyExport}
              className="rounded-xl border border-amber-500/40 bg-amber-50/80 px-4 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100 dark:bg-amber-500/15 dark:text-amber-200"
            >
              紧急导出本地学习存档
            </button>

            {!this.state.confirmReset ? (
              <button
                type="button"
                onClick={() => this.setState({ confirmReset: true })}
                className="rounded-xl border border-rose-300 px-3.5 py-2 text-xs font-medium text-rose-700 hover:bg-rose-50 dark:border-rose-500/40 dark:text-rose-300 dark:hover:bg-rose-500/10"
              >
                清空损坏缓存并重启
              </button>
            ) : (
              <button
                type="button"
                onClick={this.handleResetAndReload}
                className="rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-700"
              >
                确认清空并刷新
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }
}
