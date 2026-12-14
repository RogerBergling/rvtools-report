import { useMemo, useRef } from 'react';
import { REPORT_SECTION_ORDER, type VmColumnId } from '../domain/types';
import { DEFAULT_ACCENT } from '../domain/defaults';
import { scopeDataset, veeamCoverage } from '../domain/metrics';
import { reportSectionTitle, t } from '../lib/i18n';
import { useWorkspace } from '../store/workspace';
import { useUi } from '../store/ui';
import { availableDiagrams, buildDiagramArchive } from '../export/drawio';
import { downloadBlob } from '../lib/download';
import { Icon } from '../components/Icon';
import { LogoUploader, MediaManager } from '../components/MediaManager';
import { PageHeader, EmptyState, Toggle } from '../components/ui';

const VM_COLUMNS: Array<{ id: VmColumnId; key: string }> = [
  { id: 'name', key: 'report.table.name' },
  { id: 'powerState', key: 'report.table.powerState' },
  { id: 'cluster', key: 'report.table.cluster' },
  { id: 'host', key: 'report.table.host' },
  { id: 'cpus', key: 'report.table.vcpu' },
  { id: 'memoryMiB', key: 'report.table.memory' },
  { id: 'provisionedMiB', key: 'report.table.provisioned' },
  { id: 'inUseMiB', key: 'report.table.inUse' },
  { id: 'guestOs', key: 'report.table.guestOs' },
  { id: 'primaryIp', key: 'report.table.ip' },
  { id: 'toolsStatus', key: 'report.table.tools' },
  { id: 'snapshotCount', key: 'report.table.snapshots' },
  { id: 'folder', key: 'report.table.folder' },
];

const POWER_STATES = [
  { value: 'poweredOn', key: 'state.poweredOn' },
  { value: 'poweredOff', key: 'state.poweredOff' },
  { value: 'suspended', key: 'state.suspended' },
];

