import { useMemo, useRef, useState } from 'react';
import { parseRvtoolsFile, RvToolsParseError } from '../import/rvtools';
import { createDemoWorkspace } from '../demo/demo';
import { environmentStats } from '../domain/metrics';
import { formatDate } from '../lib/format';
import { t } from '../lib/i18n';
import { useWorkspace } from '../store/workspace';
import { useUi } from '../store/ui';
import { Icon } from '../components/Icon';
import { PageHeader } from '../components/ui';

const EXPECTED_SHEETS = [
  ['vInfo', 'import.sheets.vInfo'],
  ['vHost', 'import.sheets.vHost'],
  ['vCluster', 'import.sheets.vCluster'],
  ['vDatastore', 'import.sheets.vDatastore'],
  ['vNetwork', 'import.sheets.vNetwork'],
  ['vSnapshot', 'import.sheets.vSnapshot'],
  ['vHealth', 'import.sheets.vHealth'],
  ['vTools', 'import.sheets.vTools'],
  ['vLicense', 'import.sheets.vLicense'],
] as const;

export function ImportPage() {
  const dataset = useWorkspace((state) => state.dataset);
  const settings = useWorkspace((state) => state.settings);
  const setDataset = useWorkspace((state) => state.setDataset);
  const replaceFromConfig = useWorkspace((state) => state.replaceFromConfig);
  const showToast = useUi((state) => state.showToast);
  const setPage = useUi((state) => state.setPage);
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const language = settings.language;
  const stats = useMemo(() => (dataset ? environmentStats(dataset) : null), [dataset]);

  async function importFile(file: File) {
    setBusy(true);
    setError(null);
    try {
      const parsed = await parseRvtoolsFile(file);
      setDataset(parsed);
      showToast(
        `Imported ${parsed.vms.length} VMs, ${parsed.hosts.length} hosts and ${parsed.clusters.length} clusters.`,
        'success',
      );
      setPage('setup');
    } catch (errorValue) {
      if (errorValue instanceof RvToolsParseError) {
        const messages: Record<string, string> = {
          extension: t(language, 'import.error.xlsx'),
          size: t(language, 'import.error.size'),
          parse: t(language, 'import.error.parse'),
          vInfo: t(language, 'import.error.vInfo'),
          limit: t(language, 'import.error.limit'),
        };
        setError(messages[errorValue.code] ?? t(language, 'error.generic'));
      } else {
        setError(t(language, 'import.error.parse'));
      }
    } finally {
      setBusy(false);
    }
  }

  function loadDemo() {
    replaceFromConfig(createDemoWorkspace());
    showToast(t(language, 'app.demoLoaded'), 'success');
    setPage('setup');
  }

  function onFiles(files: FileList | null) {
    const file = files?.[0];
    if (file) void importFile(file);
  }

  return (
    <div>
      <PageHeader
        eyebrow={t(language, 'import.eyebrow')}
        title={t(language, 'import.title')}
        subtitle={t(language, 'import.subtitle')}
      />
      <div className="import-layout">
        <div className="stack">
          <div
            className={`dropzone${dragging ? ' dragging' : ''}${dataset ? ' has-file' : ''}`}
            onClick={() => inputRef.current?.click()}
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDragging(false);
              onFiles(event.dataTransfer.files);
            }}
          >
            <div className="drop-icon">
              <Icon name={dataset ? 'file' : 'upload'} size={28} />
            </div>
            <h2>
              {dataset
                ? t(language, 'import.replace')
                : t(language, 'import.dropTitle')}
            </h2>
            <p>
              {dataset
                ? t(language, 'import.replaceHint')
                : t(language, 'import.dropHint')}
            </p>
            <div className="row">
              <button
                type="button"
                className="btn primary"
                onClick={(event) => {
                  event.stopPropagation();
                  inputRef.current?.click();
                }}
                disabled={busy}
              >
                <Icon name="file" size={16} />
                {busy ? t(language, 'app.processing') : t(language, 'import.browse')}
              </button>
              {!dataset ? (
                <button
                  type="button"
                  className="btn ghost"
                  onClick={(event) => {
                    event.stopPropagation();
                    loadDemo();
                  }}
                >
                  <Icon name="sparkles" size={16} />
                  {t(language, 'import.demo')}
                </button>
              ) : null}
            </div>
          </div>
          <input
            ref={inputRef}
            type="file"
            accept=".xlsx"
            hidden
            onChange={(event) => {
              onFiles(event.target.files);
              event.target.value = '';
            }}
          />
          <div className="privacy-strip">
            <Icon name="lock" size={15} />
            <span>{t(language, 'import.privacy')}</span>
          </div>
          {error ? (
            <div className="callout danger" role="alert">
              {error}
            </div>
          ) : null}
          {dataset && stats ? (
            <div className="panel">
              <div className="panel-head">
                <div>
                  <div className="eyebrow">{t(language, 'import.loaded')}</div>
                  <h2>{dataset.source.fileName}</h2>
                  <p>
                    {dataset.source.vCenterName} · RVTools {dataset.source.rvtoolsVersion} ·{' '}
                    {formatDate(dataset.source.exportDate, language)}
                  </p>
                </div>
                <span className={`status-chip ${dataset.source.isDemo ? 'demo-badge' : ''}`}>
                  {dataset.source.isDemo ? t(language, 'app.demoBadge') : 'RVTools 4.x'}
                </span>
              </div>
              <div className="import-summary-grid">
                {[
                  [t(language, 'import.summary.datacenters'), stats.datacenters],
                  [t(language, 'import.summary.clusters'), stats.clusters],
                  [t(language, 'import.summary.hosts'), stats.hosts],
                  [t(language, 'import.summary.vms'), stats.vms],
                  [t(language, 'import.summary.datastores'), dataset.datastores.length],
                  [t(language, 'import.summary.snapshots'), stats.snapshotCount],
                  [t(language, 'import.summary.findings'), dataset.health.length],
                  [t(language, 'import.summary.exported'), formatDate(dataset.source.exportDate, language)],
                ].map(([label, value]) => (
                  <div className="import-stat" key={String(label)}>
                    <span>{label}</span>
                    <strong>{value}</strong>
                  </div>
                ))}
              </div>
              <div className="row between" style={{ marginTop: 12 }}>
                <span className="tiny dim">
                  {t(language, 'import.summary.warning')}
                </span>
                <button type="button" className="btn primary" onClick={() => setPage('setup')}>
                  {t(language, 'import.summary.next')}
                  <Icon name="arrowRight" size={15} />
                </button>
              </div>
              {dataset.warnings.length > 0 ? (
                <details style={{ marginTop: 12 }}>
                  <summary className="small muted">
                    {t(language, 'import.warnings')} ({dataset.warnings.length})
                  </summary>
                  <ul className="warning-list">
                    {dataset.warnings.map((warning) => (
                      <li key={warning}>{warning}</li>
                    ))}
                  </ul>
                </details>
              ) : null}
            </div>
          ) : null}
        </div>

        <aside className="stack">
          <div className="panel">
            <div className="panel-head">
              <div>
                <h2>{t(language, 'import.supported')}</h2>
                <p>
                  RVTools 4.x exports are normalised into a local report model. Missing optional sheets
                  are noted; the workbook itself is not uploaded or stored.
                </p>
              </div>
            </div>
            <div className="expected-sheets">
              {EXPECTED_SHEETS.map(([sheet, key]) => (
                <div className="expected-sheet" key={sheet}>
                  <code>{sheet}</code>
                  <span>{t(language, key)}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="panel">
            <div className="panel-head">
              <div>
                <h2>{t(language, 'import.demo')}</h2>
                <p>{t(language, 'import.demoHint')}</p>
              </div>
            </div>
            <div className="callout">
              {t(language, 'import.demoBody')}
            </div>
            <button type="button" className="btn" onClick={loadDemo} style={{ marginTop: 10 }}>
              <Icon name="sparkles" size={15} />
              {t(language, 'import.demo')}
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
