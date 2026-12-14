import { z } from 'zod';
import {
  APP_SCHEMA_VERSION,
  REPORT_SECTION_ORDER,
  type Dataset,
  type WorkspaceSnapshot,
} from '../domain/types';
import { defaultSettings, defaultVeeam } from '../domain/defaults';

const str = z.string().max(200_000);
const num = z.number().finite();
const id = z.string().min(1).max(120);
const isoDate = z.string().max(40).nullable();
const sectionEnum = z.enum(REPORT_SECTION_ORDER as [string, ...string[]]);

const sourceSchema = z.object({
  fileName: z.string().max(500),
  fileSizeBytes: num,
  importedAt: z.string().max(50),
  rvtoolsMajor: z.string().max(40),
  rvtoolsVersion: z.string().max(80),
  exportDate: isoDate,
  vCenterName: z.string().max(500),
  vCenterVersion: z.string().max(100),
  vCenterBuild: z.string().max(100),
  vCenterFullName: z.string().max(500),
  vCenterApiVersion: z.string().max(100),
  vCenterUuid: z.string().max(200),
  isDemo: z.boolean(),
});

const vmSchema = z.object({
  id,
  name: z.string().max(1_000),
  powerState: z.string().max(80),
  template: z.boolean(),
  dnsName: z.string().max(1_000),
  primaryIp: z.string().max(500),
  guestState: z.string().max(200),
  heartbeat: z.string().max(100),
  connectionState: z.string().max(100),
  consolidationNeeded: z.boolean(),
  cpus: num,
  memoryMiB: num,
  provisionedMiB: num,
  inUseMiB: num,
  unsharedMiB: num,
  diskCount: num,
  nicCount: num,
  folder: z.string().max(2_000),
  datacenter: z.string().max(500),
  cluster: z.string().max(500),
  host: z.string().max(500),
  guestOs: z.string().max(1_000),
  toolsOs: z.string().max(1_000),
  toolsStatus: z.string().max(100),
  toolsVersion: z.string().max(100),
  toolsUpgradeable: z.string().max(100),
  creationDate: isoDate,
  hwVersion: z.string().max(100),
  firmware: z.string().max(100),
  uuid: z.string().max(200),
  smbiosUuid: z.string().max(200),
  vmId: z.string().max(200),
  annotation: str,
  tags: z.array(z.string().max(500)).max(1_000).default([]),
  networks: z.array(z.string().max(1_000)).max(1_000),
  ips: z.array(z.string().max(500)).max(1_000),
  macs: z.array(z.string().max(100)).max(1_000),
  snapshotCount: num,
  snapshotSizeMiB: num,
  latestSnapshotAt: isoDate,
  healthCount: num,
});

const hostSchema = z.object({
  id,
  name: z.string().max(500),
  datacenter: z.string().max(500),
  cluster: z.string().max(500),
  model: z.string().max(500),
  vendor: z.string().max(500),
  serial: z.string().max(500),
  cpuModel: z.string().max(1_000),
  cpuSpeedMhz: num,
  cpuCores: num,
  cpuThreads: num,
  memoryMiB: num,
  cpuUsagePct: num,
  memoryUsagePct: num,
  vmCount: num,
  vmTotalCount: num,
  vcpuCount: num,
  vramMiB: num,
  esxiVersion: z.string().max(500),
  bootTime: isoDate,
  dnsServers: z.string().max(2_000),
  ntpServers: z.string().max(2_000),
  ntpRunning: z.boolean(),
  timeZone: z.string().max(200),
  biosVersion: z.string().max(200),
  biosDate: isoDate,
  certificateExpiry: isoDate,
  certificateStatus: z.string().max(100),
  maintenanceMode: z.boolean(),
  quarantineMode: z.boolean(),
  currentEvc: z.string().max(200),
  maxEvc: z.string().max(200),
  powerPolicy: z.string().max(500),
  hbaCount: num,
  nicCount: num,
  uuid: z.string().max(200),
});

