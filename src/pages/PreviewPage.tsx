import { useMemo } from 'react';
import { APP_SCHEMA_VERSION, type WorkspaceSnapshot } from '../domain/types';
import { APP_VERSION } from '../domain/defaults';
import { buildReportDocument } from '../report/build';
import { ReportPreview } from '../report/ReportPreview';
import { collectReportAssets } from '../report/assets';
import { formatMiB, formatNumber, formatPct } from '../lib/format';
import { t } from '../lib/i18n';
import { downloadBlob } from '../lib/download';
import { exportConfigArchive } from '../lib/config';
import { useWorkspace } from '../store/workspace';
import { useUi } from '../store/ui';
import { useAttachmentUrls } from '../hooks/useAttachmentUrls';
import { Icon } from '../components/Icon';
import { PageHeader, EmptyState } from '../components/ui';

function ReadinessRow({
  ok,
  label,
  optional,
}: {
  ok: boolean;
  label: string;
  optional?: boolean;
}) {
  return (
    <div className={`readiness-row ${ok ? 'ok' : optional ? 'warn' : 'bad'}`}>
      <Icon name={ok ? 'check' : optional ? 'alert' : 'close'} size={14} />
      <span>{label}</span>
    </div>
  );
}

export function PreviewPage() {
  const dataset = useWorkspace((state) => state.dataset);
  const settings = useWorkspace((state) => state.settings);
  const datacenterNotes = useWorkspace((state) => state.datacenterNotes);
  const clusterNotes = useWorkspace((state) => state.clusterNotes);
  const hostNotes = useWorkspace((state) => state.hostNotes);
  const sectionNotes = useWorkspace((state) => state.sectionNotes);
  const veeam = useWorkspace((state) => state.veeam);
  const runbooks = useWorkspace((state) => state.runbooks);
  const attachments = useWorkspace((state) => state.attachments);
  const lastSavedAt = useWorkspace((state) => state.lastSavedAt);
  const setPage = useUi((state) => state.setPage);
  const showToast = useUi((state) => state.showToast);
  const activeExport = useUi((state) => state.activeExport);
  const setActiveExport = useUi((state) => state.setActiveExport);
  const language = settings.language;

  const snapshot = useMemo<WorkspaceSnapshot>(
    () => ({
      schemaVersion: APP_SCHEMA_VERSION,
      appVersion: APP_VERSION,
      savedAt: lastSavedAt ?? new Date().toISOString(),
      dataset,
      settings,
      datacenterNotes,
      clusterNotes,
      hostNotes,
      sectionNotes,
      veeam,
      runbooks,
      attachments,
    }),
    [attachments, clusterNotes, datacenterNotes, dataset, hostNotes, lastSavedAt, runbooks, sectionNotes, settings, veeam],
  );

  const report = useMemo(() => buildReportDocument({ snapshot }), [snapshot]);
  const attachmentIds = useMemo(
    () => (report ? [...report.attachmentIds, report.meta.logoAttachmentId ?? ''] : []),
    [report],
  );
  const imageUrls = useAttachmentUrls(attachmentIds);

  if (!dataset || !report) {
    return (
      <div>
        <PageHeader
          eyebrow={t(language, 'preview.eyebrow')}
          title={t(language, 'preview.title')}
          subtitle={t(language, 'preview.subtitle')}
        />
        <EmptyState
          icon={<Icon name="eye" size={24} />}
          title={t(language, 'app.importFirst')}
          description={t(language, 'preview.importFirstDescription')}
          action={
            <button type="button" className="btn primary" onClick={() => setPage('import')}>
              <Icon name="upload" size={16} /> {t(language, 'nav.import')}
            </button>
          }
        />
      </div>
    );
  }

  const sectionsEnabled = Object.values(settings.sections).filter(Boolean).length;
  const hasJobs = veeam.jobs.some((job) => job.include);
  const hasScreenshots = attachments.some((attachment) => attachment.kind === 'screenshot');
  const reportName = `${settings.customerName || settings.title}-${settings.reportDate}`;

  async function withExport(
    name: string,
    task: () => Promise<void>,
    successMessage: string,
  ) {
    if (activeExport) return;
    setActiveExport(name);
    try {
      await task();
      showToast(successMessage, 'success');
    } catch (error) {
      console.error(error);
      showToast(t(language, 'preview.exportError', { format: name }), 'danger');
    } finally {
      setActiveExport(null);
    }
  }

  async function exportPdf() {
    await withExport(
      'PDF',
      async () => {
        const assets = await collectReportAssets(report!, attachments);
        const { buildPdfBlob, pdfFilename } = await import('../export/pdf');
        const blob = await buildPdfBlob(report!, assets);
        downloadBlob(blob, pdfFilename(report!));
      },
      t(language, 'preview.exported', { format: 'PDF' }),
    );
  }

  async function exportDocx() {
    await withExport(
      'Word',
      async () => {
        const assets = await collectReportAssets(report!, attachments);
        const { buildDocxBlob, docxFilename } = await import('../export/docx');
        const blob = await buildDocxBlob(report!, assets);
        downloadBlob(blob, docxFilename(report!));
      },
      t(language, 'preview.exported', { format: 'Word' }),
    );
  }

  async function exportDiagrams() {
    await withExport(
      'diagrams',
      async () => {
        const { availableDiagrams, buildDiagramArchive } = await import('../export/drawio');
        const diagrams = availableDiagrams(
          report!.scopedDataset,
          settings,
          report!.coverage,
          veeam.jobs,
        );
        const archive = await buildDiagramArchive(diagrams, reportName, settings.language);
        downloadBlob(archive.blob, archive.filename);
      },
      t(language, 'drawio.downloaded'),
    );
  }

  async function exportConfig() {
    await withExport(
      'config',
      async () => {
        await exportConfigArchive(snapshot);
      },
      t(language, 'app.configExported'),
    );
  }

  function printReport() {
    const previousTitle = document.title;
    document.title = `${settings.customerName || settings.title} — ${settings.title}`;
    const restore = () => {
      document.title = previousTitle;
      window.removeEventListener('afterprint', restore);
    };
    window.addEventListener('afterprint', restore);
    window.print();
  }

  return (
    <div>
      <PageHeader
        eyebrow={t(language, 'preview.eyebrow')}
        title={t(language, 'preview.title')}
        subtitle={t(language, 'preview.subtitle')}
        actions={
          <>
            <button type="button" className="btn" onClick={() => setPage('setup')}>
              <Icon name="settings" size={16} /> {t(language, 'nav.setup')}
            </button>
            <button type="button" className="btn primary" onClick={printReport}>
              <Icon name="printer" size={16} /> {t(language, 'preview.print')}
            </button>
          </>
        }
      />
      <div className="preview-layout">
        <div>
          <div className="preview-toolbar no-print">
            <div className="row">
              <span className="status-chip">
                <Icon name="file" size={12} />
                {t(language, 'preview.toolbarMeta', {
                  sections: formatNumber(report.sections.length, language),
                  vms: formatNumber(report.scopedDataset.vms.length, language),
                })}
              </span>
              <span className="status-chip">
                <Icon name="shield" size={12} />
                {formatPct(report.coverage.coveragePct, language)}{' '}
                {t(language, 'report.metric.protected')}
              </span>
            </div>
            <div className="row">
              <span className="tiny dim">{t(language, 'app.autosave')}</span>
            </div>
          </div>
          <div className="preview-canvas">
            <ReportPreview document={report} images={imageUrls} />
          </div>
        </div>

        <aside className="preview-sidebar no-print">
          <div className="export-card">
            <h3>{t(language, 'preview.printDocument')}</h3>
            <div className="export-option">
              <button type="button" className="btn primary" onClick={printReport}>
                <Icon name="printer" size={15} /> {t(language, 'preview.print')}
              </button>
              <div>
                <strong>{t(language, 'preview.print')}</strong>
                <small>{t(language, 'preview.printHint')}</small>
              </div>
            </div>
            <div className="export-option">
              <button
                type="button"
                className="btn"
                onClick={() => void exportPdf()}
                disabled={Boolean(activeExport)}
              >
                {activeExport === 'PDF' ? <span className="spinner" style={{ width: 14, height: 14 }} /> : <Icon name="pdf" size={15} />}
                {t(language, 'preview.pdf')}
              </button>
              <div>
                <strong>{t(language, 'preview.pdf')}</strong>
                <small>{t(language, 'preview.pdfHint')}</small>
              </div>
            </div>
            <div className="export-option">
              <button
                type="button"
                className="btn"
                onClick={() => void exportDocx()}
                disabled={Boolean(activeExport)}
              >
                {activeExport === 'Word' ? <span className="spinner" style={{ width: 14, height: 14 }} /> : <Icon name="word" size={15} />}
                {t(language, 'preview.docx')}
              </button>
              <div>
                <strong>{t(language, 'preview.docx')}</strong>
                <small>{t(language, 'preview.docxHint')}</small>
              </div>
            </div>
            <div className="export-option">
              <button
                type="button"
                className="btn"
                onClick={() => void exportDiagrams()}
                disabled={Boolean(activeExport)}
              >
                {activeExport === 'diagrams' ? <span className="spinner" style={{ width: 14, height: 14 }} /> : <Icon name="diagram" size={15} />}
                {t(language, 'preview.diagrams')}
              </button>
              <div>
                <strong>{t(language, 'preview.diagrams')}</strong>
                <small>{t(language, 'preview.diagramsHint')}</small>
              </div>
            </div>
            <div className="export-option">
              <button
                type="button"
                className="btn"
                onClick={() => void exportConfig()}
                disabled={Boolean(activeExport)}
              >
                {activeExport === 'config' ? <span className="spinner" style={{ width: 14, height: 14 }} /> : <Icon name="download" size={15} />}
                {t(language, 'app.exportConfig')}
              </button>
              <div>
                <strong>{t(language, 'app.exportConfig')}</strong>
                <small>{t(language, 'preview.configHint')}</small>
              </div>
            </div>
          </div>

          <div className="export-card">
            <h3>{t(language, 'preview.summary')}</h3>
            <div className="readiness">
              <ReadinessRow ok={Boolean(dataset)} label={t(language, 'preview.check.dataset')} />
              <ReadinessRow ok={Boolean(settings.customerName)} label={t(language, 'preview.check.customer')} />
              <ReadinessRow ok={Boolean(settings.preparedBy)} label={t(language, 'preview.check.preparedBy')} />
              <ReadinessRow ok={sectionsEnabled > 0} label={t(language, 'preview.check.sections')} />
              <ReadinessRow ok={report.scopedDataset.vms.length > 0} label={t(language, 'preview.check.vms')} />
              <ReadinessRow ok={Boolean(settings.logoImageId)} label={t(language, 'preview.check.logo')} optional />
              <ReadinessRow ok={hasJobs} label={t(language, 'preview.check.veeam')} optional />
              <ReadinessRow ok={hasScreenshots} label={t(language, 'preview.check.screenshots')} optional />
            </div>
            <div className="grid-2" style={{ marginTop: 12 }}>
              <div>
                <span className="field-label">{t(language, 'report.metric.vms')}</span>
                <strong>{formatNumber(report.stats.vms, language)}</strong>
              </div>
              <div>
                <span className="field-label">{t(language, 'report.metric.storage')}</span>
                <strong>{formatMiB(report.stats.storageCapacityMiB, language)}</strong>
              </div>
              <div>
                <span className="field-label">{t(language, 'report.metric.findings')}</span>
                <strong>{report.stats.healthCritical + report.stats.healthWarning}</strong>
              </div>
              <div>
                <span className="field-label">{t(language, 'report.metric.protected')}</span>
                <strong>{formatPct(report.coverage.coveragePct, language)}</strong>
              </div>
            </div>
          </div>

          <div className="export-card">
            <h3>{t(language, 'preview.warnings')}</h3>
            <div className="callout warning" style={{ marginBottom: 8 }}>
              {t(language, 'preview.warning.sensitive')}
            </div>
            <div className="callout" style={{ marginBottom: 8 }}>
              {t(language, 'preview.warning.license')}
            </div>
            <div className="callout">
              {t(language, 'preview.warning.scope')}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
