import { useRef, useState } from 'react';
import type { AppPage } from '../store/ui';
import { useUi } from '../store/ui';
import { selectSnapshot, useWorkspace } from '../store/workspace';
import { t } from '../lib/i18n';
import { buildConfigArchive, importConfigFile } from '../lib/config';
import { saveImageBlob, deleteImageBlob, clearLocalWorkspace } from '../lib/db';
import { downloadBlob } from '../lib/download';
import { Icon } from './Icon';

const NAV: Array<{ page: AppPage; label: string; hint: string; icon: string }> = [
  { page: 'import', label: 'nav.import', hint: 'nav.importHint', icon: 'upload' },
  { page: 'setup', label: 'nav.setup', hint: 'nav.setupHint', icon: 'settings' },
  { page: 'infrastructure', label: 'nav.infrastructure', hint: 'nav.infrastructureHint', icon: 'server' },
  { page: 'runbooks', label: 'nav.runbooks', hint: 'nav.runbooksHint', icon: 'code' },
  { page: 'veeam', label: 'nav.veeam', hint: 'nav.veeamHint', icon: 'veeam' },
  { page: 'preview', label: 'nav.preview', hint: 'nav.previewHint', icon: 'eye' },
];

export function Header() {
  const dataset = useWorkspace((state) => state.dataset);
  const settings = useWorkspace((state) => state.settings);
  const attachments = useWorkspace((state) => state.attachments);
  const replaceFromConfig = useWorkspace((state) => state.replaceFromConfig);
  const resetWorkspace = useWorkspace((state) => state.resetWorkspace);
  const page = useUi((state) => state.page);
  const setPage = useUi((state) => state.setPage);
  const theme = useUi((state) => state.theme);
  const toggleTheme = useUi((state) => state.toggleTheme);
  const saveState = useUi((state) => state.saveState);
  const showToast = useUi((state) => state.showToast);
  const language = settings.language;
  const importRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  async function exportConfig() {
    if (busy) return;
    setBusy(true);
    try {
      const snapshot = selectSnapshot(useWorkspace.getState());
      const result = await buildConfigArchive(snapshot);
      downloadBlob(result.blob, result.filename);
      showToast(
        result.missingImages.length > 0
          ? `${t(language, 'app.configExported')} · ${t(language, 'app.configImagesMissing', { count: result.missingImages.length })}`
          : t(language, 'app.configExported'),
        result.missingImages.length > 0 ? 'warning' : 'success',
      );
    } catch {
      showToast(t(language, 'error.export'), 'danger');
    } finally {
      setBusy(false);
    }
  }

  async function importConfig(file: File) {
    if (busy) return;
    setBusy(true);
    try {
      const imported = await importConfigFile(file);
      const previousIds = new Set(attachments.map((attachment) => attachment.id));
      for (const [id, blob] of imported.images) {
        await saveImageBlob(id, blob);
      }
      replaceFromConfig(imported.snapshot);
      for (const oldId of previousIds) {
        if (!imported.images.has(oldId)) await deleteImageBlob(oldId);
      }
      showToast(
        imported.warnings.length > 0
          ? `${t(language, 'app.configImported')} · ${t(language, 'app.configWarnings', { count: imported.warnings.length })}`
          : t(language, 'app.configImported'),
        imported.warnings.length > 0 ? 'warning' : 'success',
      );
      setPage('setup');
    } catch {
      showToast(t(language, 'app.invalidConfig'), 'danger');
    } finally {
      setBusy(false);
      if (importRef.current) importRef.current.value = '';
    }
  }

  async function reset() {
    if (!window.confirm(t(language, 'app.resetConfirm'))) return;
    try {
      await clearLocalWorkspace();
    } catch {
      // The in-memory reset still applies.
    }
    resetWorkspace();
    setPage('import');
    showToast(t(language, 'app.reset'), 'info');
  }

  return (
    <header className="app-header no-print">
      <div className="header-row">
        <button
          type="button"
          className="brand"
          onClick={() => setPage(dataset ? 'setup' : 'import')}
          style={{ background: 'transparent', border: 0, padding: 0, textAlign: 'left' }}
        >
          <img src="/rvtools-report.svg" alt="" />
          <span className="brand-text">
            <span className="brand-name">{t(language, 'app.name')}</span>
            <span className="brand-tagline">{t(language, 'app.tagline')}</span>
          </span>
        </button>

        <div className="header-center">
          <span className="status-chip local-badge" title={t(language, 'app.localOnlyHint')}>
            <Icon name="lock" size={11} />
            {t(language, 'app.localOnly')}
          </span>
          {dataset?.source.isDemo ? (
            <span className="status-chip demo-badge">{t(language, 'app.demoBadge')}</span>
          ) : null}
          <span className={`status-chip${saveState === 'error' ? ' danger' : ''}`}>
            <span
              className={`status-dot${saveState === 'saving' ? ' saving' : saveState === 'error' ? ' error' : ''}`}
            />
            {saveState === 'saving'
              ? t(language, 'app.saving')
              : saveState === 'error'
                ? t(language, 'app.saveError')
                : t(language, 'app.saved')}
          </span>
        </div>

        <div className="header-actions">
          <div className="row" style={{ gap: 2 }} role="group" aria-label={t(language, 'app.language')}>
            <button
              type="button"
              className={`btn small ${language === 'en' ? 'primary' : 'ghost'}`}
              onClick={() =>
                useWorkspace.getState().updateSettings({ language: 'en' })
              }
            >
              EN
            </button>
            <button
              type="button"
              className={`btn small ${language === 'sv' ? 'primary' : 'ghost'}`}
              onClick={() =>
                useWorkspace.getState().updateSettings({ language: 'sv' })
              }
            >
              SV
            </button>
          </div>
          <button
            type="button"
            className="btn small icon"
            onClick={toggleTheme}
            aria-label={t(language, 'app.theme')}
            title={t(language, 'app.theme')}
          >
            <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={16} />
          </button>
          <button
            type="button"
            className="btn small"
            onClick={() => void exportConfig()}
            disabled={busy}
            title={t(language, 'app.exportConfig')}
          >
            <Icon name="download" size={15} />
            <span>{t(language, 'app.exportConfig')}</span>
          </button>
          <button
            type="button"
            className="btn small"
            onClick={() => importRef.current?.click()}
            disabled={busy}
            title={t(language, 'app.importConfig')}
          >
            <Icon name="upload" size={15} />
            <span>{t(language, 'app.importConfig')}</span>
          </button>
          <button
            type="button"
            className="btn small icon danger"
            onClick={() => void reset()}
            aria-label={t(language, 'app.reset')}
            title={t(language, 'app.reset')}
          >
            <Icon name="refresh" size={15} />
          </button>
          <input
            ref={importRef}
            type="file"
            accept=".rvtconfig,.zip,.json,application/zip,application/json"
            hidden
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void importConfig(file);
            }}
          />
        </div>
      </div>
      <nav className="app-nav" aria-label={t(language, 'app.workflowNav')}>
        {NAV.map((item, index) => (
          <button
            type="button"
            key={item.page}
            className={`nav-tab${page === item.page ? ' active' : ''}`}
            onClick={() => setPage(item.page)}
            title={t(language, item.hint)}
            aria-current={page === item.page ? 'page' : undefined}
          >
            <span className="nav-number">{index + 1}</span>
            <Icon name={item.icon} size={15} />
            {t(language, item.label)}
          </button>
        ))}
      </nav>
    </header>
  );
}
