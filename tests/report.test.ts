import { describe, expect, it } from 'vitest';
import { createDemoWorkspace } from '../src/demo/demo';
import { defaultSettings, localizeReportDefaults, newVeeamJob } from '../src/domain/defaults';
import {
  clusterStats,
  environmentStats,
  isReplicaName,
  jobMatchesVm,
  scopeDataset,
  veeamCoverage,
} from '../src/domain/metrics';
import { buildReportDocument } from '../src/report/build';
import { diagramToDrawio, diagramToSvg, buildDiagramSet } from '../src/diagrams';
import { dictionaryKeys } from '../src/lib/i18n';
import { buildDocxBlob } from '../src/export/docx';
import JSZip from 'jszip';

describe('report metrics', () => {
  const workspace = createDemoWorkspace();
  const dataset = workspace.dataset!;
  const settings = defaultSettings();
  const scoped = scopeDataset(dataset, settings.filters);

  it('excludes templates by default and keeps replicas scoped', () => {
    expect(dataset.vms).toHaveLength(20);
    expect(scoped.vms).toHaveLength(19);
    expect(scoped.vms.some((vm) => vm.template)).toBe(false);
    expect(scoped.vms.some((vm) => isReplicaName(vm.name))).toBe(true);
  });

  it('filters by cluster and excludes patterns', () => {
    const filtered = scopeDataset(dataset, {
      ...settings.filters,
      clusters: ['PROD-CLUSTER'],
      excludePatterns: 'APP-*',
    });
    expect(filtered.vms.length).toBeGreaterThan(0);
    expect(filtered.vms.every((vm) => vm.cluster === 'PROD-CLUSTER')).toBe(true);
    expect(filtered.vms.some((vm) => vm.name.startsWith('APP-'))).toBe(false);
  });

  it('computes environment and cluster capacity', () => {
    const stats = environmentStats(scoped);
    expect(stats.vms).toBe(19);
    expect(stats.hosts).toBe(4);
    expect(stats.clusters).toBe(2);
    expect(stats.storageCapacityMiB).toBeGreaterThan(0);
    const cluster = clusterStats(scoped, 'PROD-CLUSTER');
    expect(cluster.hostCount).toBe(2);
    expect(cluster.vmCount).toBe(11);
    expect(cluster.vcpu).toBeGreaterThan(0);
  });

  it('matches VMs by tag for tag-based replication jobs', () => {
    const job = newVeeamJob({ sourceTags: ['sql'], sourceFolder: '', vmNames: [], vmPatterns: '' });
    const matched = scoped.vms.filter((vm) => jobMatchesVm(job, vm)).map((vm) => vm.name);
    expect(matched).toEqual(expect.arrayContaining(['DB-01', 'SQL-01', 'SQL-02']));
    expect(matched).not.toContain('APP-01');
  });

  it('excludes replica targets from Veeam coverage', () => {
    const coverage = veeamCoverage(scoped, workspace.veeam.jobs);
    expect(coverage.totalVms).toBe(11);
    expect(coverage.protectedCount).toBe(9);
    expect(coverage.unprotectedVmNames).not.toContain('APP-01_replica');
    expect(coverage.coveragePct).toBeCloseTo(81.8, 1);
  });
});

describe('localised defaults', () => {
  it('translates the shipped report title, subtitle and classification for Swedish', () => {
    const settings = localizeReportDefaults({ ...defaultSettings(), language: 'sv' });
    expect(settings.title).toBe('vSphere-miljörapport');
    expect(settings.subtitle).toBe('Infrastrukturutvärdering och driftöversikt');
    expect(settings.classification).toBe('Konfidentiellt — Kund');
    expect(settings.documentControl.find((row) => row.id === 'status')?.value).toBe('Utkast');
  });

  it('does not overwrite custom customer text', () => {
    const custom = { ...defaultSettings(), customerName: 'Acme AB', title: 'Min egen titel' };
    const settings = localizeReportDefaults({ ...custom, language: 'sv' });
    expect(settings.title).toBe('Min egen titel');
    expect(settings.subtitle).toBe('Infrastrukturutvärdering och driftöversikt');
  });
});

describe('report document', () => {
  const workspace = createDemoWorkspace();

  it('includes enabled sections and respects disabled ones', () => {
    const document = buildReportDocument({ snapshot: workspace })!;
    expect(document).not.toBeNull();
    expect(document.sections.some((section) => section.id === 'executiveSummary')).toBe(true);
    expect(document.sections.some((section) => section.id === 'diagrams')).toBe(true);
    const disabled = buildReportDocument({
      snapshot: {
        ...workspace,
        settings: {
          ...workspace.settings,
          sections: {
            ...workspace.settings.sections,
            veeam: false,
            diagrams: false,
          },
        },
      },
    })!;
    expect(disabled.sections.some((section) => section.id === 'veeam')).toBe(false);
    expect(disabled.sections.some((section) => section.id === 'diagrams')).toBe(false);
  });

  it('does not describe how the report was created', () => {
    const swedish = buildReportDocument({
      snapshot: {
        ...workspace,
        settings: { ...workspace.settings, language: 'sv' },
      },
    })!;
    const visible = JSON.stringify(
      swedish.sections.map((section) => ({ title: section.title, blocks: section.blocks })),
    );
    expect(swedish.meta.title).toBe('vSphere-miljörapport');
    expect(visible).not.toMatch(/tolkades lokalt|RVTools-arbetsboken|Datakällor|Om rapporten|normaliserades/i);
    expect(visible).not.toMatch(/Generated with|Data sources|About this report|normalised/i);
  });

  it('never puts license keys in report content', () => {
    const document = buildReportDocument({ snapshot: workspace })!;
    expect(JSON.stringify(document)).not.toContain('SECRET');
    expect(JSON.stringify(document)).not.toContain('licenseKey');
  });

  it('generates a valid Word document', async () => {
    const document = buildReportDocument({ snapshot: workspace })!;
    const blob = await buildDocxBlob(document, {
      images: new Map(),
      diagrams: new Map(),
    });
    expect(blob.size).toBeGreaterThan(10_000);
    const zip = await JSZip.loadAsync(blob);
    const xml = await zip.file('word/document.xml')!.async('string');
    expect(xml).toContain('Executive summary');
    expect(xml).toContain('Backup and replication');
    expect(xml).not.toContain('SECRET-LICENSE');
    expect(xml).not.toContain('Generated with');
    expect(xml).not.toContain('About this report');
  });

  it('builds a clean draw.io XML file that parses', () => {
    const coverage = veeamCoverage(workspace.dataset!, workspace.veeam.jobs);
    const diagrams = buildDiagramSet(
      workspace.dataset!,
      workspace.settings,
      coverage,
      workspace.veeam.jobs,
    );
    for (const diagram of Object.values(diagrams)) {
      if (!diagram) continue;
      const xml = diagramToDrawio(diagram);
      expect(xml).toContain('<mxfile');
      expect(xml).toContain('</mxfile>');
      expect(xml).not.toContain('RVTools<');
      expect(diagramToSvg(diagram)).toContain('<svg');
    }
  });
});

describe('translations', () => {
  it('has the same keys in English and Swedish', () => {
    expect(dictionaryKeys('sv')).toEqual(dictionaryKeys('en'));
  });
});