const clusterSchema = z.object({
  id,
  name: z.string().max(500),
  datacenter: z.string().max(500),
  configStatus: z.string().max(100),
  overallStatus: z.string().max(100),
  hostCount: num,
  effectiveHostCount: num,
  cpuCores: num,
  cpuThreads: num,
  cpuMhz: num,
  effectiveCpuMhz: num,
  memoryMiB: num,
  effectiveMemoryMiB: num,
  haEnabled: z.boolean(),
  haFailoverLevel: num,
  admissionControlEnabled: z.boolean(),
  hostMonitoring: z.string().max(200),
  isolationResponse: z.string().max(200),
  restartPriority: z.string().max(200),
  drsEnabled: z.boolean(),
  drsBehavior: z.string().max(200),
  dpmEnabled: z.boolean(),
  vmMonitoring: z.string().max(200),
  vMotionCount: num,
});

const datastoreSchema = z.object({
  id,
  name: z.string().max(1_000),
  type: z.string().max(100),
  accessible: z.boolean(),
  vmCount: num,
  vmTotalCount: num,
  capacityMiB: num,
  provisionedMiB: num,
  inUseMiB: num,
  freeMiB: num,
  freePct: num,
  hosts: z.array(z.string().max(500)).max(10_000),
  clusterNames: z.array(z.string().max(500)).max(1_000),
  version: z.string().max(100),
  siocEnabled: z.boolean(),
  url: z.string().max(2_000),
});

const portGroupSchema = z.object({
  id,
  name: z.string().max(1_000),
  vlans: z.array(z.string().max(100)).max(100),
  switches: z.array(z.string().max(500)).max(1_000),
  hosts: z.array(z.string().max(500)).max(10_000),
  vmCount: num,
  promiscuous: z.boolean(),
  macChanges: z.boolean(),
  forgedTransmits: z.boolean(),
  mtu: num,
});

const vmkSchema = z.object({
  id,
  host: z.string().max(500),
  cluster: z.string().max(500),
  portGroup: z.string().max(1_000),
  device: z.string().max(200),
  ip: z.string().max(200),
  subnetMask: z.string().max(200),
  gateway: z.string().max(200),
  mtu: num,
  mac: z.string().max(100),
});

const switchSchema = z.object({
  id,
  host: z.string().max(500),
  cluster: z.string().max(500),
  name: z.string().max(500),
  ports: num,
  freePorts: num,
  mtu: num,
  promiscuous: z.boolean(),
  macChanges: z.boolean(),
  forgedTransmits: z.boolean(),
});

const nicSchema = z.object({
  id,
  host: z.string().max(500),
  cluster: z.string().max(500),
  device: z.string().max(200),
  driver: z.string().max(200),
  speedMbps: num,
  duplex: z.string().max(100),
  mac: z.string().max(100),
  switchName: z.string().max(500),
  pci: z.string().max(200),
});

const hbaSchema = z.object({
  id,
  host: z.string().max(500),
  cluster: z.string().max(500),
  device: z.string().max(200),
  type: z.string().max(200),
  status: z.string().max(100),
  driver: z.string().max(200),
  model: z.string().max(500),
  wwn: z.string().max(500),
});

const snapshotSchema = z.object({
  id,
  vm: z.string().max(1_000),
  vmId: z.string().max(200),
  name: z.string().max(2_000),
  createdAt: isoDate,
  sizeMiB: num,
  totalSizeMiB: num,
  state: z.string().max(100),
  quiesced: z.boolean(),
  cluster: z.string().max(500),
  host: z.string().max(500),
  folder: z.string().max(2_000),
});

const healthSchema = z.object({
  id,
  name: z.string().max(1_000),
  message: z.string().max(20_000),
  type: z.string().max(200),
  severity: z.enum(['critical', 'warning', 'info']),
});

const licenseSchema = z.object({
  id,
  name: z.string().max(1_000),
  costUnit: z.string().max(500),
  total: num,
  used: num,
  expiration: isoDate,
  features: z.array(z.string().max(2_000)).max(1_000),
});

const resourcePoolSchema = z.object({
  id,
  name: z.string().max(1_000),
  path: z.string().max(2_000),
  status: z.string().max(100),
  vmTotalCount: num,
  vmCount: num,
  vcpuCount: num,
  cpuUsageMhz: num,
  memoryConfiguredMiB: num,
  memoryUsageMib: num,
});

