import type {
  AttachmentMeta,
  Dataset,
  EntityNote,
  Language,
  ReportSectionId,
  ReportSettings,
  WorkspaceSnapshot,
} from '../domain/types';
import { defaultSettings, localizeReportDefaults } from '../domain/defaults';
import {
  buildObservations,
  clusterStats,
  datacenterStats,
  environmentStats,
  filterSummary,
  hostStats,
  scopeDataset,
  veeamCoverage,
} from '../domain/metrics';
import { buildDiagramSet, diagramFilename } from '../diagrams';
import { formatDate, formatDateTime, formatMiB, formatNumber, formatPct, truncate } from '../lib/format';
import { reportSectionTitle, t } from '../lib/i18n';
import type {
  ReportBlock,
  ReportDocument,
  ReportImages,
  ReportSection,
  ReportTable,
  ReportTableColumn,
} from './types';

export interface BuildReportParams {
  snapshot: WorkspaceSnapshot;
}

function labelPowerState(language: Language, value: string): string {
  const key = value.toLowerCase();
  if (key === 'poweredon') return t(language, 'state.poweredOn');
  if (key === 'poweredoff') return t(language, 'state.poweredOff');
  if (key === 'suspended') return t(language, 'state.suspended');
  return value || t(language, 'common.unknown');
}

function labelTools(language: Language, status: string): string {
  if (status === 'toolsOk') return t(language, 'report.tools.current');
  if (status === 'toolsOld') return t(language, 'report.tools.outdated');
  if (status === 'toolsNotInstalled') return t(language, 'report.tools.missing');
  return t(language, 'report.tools.unknown');
}

function labelSeverity(language: Language, severity: string): string {
  if (severity === 'critical') return t(language, 'report.metric.critical');
  if (severity === 'warning') return t(language, 'report.metric.warning');
  return t(language, 'report.metric.info');
}

function labelResult(language: Language, value: string): string {
  return t(language, `report.result.${value}`);
}

function labelVerified(language: Language, value: string): string {
  return t(language, `report.verified.${value}`);
}

function labelJobType(language: Language, value: string): string {
  return value === 'backupCopy'
    ? t(language, 'report.jobType.backupCopy')
    : t(language, 'report.jobType.replication');
}

function sectionTableCaption(language: Language, key: string): string {
  return t(language, key);
}

function safeText(value: string | null | undefined): string {
  return value?.trim() ?? '';
}

function noteBlocks(note: EntityNote | undefined, language: Language): ReportBlock[] {
  if (!note) return [];
  const blocks: ReportBlock[] = [];
  if (safeText(note.summary)) {
    blocks.push({ type: 'paragraph', text: note.summary });
  }
  if (safeText(note.configuration)) {
    blocks.push({
      type: 'paragraph',
      label: t(language, 'report.configuration'),
      text: note.configuration,
    });
  }
  if (safeText(note.recommendations)) {
    blocks.push({
      type: 'paragraph',
      label: t(language, 'report.recommendations'),
      text: note.recommendations,
    });
  }
  if (note.customFields.some((field) => safeText(field.label) || safeText(field.value))) {
    blocks.push({
      type: 'table',
      columns: [
        { key: 'label', label: t(language, 'report.table.setting'), width: 32 },
        { key: 'value', label: t(language, 'report.table.value'), width: 68 },
      ],
      rows: note.customFields
        .filter((field) => safeText(field.label) || safeText(field.value))
        .map((field) => [safeText(field.label) || '—', safeText(field.value) || '—']),
      compact: true,
    });
  }
  return blocks;
}

function sectionNoteBlock(
  sectionNotes: Partial<Record<ReportSectionId, string>>,
  section: ReportSectionId,
  language: Language,
): ReportBlock[] {
  const text = safeText(sectionNotes[section]);
  if (!text) return [];
  return [
    {
      type: 'callout',
      tone: 'info',
      title: t(language, 'report.sectionNotes'),
      text,
    },
  ];
}

function screenshotBlock(
  attachments: AttachmentMeta[],
  filter: (attachment: AttachmentMeta) => boolean,
  language: Language,
): ReportImages | null {
  const items = attachments
    .filter(
      (attachment) =>
        attachment.kind === 'screenshot' && attachment.section !== 'branding' && filter(attachment),
    )
    .map((attachment) => ({
      attachmentId: attachment.id,
      caption: attachment.caption || t(language, 'report.screenshotCaption'),
      alt: attachment.alt || attachment.caption || t(language, 'report.screenshotCaption'),
      notes: attachment.notes ?? '',
    }));
  return items.length > 0 ? { type: 'images', items } : null;
}

function addImages(blocks: ReportBlock[], image: ReportImages | null): void {
  if (image) blocks.push(image);
}

function kpi(label: string, value: string, detail?: string): { label: string; value: string; detail?: string } {
  return { label, value, detail };
}

function makeTable(
  columns: ReportTableColumn[],
  rows: string[][],
  options: { caption?: string; compact?: boolean; emptyText?: string } = {},
): ReportTable {
  return {
    type: 'table',
    columns,
    rows,
    caption: options.caption,
    compact: options.compact,
    emptyText: options.emptyText,
  };
}

function buildDocumentControl(
  settings: ReportSettings,
  language: Language,
): ReportSection {
  const blocks: ReportBlock[] = [];
  const rows: string[][] = [
    [t(language, 'report.preparedFor'), settings.preparedFor || settings.customerName || '—'],
    [t(language, 'report.preparedBy'), settings.preparedBy || '—'],
    [t(language, 'report.reportDate'), formatDate(settings.reportDate, language)],
    [t(language, 'report.version'), settings.version || '—'],
    [t(language, 'report.classification'), settings.classification || '—'],
    ...settings.documentControl
      .filter((row) => safeText(row.label))
      .map((row) => [row.label, row.value || '—']),
  ];
  blocks.push({
    type: 'table',
    columns: [
      { key: 'label', label: t(language, 'report.table.setting'), width: 32 },
      { key: 'value', label: t(language, 'report.table.value'), width: 68 },
    ],
    rows,
    compact: true,
  });
  blocks.push({
    type: 'callout',
    tone: 'warning',
    title: t(language, 'report.confidential'),
    text: t(language, 'report.confidentiality'),
  });
  return {
    id: 'documentControl',
    title: t(language, 'report.documentControl'),
    blocks,
    startOnNewPage: true,
  };
}

