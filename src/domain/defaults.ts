import {
  type EntityNote,
  type ReportSectionId,
  type ReportSettings,
  REPORT_SECTION_ORDER,
  type VeeamConfig,
  type VeeamJob,
  type WorkspaceSnapshot,
} from './types';

export const APP_VERSION = '0.1.0';

export const DEFAULT_ACCENT = '#0f766e';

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
  };
}

export function newVeeamJob(partial: Partial<VeeamJob> = {}): VeeamJob {
  return {
    id: crypto.randomUUID(),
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
    clusterNotes: {},
    hostNotes: {},
    sectionNotes: {},
    veeam: defaultVeeam(),
    attachments: [],
  };
}