export const datasetSchema: z.ZodType<Dataset> = z.object({
  schemaVersion: z.literal(APP_SCHEMA_VERSION),
  source: sourceSchema,
  datacenters: z.array(z.string().max(500)).max(10_000),
  clusters: z.array(clusterSchema).max(10_000),
  hosts: z.array(hostSchema).max(10_000),
  vms: z.array(vmSchema).max(50_000),
  datastores: z.array(datastoreSchema).max(50_000),
  portGroups: z.array(portGroupSchema).max(100_000),
  vmkAdapters: z.array(vmkSchema).max(100_000),
  hostSwitches: z.array(switchSchema).max(100_000),
  hostNics: z.array(nicSchema).max(100_000),
  hbas: z.array(hbaSchema).max(100_000),
  snapshots: z.array(snapshotSchema).max(250_000),
  health: z.array(healthSchema).max(100_000),
  licenses: z.array(licenseSchema).max(10_000),
  resourcePools: z.array(resourcePoolSchema).max(50_000),
  warnings: z.array(z.string().max(20_000)).max(1_000),
}) as z.ZodType<Dataset>;

const entityNoteSchema = z.object({
  include: z.boolean(),
  summary: str,
  configuration: str,
  recommendations: str,
  customFields: z
    .array(
      z.object({
        id: z.string().max(120),
        label: z.string().max(500),
        value: z.string().max(20_000),
      }),
    )
    .max(100),
});

const documentControlSchema = z.object({
  id: z.string().max(120),
  label: z.string().max(500),
  value: z.string().max(5_000),
});

const vmColumnEnum = z.enum([
  'name',
  'powerState',
  'cluster',
  'host',
  'cpus',
  'memoryMiB',
  'provisionedMiB',
  'inUseMiB',
  'guestOs',
  'primaryIp',
  'toolsStatus',
  'snapshotCount',
  'folder',
]);

