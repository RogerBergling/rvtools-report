import JSZip from 'jszip';
import * as XLSX from '../vendor/sheetjs/xlsx.mjs';
import type {
  Dataset,
  RvCluster,
  RvDatastore,
  RvHba,
  RvHealthFinding,
  RvHost,
  RvHostNic,
  RvLicense,
  RvPortGroup,
  RvResourcePool,
  RvSnapshot,
  RvSourceInfo,
  RvSwitch,
  RvVmkAdapter,
  RvVm,
  Severity,
} from '../domain/types';
import { APP_SCHEMA_VERSION } from '../domain/types';
import {
  normalizeWhitespace,
  safeDivide,
  uniqueStrings,
} from '../lib/format';

export class RvToolsParseError extends Error {
  code: 'parse' | 'vInfo' | 'limit' | 'size' | 'extension';

  constructor(code: RvToolsParseError['code'], message: string) {
    super(message);
    this.name = 'RvToolsParseError';
    this.code = code;
  }
}

type Sheet = {
  name: string;
  headers: string[];
  rows: unknown[][];
};

const MAX_VMS = 50_000;
const MAX_HOSTS = 10_000;
const MAX_SNAPSHOTS = 250_000;
const MAX_HEALTH = 100_000;

function headerKey(value: unknown): string {
  return normalizeWhitespace(String(value ?? '')).toLocaleLowerCase('en-GB');
}

function text(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? '' : value.toISOString();
  }
  if (typeof value === 'number') {
    return Number.isFinite(value) ? String(value) : '';
  }
  if (typeof value === 'boolean') return value ? 'True' : 'False';
  return normalizeWhitespace(String(value).split('\u0000').join(''));
}

function numeric(value: unknown): number {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  if (typeof value === 'boolean') return value ? 1 : 0;
  let str = text(value).replace(/\u00a0/g, ' ').trim();
  if (!str) return 0;
  const negative = /^\(.*\)$/.test(str);
  str = str.replace(/[()]/g, '');
  if (str.includes(',') && !str.includes('.')) str = str.replace(',', '.');
  str = str.replace(/[,\s]/g, '');
  const parsed = Number.parseFloat(str);
  if (!Number.isFinite(parsed)) return 0;
  return negative ? -parsed : parsed;
}

function bool(value: unknown): boolean {
  if (typeof value === 'boolean') return value;
  const normalized = text(value).toLocaleLowerCase('en-GB');
  return ['true', 'yes', '1', 'on', 'enabled'].includes(normalized);
}

const EXCEL_EPOCH = Date.UTC(1899, 11, 30);

