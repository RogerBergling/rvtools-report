export const APP_NAME = 'RVTools Report';
export const APP_SCHEMA_VERSION = 1;

export type Language = 'en' | 'sv';
export type ThemeMode = 'dark' | 'light';
export type Severity = 'critical' | 'warning' | 'info';
export type ReportSectionId =
  | 'cover'
  | 'documentControl'
  | 'executiveSummary'
  | 'environment'
  | 'datacenters'
  | 'clusters'
  | 'hosts'
  | 'storage'
  | 'network'
  | 'vmInventory'
  | 'snapshots'
  | 'tools'
  | 'health'
  | 'veeam'
  | 'runbooks'
  | 'licensing'
  | 'diagrams'
  | 'appendix';

export const REPORT_SECTION_ORDER: ReportSectionId[] = [
  'cover',
  'documentControl',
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

export interface RvSourceInfo {
  fileName: string;
  fileSizeBytes: number;
  importedAt: string;
  rvtoolsMajor: string;
  rvtoolsVersion: string;
  exportDate: string | null;
  vCenterName: string;
  vCenterVersion: string;
  vCenterBuild: string;
  vCenterFullName: string;
  vCenterApiVersion: string;
  vCenterUuid: string;
  isDemo: boolean;
}

export interface RvVm {
  id: string;
  name: string;
  powerState: string;
  template: boolean;
  dnsName: string;
  primaryIp: string;
  guestState: string;
  heartbeat: string;
  connectionState: string;
  consolidationNeeded: boolean;
  cpus: number;
  memoryMiB: number;
  provisionedMiB: number;
  inUseMiB: number;
  unsharedMiB: number;
  diskCount: number;
  nicCount: number;
  folder: string;
  datacenter: string;
  cluster: string;
  host: string;
  guestOs: string;
  toolsOs: string;
  toolsStatus: string;
  toolsVersion: string;
  toolsUpgradeable: string;
  creationDate: string | null;
  hwVersion: string;
  firmware: string;
  uuid: string;
  smbiosUuid: string;
  vmId: string;
  annotation: string;
  tags: string[];
  networks: string[];
  ips: string[];
  macs: string[];
  snapshotCount: number;
  snapshotSizeMiB: number;
  latestSnapshotAt: string | null;
  healthCount: number;
}

export interface RvHost {
  id: string;
  name: string;
  datacenter: string;
  cluster: string;
  model: string;
  vendor: string;
  serial: string;
  cpuModel: string;
  cpuSpeedMhz: number;
  cpuCores: number;
  cpuThreads: number;
  memoryMiB: number;
  cpuUsagePct: number;
  memoryUsagePct: number;
  vmCount: number;
  vmTotalCount: number;
  vcpuCount: number;
  vramMiB: number;
  esxiVersion: string;
  bootTime: string | null;
  dnsServers: string;
  ntpServers: string;
  ntpRunning: boolean;
  timeZone: string;
  biosVersion: string;
  biosDate: string | null;
  certificateExpiry: string | null;
  certificateStatus: string;
  maintenanceMode: boolean;
  quarantineMode: boolean;
  currentEvc: string;
  maxEvc: string;
  powerPolicy: string;
  hbaCount: number;
  nicCount: number;
  uuid: string;
}

export interface RvCluster {
  id: string;
  name: string;
  datacenter: string;
  configStatus: string;
  overallStatus: string;
  hostCount: number;
  effectiveHostCount: number;
  cpuCores: number;
  cpuThreads: number;
  cpuMhz: number;
  effectiveCpuMhz: number;
  memoryMiB: number;
  effectiveMemoryMiB: number;
  haEnabled: boolean;
  haFailoverLevel: number;
  admissionControlEnabled: boolean;
  hostMonitoring: string;
  isolationResponse: string;
  restartPriority: string;
  drsEnabled: boolean;
  drsBehavior: string;
  dpmEnabled: boolean;
  vmMonitoring: string;
  vMotionCount: number;
}

export interface RvDatastore {
  id: string;
  name: string;
  type: string;
  accessible: boolean;
  vmCount: number;
  vmTotalCount: number;
  capacityMiB: number;
  provisionedMiB: number;
  inUseMiB: number;
  freeMiB: number;
  freePct: number;
  hosts: string[];
  clusterNames: string[];
  version: string;
  siocEnabled: boolean;
  url: string;
}

export interface RvPortGroup {
  id: string;
  name: string;
  vlans: string[];
  switches: string[];
  hosts: string[];
  vmCount: number;
  promiscuous: boolean;
  macChanges: boolean;
  forgedTransmits: boolean;
  mtu: number;
}

export interface RvVmkAdapter {
  id: string;
  host: string;
  cluster: string;
  portGroup: string;
  device: string;
  ip: string;
  subnetMask: string;
  gateway: string;
  mtu: number;
  mac: string;
}

export interface RvSwitch {
  id: string;
  host: string;
  cluster: string;
  name: string;
  ports: number;
  freePorts: number;
  mtu: number;
  promiscuous: boolean;
  macChanges: boolean;
  forgedTransmits: boolean;
}

export interface RvHostNic {
  id: string;
  host: string;
  cluster: string;
  device: string;
  driver: string;
  speedMbps: number;
  duplex: string;
  mac: string;
  switchName: string;
  pci: string;
}

export interface RvHba {
  id: string;
  host: string;
  cluster: string;
  device: string;
  type: string;
  status: string;
  driver: string;
  model: string;
  wwn: string;
}

export interface RvSnapshot {
  id: string;
  vm: string;
  vmId: string;
  name: string;
  createdAt: string | null;
  sizeMiB: number;
  totalSizeMiB: number;
  state: string;
  quiesced: boolean;
  cluster: string;
  host: string;
  folder: string;
}

export interface RvHealthFinding {
  id: string;
  name: string;
  message: string;
  type: string;
  severity: Severity;
}

export interface RvLicense {
  id: string;
  name: string;
  costUnit: string;
  total: number;
  used: number;
  expiration: string | null;
  features: string[];
}

export interface RvResourcePool {
  id: string;
  name: string;
  path: string;
  status: string;
  vmTotalCount: number;
  vmCount: number;
  vcpuCount: number;
  cpuUsageMhz: number;
  memoryConfiguredMiB: number;
  memoryUsageMib: number;
}

export interface Dataset {
  schemaVersion: number;
  source: RvSourceInfo;
  datacenters: string[];
  clusters: RvCluster[];
  hosts: RvHost[];
  vms: RvVm[];
  datastores: RvDatastore[];
  portGroups: RvPortGroup[];
  vmkAdapters: RvVmkAdapter[];
  hostSwitches: RvSwitch[];
  hostNics: RvHostNic[];
  hbas: RvHba[];
  snapshots: RvSnapshot[];
  health: RvHealthFinding[];
  licenses: RvLicense[];
  resourcePools: RvResourcePool[];
  warnings: string[];
}

export interface ScopeFilters {
  datacenters: string[];
  clusters: string[];
  powerStates: string[];
  includeTemplates: boolean;
  includeReplicas: boolean;
  excludePatterns: string;
  includeAnnotations: boolean;
  hideIps: boolean;
  hideSerialNumbers: boolean;
}

export interface EntityNote {
  include: boolean;
  summary: string;
  configuration: string;
  recommendations: string;
  customFields: Array<{ id: string; label: string; value: string }>;
}

export interface DocumentControlRow {
  id: string;
  label: string;
  value: string;
}

export interface ReportSettings {
  language: Language;
  title: string;
  subtitle: string;
  customerName: string;
  preparedBy: string;
  preparedFor: string;
  reportDate: string;
  version: string;
  classification: string;
  accentColor: string;
  logoImageId: string | null;
  documentControl: DocumentControlRow[];
  sections: Record<ReportSectionId, boolean>;
  filters: ScopeFilters;
  vmColumns: VmColumnId[];
  hostDetailPages: boolean;
  autoSummary: boolean;
  narrative: {
    executiveSummary: string;
    scope: string;
    methodology: string;
    recommendations: string;
    nextSteps: string;
    closing: string;
  };
  redaction: {
    alwaysOmitLicenseKeys: true;
    omitHostSerials: boolean;
    omitIpAddresses: boolean;
    omitAnnotations: boolean;
  };
  diagrams: {
    environment: boolean;
    storage: boolean;
    network: boolean;
    veeam: boolean;
  };
  attachmentIds: string[];
}

export type VmColumnId =
  | 'name'
  | 'powerState'
  | 'cluster'
  | 'host'
  | 'cpus'
  | 'memoryMiB'
  | 'provisionedMiB'
  | 'inUseMiB'
  | 'guestOs'
  | 'primaryIp'
  | 'toolsStatus'
  | 'snapshotCount'
  | 'folder';

export type VeeamJobType = 'replication' | 'backupCopy';
export type VeeamResult = 'success' | 'warning' | 'failed' | 'unknown';

export interface VeeamJob {
  id: string;
  include: boolean;
  name: string;
  type: VeeamJobType;
  sourceSite: string;
  sourcePlatform: string;
  sourceFolder: string;
  sourceCluster: string;
  sourceDatastore: string;
  destinationSite: string;
  destinationPlatform: string;
  destinationFolder: string;
  destinationCluster: string;
  destinationDatastore: string;
  schedule: string;
  retention: string;
  rpoMinutes: number | null;
  lastRun: string;
  lastResult: VeeamResult;
  lastDuration: string;
  restoreVerified: 'yes' | 'no' | 'unknown';
  vmNames: string[];
  vmPatterns: string;
  sourceTags: string[];
  notes: string;
}

export interface VeeamTarget {
  id: string;
  site: string;
  folder: string;
  cluster: string;
  datastore: string;
}

export interface VeeamConfig {
  intro: string;
  notes: string;
  jobs: VeeamJob[];
  targets: VeeamTarget[];
  customFolders: string[];
}

export type RunbookLanguage =
  | 'powershell'
  | 'bash'
  | 'text'
  | 'yaml'
  | 'json'
  | 'ini'
  | 'haproxy'
  | 'other';

export interface RunbookEntry {
  id: string;
  include: boolean;
  title: string;
  language: RunbookLanguage;
  description: string;
  code: string;
}

export interface AttachmentMeta {
  id: string;
  kind: 'screenshot' | 'logo';
  section: ReportSectionId | 'branding';
  entityType?: 'datacenter' | 'cluster' | 'host' | 'veeamJob';
  entityId?: string;
  caption: string;
  alt: string;
  notes: string;
  mime: string;
  width: number;
  height: number;
  bytes: number;
  createdAt: string;
}

export interface WorkspaceSnapshot {
  schemaVersion: number;
  appVersion: string;
  savedAt: string;
  dataset: Dataset | null;
  settings: ReportSettings;
  datacenterNotes: Record<string, EntityNote>;
  clusterNotes: Record<string, EntityNote>;
  hostNotes: Record<string, EntityNote>;
  sectionNotes: Partial<Record<ReportSectionId, string>>;
  veeam: VeeamConfig;
  runbooks: RunbookEntry[];
  attachments: AttachmentMeta[];
}

export interface VeeamCoverage {
  matchedByJob: Record<string, string[]>;
  protectedVmNames: string[];
  unprotectedVmNames: string[];
  totalVms: number;
  protectedCount: number;
  coveragePct: number;
}

export interface EnvironmentStats {
  datacenters: number;
  clusters: number;
  hosts: number;
  vms: number;
  poweredOn: number;
  poweredOff: number;
  templates: number;
  vcpu: number;
  vramMiB: number;
  provisionedMiB: number;
  inUseMiB: number;
  storageCapacityMiB: number;
  storageProvisionedMiB: number;
  storageFreeMiB: number;
  snapshotCount: number;
  snapshotVms: number;
  snapshotSizeMiB: number;
  healthCritical: number;
  healthWarning: number;
  healthInfo: number;
  toolsOk: number;
  toolsOutdated: number;
  toolsMissing: number;
}

export interface DatacenterStats {
  clusters: number;
  hosts: number;
  vms: number;
  poweredOn: number;
  poweredOff: number;
  cpuCores: number;
  memoryMiB: number;
  cpuUsagePct: number;
  memoryUtilizationPct: number;
  vcpu: number;
  vramMiB: number;
  provisionedMiB: number;
  inUseMiB: number;
  storageCapacityMiB: number;
  storageFreeMiB: number;
  datastoreCount: number;
  snapshotCount: number;
}

export interface ClusterStats {
  hostCount: number;
  vmCount: number;
  poweredOn: number;
  vcpu: number;
  vcpuPerCore: number;
  vramMiB: number;
  memoryUtilizationPct: number;
  cpuCores: number;
  cpuMhz: number;
  memoryMiB: number;
  cpuUsagePct: number;
  provisionedMiB: number;
  inUseMiB: number;
  storageCapacityMiB: number;
  storageFreeMiB: number;
  datastoreCount: number;
  snapshotCount: number;
  healthCritical: number;
  healthWarning: number;
}

export interface HostStats {
  vmCount: number;
  poweredOn: number;
  vcpu: number;
  vcpuPerCore: number;
  vramMiB: number;
  cpuCores: number;
  memoryMiB: number;
  cpuUsagePct: number;
  memoryUsagePct: number;
}
