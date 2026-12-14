import { create } from 'zustand';
import type { ThemeMode } from '../domain/types';
import { newId } from '../lib/ids';

export type AppPage = 'import' | 'setup' | 'infrastructure' | 'runbooks' | 'veeam' | 'preview';
export type SetupTab = 'basics' | 'sections' | 'narrative' | 'branding' | 'media';
export type InfraTab = 'datacenters' | 'clusters' | 'hosts' | 'sections' | 'data';
export type SaveState = 'idle' | 'saving' | 'saved' | 'error';
export type ToastTone = 'info' | 'success' | 'warning' | 'danger';

export interface Toast {
  id: string;
  message: string;
  tone: ToastTone;
}

const PAGE_HASH: Record<string, AppPage> = {
  import: 'import',
  setup: 'setup',
  infrastructure: 'infrastructure',
  runbooks: 'runbooks',
  veeam: 'veeam',
  preview: 'preview',
};

function pageFromHash(): AppPage {
  const hash = window.location.hash.replace(/^#\/?/, '').split('/')[0];
  return PAGE_HASH[hash] ?? (window.location.hash ? 'setup' : 'import');
}

function initialTheme(): ThemeMode {
  const stored = window.localStorage.getItem('rvtools-report-theme');
  if (stored === 'light' || stored === 'dark') return stored;
  return 'dark';
}

interface UiStore {
  page: AppPage;
  theme: ThemeMode;
  setupTab: SetupTab;
  infraTab: InfraTab;
  saveState: SaveState;
  toast: Toast | null;
  activeExport: string | null;
  setPage: (page: AppPage, updateHash?: boolean) => void;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  setSetupTab: (tab: SetupTab) => void;
  setInfraTab: (tab: InfraTab) => void;
  setSaveState: (state: SaveState) => void;
  showToast: (message: string, tone?: ToastTone) => void;
  dismissToast: () => void;
  setActiveExport: (value: string | null) => void;
}

export const useUi = create<UiStore>()((set, get) => ({
  page: pageFromHash(),
  theme: initialTheme(),
  setupTab: 'basics',
  infraTab: 'datacenters',
  saveState: 'idle',
  toast: null,
  activeExport: null,
  setPage: (page, updateHash = true) => {
    set({ page });
    if (updateHash) {
      const nextHash = `#${page}`;
      if (window.location.hash !== nextHash) {
        window.history.replaceState(null, '', nextHash);
      }
    }
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  },
  setTheme: (theme) => {
    set({ theme });
    window.localStorage.setItem('rvtools-report-theme', theme);
  },
  toggleTheme: () => {
    const next = get().theme === 'dark' ? 'light' : 'dark';
    get().setTheme(next);
  },
  setSetupTab: (tab) => set({ setupTab: tab }),
  setInfraTab: (tab) => set({ infraTab: tab }),
  setSaveState: (saveState) => set({ saveState }),
  showToast: (message, tone = 'info') => {
    set({ toast: { id: newId(), message, tone } });
  },
  dismissToast: () => set({ toast: null }),
  setActiveExport: (activeExport) => set({ activeExport }),
}));

export function syncPageFromHash(): void {
  const page = pageFromHash();
  useUi.getState().setPage(page, false);
}