export function buildReportDocument(params: BuildReportParams): ReportDocument | null {
  const { snapshot } = params;
  if (!snapshot.dataset) return null;
  const dataset = snapshot.dataset;
  const baseSettings = defaultSettings();
  const settings = localizeReportDefaults({
    ...baseSettings,
    ...snapshot.settings,
    sections: { ...baseSettings.sections, ...snapshot.settings.sections },
  });
  const language = settings.language;
  const scoped = scopeDataset(dataset, settings.filters);
  const stats = environmentStats(scoped);
  const coverage = veeamCoverage(scoped, snapshot.veeam.jobs);
  const diagrams = buildDiagramSet(scoped, settings, coverage, snapshot.veeam.jobs);
  const attachments = snapshot.attachments;
  const sections: ReportSection[] = [];
  const section = (
    id: ReportSectionId,
    blocks: ReportBlock[],
    startOnNewPage = true,
  ): ReportSection => ({
    id,
    title: reportSectionTitle(language, id),
    blocks,
    startOnNewPage,
  });

  if (settings.sections.cover) {
    const coverBlocks: ReportBlock[] = [
      {
        type: 'kpis',
        items: [
          kpi(t(language, 'report.metric.clusters'), formatNumber(stats.clusters, language)),
          kpi(t(language, 'report.metric.hosts'), formatNumber(stats.hosts, language)),
          kpi(t(language, 'report.metric.vms'), formatNumber(stats.vms, language)),
          kpi(t(language, 'report.metric.vcpu'), formatNumber(stats.vcpu, language)),
        ],
      },
    ];
    sections.push({
      id: 'cover',
      title: settings.title || t(language, 'report.cover.titleFallback'),
      blocks: coverBlocks,
      startOnNewPage: false,
    });
  }

  if (settings.sections.documentControl) {
    sections.push(buildDocumentControl(settings, language));
  }

  if (settings.sections.executiveSummary) {
    const blocks: ReportBlock[] = [];
    blocks.push({
      type: 'kpis',
      items: [
        kpi(t(language, 'report.metric.vms'), formatNumber(stats.vms, language), `${formatNumber(stats.poweredOn, language)} ${t(language, 'report.metric.poweredOn').toLowerCase()}`),
        kpi(t(language, 'report.metric.hosts'), formatNumber(stats.hosts, language), `${formatNumber(stats.clusters, language)} ${t(language, 'report.metric.clusters').toLowerCase()}`),
        kpi(t(language, 'report.metric.vcpu'), formatNumber(stats.vcpu, language), `${formatMiB(stats.vramMiB, language)} ${t(language, 'report.metric.vram').toLowerCase()}`),
        kpi(t(language, 'report.metric.storage'), formatMiB(stats.storageCapacityMiB, language), `${formatPct(100 - stats.storageFreeMiB / Math.max(1, stats.storageCapacityMiB) * 100, language)} ${t(language, 'report.table.used').toLowerCase()}`),
        kpi(t(language, 'report.metric.snapshots'), formatNumber(stats.snapshotCount, language), formatMiB(stats.snapshotSizeMiB, language)),
        kpi(t(language, 'report.metric.findings'), formatNumber(stats.healthCritical + stats.healthWarning + stats.healthInfo, language), `${formatNumber(stats.healthCritical, language)} ${t(language, 'report.metric.critical').toLowerCase()}`),
        kpi(t(language, 'report.metric.protected'), `${formatPct(coverage.coveragePct, language)}`, `${formatNumber(coverage.protectedCount, language)}/${formatNumber(coverage.totalVms, language)} ${t(language, 'report.metric.vms').toLowerCase()}`),
        kpi(t(language, 'report.metric.toolsOutdated'), formatNumber(stats.toolsOutdated + stats.toolsMissing, language), `${formatNumber(stats.toolsMissing, language)} ${t(language, 'report.tools.missing').toLowerCase()}`),
      ],
    });
    if (settings.autoSummary) {
      blocks.push({
        type: 'paragraph',
        text: t(language, 'report.autoSummary', {
          datacenters: stats.datacenters,
          clusters: stats.clusters,
          hosts: stats.hosts,
          vms: stats.vms,
          poweredOn: stats.poweredOn,
          poweredOff: stats.poweredOff,
          vcpu: formatNumber(stats.vcpu, language),
          vram: formatMiB(stats.vramMiB, language),
        }),
      });
      blocks.push({
        type: 'paragraph',
        text: t(language, 'report.autoSummaryStorage', {
          capacity: formatMiB(stats.storageCapacityMiB, language),
          free: formatMiB(stats.storageFreeMiB, language),
          freePct: formatPct(
            (stats.storageFreeMiB / Math.max(1, stats.storageCapacityMiB)) * 100,
            language,
          ),
          provisioned: formatMiB(stats.storageProvisionedMiB, language),
          overprovision: formatPct(
            (stats.storageProvisionedMiB / Math.max(1, stats.storageCapacityMiB)) * 100,
            language,
          ),
        }),
      });
      blocks.push({
        type: 'paragraph',
        text: t(language, 'report.autoSummaryHealth', {
          critical: stats.healthCritical,
          warning: stats.healthWarning,
          info: stats.healthInfo,
          snapshots: stats.snapshotCount,
          snapshotVms: stats.snapshotVms,
          snapshotSize: formatMiB(stats.snapshotSizeMiB, language),
        }),
      });
      blocks.push({
        type: 'paragraph',
        text:
          snapshot.veeam.jobs.filter((job) => job.include).length > 0
            ? t(language, 'report.autoSummaryVeeam', {
                jobs: snapshot.veeam.jobs.filter((job) => job.include).length,
                protected: coverage.protectedCount,
                total: coverage.totalVms,
              })
            : t(language, 'report.autoSummaryVeeamNone'),
      });
    }
    if (safeText(settings.narrative.executiveSummary)) {
      blocks.push({ type: 'paragraph', text: settings.narrative.executiveSummary });
    }
    blocks.push(...sectionNoteBlock(snapshot.sectionNotes, 'executiveSummary', language));
    const observations = buildObservations(scoped, coverage);
    blocks.push({
      type: 'subheading',
      text: t(language, 'report.keyObservations'),
    });
    blocks.push({
      type: 'bullets',
      items: observations.map((observation) => t(language, observation.key, observation.vars)),
    });
    if (safeText(settings.narrative.recommendations)) {
      blocks.push({ type: 'subheading', text: t(language, 'report.recommendations') });
      blocks.push({ type: 'paragraph', text: settings.narrative.recommendations });
    }
    if (safeText(settings.narrative.nextSteps)) {
      blocks.push({ type: 'subheading', text: t(language, 'report.nextSteps') });
      blocks.push({ type: 'paragraph', text: settings.narrative.nextSteps });
    }
    addImages(
      blocks,
      screenshotBlock(attachments, (attachment) => attachment.section === 'executiveSummary', language),
    );
    sections.push(
      section(
        'executiveSummary',
        blocks.filter((block) => block.type !== 'paragraph' || Boolean(block.text)),
      ),
    );
  }

  if (settings.sections.environment) {
    const blocks: ReportBlock[] = [];
    blocks.push({
      type: 'paragraph',
      text: t(language, 'report.scopeLine', {
        datacenters: settings.filters.datacenters.length > 0 ? settings.filters.datacenters.join(', ') : t(language, 'report.scopeAll'),
        filters: filterSummary(settings.filters, language).join(', ') || t(language, 'report.filter.none'),
      }),
    });
    if (safeText(settings.narrative.scope)) {
      blocks.push({
        type: 'paragraph',
        label: t(language, 'report.scope'),
        text: settings.narrative.scope,
      });
    }
    blocks.push(
      {
        type: 'kpis',
        items: [
          kpi(t(language, 'report.metric.hosts'), formatNumber(stats.hosts, language)),
          kpi(t(language, 'report.metric.clusters'), formatNumber(stats.clusters, language)),
          kpi(t(language, 'report.metric.vms'), formatNumber(stats.vms, language)),
          kpi(t(language, 'report.metric.vcpu'), formatNumber(stats.vcpu, language)),
          kpi(t(language, 'report.metric.vram'), formatMiB(stats.vramMiB, language)),
          kpi(t(language, 'report.metric.storage'), formatMiB(stats.storageCapacityMiB, language)),
        ],
      },
    );
    const clusterRows = scoped.clusters.map((cluster) => {
      const statsForCluster = clusterStats(scoped, cluster.name);
      return [
        cluster.name,
        cluster.datacenter || '—',
        formatNumber(statsForCluster.hostCount, language),
        formatNumber(statsForCluster.vmCount, language),
        formatNumber(statsForCluster.vcpu, language),
        formatMiB(statsForCluster.memoryMiB, language),
        formatPct(statsForCluster.cpuUsagePct, language),
        formatPct(statsForCluster.memoryUtilizationPct, language),
      ];
    });
    blocks.push(
      makeTable(
        [
          { key: 'name', label: t(language, 'report.table.cluster') },
          { key: 'datacenter', label: t(language, 'report.table.datacenter') },
          { key: 'hosts', label: t(language, 'report.table.hosts'), align: 'right' },
          { key: 'vms', label: t(language, 'report.table.vms'), align: 'right' },
          { key: 'vcpu', label: t(language, 'report.table.vcpu'), align: 'right' },
          { key: 'memory', label: t(language, 'report.table.memory'), align: 'right' },
          { key: 'cpu', label: t(language, 'report.table.cpuPct'), align: 'right' },
          { key: 'mem', label: t(language, 'report.table.memoryPct'), align: 'right' },
        ],
        clusterRows,
        { caption: sectionTableCaption(language, 'report.cluster.caption'), emptyText: t(language, 'report.noData') },
      ),
    );
    const sourceRows: string[][] = [
      [t(language, 'import.summary.vcenter'), dataset.source.vCenterName || '—'],
      [t(language, 'report.metric.vcenterVersion'), dataset.source.vCenterVersion || '—'],
      [t(language, 'report.metric.vms'), formatNumber(stats.vms, language)],
      [t(language, 'report.metric.datastores'), formatNumber(scoped.datastores.length, language)],
      [t(language, 'report.metric.networks'), formatNumber(scoped.portGroups.length, language)],
    ];
    blocks.push(
      makeTable(
        [
          { key: 'label', label: t(language, 'report.table.setting'), width: 40 },
          { key: 'value', label: t(language, 'report.table.value'), width: 60 },
        ],
        sourceRows,
        { compact: true },
      ),
    );
    blocks.push(...sectionNoteBlock(snapshot.sectionNotes, 'environment', language));
    addImages(blocks, screenshotBlock(attachments, (attachment) => attachment.section === 'environment', language));
    sections.push(section('environment', blocks));
  }

  if (settings.sections.datacenters) {
    const blocks: ReportBlock[] = [];
    let includedDatacenters = 0;
    scoped.datacenters.forEach((datacenter) => {
      const note = snapshot.datacenterNotes[datacenter];
      if (note && !note.include) return;
      if (includedDatacenters > 0) blocks.push({ type: 'pageBreak' });
      includedDatacenters += 1;
      const statsForDatacenter = datacenterStats(scoped, datacenter);
      blocks.push({
        type: 'subheading',
        text: `${t(language, 'report.datacenterLabel')} · ${datacenter}`,
      });
      blocks.push({
        type: 'kpis',
        items: [
          kpi(t(language, 'report.metric.clusters'), formatNumber(statsForDatacenter.clusters, language)),
          kpi(t(language, 'report.metric.hosts'), formatNumber(statsForDatacenter.hosts, language)),
          kpi(t(language, 'report.metric.vms'), formatNumber(statsForDatacenter.vms, language), `${formatNumber(statsForDatacenter.poweredOn, language)} ${t(language, 'report.metric.poweredOn').toLowerCase()}`),
          kpi(t(language, 'report.metric.vcpu'), formatNumber(statsForDatacenter.vcpu, language), `${formatNumber(statsForDatacenter.cpuCores, language)} ${t(language, 'report.unit.cores')}`),
          kpi(t(language, 'report.metric.cpu'), formatPct(statsForDatacenter.cpuUsagePct, language)),
          kpi(t(language, 'report.metric.memory'), formatPct(statsForDatacenter.memoryUtilizationPct, language), formatMiB(statsForDatacenter.memoryMiB, language)),
          kpi(t(language, 'report.metric.storage'), formatMiB(statsForDatacenter.storageCapacityMiB, language), `${formatNumber(statsForDatacenter.datastoreCount, language)} ${t(language, 'report.metric.datastores').toLowerCase()}`),
          kpi(t(language, 'report.metric.free'), formatMiB(statsForDatacenter.storageFreeMiB, language)),
        ],
      });
      const datacenterClusters = scoped.clusters.filter(
        (cluster) => cluster.datacenter === datacenter,
      );
      blocks.push(
        makeTable(
          [
            { key: 'name', label: t(language, 'report.table.cluster') },
            { key: 'hosts', label: t(language, 'report.table.hosts'), align: 'right' },
            { key: 'vms', label: t(language, 'report.table.vms'), align: 'right' },
            { key: 'vcpu', label: t(language, 'report.table.vcpu'), align: 'right' },
            { key: 'memory', label: t(language, 'report.table.memory'), align: 'right' },
            { key: 'cpu', label: t(language, 'report.table.cpuPct'), align: 'right' },
            { key: 'mem', label: t(language, 'report.table.memoryPct'), align: 'right' },
          ],
          datacenterClusters.map((cluster) => {
            const statsForCluster = clusterStats(scoped, cluster.name);
            return [
              cluster.name,
              formatNumber(statsForCluster.hostCount, language),
              formatNumber(statsForCluster.vmCount, language),
              formatNumber(statsForCluster.vcpu, language),
              formatMiB(statsForCluster.memoryMiB, language),
              formatPct(statsForCluster.cpuUsagePct, language),
              formatPct(statsForCluster.memoryUtilizationPct, language),
            ];
          }),
          { compact: true, emptyText: t(language, 'report.noData') },
        ),
      );
      const datacenterClustersLower = new Set(
        datacenterClusters.map((cluster) => cluster.name.toLowerCase()),
      );
      const datacenterHosts = scoped.hosts.filter(
        (host) =>
          host.datacenter === datacenter ||
          (host.cluster && datacenterClustersLower.has(host.cluster.toLowerCase())),
      );
      blocks.push(
        makeTable(
          [
            { key: 'host', label: t(language, 'report.table.host') },
            { key: 'cluster', label: t(language, 'report.table.cluster') },
            { key: 'model', label: t(language, 'report.table.model') },
            { key: 'esxi', label: t(language, 'report.table.esxi') },
            { key: 'cores', label: t(language, 'report.table.cpu'), align: 'right' },
            { key: 'memory', label: t(language, 'report.table.memory'), align: 'right' },
            { key: 'cpu', label: t(language, 'report.table.cpuPct'), align: 'right' },
            { key: 'mem', label: t(language, 'report.table.memoryPct'), align: 'right' },
          ],
          datacenterHosts.map((host) => {
            const hostStat = hostStats(scoped, host.name);
            return [
              host.name,
              host.cluster || '—',
              `${host.vendor} ${host.model}`.trim() || '—',
              host.esxiVersion || '—',
              formatNumber(host.cpuCores, language),
              formatMiB(host.memoryMiB, language),
              formatPct(hostStat.cpuUsagePct, language),
              formatPct(hostStat.memoryUsagePct, language),
            ];
          }),
          { compact: true, emptyText: t(language, 'report.noData') },
        ),
      );
      blocks.push(...noteBlocks(note, language));
      addImages(
        blocks,
        screenshotBlock(
          attachments,
          (attachment) =>
            attachment.section === 'datacenters' &&
            attachment.entityType === 'datacenter' &&
            attachment.entityId === datacenter,
          language,
        ),
      );
    });
    if (includedDatacenters === 0) {
      blocks.push({ type: 'paragraph', text: t(language, 'report.emptyScope'), muted: true });
    }
    blocks.push(...sectionNoteBlock(snapshot.sectionNotes, 'datacenters', language));
    addImages(
      blocks,
      screenshotBlock(
        attachments,
        (attachment) => attachment.section === 'datacenters' && !attachment.entityType,
        language,
      ),
    );
    sections.push(section('datacenters', blocks));
  }

  if (settings.sections.clusters) {
    const blocks: ReportBlock[] = [];
    if (scoped.clusters.length === 0) {
      blocks.push({ type: 'paragraph', text: t(language, 'report.emptyScope'), muted: true });
    }
    let includedClusters = 0;
    scoped.clusters.forEach((cluster) => {
      const note = snapshot.clusterNotes[cluster.name];
      if (note && !note.include) return;
      if (includedClusters > 0) blocks.push({ type: 'pageBreak' });
      includedClusters += 1;
      const statsForCluster = clusterStats(scoped, cluster.name);
      blocks.push({ type: 'subheading', text: `${t(language, 'report.clusterLabel')} · ${cluster.name}` });
      blocks.push({
        type: 'kpis',
        items: [
          kpi(t(language, 'report.metric.hosts'), formatNumber(statsForCluster.hostCount, language)),
          kpi(t(language, 'report.metric.vms'), formatNumber(statsForCluster.vmCount, language), `${formatNumber(statsForCluster.poweredOn, language)} ${t(language, 'report.metric.poweredOn').toLowerCase()}`),
          kpi(t(language, 'report.metric.vcpu'), formatNumber(statsForCluster.vcpu, language), `${formatNumber(statsForCluster.cpuCores, language)} ${t(language, 'report.table.cpu').toLowerCase()}`),
          kpi(t(language, 'report.metric.cpu'), formatPct(statsForCluster.cpuUsagePct, language)),
          kpi(t(language, 'report.metric.memory'), formatPct(statsForCluster.memoryUtilizationPct, language), formatMiB(statsForCluster.memoryMiB, language)),
          kpi(t(language, 'report.metric.storage'), formatMiB(statsForCluster.storageCapacityMiB, language), `${formatMiB(statsForCluster.storageFreeMiB, language)} ${t(language, 'report.metric.free').toLowerCase()}`),
        ],
      });
      const configRows: string[][] = [
        [t(language, 'report.metric.ha'), cluster.haEnabled ? t(language, 'report.metric.enabled') : t(language, 'report.metric.disabled')],
        [t(language, 'report.metric.failover'), formatNumber(cluster.haFailoverLevel, language)],
        [t(language, 'report.metric.admission'), cluster.admissionControlEnabled ? t(language, 'report.metric.enabled') : t(language, 'report.metric.disabled')],
        [t(language, 'report.metric.drs'), cluster.drsEnabled ? `${t(language, 'report.metric.enabled')} · ${cluster.drsBehavior || ''}`.trim() : t(language, 'report.metric.disabled')],
        [t(language, 'report.metric.isolation'), cluster.isolationResponse || '—'],
        [t(language, 'report.metric.vmotion'), formatNumber(cluster.vMotionCount, language)],
        [t(language, 'report.metric.clusterStatus'), cluster.configStatus || '—'],
      ];
      blocks.push(
        makeTable(
          [
            { key: 'label', label: t(language, 'report.table.setting'), width: 38 },
            { key: 'value', label: t(language, 'report.table.value'), width: 62 },
          ],
          configRows,
          { compact: true },
        ),
      );
      const clusterHosts = scoped.hosts.filter((host) => host.cluster === cluster.name);
      blocks.push(
        makeTable(
          [
            { key: 'host', label: t(language, 'report.table.host') },
            { key: 'model', label: t(language, 'report.table.model') },
            { key: 'esxi', label: t(language, 'report.table.esxi') },
            { key: 'cores', label: t(language, 'report.table.cpu'), align: 'right' },
            { key: 'memory', label: t(language, 'report.table.memory'), align: 'right' },
            { key: 'cpu', label: t(language, 'report.table.cpuPct'), align: 'right' },
            { key: 'mem', label: t(language, 'report.table.memoryPct'), align: 'right' },
          ],
          clusterHosts.map((host) => {
            const hostStat = hostStats(scoped, host.name);
            return [
              host.name,
              `${host.vendor} ${host.model}`.trim() || '—',
              host.esxiVersion || '—',
              formatNumber(host.cpuCores, language),
              formatMiB(host.memoryMiB, language),
              formatPct(hostStat.cpuUsagePct, language),
              formatPct(hostStat.memoryUsagePct, language),
            ];
          }),
          { compact: true, emptyText: t(language, 'report.noData') },
        ),
      );
      blocks.push(...noteBlocks(note, language));
      const images = screenshotBlock(
        attachments,
        (attachment) =>
          attachment.section === 'clusters' &&
          attachment.entityType === 'cluster' &&
          attachment.entityId === cluster.name,
        language,
      );
      addImages(blocks, images);
    });
    if (scoped.clusters.length > 0) {
      blocks.push(...sectionNoteBlock(snapshot.sectionNotes, 'clusters', language));
    }
    sections.push(section('clusters', blocks));
  }

  if (settings.sections.hosts) {
    const blocks: ReportBlock[] = [];
    blocks.push(
      makeTable(
        [
          { key: 'host', label: t(language, 'report.table.host') },
          { key: 'cluster', label: t(language, 'report.table.cluster') },
          { key: 'model', label: t(language, 'report.table.model') },
          { key: 'esxi', label: t(language, 'report.table.esxi') },
          { key: 'cores', label: t(language, 'report.table.cpu'), align: 'right' },
          { key: 'memory', label: t(language, 'report.table.memory'), align: 'right' },
          { key: 'cpu', label: t(language, 'report.table.cpuPct'), align: 'right' },
          { key: 'mem', label: t(language, 'report.table.memoryPct'), align: 'right' },
        ],
        scoped.hosts.map((host) => {
          const hostStat = hostStats(scoped, host.name);
          return [
            host.name,
            host.cluster || '—',
            `${host.vendor} ${host.model}`.trim() || '—',
            host.esxiVersion || '—',
            formatNumber(host.cpuCores, language),
            formatMiB(host.memoryMiB, language),
            formatPct(hostStat.cpuUsagePct, language),
            formatPct(hostStat.memoryUsagePct, language),
          ];
        }),
        { caption: t(language, 'report.host.caption'), emptyText: t(language, 'report.noData') },
      ),
    );
    if (settings.hostDetailPages) {
      scoped.hosts.forEach((host) => {
        const note = snapshot.hostNotes[host.name];
        if (note && !note.include) return;
        blocks.push({ type: 'pageBreak' });
        const hostStat = hostStats(scoped, host.name);
        blocks.push({ type: 'subheading', text: `${t(language, 'report.hostLabel')} · ${host.name}` });
        blocks.push({
          type: 'kpis',
          items: [
            kpi(t(language, 'report.metric.vms'), formatNumber(hostStat.vmCount, language), `${formatNumber(hostStat.poweredOn, language)} ${t(language, 'report.metric.poweredOn').toLowerCase()}`),
            kpi(t(language, 'report.metric.vcpu'), formatNumber(hostStat.vcpu, language), `${formatNumber(hostStat.cpuCores, language)} ${t(language, 'report.table.cpu').toLowerCase()}`),
            kpi(t(language, 'report.metric.memory'), formatPct(hostStat.memoryUsagePct, language), formatMiB(hostStat.memoryMiB, language)),
            kpi(t(language, 'report.metric.cpu'), formatPct(hostStat.cpuUsagePct, language)),
            kpi(t(language, 'report.metric.certExpiry'), formatDate(host.certificateExpiry, language)),
          ],
        });
        const configRows: string[][] = [
          [t(language, 'report.metric.vendorModel'), `${host.vendor} ${host.model}`.trim() || '—'],
          [t(language, 'report.metric.cpuModel'), host.cpuModel || '—'],
          [t(language, 'report.table.cpu'), `${formatNumber(host.cpuCores, language)} ${t(language, 'report.unit.cores')}`],
          [t(language, 'report.table.memory'), formatMiB(host.memoryMiB, language)],
          [t(language, 'report.metric.esxi'), host.esxiVersion || '—'],
          [t(language, 'report.metric.serial'), settings.redaction.omitHostSerials ? '—' : host.serial || '—'],
          [t(language, 'report.metric.ntp'), `${host.ntpRunning ? t(language, 'report.metric.enabled') : t(language, 'report.metric.disabled')} · ${host.ntpServers || '—'}`],
          [t(language, 'report.metric.timezone'), host.timeZone || '—'],
          [t(language, 'report.metric.certExpiry'), formatDate(host.certificateExpiry, language)],
        ];
        blocks.push(
          makeTable(
            [
              { key: 'label', label: t(language, 'report.table.setting'), width: 35 },
              { key: 'value', label: t(language, 'report.table.value'), width: 65 },
            ],
            configRows,
            { compact: true },
          ),
        );
        blocks.push(...noteBlocks(note, language));
        addImages(
          blocks,
          screenshotBlock(
            attachments,
            (attachment) =>
              attachment.section === 'hosts' &&
              attachment.entityType === 'host' &&
              attachment.entityId === host.name,
            language,
          ),
        );
      });
    } else {
      scoped.hosts.forEach((host) => {
        const note = snapshot.hostNotes[host.name];
        if (note && !note.include) return;
        const images = screenshotBlock(
          attachments,
          (attachment) =>
            attachment.section === 'hosts' &&
            attachment.entityType === 'host' &&
            attachment.entityId === host.name,
          language,
        );
        const notes = noteBlocks(note, language);
        if (notes.length === 0 && !images) return;
        blocks.push({ type: 'subheading', text: `${t(language, 'report.hostLabel')} · ${host.name}` });
        blocks.push(...notes);
        addImages(blocks, images);
      });
    }
    blocks.push(...sectionNoteBlock(snapshot.sectionNotes, 'hosts', language));
    addImages(blocks, screenshotBlock(attachments, (attachment) => attachment.section === 'hosts' && !attachment.entityType, language));
    sections.push(section('hosts', blocks));
  }

  if (settings.sections.storage) {
    const blocks: ReportBlock[] = [];
    blocks.push({
      type: 'kpis',
      items: [
        kpi(t(language, 'report.metric.datastores'), formatNumber(scoped.datastores.length, language)),
        kpi(t(language, 'report.metric.capacity'), formatMiB(stats.storageCapacityMiB, language)),
        kpi(t(language, 'report.metric.provisioned'), formatMiB(stats.storageProvisionedMiB, language)),
        kpi(t(language, 'report.metric.free'), formatMiB(stats.storageFreeMiB, language), formatPct((stats.storageFreeMiB / Math.max(1, stats.storageCapacityMiB)) * 100, language)),
      ],
    });
    blocks.push(
      makeTable(
        [
          { key: 'name', label: t(language, 'report.table.name') },
          { key: 'type', label: t(language, 'report.table.type') },
          { key: 'capacity', label: t(language, 'report.table.capacity'), align: 'right' },
          { key: 'provisioned', label: t(language, 'report.table.provisioned'), align: 'right' },
          { key: 'free', label: t(language, 'report.table.free'), align: 'right' },
          { key: 'freePct', label: t(language, 'report.table.freePct'), align: 'right' },
          { key: 'vms', label: t(language, 'report.table.vms'), align: 'right' },
          { key: 'hosts', label: t(language, 'report.table.hosts'), align: 'right' },
        ],
        scoped.datastores.map((datastore) => [
          datastore.name,
          datastore.type || '—',
          formatMiB(datastore.capacityMiB, language),
          formatMiB(datastore.provisionedMiB, language),
          formatMiB(datastore.freeMiB, language),
          formatPct(datastore.freePct, language),
          formatNumber(datastore.vmTotalCount, language),
          formatNumber(datastore.hosts.length, language),
        ]),
        { caption: t(language, 'report.storage.caption'), emptyText: t(language, 'report.noData') },
      ),
    );
    blocks.push(...sectionNoteBlock(snapshot.sectionNotes, 'storage', language));
    addImages(blocks, screenshotBlock(attachments, (attachment) => attachment.section === 'storage', language));
    sections.push(section('storage', blocks));
  }

  if (settings.sections.network) {
    const blocks: ReportBlock[] = [];
    blocks.push({
      type: 'kpis',
      items: [
        kpi(t(language, 'report.metric.networks'), formatNumber(scoped.portGroups.length, language)),
        kpi(t(language, 'report.metric.vlans'), formatNumber(new Set(scoped.portGroups.flatMap((pg) => pg.vlans)).size, language)),
        kpi(t(language, 'report.metric.hosts'), formatNumber(new Set(scoped.portGroups.flatMap((pg) => pg.hosts)).size, language)),
        kpi(t(language, 'report.metric.vms'), formatNumber(scoped.vms.length, language)),
      ],
    });
    blocks.push(
      makeTable(
        [
          { key: 'name', label: t(language, 'report.table.name') },
          { key: 'vlan', label: t(language, 'report.table.vlan') },
          { key: 'switch', label: t(language, 'report.table.switch') },
          { key: 'hosts', label: t(language, 'report.table.hosts'), align: 'right' },
          { key: 'vms', label: t(language, 'report.table.vms'), align: 'right' },
          { key: 'mtu', label: t(language, 'report.table.mtu'), align: 'right' },
          { key: 'security', label: t(language, 'report.table.security') },
        ],
        scoped.portGroups.map((portGroup) => [
          portGroup.name,
          portGroup.vlans.join(', ') || '—',
          portGroup.switches.join(', ') || '—',
          formatNumber(portGroup.hosts.length, language),
          formatNumber(portGroup.vmCount, language),
          formatNumber(portGroup.mtu, language),
          portGroup.promiscuous || portGroup.macChanges || portGroup.forgedTransmits
            ? [
                portGroup.promiscuous ? t(language, 'network.promiscuous') : '',
                portGroup.macChanges ? t(language, 'network.macChanges') : '',
                portGroup.forgedTransmits ? t(language, 'network.forgedTransmits') : '',
              ]
                .filter(Boolean)
                .join(', ')
            : t(language, 'network.standard'),
        ]),
        { caption: t(language, 'report.network.caption'), emptyText: t(language, 'report.noData') },
      ),
    );
    if (scoped.vmkAdapters.length > 0) {
      blocks.push({ type: 'subheading', text: t(language, 'network.vmkernel') });
      blocks.push(
        makeTable(
          [
            { key: 'host', label: t(language, 'report.table.host') },
            { key: 'device', label: t(language, 'network.device') },
            { key: 'pg', label: t(language, 'report.table.name') },
            { key: 'ip', label: t(language, 'report.table.ip') },
            { key: 'mtu', label: t(language, 'report.table.mtu'), align: 'right' },
          ],
          scoped.vmkAdapters.map((adapter) => [
            adapter.host,
            adapter.device,
            adapter.portGroup || '—',
            settings.redaction.omitIpAddresses ? t(language, 'report.value.hidden') : adapter.ip || '—',
            formatNumber(adapter.mtu, language),
          ]),
          { compact: true },
        ),
      );
    }
    blocks.push(...sectionNoteBlock(snapshot.sectionNotes, 'network', language));
    addImages(blocks, screenshotBlock(attachments, (attachment) => attachment.section === 'network', language));
    sections.push(section('network', blocks));
  }

  const vmColumns: ReportTableColumn[] = [];
  const vmColumnGetters: Record<string, (vm: Dataset['vms'][number]) => string> = {
    name: (vm) => vm.name,
    powerState: (vm) => labelPowerState(language, vm.powerState),
    cluster: (vm) => vm.cluster || '—',
    host: (vm) => vm.host || '—',
    cpus: (vm) => formatNumber(vm.cpus, language),
    memoryMiB: (vm) => formatMiB(vm.memoryMiB, language),
    provisionedMiB: (vm) => formatMiB(vm.provisionedMiB, language),
    inUseMiB: (vm) => formatMiB(vm.inUseMiB, language),
    guestOs: (vm) => truncate(vm.guestOs || '—', 48),
    primaryIp: (vm) => (settings.redaction.omitIpAddresses || !vm.primaryIp ? '—' : vm.primaryIp),
    toolsStatus: (vm) => labelTools(language, vm.toolsStatus),
    snapshotCount: (vm) => formatNumber(vm.snapshotCount, language),
    folder: (vm) => vm.folder || '—',
  };
  const vmColumnLabels: Record<string, string> = {
    name: 'report.table.name',
    powerState: 'report.table.powerState',
    cluster: 'report.table.cluster',
    host: 'report.table.host',
    cpus: 'report.table.vcpu',
    memoryMiB: 'report.table.memory',
    provisionedMiB: 'report.table.provisioned',
    inUseMiB: 'report.table.inUse',
    guestOs: 'report.table.guestOs',
    primaryIp: 'report.table.ip',
    toolsStatus: 'report.table.tools',
    snapshotCount: 'report.table.snapshots',
    folder: 'report.table.folder',
  };
  for (const key of settings.vmColumns) {
    vmColumns.push({
      key,
      label: t(language, vmColumnLabels[key] ?? key),
      align: ['cpus', 'memoryMiB', 'provisionedMiB', 'inUseMiB', 'snapshotCount'].includes(key) ? 'right' : 'left',
    });
  }

  if (settings.sections.vmInventory) {
    const blocks: ReportBlock[] = [];
    blocks.push({
      type: 'kpis',
      items: [
        kpi(t(language, 'report.metric.vms'), formatNumber(stats.vms, language)),
        kpi(t(language, 'report.metric.poweredOn'), formatNumber(stats.poweredOn, language)),
        kpi(t(language, 'report.metric.poweredOff'), formatNumber(stats.poweredOff, language)),
        kpi(t(language, 'report.metric.vcpu'), formatNumber(stats.vcpu, language)),
        kpi(t(language, 'report.metric.vram'), formatMiB(stats.vramMiB, language)),
      ],
    });
    blocks.push(
      makeTable(
        vmColumns,
        [...scoped.vms]
          .sort((a, b) => `${a.cluster} ${a.name}`.localeCompare(`${b.cluster} ${b.name}`, undefined, { numeric: true }))
          .map((vm) => settings.vmColumns.map((key) => vmColumnGetters[key](vm))),
        {
          caption: t(language, 'report.vm.caption'),
          compact: true,
          emptyText: t(language, 'report.emptyScope'),
        },
      ),
    );
    if (settings.filters.includeAnnotations) {
      const annotated = scoped.vms.filter((vm) => safeText(vm.annotation));
      if (annotated.length > 0) {
        blocks.push({ type: 'subheading', text: t(language, 'report.table.annotation') });
        blocks.push(
          makeTable(
            [
              { key: 'vm', label: t(language, 'report.table.name') },
              { key: 'annotation', label: t(language, 'report.table.annotation') },
            ],
            annotated.map((vm) => [vm.name, vm.annotation]),
            { compact: true },
          ),
        );
      }
    }
    blocks.push(...sectionNoteBlock(snapshot.sectionNotes, 'vmInventory', language));
    addImages(blocks, screenshotBlock(attachments, (attachment) => attachment.section === 'vmInventory', language));
    sections.push(section('vmInventory', blocks));
  }

  if (settings.sections.snapshots) {
    const blocks: ReportBlock[] = [];
    const snapshotVms = scoped.vms
      .filter((vm) => vm.snapshotCount > 0)
      .sort((a, b) => b.snapshotSizeMiB - a.snapshotSizeMiB);
    blocks.push({
      type: 'kpis',
      items: [
        kpi(t(language, 'report.metric.snapshots'), formatNumber(stats.snapshotCount, language)),
        kpi(t(language, 'report.table.vms'), formatNumber(stats.snapshotVms, language)),
        kpi(t(language, 'report.table.size'), formatMiB(stats.snapshotSizeMiB, language)),
      ],
    });
    blocks.push(
      makeTable(
        [
          { key: 'vm', label: t(language, 'report.table.name') },
          { key: 'cluster', label: t(language, 'report.table.cluster') },
          { key: 'count', label: t(language, 'report.table.snapshots'), align: 'right' },
          { key: 'size', label: t(language, 'report.table.size'), align: 'right' },
          { key: 'latest', label: t(language, 'report.table.created') },
        ],
        snapshotVms.map((vm) => [
          vm.name,
          vm.cluster || '—',
          formatNumber(vm.snapshotCount, language),
          formatMiB(vm.snapshotSizeMiB, language),
          formatDate(vm.latestSnapshotAt, language),
        ]),
        { caption: t(language, 'report.snapshot.caption'), compact: true, emptyText: t(language, 'report.noData') },
      ),
    );
    blocks.push(...sectionNoteBlock(snapshot.sectionNotes, 'snapshots', language));
    addImages(blocks, screenshotBlock(attachments, (attachment) => attachment.section === 'snapshots', language));
    sections.push(section('snapshots', blocks));
  }

  if (settings.sections.tools) {
    const blocks: ReportBlock[] = [];
    blocks.push({
      type: 'kpis',
      items: [
        kpi(t(language, 'report.metric.toolsOk'), formatNumber(stats.toolsOk, language)),
        kpi(t(language, 'report.metric.toolsOutdated'), formatNumber(stats.toolsOutdated, language)),
        kpi(t(language, 'report.metric.toolsMissing'), formatNumber(stats.toolsMissing, language)),
      ],
    });
    const problemVms = scoped.vms
      .filter((vm) => vm.toolsStatus === 'toolsOld' || vm.toolsStatus === 'toolsNotInstalled')
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    if (problemVms.length === 0) {
      blocks.push({ type: 'paragraph', text: t(language, 'report.tools.allCurrent') });
    } else {
      blocks.push(
        makeTable(
          [
            { key: 'vm', label: t(language, 'report.table.name') },
            { key: 'cluster', label: t(language, 'report.table.cluster') },
            { key: 'status', label: t(language, 'report.table.tools') },
            { key: 'version', label: t(language, 'report.table.version') },
            { key: 'upgrade', label: t(language, 'report.table.upgradeable') },
          ],
          problemVms.map((vm) => [
            vm.name,
            vm.cluster || '—',
            labelTools(language, vm.toolsStatus),
            vm.toolsVersion || '—',
            vm.toolsUpgradeable || '—',
          ]),
          { caption: t(language, 'report.tools.outdatedList'), compact: true },
        ),
      );
    }
    blocks.push(...sectionNoteBlock(snapshot.sectionNotes, 'tools', language));
    addImages(blocks, screenshotBlock(attachments, (attachment) => attachment.section === 'tools', language));
    sections.push(section('tools', blocks));
  }

  if (settings.sections.health) {
    const blocks: ReportBlock[] = [];
    const severityOrder = { critical: 0, warning: 1, info: 2 };
    const findings = [...scoped.health].sort(
      (a, b) => severityOrder[a.severity] - severityOrder[b.severity] || a.type.localeCompare(b.type),
    );
    blocks.push({
      type: 'kpis',
      items: [
        kpi(t(language, 'report.metric.critical'), formatNumber(stats.healthCritical, language)),
        kpi(t(language, 'report.metric.warning'), formatNumber(stats.healthWarning, language)),
        kpi(t(language, 'report.metric.info'), formatNumber(stats.healthInfo, language)),
      ],
    });
    if (findings.length === 0) {
      blocks.push({ type: 'paragraph', text: t(language, 'report.health.none') });
    } else {
      blocks.push(
        makeTable(
          [
            { key: 'name', label: t(language, 'report.table.name') },
            { key: 'category', label: t(language, 'report.table.category') },
            { key: 'severity', label: t(language, 'report.table.severity') },
            { key: 'message', label: t(language, 'report.table.message') },
          ],
          findings.map((finding) => [
            finding.name,
            finding.type || '—',
            labelSeverity(language, finding.severity),
            finding.message,
          ]),
          { caption: t(language, 'report.health'), compact: true, emptyText: t(language, 'report.health.none') },
        ),
      );
    }
    blocks.push(...sectionNoteBlock(snapshot.sectionNotes, 'health', language));
    addImages(blocks, screenshotBlock(attachments, (attachment) => attachment.section === 'health', language));
    sections.push(section('health', blocks));
  }

  if (settings.sections.veeam) {
    const blocks: ReportBlock[] = [];
    if (safeText(snapshot.veeam.intro)) {
      blocks.push({ type: 'paragraph', text: snapshot.veeam.intro });
    }
    blocks.push({
      type: 'kpis',
      items: [
        kpi(t(language, 'report.table.job'), formatNumber(snapshot.veeam.jobs.filter((job) => job.include).length, language)),
        kpi(t(language, 'report.metric.protected'), formatNumber(coverage.protectedCount, language), `${formatNumber(coverage.totalVms, language)} ${t(language, 'report.metric.vms').toLowerCase()}`),
        kpi(t(language, 'report.metric.coverage'), formatPct(coverage.coveragePct, language)),
        kpi(t(language, 'report.unprotected'), formatNumber(coverage.unprotectedVmNames.length, language)),
      ],
    });
    blocks.push({
      type: 'paragraph',
      text: t(language, 'report.veeamCoverageNote'),
      muted: true,
    });
    const activeJobs = snapshot.veeam.jobs.filter((job) => job.include);
    if (activeJobs.length === 0) {
      blocks.push({ type: 'callout', tone: 'warning', title: t(language, 'report.veeam'), text: t(language, 'report.noVeeamJobs') });
    } else {
      activeJobs.forEach((job, index) => {
        if (index > 0) blocks.push({ type: 'pageBreak' });
        blocks.push({ type: 'subheading', text: `${t(language, 'report.veeamLabel')} · ${job.name}` });
        const matched = coverage.matchedByJob[job.id]?.length ?? 0;
        const sourceLocation = [job.sourceFolder, job.sourceCluster, job.sourceDatastore]
          .filter(Boolean)
          .join(' · ');
        const destinationLocation = [
          job.destinationFolder,
          job.destinationCluster,
          job.destinationDatastore,
        ]
          .filter(Boolean)
          .join(' · ');
        const rows: string[][] = [
          [t(language, 'report.metric.jobType'), labelJobType(language, job.type)],
          [t(language, 'report.metric.source'), `${job.sourceSite || '—'} · ${sourceLocation || '—'}`],
          ...(job.sourceTags && job.sourceTags.length > 0
            ? [[t(language, 'report.metric.vmTags'), job.sourceTags.join(', ')]]
            : []),
          [t(language, 'report.metric.destination'), `${job.destinationSite || '—'} · ${destinationLocation || '—'}`],
          [t(language, 'report.metric.schedule'), job.schedule || '—'],
          [t(language, 'report.metric.retention'), job.retention || '—'],
          [t(language, 'report.metric.rpo'), job.rpoMinutes ? t(language, 'report.metric.rpoMinutes', { minutes: job.rpoMinutes }) : '—'],
          [t(language, 'report.metric.lastRun'), `${formatDateTime(job.lastRun, language)} · ${labelResult(language, job.lastResult)}`],
          [t(language, 'report.metric.duration'), job.lastDuration || '—'],
          [t(language, 'report.table.restore'), labelVerified(language, job.restoreVerified)],
          [t(language, 'report.metric.vms'), `${matched} / ${coverage.totalVms}`],
        ];
        blocks.push(
          makeTable(
            [
              { key: 'label', label: t(language, 'report.table.setting'), width: 32 },
              { key: 'value', label: t(language, 'report.table.value'), width: 68 },
            ],
            rows,
            { compact: true },
          ),
        );
        if (safeText(job.notes)) {
          blocks.push({ type: 'paragraph', label: t(language, 'report.metric.notes'), text: job.notes });
        }
        addImages(
          blocks,
          screenshotBlock(
            attachments,
            (attachment) =>
              attachment.section === 'veeam' &&
              attachment.entityType === 'veeamJob' &&
              attachment.entityId === job.id,
            language,
          ),
        );
      });
      if (coverage.unprotectedVmNames.length > 0) {
        const unprotected = coverage.unprotectedVmNames.slice(0, 25);
        blocks.push({ type: 'subheading', text: t(language, 'report.unprotected') });
        blocks.push({
          type: 'table',
          columns: [
            { key: 'vm', label: t(language, 'report.table.name') },
            { key: 'cluster', label: t(language, 'report.table.cluster') },
            { key: 'host', label: t(language, 'report.table.host') },
          ],
          rows: unprotected.map((name) => {
            const vm = scoped.vms.find((item) => item.name === name);
            return [name, vm?.cluster || '—', vm?.host || '—'];
          }),
          compact: true,
        });
        if (coverage.unprotectedVmNames.length > unprotected.length) {
          blocks.push({
            type: 'paragraph',
            text: t(language, 'report.coverageMore', {
              count: coverage.unprotectedVmNames.length - unprotected.length,
            }),
            muted: true,
          });
        }
      }
    }
    if (safeText(snapshot.veeam.notes)) {
      blocks.push({ type: 'callout', tone: 'info', title: t(language, 'report.sectionNotes'), text: snapshot.veeam.notes });
    }
    blocks.push(...sectionNoteBlock(snapshot.sectionNotes, 'veeam', language));
    addImages(blocks, screenshotBlock(attachments, (attachment) => attachment.section === 'veeam' && !attachment.entityType, language));
    sections.push(section('veeam', blocks));
  }

  if (settings.sections.runbooks) {
    const includedRunbooks = snapshot.runbooks.filter((entry) => entry.include);
    const blocks: ReportBlock[] = [...sectionNoteBlock(snapshot.sectionNotes, 'runbooks', language)];
    if (includedRunbooks.length > 0) {
      includedRunbooks.forEach((entry, index) => {
        if (index > 0) blocks.push({ type: 'pageBreak' });
        blocks.push({
          type: 'subheading',
          text: entry.title.trim() || t(language, 'runbooks.block'),
        });
        if (safeText(entry.description)) {
          blocks.push({ type: 'paragraph', text: entry.description });
        }
        if (entry.code.trim()) {
          blocks.push({ type: 'code', language: entry.language, code: entry.code });
        }
      });
    }
    const runbookImages = screenshotBlock(
      attachments,
      (attachment) => attachment.section === 'runbooks',
      language,
    );
    addImages(blocks, runbookImages);
    if (blocks.length > 0) {
      sections.push(section('runbooks', blocks));
    }
  }

  if (settings.sections.licensing) {
    const blocks: ReportBlock[] = [];
    blocks.push(
      makeTable(
        [
          { key: 'name', label: t(language, 'report.table.license') },
          { key: 'costUnit', label: t(language, 'report.table.costUnit') },
          { key: 'used', label: t(language, 'report.table.usedTotal'), align: 'right' },
          { key: 'expiration', label: t(language, 'report.table.expiration') },
        ],
        scoped.licenses.map((license) => [
          license.name,
          license.costUnit || '—',
          `${formatNumber(license.used, language)} / ${formatNumber(license.total, language)}`,
          license.expiration ? formatDate(license.expiration, language) : t(language, 'app.unknown'),
        ]),
        { caption: t(language, 'report.licensing.caption'), compact: true, emptyText: t(language, 'report.noData') },
      ),
    );
    blocks.push(...sectionNoteBlock(snapshot.sectionNotes, 'licensing', language));
    addImages(blocks, screenshotBlock(attachments, (attachment) => attachment.section === 'licensing', language));
    sections.push(section('licensing', blocks));
  }

  if (settings.sections.diagrams) {
    const blocks: ReportBlock[] = [];
    const diagramCandidates: Array<{
      key: keyof typeof settings.diagrams;
      diagram: (typeof diagrams)[keyof typeof diagrams];
    }> = [
      { key: 'environment', diagram: diagrams.environment },
      { key: 'storage', diagram: diagrams.storage },
      { key: 'network', diagram: diagrams.network },
      { key: 'veeam', diagram: diagrams.veeam },
    ];
    const diagramsToInclude = diagramCandidates.filter(
      (entry): entry is {
        key: keyof typeof settings.diagrams;
        diagram: NonNullable<(typeof diagrams)[keyof typeof diagrams]>;
      } => Boolean(entry.diagram) && settings.diagrams[entry.key],
    );
    if (diagramsToInclude.length === 0) {
      blocks.push({ type: 'paragraph', text: t(language, 'drawio.noData'), muted: true });
    }
    diagramsToInclude.forEach(({ diagram }) => {
      blocks.push({ type: 'subheading', text: diagram.title });
      blocks.push({
        type: 'diagram',
        diagram,
        title: diagram.title,
        caption: '',
        drawioName: `${diagramFilename(diagram)}.drawio`,
      });
      blocks.push({ type: 'pageBreak' });
    });
    if (diagramsToInclude.length > 0) blocks.pop();
    addImages(blocks, screenshotBlock(attachments, (attachment) => attachment.section === 'diagrams', language));
    sections.push(section('diagrams', blocks));
  }

  if (settings.sections.appendix) {
    const blocks: ReportBlock[] = [];
    if (scoped.resourcePools.length > 0) {
      blocks.push({ type: 'subheading', text: t(language, 'report.appendix.resourcePools') });
      blocks.push(
        makeTable(
          [
            { key: 'path', label: t(language, 'report.table.name') },
            { key: 'vms', label: t(language, 'report.table.vms'), align: 'right' },
            { key: 'vcpu', label: t(language, 'report.table.vcpu'), align: 'right' },
            { key: 'memory', label: t(language, 'report.table.memory'), align: 'right' },
          ],
          scoped.resourcePools.map((pool) => [
            pool.path || pool.name,
            formatNumber(pool.vmTotalCount, language),
            formatNumber(pool.vcpuCount, language),
            formatMiB(pool.memoryConfiguredMiB, language),
          ]),
          { compact: true },
        ),
      );
    }
    if (scoped.hbas.length > 0 || scoped.hostNics.length > 0) {
      blocks.push({ type: 'subheading', text: t(language, 'report.appendix.hardware') });
      blocks.push(
        makeTable(
          [
            { key: 'host', label: t(language, 'report.table.host') },
            { key: 'nics', label: t(language, 'report.table.nics'), align: 'right' },
            { key: 'hbas', label: t(language, 'report.table.hbas'), align: 'right' },
            { key: 'status', label: t(language, 'report.table.status') },
          ],
          scoped.hosts.map((host) => {
            const nics = scoped.hostNics.filter((nic) => nic.host === host.name);
            const hbas = scoped.hbas.filter((hba) => hba.host === host.name);
            const down = nics.filter((nic) => !nic.speedMbps && nic.duplex.toLowerCase().includes('down')).length;
            return [
              host.name,
              formatNumber(nics.length, language),
              formatNumber(hbas.length, language),
              down > 0 ? t(language, 'report.status.down') : t(language, 'report.status.ok'),
            ];
          }),
          { compact: true },
        ),
      );
    }
    blocks.push({ type: 'subheading', text: t(language, 'report.appendix.glossary') });
    blocks.push({ type: 'paragraph', text: t(language, 'report.appendix.glossaryBody') });
    if (safeText(settings.narrative.closing)) {
      blocks.push({ type: 'subheading', text: t(language, 'report.closing') });
      blocks.push({ type: 'paragraph', text: settings.narrative.closing });
    }
    blocks.push(...sectionNoteBlock(snapshot.sectionNotes, 'appendix', language));
    addImages(blocks, screenshotBlock(attachments, (attachment) => attachment.section === 'appendix', language));
    sections.push(section('appendix', blocks));
  }

  return {
    meta: {
      title: settings.title || t(language, 'report.cover.titleFallback'),
      subtitle: settings.subtitle,
      customer: settings.customerName || t(language, 'report.cover.customerFallback'),
      preparedBy: settings.preparedBy || t(language, 'report.cover.preparedByFallback'),
      preparedFor: settings.preparedFor || settings.customerName,
      reportDate: settings.reportDate,
      version: settings.version,
      classification: settings.classification,
      language,
      accentColor: settings.accentColor,
      generatedAt: new Date().toISOString(),
      logoAttachmentId: settings.logoImageId,
      documentControl: settings.documentControl,
      source: dataset.source,
      settings,
    },
    sections,
    stats,
    coverage,
    diagrams: [diagrams.environment, diagrams.storage, diagrams.network, diagrams.veeam].filter(
      (diagram): diagram is NonNullable<typeof diagram> => Boolean(diagram),
    ),
    dataset,
    scopedDataset: scoped,
    attachmentIds: attachments
      .filter((attachment) => attachment.kind === 'screenshot')
      .map((attachment) => attachment.id),
  };
}