const settingsSchema = z.object({
  language: z.enum(['en', 'sv']),
  title: z.string().max(500),
  subtitle: z.string().max(1_000),
  customerName: z.string().max(500),
  preparedBy: z.string().max(500),
  preparedFor: z.string().max(500),
  reportDate: z.string().max(40),
  version: z.string().max(100),
  classification: z.string().max(500),
  accentColor: z.string().regex(/^#[0-9a-f]{6}$/i),
  logoImageId: z.string().max(120).nullable(),
  documentControl: z.array(documentControlSchema).max(50),
  sections: z.record(z.string().max(100), z.boolean()),
  filters: z.object({
    datacenters: z.array(z.string().max(500)).max(1_000),
    clusters: z.array(z.string().max(500)).max(10_000),
    powerStates: z.array(z.string().max(100)).max(50),
    includeTemplates: z.boolean(),
    includeReplicas: z.boolean(),
    excludePatterns: z.string().max(5_000),
    includeAnnotations: z.boolean(),
    hideIps: z.boolean(),
    hideSerialNumbers: z.boolean(),
  }),
  vmColumns: z.array(vmColumnEnum).min(1).max(13),
  hostDetailPages: z.boolean(),
  autoSummary: z.boolean(),
  narrative: z.object({
    executiveSummary: str,
    scope: str,
    methodology: str,
    recommendations: str,
    nextSteps: str,
    closing: str,
  }),
  redaction: z.object({
    alwaysOmitLicenseKeys: z.literal(true),
    omitHostSerials: z.boolean(),
    omitIpAddresses: z.boolean(),
    omitAnnotations: z.boolean(),
  }),
  diagrams: z.object({
    environment: z.boolean(),
    storage: z.boolean(),
    network: z.boolean(),
    veeam: z.boolean(),
  }),
  attachmentIds: z.array(z.string().max(120)).max(1_000),
});

const veeamJobSchema = z.object({
  id: z.string().max(120),
  include: z.boolean(),
  name: z.string().max(500),
  type: z.enum(['replication', 'backupCopy']),
  sourceSite: z.string().max(500),
  sourcePlatform: z.string().max(500),
  sourceFolder: z.string().max(2_000),
  sourceCluster: z.string().max(500),
  sourceDatastore: z.string().max(1_000),
  destinationSite: z.string().max(500),
  destinationPlatform: z.string().max(500),
  destinationFolder: z.string().max(2_000),
  destinationCluster: z.string().max(500),
  destinationDatastore: z.string().max(1_000),
  schedule: z.string().max(1_000),
  retention: z.string().max(1_000),
  rpoMinutes: num.nullable(),
  lastRun: z.string().max(200),
  lastResult: z.enum(['success', 'warning', 'failed', 'unknown']),
  lastDuration: z.string().max(200),
  restoreVerified: z.enum(['yes', 'no', 'unknown']),
  vmNames: z.array(z.string().max(1_000)).max(50_000),
  vmPatterns: z.string().max(20_000),
  sourceTags: z.array(z.string().max(500)).max(1_000).default([]),
  notes: str,
});

const runbookSchema = z.object({
  id: z.string().max(120),
  include: z.boolean(),
  title: z.string().max(1_000),
  language: z.enum(['powershell', 'bash', 'text', 'yaml', 'json', 'ini', 'haproxy', 'other']),
  description: z.string().max(20_000),
  code: z.string().max(2_000_000),
});

const attachmentSchema = z.object({
  id: z.string().regex(/^[A-Za-z0-9_-]{1,120}$/),
  kind: z.enum(['screenshot', 'logo']),
  section: z.union([sectionEnum, z.literal('branding')]),
  entityType: z.enum(['datacenter', 'cluster', 'host', 'veeamJob']).optional(),
  entityId: z.string().max(500).optional(),
  caption: z.string().max(1_000),
  alt: z.string().max(2_000),
  notes: z.string().max(20_000).default(''),
  mime: z.string().max(100),
  width: num,
  height: num,
  bytes: num,
  createdAt: z.string().max(50),
});

export const workspaceSchema: z.ZodType<WorkspaceSnapshot> = z.object({
  schemaVersion: z.literal(APP_SCHEMA_VERSION),
  appVersion: z.string().max(50),
  savedAt: z.string().max(50),
  dataset: datasetSchema.nullable(),
  settings: settingsSchema,
  datacenterNotes: z.record(z.string().max(500), entityNoteSchema).default({}),
  clusterNotes: z.record(z.string().max(500), entityNoteSchema),
  hostNotes: z.record(z.string().max(500), entityNoteSchema),
  sectionNotes: z.record(z.string().max(100), z.string().max(100_000)),
  veeam: z.object({
    intro: str,
    notes: str,
    jobs: z.array(veeamJobSchema).max(10_000),
    targets: z
      .array(
        z.object({
          id: z.string().max(120),
          site: z.string().max(500),
          folder: z.string().max(2_000),
          cluster: z.string().max(500),
          datastore: z.string().max(1_000),
        }),
      )
      .max(1_000)
      .default([]),
    customFolders: z.array(z.string().max(2_000)).max(1_000).default([]),
  }),
  runbooks: z.array(runbookSchema).max(1_000).default([]),
  attachments: z.array(attachmentSchema).max(5_000),
}) as z.ZodType<WorkspaceSnapshot>;

export interface ValidatedConfig {
  snapshot: WorkspaceSnapshot;
  warnings: string[];
}

export function validateWorkspaceSnapshot(raw: unknown): ValidatedConfig {
  const parsed = workspaceSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error(parsed.error.issues.slice(0, 5).map((issue) => issue.path.join('.')).join(', '));
  }
  const snapshot = parsed.data;
  const defaults = defaultSettings();
  const warnings: string[] = [];
  const sections = { ...defaults.sections, ...snapshot.settings.sections };
  const settings = {
    ...defaults,
    ...snapshot.settings,
    sections: Object.fromEntries(
      REPORT_SECTION_ORDER.map((section) => [section, Boolean(sections[section])]),
    ) as WorkspaceSnapshot['settings']['sections'],
    documentControl:
      snapshot.settings.documentControl.length > 0
        ? snapshot.settings.documentControl
        : defaults.documentControl,
  };
  if (!snapshot.settings.logoImageId) {
    settings.logoImageId = null;
  }
  if (snapshot.settings.attachmentIds.some((idValue) => !snapshot.attachments.some((a) => a.id === idValue))) {
    warnings.push('Some attachment references were missing and have been removed.');
    settings.attachmentIds = snapshot.settings.attachmentIds.filter((idValue) =>
      snapshot.attachments.some((a) => a.id === idValue),
    );
  }
  const veeam = {
    ...defaultVeeam(),
    ...snapshot.veeam,
    jobs: snapshot.veeam.jobs,
  };
  return {
    snapshot: { ...snapshot, settings, veeam },
    warnings,
  };
}