function excelSerialToIso(serial: number): string | null {
  if (!Number.isFinite(serial) || serial <= 0) return null;
  const date = new Date(EXCEL_EPOCH + Math.round(serial * 86_400_000));
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function dateIso(value: unknown): string | null {
  if (value === null || value === undefined || value === '') return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value.toISOString();
  }
  if (typeof value === 'number' || /^\d+(\.\d+)?$/.test(text(value))) {
    const serial = typeof value === 'number' ? value : Number.parseFloat(text(value));
    if (serial > 20_000 && serial < 120_000) return excelSerialToIso(serial);
  }
  const str = text(value);
  if (!str) return null;
  const parsed = new Date(str);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

function splitComma(value: unknown): string[] {
  return uniqueStrings(text(value).split(',').map((item) => item.trim()));
}

function slug(prefix: string, name: string, index: number): string {
  const base = name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `${prefix}-${base || 'item'}-${index}`;
}

function findSheet(workbook: XLSX.WorkBook, name: string): XLSX.WorkSheet | null {
  const wanted = name.toLocaleLowerCase('en-GB');
  const found = workbook.SheetNames.find(
    (sheetName) => sheetName.trim().toLocaleLowerCase('en-GB') === wanted,
  );
  return found ? workbook.Sheets[found] : null;
}

function readSheet(workbook: XLSX.WorkBook, name: string): Sheet | null {
  const worksheet = findSheet(workbook, name);
  if (!worksheet) return null;
  const raw = XLSX.utils.sheet_to_json<unknown[]>(worksheet, {
    header: 1,
    raw: true,
    defval: '',
    blankrows: false,
  });
  if (raw.length === 0) return { name, headers: [], rows: [] };
  const headers = (raw[0] ?? []).map((cell) => normalizeWhitespace(text(cell)));
  const rows = raw
    .slice(1)
    .filter((row) => Array.isArray(row) && row.some((cell) => text(cell) !== ''));
  return { name, headers, rows };
}

function rowGetter(sheet: Sheet) {
  const index = new Map<string, number>();
  sheet.headers.forEach((header, cellIndex) => {
    const key = headerKey(header);
    if (key && !index.has(key)) index.set(key, cellIndex);
  });
  return (row: unknown[], header: string): unknown => {
    const cellIndex = index.get(headerKey(header));
    return cellIndex === undefined ? '' : row[cellIndex];
  };
}

function classifyFinding(type: string, message: string): Severity {
  const category = type.toLocaleLowerCase('en-GB');
  const detail = message.toLocaleLowerCase('en-GB');
  if (
    category.includes('security') ||
    detail.includes('ssh service') ||
    detail.includes('open port') ||
    detail.includes('certificate') ||
    detail.includes('esxi shell')
  ) {
    return 'critical';
  }
  if (
    category.includes('snapshot') ||
    category.includes('storage') ||
    category.includes('cpu') ||
    category.includes('memory') ||
    category.includes('tools') ||
    category.includes('configuration') ||
    category.includes('network') ||
    detail.includes('snapshot') ||
    detail.includes('out of date') ||
    detail.includes('consolidation')
  ) {
    return 'warning';
  }
  return 'info';
}

export interface ParseWorkbookOptions {
  fileName: string;
  fileSizeBytes: number;
  source: ArrayBuffer | Uint8Array;
  isDemo?: boolean;
}

export function parseRvtoolsWorkbook(options: ParseWorkbookOptions): Dataset {
  let workbook: XLSX.WorkBook;
  try {
    workbook = XLSX.read(options.source, {
      type: 'array',
      cellDates: false,
      dense: false,
      WTF: false,
    });
  } catch {
    throw new RvToolsParseError('parse', 'The workbook could not be parsed.');
  }

  const vInfo = readSheet(workbook, 'vInfo');
  if (!vInfo || vInfo.rows.length === 0) {
    throw new RvToolsParseError('vInfo', 'The required vInfo sheet is missing or empty.');
  }
  if (vInfo.rows.length > MAX_VMS) {
    throw new RvToolsParseError('limit', 'The vInfo row limit was exceeded.');
  }

  const vHost = readSheet(workbook, 'vHost');
  const vCluster = readSheet(workbook, 'vCluster');
  const vDatastore = readSheet(workbook, 'vDatastore');
  const vNetwork = readSheet(workbook, 'vNetwork');
  const vPartition = readSheet(workbook, 'vPartition');
  const vSnapshot = readSheet(workbook, 'vSnapshot');
  const vTools = readSheet(workbook, 'vTools');
  const vTags = readSheet(workbook, 'vTags');
  const vHealth = readSheet(workbook, 'vHealth');
  const vLicense = readSheet(workbook, 'vLicense');
  const vRP = readSheet(workbook, 'vRP');
  const vHba = readSheet(workbook, 'vHBA');
  const vNic = readSheet(workbook, 'vNIC');
  const vSwitch = readSheet(workbook, 'vSwitch');
  const vPort = readSheet(workbook, 'vPort');
  const vScVmk = readSheet(workbook, 'vSC_VMK');
  const vSource = readSheet(workbook, 'vSource');
  const vMetaData = readSheet(workbook, 'vMetaData');

  if (vHost && vHost.rows.length > MAX_HOSTS) {
    throw new RvToolsParseError('limit', 'The vHost row limit was exceeded.');
  }
  if (vSnapshot && vSnapshot.rows.length > MAX_SNAPSHOTS) {
    throw new RvToolsParseError('limit', 'The vSnapshot row limit was exceeded.');
  }
  if (vHealth && vHealth.rows.length > MAX_HEALTH) {
    throw new RvToolsParseError('limit', 'The vHealth row limit was exceeded.');
  }

  const warnings: string[] = [];
  warnings.push('License keys and host assigned-license values are intentionally not imported.');

  const emptySheet: Sheet = { name: 'empty', headers: [], rows: [[]] };
  const metaGet = rowGetter(vMetaData ?? emptySheet);
  const metaRow = vMetaData?.rows[0] ?? [];
  const sourceGet = rowGetter(vSource ?? emptySheet);
  const sourceRow = vSource?.rows[0] ?? [];

  const rvtoolsVersion = text(metaGet(metaRow, 'RVTools version')) || 'unknown';
  const rvtoolsMajor = text(metaGet(metaRow, 'RVTools major version')) || 'unknown';
  if (rvtoolsMajor !== 'unknown' && !rvtoolsMajor.startsWith('4')) {
    warnings.push(`This workbook reports RVTools ${rvtoolsVersion}; the parser is validated against RVTools 4.x exports.`);
  }
  const vCenterName =
    text(metaGet(metaRow, 'Server')) ||
    text(sourceGet(sourceRow, 'VI SDK Server')) ||
    'Unknown vCenter';

  const source: RvSourceInfo = {
    fileName: options.fileName,
    fileSizeBytes: options.fileSizeBytes,
    importedAt: new Date().toISOString(),
    rvtoolsMajor,
    rvtoolsVersion,
    exportDate: dateIso(metaGet(metaRow, 'xlsx creation datetime')),
    vCenterName,
    vCenterVersion: text(sourceGet(sourceRow, 'Version')),
    vCenterBuild: text(sourceGet(sourceRow, 'Build')),
    vCenterFullName: text(sourceGet(sourceRow, 'Fullname')),
    vCenterApiVersion: text(sourceGet(sourceRow, 'API version')),
    vCenterUuid: text(sourceGet(sourceRow, 'VI SDK UUID')),
    isDemo: options.isDemo ?? false,
  };

  const hosts: RvHost[] = [];
  const hostGet = vHost ? rowGetter(vHost) : null;
  vHost?.rows.forEach((row, index) => {
    if (!hostGet) return;
    const name = text(hostGet(row, 'Host'));
    if (!name) return;
    hosts.push({
      id: slug('host', name, index),
      name,
      datacenter: text(hostGet(row, 'Datacenter')),
      cluster: text(hostGet(row, 'Cluster')),
      model: text(hostGet(row, 'Model')),
      vendor: text(hostGet(row, 'Vendor')),
      serial: text(hostGet(row, 'Serial number')),
      cpuModel: text(hostGet(row, 'CPU Model')),
      cpuSpeedMhz: numeric(hostGet(row, 'Speed')),
      cpuCores: numeric(hostGet(row, '# Cores')),
      cpuThreads: numeric(hostGet(row, '# CPU')) * numeric(hostGet(row, 'Cores per CPU')),
      memoryMiB: numeric(hostGet(row, '# Memory')),
      cpuUsagePct: numeric(hostGet(row, 'CPU usage %')),
      memoryUsagePct: numeric(hostGet(row, 'Memory usage %')),
      vmCount: numeric(hostGet(row, '# VMs')),
      vmTotalCount: numeric(hostGet(row, '# VMs total')),
      vcpuCount: numeric(hostGet(row, '# vCPUs')),
      vramMiB: numeric(hostGet(row, 'vRAM')),
      esxiVersion: text(hostGet(row, 'ESX Version')),
      bootTime: dateIso(hostGet(row, 'Boot time')),
      dnsServers: text(hostGet(row, 'DNS Servers')),
      ntpServers: text(hostGet(row, 'NTP Server(s)')),
      ntpRunning: bool(hostGet(row, 'NTPD running')),
      timeZone: text(hostGet(row, 'Time Zone Name')) || text(hostGet(row, 'Time Zone')),
      biosVersion: text(hostGet(row, 'BIOS Version')),
      biosDate: dateIso(hostGet(row, 'BIOS Date')),
      certificateExpiry: dateIso(hostGet(row, 'Certificate Expiry Date')),
      certificateStatus: text(hostGet(row, 'Certificate Status')),
      maintenanceMode: bool(hostGet(row, 'in Maintenance Mode')),
      quarantineMode: bool(hostGet(row, 'in Quarantine Mode')),
      currentEvc: text(hostGet(row, 'Current EVC')),
      maxEvc: text(hostGet(row, 'Max EVC')),
      powerPolicy: text(hostGet(row, 'Current CPU power man. policy')),
      hbaCount: numeric(hostGet(row, '# HBAs')),
      nicCount: numeric(hostGet(row, '# NICs')),
      uuid: text(hostGet(row, 'UUID')),
    });
  });

  const hostByName = new Map(hosts.map((host) => [host.name.toLowerCase(), host]));
  const datacenterByCluster = new Map<string, string>();
  for (const host of hosts) {
    if (host.cluster) {
      if (!datacenterByCluster.has(host.cluster.toLowerCase())) {
        datacenterByCluster.set(host.cluster.toLowerCase(), host.datacenter);
      }
    }
  }

  const clusters: RvCluster[] = [];
  const clusterGet = vCluster ? rowGetter(vCluster) : null;
  vCluster?.rows.forEach((row, index) => {
    if (!clusterGet) return;
    const name = text(clusterGet(row, 'Name'));
    if (!name) return;
    clusters.push({
      id: slug('cluster', name, index),
      name,
      datacenter: datacenterByCluster.get(name.toLowerCase()) ?? '',
      configStatus: text(clusterGet(row, 'Config status')),
      overallStatus: text(clusterGet(row, 'OverallStatus')),
      hostCount: numeric(clusterGet(row, 'NumHosts')),
      effectiveHostCount: numeric(clusterGet(row, 'numEffectiveHosts')),
      cpuCores: numeric(clusterGet(row, 'NumCpuCores')),
      cpuThreads: numeric(clusterGet(row, 'NumCpuThreads')),
      cpuMhz: numeric(clusterGet(row, 'TotalCpu')),
      effectiveCpuMhz: numeric(clusterGet(row, 'Effective Cpu')),
      memoryMiB: numeric(clusterGet(row, 'TotalMemory')),
      effectiveMemoryMiB: numeric(clusterGet(row, 'Effective Memory')),
      haEnabled: bool(clusterGet(row, 'HA enabled')),
      haFailoverLevel: numeric(clusterGet(row, 'Failover Level')),
      admissionControlEnabled: bool(clusterGet(row, 'AdmissionControlEnabled')),
      hostMonitoring: text(clusterGet(row, 'Host monitoring')),
      isolationResponse: text(clusterGet(row, 'Isolation Response')),
      restartPriority: text(clusterGet(row, 'Restart Priority')),
      drsEnabled: bool(clusterGet(row, 'DRS enabled')),
      drsBehavior: text(clusterGet(row, 'DRS default VM behavior')),
      dpmEnabled: bool(clusterGet(row, 'DPM enabled')),
      vmMonitoring: text(clusterGet(row, 'VM Monitoring')),
      vMotionCount: numeric(clusterGet(row, 'Num VMotions')),
    });
  });

  if (!vHost) warnings.push('vHost sheet is missing; host inventory and host detail pages are limited.');
  if (!vCluster) warnings.push('vCluster sheet is missing; cluster configuration is inferred from hosts.');

  // Snapshot and tools maps are merged into the VM inventory.
  const snapshotByName = new Map<
    string,
    { count: number; sizeMiB: number; latest: string | null }
  >();
  const snapshots: RvSnapshot[] = [];
  const snapGet = vSnapshot ? rowGetter(vSnapshot) : null;
  vSnapshot?.rows.forEach((row, index) => {
    if (!snapGet) return;
    const vm = text(snapGet(row, 'VM'));
    if (!vm) return;
    const createdAt = dateIso(snapGet(row, 'Date / time'));
    const totalSize = numeric(snapGet(row, 'Size MiB (total)'));
    const snapshot: RvSnapshot = {
      id: slug('snap', `${vm}-${text(snapGet(row, 'Name'))}`, index),
      vm,
      vmId: text(snapGet(row, 'VM ID')),
      name: text(snapGet(row, 'Name')),
      createdAt,
      sizeMiB: numeric(snapGet(row, 'Size MiB (vmsn)')),
      totalSizeMiB: totalSize,
      state: text(snapGet(row, 'State')),
      quiesced: bool(snapGet(row, 'Quiesced')),
      cluster: text(snapGet(row, 'Cluster')),
      host: text(snapGet(row, 'Host')),
      folder: text(snapGet(row, 'Folder')),
    };
    snapshots.push(snapshot);
    const key = vm.toLowerCase();
    const existing = snapshotByName.get(key);
    if (!existing) {
      snapshotByName.set(key, { count: 1, sizeMiB: totalSize, latest: createdAt });
    } else {
      existing.count += 1;
      existing.sizeMiB = Math.max(existing.sizeMiB, totalSize);
      if (createdAt && (!existing.latest || createdAt > existing.latest)) {
        existing.latest = createdAt;
      }
    }
  });

  const toolsByName = new Map<string, { status: string; version: string; upgradeable: string }>();
  const toolsGet = vTools ? rowGetter(vTools) : null;
  vTools?.rows.forEach((row) => {
    if (!toolsGet) return;
    const vm = text(toolsGet(row, 'VM'));
    if (!vm) return;
    toolsByName.set(vm.toLowerCase(), {
      status: text(toolsGet(row, 'Tools')),
      version: text(toolsGet(row, 'Tools Version')),
      upgradeable: text(toolsGet(row, 'Upgradeable')),
    });
  });

  const health: RvHealthFinding[] = [];
  const healthByName = new Map<string, number>();
  const healthGet = vHealth ? rowGetter(vHealth) : null;
  vHealth?.rows.forEach((row, index) => {
    if (!healthGet) return;
    const name = text(healthGet(row, 'Name'));
    const message = text(healthGet(row, 'Message'));
    const type = text(healthGet(row, 'Message type'));
    if (!name && !message) return;
    health.push({
      id: slug('health', `${name}-${type}`, index),
      name,
      message,
      type,
      severity: classifyFinding(type, message),
    });
    const key = name.toLowerCase();
    healthByName.set(key, (healthByName.get(key) ?? 0) + 1);
  });

  const networkByName = new Map<string, { networks: string[]; ips: string[]; macs: string[] }>();
  const networkGet = vNetwork ? rowGetter(vNetwork) : null;
  vNetwork?.rows.forEach((row) => {
    if (!networkGet) return;
    const vm = text(networkGet(row, 'VM'));
    if (!vm) return;
    const key = vm.toLowerCase();
    const entry = networkByName.get(key) ?? { networks: [], ips: [], macs: [] };
    entry.networks.push(text(networkGet(row, 'Network')));
    entry.ips.push(text(networkGet(row, 'IPv4 Address')));
    entry.macs.push(text(networkGet(row, 'Mac Address')));
    networkByName.set(key, entry);
  });

  const vInfoGet = rowGetter(vInfo);
  const tagsByVm = new Map<string, string[]>();
  const addTags = (vmName: string, value: unknown) => {
    const key = vmName.toLowerCase();
    const incoming = text(value)
      .split(/[,;\n]/)
      .map((tag) => tag.trim())
      .filter(Boolean);
    if (!key || incoming.length === 0) return;
    tagsByVm.set(key, uniqueStrings([...(tagsByVm.get(key) ?? []), ...incoming]));
  };
  const tagHeaderKeys = new Set(['tag', 'tags', 'vm tag', 'vm tags', 'vmtag', 'vmtags']);
  const infoTagHeaders = vInfo.headers.filter((header) => tagHeaderKeys.has(headerKey(header)));
  if (infoTagHeaders.length > 0) {
    vInfo.rows.forEach((row) => {
      const vmName = text(vInfoGet(row, 'VM'));
      if (!vmName) return;
      for (const header of infoTagHeaders) addTags(vmName, vInfoGet(row, header));
    });
  }
  const tagsGet = vTags ? rowGetter(vTags) : null;
  vTags?.rows.forEach((row) => {
    if (!tagsGet) return;
    const vmName = text(tagsGet(row, 'VM')) || text(tagsGet(row, 'Name'));
    const tagValue = text(tagsGet(row, 'Tag')) || text(tagsGet(row, 'Tags'));
    addTags(vmName, tagValue);
  });

  const folderByVm = new Map<string, string>();
  const partitionGet = vPartition ? rowGetter(vPartition) : null;
  vPartition?.rows.forEach((row) => {
    if (!partitionGet) return;
    const vm = text(partitionGet(row, 'VM'));
    const folder = text(partitionGet(row, 'Folder'));
    if (vm && folder && !folderByVm.has(vm.toLowerCase())) {
      folderByVm.set(vm.toLowerCase(), folder);
    }
  });

  const vms: RvVm[] = [];
  vInfo.rows.forEach((row, index) => {
    const name = text(vInfoGet(row, 'VM'));
    if (!name) return;
    const key = name.toLowerCase();
    const snapshotInfo = snapshotByName.get(key);
    const tools = toolsByName.get(key);
    const network = networkByName.get(key);
    const rawFolder = text(vInfoGet(row, 'Folder'));
    const folder = rawFolder || folderByVm.get(key) || '';
    const primaryIp = text(vInfoGet(row, 'Primary IP Address'));
    const ips = uniqueStrings([primaryIp, ...(network?.ips ?? [])]);
    vms.push({
      id: text(vInfoGet(row, 'VM UUID')) || slug('vm', name, index),
      name,
      powerState: text(vInfoGet(row, 'Powerstate')),
      template: bool(vInfoGet(row, 'Template')),
      dnsName: text(vInfoGet(row, 'DNS Name')),
      primaryIp,
      guestState: text(vInfoGet(row, 'Guest state')),
      heartbeat: text(vInfoGet(row, 'Heartbeat')),
      connectionState: text(vInfoGet(row, 'Connection state')),
      consolidationNeeded: bool(vInfoGet(row, 'Consolidation Needed')),
      cpus: numeric(vInfoGet(row, 'CPUs')),
      memoryMiB: numeric(vInfoGet(row, 'Memory')),
      provisionedMiB: numeric(vInfoGet(row, 'Provisioned MiB')),
      inUseMiB: numeric(vInfoGet(row, 'In Use MiB')),
      unsharedMiB: numeric(vInfoGet(row, 'Unshared MiB')),
      diskCount: numeric(vInfoGet(row, 'Disks')),
      nicCount: numeric(vInfoGet(row, 'NICs')),
      folder,
      datacenter: text(vInfoGet(row, 'Datacenter')),
      cluster: text(vInfoGet(row, 'Cluster')),
      host: text(vInfoGet(row, 'Host')),
      guestOs: text(vInfoGet(row, 'OS according to the configuration file')),
      toolsOs: text(vInfoGet(row, 'OS according to the VMware Tools')),
      toolsStatus: tools?.status ?? '',
      toolsVersion: tools?.version ?? '',
      toolsUpgradeable: tools?.upgradeable ?? '',
      creationDate: dateIso(vInfoGet(row, 'Creation date')),
      hwVersion: text(vInfoGet(row, 'HW version')),
      firmware: text(vInfoGet(row, 'Firmware')),
      uuid: text(vInfoGet(row, 'VM UUID')),
      smbiosUuid: text(vInfoGet(row, 'SMBIOS UUID')),
      vmId: text(vInfoGet(row, 'VM ID')),
      annotation: text(vInfoGet(row, 'Annotation')),
      tags: tagsByVm.get(key) ?? [],
      networks: uniqueStrings(network?.networks ?? []),
      ips,
      macs: uniqueStrings(network?.macs ?? []),
      snapshotCount: snapshotInfo?.count ?? 0,
      snapshotSizeMiB: snapshotInfo?.sizeMiB ?? 0,
      latestSnapshotAt: snapshotInfo?.latest ?? null,
      healthCount: healthByName.get(key) ?? 0,
    });
  });

  const missingFolders = vms.filter((vm) => !vm.folder).length;
  if (missingFolders > 0 && folderByVm.size > 0) {
    warnings.push(
      `${missingFolders} VM(s) have no folder in vInfo; folder values from vPartition were used where available.`,
    );
  } else if (missingFolders === vms.length && vms.length > 0) {
    warnings.push('No VM folder values were available. Veeam folder matching will rely on VM patterns.');
  }

  for (const vm of vms) {
    if (!vm.cluster && !vm.host) continue;
    const clusterName = vm.cluster || hostByName.get(vm.host.toLowerCase())?.cluster || '';
    const host = hostByName.get(vm.host.toLowerCase());
    if (clusterName && !datacenterByCluster.has(clusterName.toLowerCase())) {
      datacenterByCluster.set(clusterName.toLowerCase(), vm.datacenter || host?.datacenter || '');
    }
  }
  for (const cluster of clusters) {
    cluster.datacenter =
      cluster.datacenter || datacenterByCluster.get(cluster.name.toLowerCase()) || '';
  }

  const datastores: RvDatastore[] = [];
  const datastoreGet = vDatastore ? rowGetter(vDatastore) : null;
  vDatastore?.rows.forEach((row, index) => {
    if (!datastoreGet) return;
    const name = text(datastoreGet(row, 'Name'));
    if (!name) return;
    const hostNames = splitComma(datastoreGet(row, 'Hosts'));
    const clusterNames = uniqueStrings(
      hostNames.map((hostName) => hostByName.get(hostName.toLowerCase())?.cluster ?? ''),
    );
    const capacityMiB = numeric(datastoreGet(row, 'Capacity MiB'));
    const freeMiB = numeric(datastoreGet(row, 'Free MiB'));
    const freePct = numeric(datastoreGet(row, 'Free %')) || safeDivide(freeMiB, capacityMiB) * 100;
    datastores.push({
      id: slug('ds', name, index),
      name,
      type: text(datastoreGet(row, 'Type')),
      accessible: bool(datastoreGet(row, 'Accessible')),
      vmCount: numeric(datastoreGet(row, '# VMs')),
      vmTotalCount: numeric(datastoreGet(row, '# VMs total')),
      capacityMiB,
      provisionedMiB: numeric(datastoreGet(row, 'Provisioned MiB')),
      inUseMiB: numeric(datastoreGet(row, 'In Use MiB')),
      freeMiB,
      freePct,
      hosts: hostNames,
      clusterNames: clusterNames.filter(Boolean),
      version: text(datastoreGet(row, 'Version')),
      siocEnabled: bool(datastoreGet(row, 'SIOC enabled')),
      url: text(datastoreGet(row, 'URL')),
    });
  });

  const switchMtu = new Map<string, number>();
  const hostSwitches: RvSwitch[] = [];
  const switchGet = vSwitch ? rowGetter(vSwitch) : null;
  vSwitch?.rows.forEach((row, index) => {
    if (!switchGet) return;
    const host = text(switchGet(row, 'Host'));
    const name = text(switchGet(row, 'Switch'));
    if (!name) return;
    const mtu = numeric(switchGet(row, 'MTU')) || 1500;
    switchMtu.set(`${host.toLowerCase()}|${name.toLowerCase()}`, mtu);
    hostSwitches.push({
      id: slug('vswitch', `${host}-${name}`, index),
      host,
      cluster: text(switchGet(row, 'Cluster')),
      name,
      ports: numeric(switchGet(row, '# Ports')),
      freePorts: numeric(switchGet(row, 'Free Ports')),
      mtu,
      promiscuous: bool(switchGet(row, 'Promiscuous Mode')),
      macChanges: bool(switchGet(row, 'Mac Changes')),
      forgedTransmits: bool(switchGet(row, 'Forged Transmits')),
    });
  });

  const vmNetworkCount = new Map<string, number>();
  const portGroupsRaw = new Map<string, RvPortGroup>();
  const portGet = vPort ? rowGetter(vPort) : null;
  vPort?.rows.forEach((row, index) => {
    if (!portGet) return;
    const name = text(portGet(row, 'Port Group'));
    if (!name) return;
    const vlan = text(portGet(row, 'VLAN'));
    const switchName = text(portGet(row, 'Switch'));
    const host = text(portGet(row, 'Host'));
    const key = `${name.toLowerCase()}|${vlan}`;
    const mtu = switchMtu.get(`${host.toLowerCase()}|${switchName.toLowerCase()}`) ?? 1500;
    const existing = portGroupsRaw.get(key);
    if (existing) {
      existing.hosts.push(host);
      existing.switches.push(switchName);
      existing.hosts = uniqueStrings(existing.hosts);
      existing.switches = uniqueStrings(existing.switches);
      existing.promiscuous ||= bool(portGet(row, 'Promiscuous Mode'));
      existing.macChanges ||= bool(portGet(row, 'Mac Changes'));
      existing.forgedTransmits ||= bool(portGet(row, 'Forged Transmits'));
      existing.mtu = Math.max(existing.mtu, mtu);
    } else {
      portGroupsRaw.set(key, {
        id: slug('pg', `${name}-${vlan}`, index),
        name,
        vlans: vlan ? [vlan] : [],
        switches: switchName ? [switchName] : [],
        hosts: host ? [host] : [],
        vmCount: 0,
        promiscuous: bool(portGet(row, 'Promiscuous Mode')),
        macChanges: bool(portGet(row, 'Mac Changes')),
        forgedTransmits: bool(portGet(row, 'Forged Transmits')),
        mtu,
      });
    }
  });

  for (const vm of vms) {
    for (const network of vm.networks) {
      const key = network.toLowerCase();
      vmNetworkCount.set(key, (vmNetworkCount.get(key) ?? 0) + 1);
    }
  }
  const portGroups = [...portGroupsRaw.values()];
  for (const portGroup of portGroups) {
    portGroup.vmCount = vmNetworkCount.get(portGroup.name.toLowerCase()) ?? 0;
  }

  const vmkAdapters: RvVmkAdapter[] = [];
  const vmkGet = vScVmk ? rowGetter(vScVmk) : null;
  vScVmk?.rows.forEach((row, index) => {
    if (!vmkGet) return;
    const host = text(vmkGet(row, 'Host'));
    const device = text(vmkGet(row, 'Device'));
    if (!host && !device) return;
    vmkAdapters.push({
      id: slug('vmk', `${host}-${device}`, index),
      host,
      cluster: text(vmkGet(row, 'Cluster')),
      portGroup: text(vmkGet(row, 'Port Group')),
      device,
      ip: text(vmkGet(row, 'IP Address')),
      subnetMask: text(vmkGet(row, 'Subnet mask')),
      gateway: text(vmkGet(row, 'Gateway')),
      mtu: numeric(vmkGet(row, 'MTU')),
      mac: text(vmkGet(row, 'Mac Address')),
    });
  });

  const hostNics: RvHostNic[] = [];
  const nicGet = vNic ? rowGetter(vNic) : null;
  vNic?.rows.forEach((row, index) => {
    if (!nicGet) return;
    const host = text(nicGet(row, 'Host'));
    const device = text(nicGet(row, 'Network Device'));
    if (!host && !device) return;
    hostNics.push({
      id: slug('nic', `${host}-${device}`, index),
      host,
      cluster: text(nicGet(row, 'Cluster')),
      device,
      driver: text(nicGet(row, 'Driver')),
      speedMbps: numeric(nicGet(row, 'Speed')),
      duplex: text(nicGet(row, 'Duplex')),
      mac: text(nicGet(row, 'MAC')),
      switchName: text(nicGet(row, 'Switch')),
      pci: text(nicGet(row, 'PCI')),
    });
  });

  const hbas: RvHba[] = [];
  const hbaGet = vHba ? rowGetter(vHba) : null;
  vHba?.rows.forEach((row, index) => {
    if (!hbaGet) return;
    const host = text(hbaGet(row, 'Host'));
    const device = text(hbaGet(row, 'Device'));
    if (!host && !device) return;
    hbas.push({
      id: slug('hba', `${host}-${device}`, index),
      host,
      cluster: text(hbaGet(row, 'Cluster')),
      device,
      type: text(hbaGet(row, 'Type')),
      status: text(hbaGet(row, 'Status')),
      driver: text(hbaGet(row, 'Driver')),
      model: text(hbaGet(row, 'Model')),
      wwn: text(hbaGet(row, 'WWN')),
    });
  });

  const licenses: RvLicense[] = [];
  const licenseGet = vLicense ? rowGetter(vLicense) : null;
  vLicense?.rows.forEach((row, index) => {
    if (!licenseGet) return;
    const name = text(licenseGet(row, 'Name'));
    if (!name) return;
    licenses.push({
      id: slug('license', name, index),
      name,
      costUnit: text(licenseGet(row, 'Cost Unit')),
      total: numeric(licenseGet(row, 'Total')),
      used: numeric(licenseGet(row, 'Used')),
      expiration: dateIso(licenseGet(row, 'Expiration Date')),
      features: splitComma(licenseGet(row, 'Features')),
    });
  });

  const resourcePools: RvResourcePool[] = [];
  const rpGet = vRP ? rowGetter(vRP) : null;
  vRP?.rows.forEach((row, index) => {
    if (!rpGet) return;
    const name = text(rpGet(row, 'Resource Pool name'));
    if (!name) return;
    resourcePools.push({
      id: slug('rp', name, index),
      name,
      path: text(rpGet(row, 'Resource Pool path')),
      status: text(rpGet(row, 'Status')),
      vmTotalCount: numeric(rpGet(row, '# VMs total')),
      vmCount: numeric(rpGet(row, '# VMs')),
      vcpuCount: numeric(rpGet(row, '# vCPUs')),
      cpuUsageMhz: numeric(rpGet(row, 'CPU overallUsage')),
      memoryConfiguredMiB: numeric(rpGet(row, 'Mem Configured')),
      memoryUsageMib: numeric(rpGet(row, 'Mem overallUsage')),
    });
  });

  const datacenters = uniqueStrings([
    ...hosts.map((host) => host.datacenter),
    ...clusters.map((cluster) => cluster.datacenter),
    ...vms.map((vm) => vm.datacenter),
  ]);

  const missingSheets = [
    ['vDatastore', vDatastore],
    ['vNetwork', vNetwork],
    ['vSnapshot', vSnapshot],
    ['vTools', vTools],
    ['vHealth', vHealth],
    ['vLicense', vLicense],
  ]
    .filter(([, sheet]) => !sheet)
    .map(([name]) => name as string);
  if (missingSheets.length > 0) {
    warnings.push(`Optional sheet(s) not present: ${missingSheets.join(', ')}. Related sections will be limited.`);
  }

  return {
    schemaVersion: APP_SCHEMA_VERSION,
    source,
    datacenters,
    clusters,
    hosts,
    vms,
    datastores,
    portGroups,
    vmkAdapters,
    hostSwitches,
    hostNics,
    hbas,
    snapshots,
    health,
    licenses,
    resourcePools,
    warnings,
  };
}

const MAX_XLSX_UNCOMPRESSED_BYTES = 200 * 1024 * 1024;
const MAX_XLSX_ENTRIES = 5_000;

async function assertArchiveWithinLimits(buffer: ArrayBuffer): Promise<void> {
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(buffer);
  } catch {
    throw new RvToolsParseError('parse', 'The workbook is not a valid XLSX archive.');
  }
  const entries = Object.values(zip.files).filter((entry) => !entry.dir);
  if (entries.length > MAX_XLSX_ENTRIES) {
    throw new RvToolsParseError('limit', 'The workbook contains too many archive entries.');
  }
  let total = 0;
  for (const entry of entries) {
    const data = (entry as unknown as { _data?: { uncompressedSize?: number } })._data;
    total += data?.uncompressedSize ?? 0;
    if (total > MAX_XLSX_UNCOMPRESSED_BYTES) {
      throw new RvToolsParseError('size', 'The workbook expands beyond the safety limit.');
    }
  }
}

export async function parseRvtoolsFile(file: File): Promise<Dataset> {
  if (!file.name.toLocaleLowerCase('en-GB').endsWith('.xlsx')) {
    throw new RvToolsParseError('extension', 'Only .xlsx RVTools exports are supported.');
  }
  if (file.size > 25 * 1024 * 1024) {
    throw new RvToolsParseError('size', 'The workbook is larger than the 25 MB safety limit.');
  }
  const buffer = await file.arrayBuffer();
  await assertArchiveWithinLimits(buffer);
  return parseRvtoolsWorkbook({
    fileName: file.name,
    fileSizeBytes: file.size,
    source: buffer,
  });
}
