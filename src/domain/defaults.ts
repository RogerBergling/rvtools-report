import {
  type EntityNote,
  type Language,
  type ReportSectionId,
  type ReportSettings,
  REPORT_SECTION_ORDER,
  type VeeamConfig,
  type VeeamJob,
  type WorkspaceSnapshot,
} from './types';
import { newId } from '../lib/ids';

export const APP_VERSION = '0.1.0';

export const DEFAULT_ACCENT = '#0f766e';

const LEGACY_DEFAULT_TITLES = ['vSphere-miljörapport'];

const DEFAULT_REPORT_COPY: Record<
  Language,
  {
    title: string;
    subtitle: string;
    classification: string;
    documentControl: Record<string, { label: string; value: string }>;
  }
> = {
  en: {
    title: 'vSphere Environment Report',
    subtitle: 'Infrastructure assessment and operational review',
    classification: 'Confidential — Customer',
    documentControl: {
      status: { label: 'Status', value: 'Draft' },
      distribution: { label: 'Distribution', value: 'Customer' },
      reviewed: { label: 'Reviewed by', value: '' },
    },
  },
  sv: {
    title: 'vSphere Documentation',
    subtitle: 'Infrastrukturutvärdering och driftöversikt',
    classification: 'Konfidentiellt — Kund',
    documentControl: {
      status: { label: 'Status', value: 'Utkast' },
      distribution: { label: 'Distribution', value: 'Kund' },
      reviewed: { label: 'Granskad av', value: '' },
    },
  },
};

/**
 * When the report language changes, translate the shipped default title,
 * subtitle, classification and document-control rows. Custom customer text is
 * never overwritten.
 */
export function localizeReportDefaults(settings: ReportSettings): ReportSettings {
  const target = DEFAULT_REPORT_COPY[settings.language];
  const other = DEFAULT_REPORT_COPY[settings.language === 'sv' ? 'en' : 'sv'];
  const useTitle =
    !settings.title ||
    [other.title, target.title, ...LEGACY_DEFAULT_TITLES].includes(settings.title);
  const useSubtitle =
    !settings.subtitle || [other.subtitle, target.subtitle].includes(settings.subtitle);
  const useClassification =
    !settings.classification ||
    [other.classification, target.classification].includes(settings.classification);
  return {
    ...settings,
    title: useTitle ? target.title : settings.title,
    subtitle: useSubtitle ? target.subtitle : settings.subtitle,
    classification: useClassification ? target.classification : settings.classification,
    documentControl: settings.documentControl.map((row) => {
      const en = DEFAULT_REPORT_COPY.en.documentControl[row.id];
      const sv = DEFAULT_REPORT_COPY.sv.documentControl[row.id];
      if (!en || !sv) return row;
      const label = [en.label, sv.label].includes(row.label) ? target.documentControl[row.id].label : row.label;
      const value =
        [en.value, sv.value].includes(row.value) ? target.documentControl[row.id].value : row.value;
      return { ...row, label, value };
    }),
  };
}

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function emptyEntityNote(): EntityNote {
  return {
    include: true,
    summary: '',
    configuration: '',
    recommendations: '',
    customFields: [],
  };
}

export function defaultSections(): Record<ReportSectionId, boolean> {
  return Object.fromEntries(REPORT_SECTION_ORDER.map((id) => [id, true])) as Record<
    ReportSectionId,
    boolean
  >;
}

export function defaultSettings(): ReportSettings {
  return {
    language: 'en',
    title: 'vSphere Environment Report',
    subtitle: 'Infrastructure assessment and operational review',
    customerName: '',
    preparedBy: '',
    preparedFor: '',
    reportDate: todayIso(),
    version: '1.0',
    classification: 'Confidential — Customer',
    accentColor: DEFAULT_ACCENT,
    logoImageId: null,
    documentControl: [
      { id: 'status', label: 'Status', value: 'Draft' },
      { id: 'distribution', label: 'Distribution', value: 'Customer' },
      { id: 'reviewed', label: 'Reviewed by', value: '' },
    ],
    sections: defaultSections(),
    filters: {
      datacenters: [],
      clusters: [],
      powerStates: [],
      includeTemplates: false,
      includeReplicas: true,
      excludePatterns: '',
      includeAnnotations: false,
      hideIps: false,
      hideSerialNumbers: true,
    },
    vmColumns: [
      'name',
      'powerState',
      'cluster',
      'cpus',
      'memoryMiB',
      'provisionedMiB',
      'guestOs',
    ],
    hostDetailPages: true,
    autoSummary: true,
    narrative: {
      executiveSummary: '',
      scope: '',
      methodology: '',
      recommendations: '',
      nextSteps: '',
      closing: '',
    },
    redaction: {
      alwaysOmitLicenseKeys: true,
      omitHostSerials: true,
      omitIpAddresses: false,
      omitAnnotations: true,
    },
    diagrams: {
      environment: true,
      storage: true,
      network: true,
      veeam: true,
    },
    attachmentIds: [],
  };
}

export function defaultVeeam(): VeeamConfig {
  return {
    intro: '',
    notes: '',
    jobs: [],
    targets: [],
    customFolders: [],
  };
}

export function newVeeamJob(partial: Partial<VeeamJob> = {}): VeeamJob {
  return {
    id: newId(),
    include: true,
    name: 'New replication job',
    type: 'replication',
    sourceSite: '',
    sourcePlatform: 'VMware vSphere',
    sourceFolder: '',
    sourceCluster: '',
    sourceDatastore: '',
    destinationSite: '',
    destinationPlatform: 'VMware vSphere',
    destinationFolder: '',
    destinationCluster: '',
    destinationDatastore: '',
    schedule: '',
    retention: '',
    rpoMinutes: null,
    lastRun: '',
    lastResult: 'unknown',
    lastDuration: '',
    restoreVerified: 'unknown',
    vmNames: [],
    vmPatterns: '',
    sourceTags: [],
    notes: '',
    ...partial,
  };
}

export function defaultSnapshot(): WorkspaceSnapshot {
  return {
    schemaVersion: 1,
    appVersion: APP_VERSION,
    savedAt: new Date().toISOString(),
    dataset: null,
    settings: defaultSettings(),
    datacenterNotes: {},
    clusterNotes: {},
    hostNotes: {},
    sectionNotes: {},
    veeam: defaultVeeam(),
    runbooks: [],
    attachments: [],
  };
}
