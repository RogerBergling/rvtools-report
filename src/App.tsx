import { Component, useEffect, type ErrorInfo, type ReactNode } from 'react';
import { usePersistence } from './store/persistence';
import { useUi, syncPageFromHash } from './store/ui';
import { useWorkspace } from './store/workspace';
import { t } from './lib/i18n';
import { Header } from './components/Header';
import { ToastStack } from './components/Toast';
import { ImportPage } from './pages/ImportPage';
import { SetupPage } from './pages/SetupPage';
import { InfrastructurePage } from './pages/InfrastructurePage';
import { RunbooksPage } from './pages/RunbooksPage';
import { VeeamPage } from './pages/VeeamPage';
import { PreviewPage } from './pages/PreviewPage';

class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('RVTools Report render error', error, info);
  }

  render() {
    if (this.state.error) {
      return (
        <div className="loading-screen">
          <div className="empty-icon">
            <span style={{ fontSize: 22 }}>!</span>
          </div>
          <h1 style={{ fontSize: '1.3rem', margin: 0 }}>The report view could not be rendered</h1>
          <p className="muted" style={{ maxWidth: 560, textAlign: 'center' }}>
            Your locally saved workspace has not been uploaded anywhere. Reload the page to try again.
            If the problem persists, export a config from a fresh session if possible, then reset.
          </p>
          <button type="button" className="btn primary" onClick={() => window.location.reload()}>
            Reload
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

function App() {
  usePersistence();
  const hydrated = useWorkspace((state) => state.hydrated);
  const settings = useWorkspace((state) => state.settings);
  const page = useUi((state) => state.page);
  const theme = useUi((state) => state.theme);
  const toast = useUi((state) => state.toast);
  const dismissToast = useUi((state) => state.dismissToast);
  const language = settings.language;

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.style.colorScheme = theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'light' ? '#f4f7fc' : '#070b14');
  }, [theme]);

  useEffect(() => {
    const onHashChange = () => syncPageFromHash();
    window.addEventListener('hashchange', onHashChange);
    if (!window.location.hash) {
      window.history.replaceState(null, '', '#import');
    } else {
      syncPageFromHash();
    }
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    const titles: Record<string, string> = {
      import: t(language, 'nav.import'),
      setup: t(language, 'nav.setup'),
      infrastructure: t(language, 'nav.infrastructure'),
      runbooks: t(language, 'nav.runbooks'),
      veeam: t(language, 'nav.veeam'),
      preview: t(language, 'nav.preview'),
    };
    document.title = `${t(language, 'app.name')} — ${titles[page] ?? ''}`;
  }, [language, page]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => dismissToast(), 5_000);
    return () => window.clearTimeout(timer);
  }, [dismissToast, toast]);

  if (!hydrated) {
    return (
      <div className="loading-screen">
        <img src="/rvtools-report.svg" alt="" width={64} height={64} />
        <div className="spinner" />
        <span className="muted small">{t(language, 'app.loading')}</span>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <Header />
      <main className="app-main">
        {page === 'import' ? <ImportPage /> : null}
        {page === 'setup' ? <SetupPage /> : null}
        {page === 'infrastructure' ? <InfrastructurePage /> : null}
        {page === 'runbooks' ? <RunbooksPage /> : null}
        {page === 'veeam' ? <VeeamPage /> : null}
        {page === 'preview' ? <PreviewPage /> : null}
      </main>
      <footer className="app-footer no-print">
        <div className="app-footer-inner">
          <span>
            {t(language, 'app.name')} · {t(language, 'app.localOnly')} · {t(language, 'app.footerLocal')}
          </span>
          <span>
            <a
              href="https://github.com/RogerBergling/rvtools-report"
              target="_blank"
              rel="noreferrer noopener"
            >
              GitHub
            </a>
            {' · '}
            <a href="https://apps.bergling.net" target="_blank" rel="noreferrer noopener">
              apps.bergling.net
            </a>
          </span>
        </div>
      </footer>
      <ToastStack toast={toast} onDismiss={dismissToast} />
    </div>
  );
}

export default function AppRoot() {
  return (
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  );
}