export function SetupPage() {
  const dataset = useWorkspace((state) => state.dataset);
  const settings = useWorkspace((state) => state.settings);
  const jobs = useWorkspace((state) => state.veeam.jobs);
  const updateSettings = useWorkspace((state) => state.updateSettings);
  const updateFilters = useWorkspace((state) => state.updateFilters);
  const updateNarrative = useWorkspace((state) => state.updateNarrative);
  const toggleSection = useWorkspace((state) => state.toggleSection);
  const setupTab = useUi((state) => state.setupTab);
  const setSetupTab = useUi((state) => state.setSetupTab);
  const setPage = useUi((state) => state.setPage);
  const showToast = useUi((state) => state.showToast);
  const language = settings.language;
  const colorInputRef = useRef<HTMLInputElement>(null);
  const scoped = useMemo(
    () => (dataset ? scopeDataset(dataset, settings.filters) : null),
    [dataset, settings.filters],
  );
  const coverage = useMemo(
    () => (scoped ? veeamCoverage(scoped, jobs) : null),
    [jobs, scoped],
  );

  if (!dataset) {
    return (
      <div>
        <PageHeader
          eyebrow={t(language, 'setup.eyebrow')}
          title={t(language, 'setup.title')}
          subtitle={t(language, 'setup.subtitle')}
        />
        <EmptyState
          icon={<Icon name="file" size={24} />}
          title={t(language, 'app.importFirst')}
          description="Import an RVTools workbook or load the synthetic demo to configure the report."
          action={
            <button type="button" className="btn primary" onClick={() => setPage('import')}>
              <Icon name="upload" size={16} /> {t(language, 'nav.import')}
            </button>
          }
        />
      </div>
    );
  }

  async function downloadDiagrams() {
    if (!scoped || !coverage) return;
    try {
      const diagrams = availableDiagrams(scoped, settings, coverage, jobs);
      if (diagrams.length === 0) {
        showToast(t(language, 'drawio.noData'), 'warning');
        return;
      }
      const archive = await buildDiagramArchive(diagrams, settings.customerName || settings.title);
      downloadBlob(archive.blob, archive.filename);
      showToast(t(language, 'drawio.downloaded'), 'success');
    } catch {
      showToast(t(language, 'error.export'), 'danger');
    }
  }

  function toggleFilterList(
    key: 'datacenters' | 'clusters',
    value: string,
  ) {
    const current = settings.filters[key];
    updateFilters({
      [key]: current.includes(value)
        ? current.filter((item) => item !== value)
        : [...current, value],
    });
  }

  function togglePowerState(value: string) {
    const current = settings.filters.powerStates;
    updateFilters({
      powerStates: current.includes(value)
        ? current.filter((item) => item !== value)
        : [...current, value],
    });
  }

  function toggleVmColumn(id: VmColumnId) {
    const current = settings.vmColumns;
    if (current.includes(id)) {
      if (current.length === 1) {
        showToast(t(language, 'setup.columns.min'), 'warning');
        return;
      }
      updateSettings({ vmColumns: current.filter((item) => item !== id) });
    } else {
      updateSettings({ vmColumns: [...current, id] });
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow={t(language, 'setup.eyebrow')}
        title={t(language, 'setup.title')}
        subtitle={t(language, 'setup.subtitle')}
        actions={
          <>
            <button type="button" className="btn" onClick={() => setPage('infrastructure')}>
              <Icon name="server" size={16} /> {t(language, 'nav.infrastructure')}
            </button>
            <button type="button" className="btn primary" onClick={() => setPage('preview')}>
              <Icon name="eye" size={16} /> {t(language, 'app.preview')}
            </button>
          </>
        }
      />
      <div className="tabs" role="tablist" aria-label="Report setup">
        {[
          ['basics', 'setup.tab.basics'],
          ['sections', 'setup.tab.sections'],
          ['narrative', 'setup.tab.narrative'],
          ['branding', 'setup.tab.branding'],
          ['media', 'setup.tab.media'],
        ].map(([id, key]) => (
          <button
            type="button"
            role="tab"
            aria-selected={setupTab === id}
            className={`tab${setupTab === id ? ' active' : ''}`}
            key={id}
            onClick={() => setSetupTab(id as typeof setupTab)}
          >
            {t(language, key)}
          </button>
        ))}
      </div>

      {setupTab === 'basics' ? (
        <div className="grid-2">
          <div className="panel">
            <div className="panel-head">
              <div>
                <h2>{t(language, 'setup.basics.title')}</h2>
                <p>{t(language, 'setup.basics.hint')}</p>
              </div>
            </div>
            <div className="form-grid">
              <div className="field span-2">
                <label htmlFor="report-title">{t(language, 'setup.field.title')}</label>
                <input
                  id="report-title"
                  className="input"
                  value={settings.title}
                  onChange={(event) => updateSettings({ title: event.target.value })}
                />
              </div>
              <div className="field span-2">
                <label htmlFor="report-subtitle">{t(language, 'setup.field.subtitle')}</label>
                <input
                  id="report-subtitle"
                  className="input"
                  value={settings.subtitle}
                  onChange={(event) => updateSettings({ subtitle: event.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor="report-customer">{t(language, 'setup.field.customer')}</label>
                <input
                  id="report-customer"
                  className="input"
                  value={settings.customerName}
                  onChange={(event) => updateSettings({ customerName: event.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor="report-prepared-for">{t(language, 'setup.field.preparedFor')}</label>
                <input
                  id="report-prepared-for"
                  className="input"
                  value={settings.preparedFor}
                  onChange={(event) => updateSettings({ preparedFor: event.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor="report-prepared-by">{t(language, 'setup.field.preparedBy')}</label>
                <input
                  id="report-prepared-by"
                  className="input"
                  value={settings.preparedBy}
                  onChange={(event) => updateSettings({ preparedBy: event.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor="report-date">{t(language, 'setup.field.date')}</label>
                <input
                  id="report-date"
                  className="input"
                  type="date"
                  value={settings.reportDate}
                  onChange={(event) => updateSettings({ reportDate: event.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor="report-version">{t(language, 'setup.field.version')}</label>
                <input
                  id="report-version"
                  className="input"
                  value={settings.version}
                  onChange={(event) => updateSettings({ version: event.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor="report-classification">{t(language, 'setup.field.classification')}</label>
                <input
                  id="report-classification"
                  className="input"
                  value={settings.classification}
                  onChange={(event) => updateSettings({ classification: event.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor="report-language">{t(language, 'setup.field.language')}</label>
                <select
                  id="report-language"
                  className="select"
                  value={settings.language}
                  onChange={(event) =>
                    updateSettings({ language: event.target.value as 'en' | 'sv' })
                  }
                >
                  <option value="en">{t(language, 'app.english')}</option>
                  <option value="sv">{t(language, 'app.swedish')}</option>
                </select>
                <p className="field-hint">{t(language, 'setup.field.languageHint')}</p>
              </div>
            </div>
          </div>
          <div className="panel">
            <div className="panel-head">
              <div>
                <h2>{t(language, 'setup.documentControl')}</h2>
                <p>{t(language, 'setup.documentControlHint')}</p>
              </div>
              <button
                type="button"
                className="btn small"
                onClick={() =>
                  updateSettings({
                    documentControl: [
                      ...settings.documentControl,
                      { id: crypto.randomUUID(), label: 'Field', value: '' },
                    ],
                  })
                }
              >
                <Icon name="plus" size={14} /> {t(language, 'setup.addRow')}
              </button>
            </div>
            <div className="stack">
              {settings.documentControl.map((row) => (
                <div className="custom-field" key={row.id}>
                  <input
                    className="input"
                    value={row.label}
                    aria-label="Document control label"
                    placeholder="Label"
                    onChange={(event) =>
                      updateSettings({
                        documentControl: settings.documentControl.map((item) =>
                          item.id === row.id ? { ...item, label: event.target.value } : item,
                        ),
                      })
                    }
                  />
                  <input
                    className="input"
                    value={row.value}
                    aria-label="Document control value"
                    placeholder="Value"
                    onChange={(event) =>
                      updateSettings({
                        documentControl: settings.documentControl.map((item) =>
                          item.id === row.id ? { ...item, value: event.target.value } : item,
                        ),
                      })
                    }
                  />
                  <button
                    type="button"
                    className="btn small ghost"
                    onClick={() =>
                      updateSettings({
                        documentControl: settings.documentControl.filter((item) => item.id !== row.id),
                      })
                    }
                    aria-label={`Remove ${row.label}`}
                  >
                    <Icon name="trash" size={14} />
                  </button>
                </div>
              ))}
            </div>
            <hr className="divider" />
            <div className="callout">
              <strong>Local-first by design.</strong> The app has no backend. The workbook is parsed in
              this tab; notes, screenshots and the report configuration are stored in IndexedDB. Export
              a config archive before switching browser or device.
            </div>
          </div>
        </div>
      ) : null}

      {setupTab === 'sections' ? (
        <div className="stack">
          <div className="panel">
            <div className="panel-head">
              <div>
                <h2>{t(language, 'setup.sections.title')}</h2>
                <p>{t(language, 'setup.sections.hint')}</p>
              </div>
            </div>
            <div className="section-grid">
              {REPORT_SECTION_ORDER.map((id) => (
                <div
                  className={`section-toggle${settings.sections[id] ? ' enabled' : ''}`}
                  key={id}
                >
                  <div className="row">
                    <strong>{reportSectionTitle(language, id)}</strong>
                    <Toggle
                      checked={settings.sections[id]}
                      onChange={(checked) => toggleSection(id, checked)}
                      label={settings.sections[id] ? t(language, 'common.included') : t(language, 'common.excluded')}
                    />
                  </div>
                  <p>{t(language, `section.${id}.desc`)}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="grid-2">
            <div className="panel">
              <div className="panel-head">
                <div>
                  <h2>{t(language, 'setup.scope.title')}</h2>
                  <p>{t(language, 'setup.scope.hint')}</p>
                </div>
              </div>
              <div className="field" style={{ marginBottom: 12 }}>
                <span className="field-label">{t(language, 'setup.scope.datacenters')}</span>
                <div className="chips">
                  <button
                    type="button"
                    className={`chip chip-button${settings.filters.datacenters.length === 0 ? ' active' : ''}`}
                    onClick={() => updateFilters({ datacenters: [] })}
                  >
                    {t(language, 'setup.scope.all')}
                  </button>
                  {dataset.datacenters.map((datacenter) => (
                    <button
                      type="button"
                      key={datacenter}
                      className={`chip chip-button${settings.filters.datacenters.includes(datacenter) ? ' active' : ''}`}
                      onClick={() => toggleFilterList('datacenters', datacenter)}
                    >
                      {datacenter}
                    </button>
                  ))}
                </div>
              </div>
              <div className="field" style={{ marginBottom: 12 }}>
                <span className="field-label">{t(language, 'setup.scope.clusters')}</span>
                <div className="chips">
                  <button
                    type="button"
                    className={`chip chip-button${settings.filters.clusters.length === 0 ? ' active' : ''}`}
                    onClick={() => updateFilters({ clusters: [] })}
                  >
                    {t(language, 'setup.scope.all')}
                  </button>
                  {dataset.clusters.map((cluster) => (
                    <button
                      type="button"
                      key={cluster.name}
                      className={`chip chip-button${settings.filters.clusters.includes(cluster.name) ? ' active' : ''}`}
                      onClick={() => toggleFilterList('clusters', cluster.name)}
                    >
                      {cluster.name}
                    </button>
                  ))}
                </div>
              </div>
              <div className="field" style={{ marginBottom: 12 }}>
                <span className="field-label">{t(language, 'setup.scope.powerStates')}</span>
                <div className="chips">
                  {POWER_STATES.map((state) => (
                    <button
                      type="button"
                      key={state.value}
                      className={`chip chip-button${settings.filters.powerStates.includes(state.value) ? ' active' : ''}`}
                      onClick={() => togglePowerState(state.value)}
                    >
                      {t(language, state.key)}
                    </button>
                  ))}
                </div>
              </div>
              <div className="stack">
                <Toggle
                  checked={settings.filters.includeTemplates}
                  onChange={(checked) => updateFilters({ includeTemplates: checked })}
                  label={t(language, 'setup.scope.templates')}
                />
                <Toggle
                  checked={settings.filters.includeReplicas}
                  onChange={(checked) => updateFilters({ includeReplicas: checked })}
                  label={t(language, 'setup.scope.replicas')}
                />
                <Toggle
                  checked={settings.filters.includeAnnotations}
                  onChange={(checked) => updateFilters({ includeAnnotations: checked })}
                  label={t(language, 'setup.scope.annotations')}
                />
                <Toggle
                  checked={settings.filters.hideIps}
                  onChange={(checked) => {
                    updateFilters({ hideIps: checked });
                    updateSettings({
                      redaction: { ...settings.redaction, omitIpAddresses: checked },
                    });
                  }}
                  label={t(language, 'setup.scope.hideIps')}
                />
                <Toggle
                  checked={settings.filters.hideSerialNumbers}
                  onChange={(checked) => {
                    updateFilters({ hideSerialNumbers: checked });
                    updateSettings({
                      redaction: { ...settings.redaction, omitHostSerials: checked },
                    });
                  }}
                  label={t(language, 'setup.scope.hideSerials')}
                />
              </div>
              <div className="field" style={{ marginTop: 12 }}>
                <label htmlFor="exclude-patterns">{t(language, 'setup.scope.exclude')}</label>
                <input
                  id="exclude-patterns"
                  className="input"
                  value={settings.filters.excludePatterns}
                  placeholder="*_replica, TEST-*"
                  onChange={(event) => updateFilters({ excludePatterns: event.target.value })}
                />
                <p className="field-hint">{t(language, 'setup.scope.excludeHint')}</p>
              </div>
            </div>

            <div className="panel">
              <div className="panel-head">
                <div>
                  <h2>{t(language, 'setup.tables.title')}</h2>
                  <p>{t(language, 'setup.tables.hint')}</p>
                </div>
              </div>
              <div className="check-grid">
                {VM_COLUMNS.map((column) => (
                  <label className="check" key={column.id}>
                    <input
                      type="checkbox"
                      checked={settings.vmColumns.includes(column.id)}
                      onChange={() => toggleVmColumn(column.id)}
                    />
                    <span>{t(language, column.key)}</span>
                  </label>
                ))}
              </div>
              <hr className="divider" />
              <Toggle
                checked={settings.hostDetailPages}
                onChange={(checked) => updateSettings({ hostDetailPages: checked })}
                label={t(language, 'setup.hosts.detail')}
              />
              <div className="callout" style={{ marginTop: 12 }}>
                <strong>{t(language, 'setup.scope.preview')}</strong>{' '}
                {t(language, 'setup.scope.previewBody', {
                  vms: scoped?.vms.length ?? 0,
                  hosts: scoped?.hosts.length ?? 0,
                  datastores: scoped?.datastores.length ?? 0,
                })}
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {setupTab === 'narrative' ? (
        <div className="panel">
          <div className="panel-head">
            <div>
              <h2>{t(language, 'setup.narrative.title')}</h2>
              <p>{t(language, 'setup.narrative.hint')}</p>
            </div>
          </div>
          <Toggle
            checked={settings.autoSummary}
            onChange={(checked) => updateSettings({ autoSummary: checked })}
            label={t(language, 'setup.narrative.auto')}
            hint="Facts are generated from the filtered RVTools data and Veeam coverage."
          />
          <div className="form-grid" style={{ marginTop: 12 }}>
            <div className="field span-2">
              <label htmlFor="narrative-executive">{t(language, 'setup.narrative.executive')}</label>
              <textarea
                id="narrative-executive"
                className="textarea tall"
                value={settings.narrative.executiveSummary}
                placeholder={t(language, 'setup.narrative.executiveHint')}
                onChange={(event) => updateNarrative('executiveSummary', event.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="narrative-scope">{t(language, 'setup.narrative.scope')}</label>
              <textarea
                id="narrative-scope"
                className="textarea"
                value={settings.narrative.scope}
                onChange={(event) => updateNarrative('scope', event.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="narrative-method">{t(language, 'setup.narrative.methodology')}</label>
              <textarea
                id="narrative-method"
                className="textarea"
                value={settings.narrative.methodology}
                onChange={(event) => updateNarrative('methodology', event.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="narrative-recommendations">{t(language, 'setup.narrative.recommendations')}</label>
              <textarea
                id="narrative-recommendations"
                className="textarea"
                value={settings.narrative.recommendations}
                onChange={(event) => updateNarrative('recommendations', event.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="narrative-next">{t(language, 'setup.narrative.nextSteps')}</label>
              <textarea
                id="narrative-next"
                className="textarea"
                value={settings.narrative.nextSteps}
                onChange={(event) => updateNarrative('nextSteps', event.target.value)}
              />
            </div>
            <div className="field span-2">
              <label htmlFor="narrative-closing">{t(language, 'setup.narrative.closing')}</label>
              <textarea
                id="narrative-closing"
                className="textarea"
                value={settings.narrative.closing}
                onChange={(event) => updateNarrative('closing', event.target.value)}
              />
            </div>
          </div>
        </div>
      ) : null}

      {setupTab === 'branding' ? (
        <div className="grid-2">
          <div className="panel">
            <div className="panel-head">
              <div>
                <h2>{t(language, 'setup.branding.title')}</h2>
                <p>{t(language, 'setup.branding.hint')}</p>
              </div>
            </div>
            <LogoUploader />
            <div className="field" style={{ marginTop: 14 }}>
              <label htmlFor="accent-color">{t(language, 'setup.branding.accent')}</label>
              <div className="row">
                <input
                  id="accent-color"
                  ref={colorInputRef}
                  type="color"
                  className="input"
                  style={{ maxWidth: 64 }}
                  value={settings.accentColor}
                  onChange={(event) => updateSettings({ accentColor: event.target.value })}
                />
                <input
                  className="input"
                  style={{ maxWidth: 140 }}
                  value={settings.accentColor}
                  aria-label="Accent hex colour"
                  onChange={(event) => {
                    const value = event.target.value;
                    if (/^#[0-9a-f]{0,6}$/i.test(value)) {
                      updateSettings({ accentColor: value });
                    }
                  }}
                  onBlur={() => {
                    if (!/^#[0-9a-f]{6}$/i.test(settings.accentColor)) {
                      updateSettings({ accentColor: DEFAULT_ACCENT });
                    }
                  }}
                />
                <button
                  type="button"
                  className="btn small ghost"
                  onClick={() => updateSettings({ accentColor: DEFAULT_ACCENT })}
                >
                  {t(language, 'setup.branding.resetAccent')}
                </button>
              </div>
              <p className="field-hint">
                Used for cover accents, section rules, KPI labels and diagram highlights.
              </p>
            </div>
          </div>

          <div className="panel">
            <div className="panel-head">
              <div>
                <h2>{t(language, 'setup.diagrams.title')}</h2>
                <p>{t(language, 'setup.diagrams.hint')}</p>
              </div>
              <button type="button" className="btn small" onClick={() => void downloadDiagrams()}>
                <Icon name="download" size={14} /> {t(language, 'drawio.downloadZip')}
              </button>
            </div>
            <div className="stack">
              {(
                [
                  ['environment', 'setup.diagrams.environment', 'layers'],
                  ['storage', 'setup.diagrams.storage', 'database'],
                  ['network', 'setup.diagrams.network', 'network'],
                  ['veeam', 'setup.diagrams.veeam', 'veeam'],
                ] as const
              ).map(([key, labelKey, icon]) => (
                <div className="diagram-card" key={key}>
                  <Icon name={icon} size={20} />
                  <div style={{ flex: 1 }}>
                    <div className="diagram-name">{t(language, labelKey)}</div>
                    <div className="diagram-sub">
                      {key === 'environment'
                        ? `${dataset.clusters.length} clusters · ${dataset.hosts.length} hosts`
                        : key === 'storage'
                          ? `${dataset.datastores.length} datastores`
                          : key === 'network'
                            ? `${dataset.portGroups.length} port groups`
                            : `${jobs.filter((job) => job.include).length} Veeam jobs`}
                    </div>
                  </div>
                  <Toggle
                    checked={settings.diagrams[key]}
                    onChange={(checked) =>
                      updateSettings({ diagrams: { ...settings.diagrams, [key]: checked } })
                    }
                    label={settings.diagrams[key] ? t(language, 'common.included') : t(language, 'common.excluded')}
                  />
                </div>
              ))}
            </div>
            <div className="callout" style={{ marginTop: 12 }}>
              {t(language, 'drawio.hint')}
            </div>
          </div>
        </div>
      ) : null}

      {setupTab === 'media' ? <MediaManager /> : null}
    </div>
  );
}
