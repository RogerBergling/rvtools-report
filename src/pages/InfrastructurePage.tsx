import { useMemo, useState } from 'react';
import type { EntityNote, ReportSectionId } from '../domain/types';
import { emptyEntityNote } from '../domain/defaults';
import { clusterStats, datacenterStats, hostStats } from '../domain/metrics';
import { formatMiB, formatPct } from '../lib/format';
import { reportSectionTitle, t } from '../lib/i18n';
import { useWorkspace } from '../store/workspace';
import { useUi } from '../store/ui';
import { newId } from '../lib/ids';
import { Icon } from '../components/Icon';
import { ScreenshotUploader } from '../components/ScreenshotUploader';
import { PageHeader, EmptyState, Toggle } from '../components/ui';

const NOTE_SECTIONS: ReportSectionId[] = [
  'executiveSummary',
  'environment',
  'datacenters',
  'clusters',
  'hosts',
  'storage',
  'network',
  'vmInventory',
  'snapshots',
  'tools',
  'health',
  'veeam',
  'runbooks',
  'licensing',
  'diagrams',
  'appendix',
];

function NoteEditor({
  note,
  language,
  onChange,
  onAddField,
  onUpdateField,
  onRemoveField,
  typeLabel,
}: {
  note: EntityNote;
  language: 'en' | 'sv';
  onChange: (patch: Partial<EntityNote>) => void;
  onAddField: () => void;
  onUpdateField: (id: string, field: 'label' | 'value', value: string) => void;
  onRemoveField: (id: string) => void;
  typeLabel: string;
}) {
  return (
    <div className="entity-fields">
      <div className="form-grid">
        <div className="field span-2">
          <label>{t(language, 'infra.summary')}</label>
          <textarea
            className="textarea"
            value={note.summary}
            placeholder={t(language, 'infra.summaryHint', { type: typeLabel })}
            onChange={(event) => onChange({ summary: event.target.value })}
          />
        </div>
        <div className="field span-2">
          <label>{t(language, 'infra.configuration')}</label>
          <textarea
            className="textarea"
            value={note.configuration}
            placeholder={t(language, 'infra.configurationHint')}
            onChange={(event) => onChange({ configuration: event.target.value })}
          />
        </div>
        <div className="field span-2">
          <label>{t(language, 'infra.recommendations')}</label>
          <textarea
            className="textarea"
            value={note.recommendations}
            placeholder={t(language, 'infra.recommendationsHint', { type: typeLabel })}
            onChange={(event) => onChange({ recommendations: event.target.value })}
          />
        </div>
      </div>
      <div>
        <div className="row between">
          <span className="field-label">{t(language, 'infra.custom')}</span>
          <button type="button" className="btn small ghost" onClick={onAddField}>
            <Icon name="plus" size={13} /> {t(language, 'infra.addField')}
          </button>
        </div>
        <p className="field-hint" style={{ marginBottom: 6 }}>
          {t(language, 'infra.customHint')}
        </p>
        <div className="custom-fields">
          {note.customFields.map((field) => (
            <div className="custom-field" key={field.id}>
              <input
                className="input"
                value={field.label}
                placeholder={t(language, 'infra.custom.label')}
                aria-label={t(language, 'infra.custom.label')}
                onChange={(event) => onUpdateField(field.id, 'label', event.target.value)}
              />
              <input
                className="input"
                value={field.value}
                placeholder={t(language, 'infra.custom.value')}
                aria-label={t(language, 'infra.custom.value')}
                onChange={(event) => onUpdateField(field.id, 'value', event.target.value)}
              />
              <button
                type="button"
                className="btn small ghost"
                onClick={() => onRemoveField(field.id)}
                aria-label={t(language, 'infra.removeField')}
              >
                <Icon name="trash" size={13} />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function EntitySections({
  name,
  type,
  note,
  language,
  stats,
  onToggle,
  onChange,
}: {
  name: string;
  type: 'datacenter' | 'cluster' | 'host';
  note: EntityNote;
  language: 'en' | 'sv';
  stats: Array<{ label: string; value: string }>;
  onToggle: (value: boolean) => void;
  onChange: (patch: Partial<EntityNote>) => void;
}) {
  const sectionForType =
    type === 'datacenter' ? 'datacenters' : type === 'cluster' ? 'clusters' : 'hosts';
  const typeLabel = t(language, `infra.type.${type}`);
  const addField = () =>
    onChange({
      customFields: [
        ...note.customFields,
        { id: newId(), label: '', value: '' },
      ],
    });
  const updateField = (id: string, field: 'label' | 'value', value: string) =>
    onChange({
      customFields: note.customFields.map((item) =>
        item.id === id ? { ...item, [field]: value } : item,
      ),
    });
  const removeField = (id: string) =>
    onChange({ customFields: note.customFields.filter((item) => item.id !== id) });
  return (
    <div className="entity-card">
      <div className="entity-head">
        <div>
          <h3>{name}</h3>
          <div className="entity-meta">
            <span>{t(language, type === 'datacenter' ? 'report.datacenterLabel' : type === 'cluster' ? 'report.clusterLabel' : 'report.hostLabel')}</span>
            <span>{stats.map((item) => `${item.label}: ${item.value}`).join(' · ')}</span>
          </div>
        </div>
        <Toggle
          checked={note.include}
          onChange={onToggle}
          label={t(language, 'infra.include', { type: typeLabel })}
        />
      </div>
      <div className="entity-body">
        <NoteEditor
          note={note}
          language={language}
          onChange={onChange}
          onAddField={addField}
          onUpdateField={updateField}
          onRemoveField={removeField}
          typeLabel={typeLabel}
        />
        <div className="entity-side">
          <div className="mini-kpis">
            {stats.map((item) => (
              <div className="mini-kpi" key={item.label}>
                <span>{item.label}</span>
                <strong>{item.value}</strong>
              </div>
            ))}
          </div>
          <ScreenshotUploader
            section={sectionForType}
            entityType={type}
            entityId={name}
            label={t(language, 'infra.screenshots', { type: typeLabel })}
          />
        </div>
      </div>
    </div>
  );
}

function DataBrowser() {
  const dataset = useWorkspace((state) => state.dataset);
  const language = useWorkspace((state) => state.settings.language);
  const [tab, setTab] = useState<'vms' | 'hosts' | 'datastores' | 'portgroups' | 'snapshots' | 'health' | 'licenses'>('vms');
  const [search, setSearch] = useState('');
  if (!dataset) return null;
  const query = search.toLowerCase();
  const matches = (values: Array<string | number>) =>
    values.some((value) => String(value).toLowerCase().includes(query));
  const powerStateLabel = (value: string) => {
    const key = value.toLowerCase();
    if (key === 'poweredon') return t(language, 'state.poweredOn');
    if (key === 'poweredoff') return t(language, 'state.poweredOff');
    if (key === 'suspended') return t(language, 'state.suspended');
    return value || '—';
  };
  const toolsStatusLabel = (value: string) => {
    if (value === 'toolsOk') return t(language, 'report.tools.current');
    if (value === 'toolsOld') return t(language, 'report.tools.outdated');
    if (value === 'toolsNotInstalled') return t(language, 'report.tools.missing');
    return t(language, 'report.tools.unknown');
  };
  const tabs = [
    ['vms', 'infra.data.vms', dataset.vms.length],
    ['hosts', 'infra.data.hosts', dataset.hosts.length],
    ['datastores', 'infra.data.datastores', dataset.datastores.length],
    ['portgroups', 'infra.data.portgroups', dataset.portGroups.length],
    ['snapshots', 'infra.data.snapshots', dataset.snapshots.length],
    ['health', 'infra.data.health', dataset.health.length],
    ['licenses', 'infra.data.licenses', dataset.licenses.length],
  ] as const;
  return (
    <div className="panel">
      <div className="panel-head">
        <div>
          <h2>{t(language, 'infra.data.title')}</h2>
          <p>{t(language, 'infra.data.hint')}</p>
        </div>
      </div>
      <div className="filter-row">
        <div className="search-box">
          <Icon name="search" size={15} />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t(language, 'infra.data.search')}
            aria-label={t(language, 'infra.data.search')}
          />
        </div>
      </div>
      <div className="tabs">
        {tabs.map(([id, key, count]) => (
          <button
            type="button"
            key={id}
            className={`tab${tab === id ? ' active' : ''}`}
            onClick={() => setTab(id)}
          >
            {t(language, key)} · {count}
          </button>
        ))}
      </div>
      <div className="table-wrap" style={{ maxHeight: '64vh' }}>
        {tab === 'vms' ? (
          <table className="data-table">
            <thead>
              <tr>
                {[
                  t(language, 'data.vm'),
                  t(language, 'data.power'),
                  t(language, 'report.table.cluster'),
                  t(language, 'report.table.host'),
                  t(language, 'report.table.vcpu'),
                  t(language, 'report.table.memory'),
                  t(language, 'report.table.provisioned'),
                  t(language, 'report.table.ip'),
                  t(language, 'report.table.tools'),
                ].map((header) => (
                  <th key={header}>{header}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {dataset.vms
                .filter((vm) =>
                  matches([vm.name, vm.powerState, vm.cluster, vm.host, vm.primaryIp, vm.toolsStatus]),
                )
                .map((vm) => (
                  <tr key={vm.id}>
                    <td>{vm.name}</td>
                    <td>{powerStateLabel(vm.powerState)}</td>
                    <td>{vm.cluster}</td>
                    <td>{vm.host}</td>
                    <td>{vm.cpus}</td>
                    <td>{formatMiB(vm.memoryMiB, language)}</td>
                    <td>{formatMiB(vm.provisionedMiB, language)}</td>
                    <td>{vm.primaryIp || '—'}</td>
                    <td>{vm.toolsStatus ? toolsStatusLabel(vm.toolsStatus) : '—'}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        ) : null}
        {tab === 'hosts' ? (
          <table className="data-table">
            <thead>
              <tr>
                {[
                  t(language, 'report.table.host'),
                  t(language, 'report.table.cluster'),
                  t(language, 'report.table.model'),
                  t(language, 'report.table.esxi'),
                  t(language, 'report.table.cpu'),
                  t(language, 'report.table.memory'),
                  t(language, 'report.table.cpuPct'),
                  t(language, 'report.table.memoryPct'),
                ].map((header) => (
                  <th key={header}>{header}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {dataset.hosts
                .filter((host) => matches([host.name, host.cluster, host.model, host.esxiVersion]))
                .map((host) => (
                  <tr key={host.id}>
                    <td>{host.name}</td>
                    <td>{host.cluster}</td>
                    <td>{host.model}</td>
                    <td>{host.esxiVersion}</td>
                    <td>{host.cpuCores}</td>
                    <td>{formatMiB(host.memoryMiB, language)}</td>
                    <td>{formatPct(host.cpuUsagePct, language)}</td>
                    <td>{formatPct(host.memoryUsagePct, language)}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        ) : null}
        {tab === 'datastores' ? (
          <table className="data-table">
            <thead>
              <tr>
                {[
                  t(language, 'report.table.datastore'),
                  t(language, 'report.table.type'),
                  t(language, 'report.table.capacity'),
                  t(language, 'report.table.provisioned'),
                  t(language, 'report.table.free'),
                  t(language, 'report.table.freePct'),
                  t(language, 'report.table.vms'),
                ].map((header) => (
                  <th key={header}>{header}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {dataset.datastores
                .filter((datastore) =>
                  matches([datastore.name, datastore.type, datastore.clusterNames.join(' ')]),
                )
                .map((datastore) => (
                  <tr key={datastore.id}>
                    <td>{datastore.name}</td>
                    <td>{datastore.type}</td>
                    <td>{formatMiB(datastore.capacityMiB, language)}</td>
                    <td>{formatMiB(datastore.provisionedMiB, language)}</td>
                    <td>{formatMiB(datastore.freeMiB, language)}</td>
                    <td>{formatPct(datastore.freePct, language)}</td>
                    <td>{datastore.vmTotalCount}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        ) : null}
        {tab === 'portgroups' ? (
          <table className="data-table">
            <thead>
              <tr>
                {[
                  t(language, 'report.table.portgroup'),
                  t(language, 'report.table.vlan'),
                  t(language, 'report.table.switch'),
                  t(language, 'report.table.hosts'),
                  t(language, 'report.table.vms'),
                  t(language, 'report.table.mtu'),
                  t(language, 'network.policy'),
                ].map((header) => (
                  <th key={header}>{header}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {dataset.portGroups
                .filter((portGroup) => matches([portGroup.name, ...portGroup.vlans, ...portGroup.switches]))
                .map((portGroup) => (
                  <tr key={portGroup.id}>
                    <td>{portGroup.name}</td>
                    <td>{portGroup.vlans.join(', ')}</td>
                    <td>{portGroup.switches.join(', ')}</td>
                    <td>{portGroup.hosts.length}</td>
                    <td>{portGroup.vmCount}</td>
                    <td>{portGroup.mtu}</td>
                    <td>
                      {[
                        portGroup.promiscuous && t(language, 'network.promiscuous'),
                        portGroup.macChanges && t(language, 'network.macChanges'),
                        portGroup.forgedTransmits && t(language, 'network.forgedTransmits'),
                      ]
                        .filter(Boolean)
                        .join(', ') || '—'}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        ) : null}
        {tab === 'snapshots' ? (
          <table className="data-table">
            <thead>
              <tr>
                {[
                  t(language, 'data.vm'),
                  t(language, 'report.table.snapshotName'),
                  t(language, 'report.table.cluster'),
                  t(language, 'report.table.sizeTotal'),
                  t(language, 'report.table.created'),
                  t(language, 'report.table.state'),
                ].map((header) => (
                  <th key={header}>{header}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {dataset.snapshots
                .filter((snapshot) => matches([snapshot.vm, snapshot.name, snapshot.cluster]))
                .map((snapshot) => (
                  <tr key={snapshot.id}>
                    <td>{snapshot.vm}</td>
                    <td>{snapshot.name}</td>
                    <td>{snapshot.cluster}</td>
                    <td>{formatMiB(snapshot.totalSizeMiB, language)}</td>
                    <td>{snapshot.createdAt ? new Date(snapshot.createdAt).toISOString().slice(0, 10) : '—'}</td>
                    <td>{snapshot.state ? powerStateLabel(snapshot.state) : '—'}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        ) : null}
        {tab === 'health' ? (
          <table className="data-table">
            <thead>
              <tr>
                {[
                  t(language, 'report.table.name'),
                  t(language, 'report.table.category'),
                  t(language, 'report.table.severity'),
                  t(language, 'report.table.message'),
                ].map((header) => (
                  <th key={header}>{header}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {dataset.health
                .filter((finding) => matches([finding.name, finding.type, finding.message]))
                .map((finding) => (
                  <tr key={finding.id}>
                    <td>{finding.name}</td>
                    <td>{finding.type}</td>
                    <td>{t(language, `report.metric.${finding.severity}`)}</td>
                    <td style={{ whiteSpace: 'normal', minWidth: 340 }}>{finding.message}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        ) : null}
        {tab === 'licenses' ? (
          <table className="data-table">
            <thead>
              <tr>
                {[
                  t(language, 'report.table.license'),
                  t(language, 'report.table.costUnit'),
                  t(language, 'report.table.usedTotal'),
                  t(language, 'report.table.expiration'),
                ].map((header) => (
                  <th key={header}>{header}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {dataset.licenses
                .filter((license) => matches([license.name, license.costUnit]))
                .map((license) => (
                  <tr key={license.id}>
                    <td>{license.name}</td>
                    <td>{license.costUnit}</td>
                    <td>{license.used} / {license.total}</td>
                    <td>{license.expiration || '—'}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        ) : null}
        {dataset.vms.length === 0 ? <div className="empty-state">{t(language, 'report.noData')}</div> : null}
      </div>
    </div>
  );
}

export function InfrastructurePage() {
  const dataset = useWorkspace((state) => state.dataset);
  const settings = useWorkspace((state) => state.settings);
  const datacenterNotes = useWorkspace((state) => state.datacenterNotes);
  const clusterNotes = useWorkspace((state) => state.clusterNotes);
  const hostNotes = useWorkspace((state) => state.hostNotes);
  const sectionNotes = useWorkspace((state) => state.sectionNotes);
  const updateDatacenterNote = useWorkspace((state) => state.updateDatacenterNote);
  const updateClusterNote = useWorkspace((state) => state.updateClusterNote);
  const updateHostNote = useWorkspace((state) => state.updateHostNote);
  const setSectionNote = useWorkspace((state) => state.setSectionNote);
  const setPage = useUi((state) => state.setPage);
  const infraTab = useUi((state) => state.infraTab);
  const setInfraTab = useUi((state) => state.setInfraTab);
  const language = settings.language;
  const datacenterStatsMap = useMemo(() => {
    if (!dataset) return new Map();
    return new Map(
      dataset.datacenters.map((datacenter) => [
        datacenter,
        datacenterStats(dataset, datacenter),
      ]),
    );
  }, [dataset]);
  const clusterStatsMap = useMemo(() => {
    if (!dataset) return new Map();
    return new Map(dataset.clusters.map((cluster) => [cluster.name, clusterStats(dataset, cluster.name)]));
  }, [dataset]);
  const hostStatsMap = useMemo(() => {
    if (!dataset) return new Map();
    return new Map(dataset.hosts.map((host) => [host.name, hostStats(dataset, host.name)]));
  }, [dataset]);

  if (!dataset) {
    return (
      <div>
        <PageHeader
          eyebrow={t(language, 'infra.eyebrow')}
          title={t(language, 'infra.title')}
          subtitle={t(language, 'infra.subtitle')}
        />
        <EmptyState
          icon={<Icon name="server" size={24} />}
          title={t(language, 'app.importFirst')}
          description={t(language, 'infra.importFirstDescription')}
          action={
            <button type="button" className="btn primary" onClick={() => setPage('import')}>
              <Icon name="upload" size={16} /> {t(language, 'nav.import')}
            </button>
          }
        />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        eyebrow={t(language, 'infra.eyebrow')}
        title={t(language, 'infra.title')}
        subtitle={t(language, 'infra.subtitle')}
        actions={
          <>
            <button type="button" className="btn" onClick={() => setPage('setup')}>
              <Icon name="settings" size={16} /> {t(language, 'nav.setup')}
            </button>
            <button type="button" className="btn primary" onClick={() => setPage('veeam')}>
              <Icon name="arrowRight" size={16} /> {t(language, 'nav.veeam')}
            </button>
          </>
        }
      />
      <div className="tabs" role="tablist">
        {[
          ['datacenters', 'infra.tab.datacenters'],
          ['clusters', 'infra.tab.clusters'],
          ['hosts', 'infra.tab.hosts'],
          ['sections', 'infra.tab.sections'],
          ['data', 'infra.tab.data'],
        ].map(([id, key]) => (
          <button
            type="button"
            key={id}
            role="tab"
            aria-selected={infraTab === id}
            className={`tab${infraTab === id ? ' active' : ''}`}
            onClick={() => setInfraTab(id as typeof infraTab)}
          >
            {t(language, key)}
          </button>
        ))}
      </div>

      {infraTab === 'datacenters' ? (
        <div className="stack">
          {dataset.datacenters.map((datacenter) => {
            const note = datacenterNotes[datacenter] ?? emptyEntityNote();
            const stats = datacenterStatsMap.get(datacenter);
            return (
              <EntitySections
                key={datacenter}
                name={datacenter}
                type="datacenter"
                note={note}
                language={language}
                stats={[
                  { label: t(language, 'report.metric.clusters'), value: String(stats?.clusters ?? 0) },
                  { label: t(language, 'report.metric.hosts'), value: String(stats?.hosts ?? 0) },
                  { label: t(language, 'report.metric.vms'), value: String(stats?.vms ?? 0) },
                  { label: t(language, 'report.metric.vcpu'), value: String(stats?.vcpu ?? 0) },
                  { label: t(language, 'report.metric.cpu'), value: formatPct(stats?.cpuUsagePct ?? 0, language) },
                  { label: t(language, 'report.metric.storage'), value: formatMiB(stats?.storageCapacityMiB ?? 0, language) },
                ]}
                onToggle={(checked) => updateDatacenterNote(datacenter, { include: checked })}
                onChange={(patch) => updateDatacenterNote(datacenter, patch)}
              />
            );
          })}
        </div>
      ) : null}

      {infraTab === 'clusters' ? (
        <div className="stack">
          {dataset.clusters.map((cluster) => {
            const note = clusterNotes[cluster.name] ?? emptyEntityNote();
            const stats = clusterStatsMap.get(cluster.name);
            return (
              <EntitySections
                key={cluster.name}
                name={cluster.name}
                type="cluster"
                note={note}
                language={language}
                stats={[
                  { label: t(language, 'report.metric.hosts'), value: String(stats?.hostCount ?? 0) },
                  { label: t(language, 'report.metric.vms'), value: String(stats?.vmCount ?? 0) },
                  { label: t(language, 'report.metric.vcpu'), value: String(stats?.vcpu ?? 0) },
                  { label: t(language, 'report.metric.cpu'), value: formatPct(stats?.cpuUsagePct ?? 0, language) },
                  { label: t(language, 'report.metric.memory'), value: formatPct(stats?.memoryUtilizationPct ?? 0, language) },
                  { label: t(language, 'report.metric.storage'), value: formatMiB(stats?.storageCapacityMiB ?? 0, language) },
                ]}
                onToggle={(checked) => updateClusterNote(cluster.name, { include: checked })}
                onChange={(patch) => updateClusterNote(cluster.name, patch)}
              />
            );
          })}
        </div>
      ) : null}

      {infraTab === 'hosts' ? (
        <div className="stack">
          {dataset.hosts.map((host) => {
            const note = hostNotes[host.name] ?? emptyEntityNote();
            const stats = hostStatsMap.get(host.name);
            return (
              <EntitySections
                key={host.name}
                name={host.name}
                type="host"
                note={note}
                language={language}
                stats={[
                  { label: t(language, 'report.metric.vms'), value: String(stats?.vmCount ?? 0) },
                  { label: t(language, 'report.metric.vcpu'), value: String(stats?.vcpu ?? 0) },
                  { label: t(language, 'report.metric.cpu'), value: formatPct(stats?.cpuUsagePct ?? 0, language) },
                  { label: t(language, 'report.metric.memory'), value: formatPct(stats?.memoryUsagePct ?? 0, language) },
                  { label: t(language, 'report.metric.memoryCapacity'), value: formatMiB(host.memoryMiB, language) },
                  { label: t(language, 'report.metric.esxi'), value: host.esxiVersion.replace(/^VMware ESXi /, '') },
                ]}
                onToggle={(checked) => updateHostNote(host.name, { include: checked })}
                onChange={(patch) => updateHostNote(host.name, patch)}
              />
            );
          })}
        </div>
      ) : null}

      {infraTab === 'sections' ? (
        <div className="panel">
          <div className="panel-head">
            <div>
              <h2>{t(language, 'infra.sectionNotes.title')}</h2>
              <p>{t(language, 'infra.sectionNotes.hint')}</p>
            </div>
          </div>
          <div className="section-note-grid">
            {NOTE_SECTIONS.map((section) => (
              <div className="field" key={section}>
                <label htmlFor={`section-note-${section}`}>
                  {reportSectionTitle(language, section)}
                </label>
                <textarea
                  id={`section-note-${section}`}
                  className="textarea"
                  value={sectionNotes[section] ?? ''}
                  placeholder={t(language, 'infra.sectionNotes.placeholder')}
                  onChange={(event) => setSectionNote(section, event.target.value)}
                />
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {infraTab === 'data' ? <DataBrowser /> : null}
    </div>
  );
}
