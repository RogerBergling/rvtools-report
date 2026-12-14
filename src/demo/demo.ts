import type {
  Dataset,
  RvCluster,
  RvDatastore,
  RvHealthFinding,
  RvHost,
  RvHostNic,
  RvHba,
  RvLicense,
  RvPortGroup,
  RvResourcePool,
  RvSnapshot,
  RvSwitch,
  RvVmkAdapter,
  RvVm,
  WorkspaceSnapshot,
} from '../domain/types';
import { APP_SCHEMA_VERSION } from '../domain/types';
import { APP_VERSION, defaultSettings, newVeeamJob, todayIso } from '../domain/defaults';

const GB = 1024;
const hostNames = {
  prod1: 'esx-prod-01.lab.example',
  prod2: 'esx-prod-02.lab.example',
  dr1: 'esx-dr-01.lab.example',
  dr2: 'esx-dr-02.lab.example',
};

function isoDaysAgo(days: number): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() - days);
  return date.toISOString();
}

const hosts: RvHost[] = [
  {
    id: 'demo-host-prod-01',
    name: hostNames.prod1,
    datacenter: 'PROD',
    cluster: 'PROD-CLUSTER',
    model: 'PowerEdge R660',
    vendor: 'Dell Inc.',
    serial: 'DEMO0001',
    cpuModel: 'Intel(R) Xeon(R) Gold 6430',
    cpuSpeedMhz: 3400,
    cpuCores: 32,
    cpuThreads: 64,
    memoryMiB: 512 * GB,
    cpuUsagePct: 42,
    memoryUsagePct: 61,
    vmCount: 9,
    vmTotalCount: 11,
    vcpuCount: 48,
    vramMiB: 224 * GB,
    esxiVersion: 'VMware ESXi 8.0.3 build-24022510',
    bootTime: isoDaysAgo(38),
    dnsServers: '192.0.2.53, 192.0.2.54',
    ntpServers: '192.0.2.123',
    ntpRunning: true,
    timeZone: 'UTC',
    biosVersion: '2.5.3',
    biosDate: isoDaysAgo(400),
    certificateExpiry: isoDaysAgo(-280),
    certificateStatus: 'good',
    maintenanceMode: false,
    quarantineMode: false,
    currentEvc: '',
    maxEvc: 'intel-sapphirerapids',
    powerPolicy: 'Balanced',
    hbaCount: 2,
    nicCount: 4,
    uuid: 'DEMO-HOST-PROD-01',
  },
  {
    id: 'demo-host-prod-02',
    name: hostNames.prod2,
    datacenter: 'PROD',
    cluster: 'PROD-CLUSTER',
    model: 'PowerEdge R660',
    vendor: 'Dell Inc.',
    serial: 'DEMO0002',
    cpuModel: 'Intel(R) Xeon(R) Gold 6430',
    cpuSpeedMhz: 3400,
    cpuCores: 32,
    cpuThreads: 64,
    memoryMiB: 512 * GB,
    cpuUsagePct: 37,
    memoryUsagePct: 54,
    vmCount: 8,
    vmTotalCount: 9,
    vcpuCount: 52,
    vramMiB: 256 * GB,
    esxiVersion: 'VMware ESXi 8.0.3 build-24022510',
    bootTime: isoDaysAgo(44),
    dnsServers: '192.0.2.53, 192.0.2.54',
    ntpServers: '192.0.2.123',
    ntpRunning: true,
    timeZone: 'UTC',
    biosVersion: '2.5.3',
    biosDate: isoDaysAgo(400),
    certificateExpiry: isoDaysAgo(-280),
    certificateStatus: 'good',
    maintenanceMode: false,
    quarantineMode: false,
    currentEvc: '',
    maxEvc: 'intel-sapphirerapids',
    powerPolicy: 'Balanced',
    hbaCount: 2,
    nicCount: 4,
    uuid: 'DEMO-HOST-PROD-02',
  },
  {
    id: 'demo-host-dr-01',
    name: hostNames.dr1,
    datacenter: 'DR',
    cluster: 'DR-CLUSTER',
    model: 'PowerEdge R660',
    vendor: 'Dell Inc.',
    serial: 'DEMO0003',
    cpuModel: 'Intel(R) Xeon(R) Gold 6430',
    cpuSpeedMhz: 3400,
    cpuCores: 32,
    cpuThreads: 64,
    memoryMiB: 512 * GB,
    cpuUsagePct: 2,
    memoryUsagePct: 9,
    vmCount: 6,
    vmTotalCount: 14,
    vcpuCount: 16,
    vramMiB: 64 * GB,
    esxiVersion: 'VMware ESXi 8.0.3 build-24022510',
    bootTime: isoDaysAgo(31),
    dnsServers: '192.0.2.53, 192.0.2.54',
    ntpServers: '192.0.2.123',
    ntpRunning: true,
    timeZone: 'UTC',
    biosVersion: '2.5.3',
    biosDate: isoDaysAgo(400),
    certificateExpiry: isoDaysAgo(-280),
    certificateStatus: 'good',
    maintenanceMode: false,
    quarantineMode: false,
    currentEvc: '',
    maxEvc: 'intel-sapphirerapids',
    powerPolicy: 'Balanced',
    hbaCount: 2,
    nicCount: 4,
    uuid: 'DEMO-HOST-DR-01',
  },
  {
    id: 'demo-host-dr-02',
    name: hostNames.dr2,
    datacenter: 'DR',
    cluster: 'DR-CLUSTER',
    model: 'PowerEdge R660',
    vendor: 'Dell Inc.',
    serial: 'DEMO0004',
    cpuModel: 'Intel(R) Xeon(R) Gold 6430',
    cpuSpeedMhz: 3400,
    cpuCores: 32,
    cpuThreads: 64,
    memoryMiB: 512 * GB,
    cpuUsagePct: 1,
    memoryUsagePct: 7,
    vmCount: 4,
    vmTotalCount: 10,
    vcpuCount: 12,
    vramMiB: 48 * GB,
    esxiVersion: 'VMware ESXi 8.0.3 build-24022510',
    bootTime: isoDaysAgo(31),
    dnsServers: '192.0.2.53, 192.0.2.54',
    ntpServers: '192.0.2.123',
    ntpRunning: true,
    timeZone: 'UTC',
    biosVersion: '2.5.3',
    biosDate: isoDaysAgo(400),
    certificateExpiry: isoDaysAgo(-280),
    certificateStatus: 'good',
    maintenanceMode: false,
    quarantineMode: false,
    currentEvc: '',
    maxEvc: 'intel-sapphirerapids',
    powerPolicy: 'Balanced',
    hbaCount: 2,
    nicCount: 4,
    uuid: 'DEMO-HOST-DR-02',
  },
];

const clusters: RvCluster[] = [
  {
    id: 'demo-cluster-prod',
    name: 'PROD-CLUSTER',
    datacenter: 'PROD',
    configStatus: 'green',
    overallStatus: 'green',
    hostCount: 2,
    effectiveHostCount: 2,
    cpuCores: 64,
    cpuThreads: 128,
    cpuMhz: 217_600,
    effectiveCpuMhz: 195_840,
    memoryMiB: 1024 * GB,
    effectiveMemoryMiB: 992 * GB,
    haEnabled: true,
    haFailoverLevel: 1,
    admissionControlEnabled: true,
    hostMonitoring: 'enabled',
    isolationResponse: 'none',
    restartPriority: 'medium',
    drsEnabled: true,
    drsBehavior: 'fullyAutomated',
    dpmEnabled: false,
    vmMonitoring: 'vmMonitoringDisabled',
    vMotionCount: 3,
  },
  {
    id: 'demo-cluster-dr',
    name: 'DR-CLUSTER',
    datacenter: 'DR',
    configStatus: 'green',
    overallStatus: 'green',
    hostCount: 2,
    effectiveHostCount: 2,
    cpuCores: 64,
    cpuThreads: 128,
    cpuMhz: 217_600,
    effectiveCpuMhz: 195_840,
    memoryMiB: 1024 * GB,
    effectiveMemoryMiB: 992 * GB,
    haEnabled: true,
    haFailoverLevel: 1,
    admissionControlEnabled: true,
    hostMonitoring: 'enabled',
    isolationResponse: 'none',
    restartPriority: 'medium',
    drsEnabled: false,
    drsBehavior: 'partiallyAutomated',
    dpmEnabled: false,
    vmMonitoring: 'vmMonitoringDisabled',
    vMotionCount: 1,
  },
];

interface VmInput {
  name: string;
  cluster: 'PROD-CLUSTER' | 'DR-CLUSTER';
  host: string;
  datacenter: 'PROD' | 'DR';
  folder: string;
  powerState: string;
  template?: boolean;
  cpus: number;
  memoryMiB: number;
  provisionedMiB: number;
  inUseMiB: number;
  guestOs: string;
  ip: string;
  tools: string;
  snapshots?: number;
  snapshotSizeMiB?: number;
  network: string;
  replica?: boolean;
  tags?: string[];
}

const vmInputs: VmInput[] = [
  { name: 'APP-01', cluster: 'PROD-CLUSTER', host: hostNames.prod1, datacenter: 'PROD', folder: '/PROD/Applications', powerState: 'poweredOn', cpus: 4, memoryMiB: 16 * GB, provisionedMiB: 180 * GB, inUseMiB: 98 * GB, guestOs: 'Microsoft Windows Server 2022 (64-bit)', ip: '192.0.2.11', tools: 'toolsOk', network: 'APP-VLAN-100', tags: ['daily', 'app'] },
  { name: 'APP-02', cluster: 'PROD-CLUSTER', host: hostNames.prod1, datacenter: 'PROD', folder: '/PROD/Applications', powerState: 'poweredOn', cpus: 4, memoryMiB: 16 * GB, provisionedMiB: 180 * GB, inUseMiB: 102 * GB, guestOs: 'Microsoft Windows Server 2022 (64-bit)', ip: '192.0.2.12', tools: 'toolsOk', network: 'APP-VLAN-100', tags: ['daily', 'app'] },
  { name: 'APP-03', cluster: 'PROD-CLUSTER', host: hostNames.prod1, datacenter: 'PROD', folder: '/PROD/Applications', powerState: 'poweredOn', cpus: 8, memoryMiB: 32 * GB, provisionedMiB: 420 * GB, inUseMiB: 310 * GB, guestOs: 'Ubuntu Linux (64-bit)', ip: '192.0.2.13', tools: 'toolsOld', snapshots: 2, snapshotSizeMiB: 640 * GB, network: 'APP-VLAN-100', tags: ['daily', 'app'] },
  { name: 'APP-04', cluster: 'PROD-CLUSTER', host: hostNames.prod2, datacenter: 'PROD', folder: '/PROD/Applications', powerState: 'poweredOn', cpus: 4, memoryMiB: 16 * GB, provisionedMiB: 160 * GB, inUseMiB: 88 * GB, guestOs: 'Rocky Linux (64-bit)', ip: '192.0.2.14', tools: 'toolsOk', network: 'APP-VLAN-100', tags: ['daily', 'app'] },
  { name: 'APP-05', cluster: 'PROD-CLUSTER', host: hostNames.prod2, datacenter: 'PROD', folder: '/PROD/Applications', powerState: 'poweredOn', cpus: 2, memoryMiB: 8 * GB, provisionedMiB: 80 * GB, inUseMiB: 42 * GB, guestOs: 'Microsoft Windows Server 2019 (64-bit)', ip: '192.0.2.15', tools: 'toolsNotInstalled', network: 'APP-VLAN-100', tags: ['daily', 'app'] },
  { name: 'WEB-01', cluster: 'PROD-CLUSTER', host: hostNames.prod1, datacenter: 'PROD', folder: '/PROD/Web', powerState: 'poweredOn', cpus: 4, memoryMiB: 8 * GB, provisionedMiB: 100 * GB, inUseMiB: 52 * GB, guestOs: 'Rocky Linux (64-bit)', ip: '192.0.2.21', tools: 'toolsOk', network: 'WEB-VLAN-110', tags: ['web'] },
  { name: 'WEB-02', cluster: 'PROD-CLUSTER', host: hostNames.prod2, datacenter: 'PROD', folder: '/PROD/Web', powerState: 'poweredOn', cpus: 4, memoryMiB: 8 * GB, provisionedMiB: 100 * GB, inUseMiB: 49 * GB, guestOs: 'Rocky Linux (64-bit)', ip: '192.0.2.22', tools: 'toolsOk', network: 'WEB-VLAN-110', tags: ['web'] },
  { name: 'DB-01', cluster: 'PROD-CLUSTER', host: hostNames.prod1, datacenter: 'PROD', folder: '/PROD/Databases', powerState: 'poweredOn', cpus: 8, memoryMiB: 64 * GB, provisionedMiB: 900 * GB, inUseMiB: 710 * GB, guestOs: 'Microsoft Windows Server 2022 (64-bit)', ip: '192.0.2.31', tools: 'toolsOk', snapshots: 1, snapshotSizeMiB: 480 * GB, network: 'DB-VLAN-120', tags: ['daily', 'sql'] },
  { name: 'DB-02', cluster: 'PROD-CLUSTER', host: hostNames.prod2, datacenter: 'PROD', folder: '/PROD/Databases', powerState: 'poweredOff', cpus: 8, memoryMiB: 64 * GB, provisionedMiB: 900 * GB, inUseMiB: 420 * GB, guestOs: 'Microsoft Windows Server 2022 (64-bit)', ip: '192.0.2.32', tools: 'toolsNotInstalled', network: 'DB-VLAN-120', tags: ['daily', 'sql'] },
  { name: 'SQL-01', cluster: 'PROD-CLUSTER', host: hostNames.prod2, datacenter: 'PROD', folder: '/PROD/Databases', powerState: 'poweredOn', cpus: 8, memoryMiB: 96 * GB, provisionedMiB: 1_200 * GB, inUseMiB: 850 * GB, guestOs: 'Microsoft Windows Server 2022 (64-bit)', ip: '192.0.2.41', tools: 'toolsOld', snapshots: 3, snapshotSizeMiB: 1_100 * GB, network: 'DB-VLAN-120', tags: ['daily', 'sql'] },
  { name: 'SQL-02', cluster: 'PROD-CLUSTER', host: hostNames.prod2, datacenter: 'PROD', folder: '/PROD/Databases', powerState: 'poweredOn', cpus: 8, memoryMiB: 96 * GB, provisionedMiB: 1_200 * GB, inUseMiB: 920 * GB, guestOs: 'Microsoft Windows Server 2022 (64-bit)', ip: '192.0.2.42', tools: 'toolsOk', network: 'DB-VLAN-120', tags: ['daily', 'sql'] },
  { name: 'APP-01_replica', cluster: 'DR-CLUSTER', host: hostNames.dr1, datacenter: 'DR', folder: '/DR/Replicas', powerState: 'poweredOff', cpus: 4, memoryMiB: 16 * GB, provisionedMiB: 180 * GB, inUseMiB: 98 * GB, guestOs: 'Microsoft Windows Server 2022 (64-bit)', ip: '', tools: 'toolsNotInstalled', network: 'DR-VLAN-200', replica: true },
  { name: 'APP-02_replica', cluster: 'DR-CLUSTER', host: hostNames.dr1, datacenter: 'DR', folder: '/DR/Replicas', powerState: 'poweredOff', cpus: 4, memoryMiB: 16 * GB, provisionedMiB: 180 * GB, inUseMiB: 102 * GB, guestOs: 'Microsoft Windows Server 2022 (64-bit)', ip: '', tools: 'toolsNotInstalled', network: 'DR-VLAN-200', replica: true },
  { name: 'APP-03_replica', cluster: 'DR-CLUSTER', host: hostNames.dr1, datacenter: 'DR', folder: '/DR/Replicas', powerState: 'poweredOff', cpus: 8, memoryMiB: 32 * GB, provisionedMiB: 420 * GB, inUseMiB: 310 * GB, guestOs: 'Ubuntu Linux (64-bit)', ip: '', tools: 'toolsNotInstalled', network: 'DR-VLAN-200', replica: true },
  { name: 'APP-04_replica', cluster: 'DR-CLUSTER', host: hostNames.dr1, datacenter: 'DR', folder: '/DR/Replicas', powerState: 'poweredOff', cpus: 4, memoryMiB: 16 * GB, provisionedMiB: 160 * GB, inUseMiB: 88 * GB, guestOs: 'Rocky Linux (64-bit)', ip: '', tools: 'toolsNotInstalled', network: 'DR-VLAN-200', replica: true },
  { name: 'APP-05_replica', cluster: 'DR-CLUSTER', host: hostNames.dr2, datacenter: 'DR', folder: '/DR/Replicas', powerState: 'poweredOff', cpus: 2, memoryMiB: 8 * GB, provisionedMiB: 80 * GB, inUseMiB: 42 * GB, guestOs: 'Microsoft Windows Server 2019 (64-bit)', ip: '', tools: 'toolsNotInstalled', network: 'DR-VLAN-200', replica: true },
  { name: 'WEB-01_replica', cluster: 'DR-CLUSTER', host: hostNames.dr1, datacenter: 'DR', folder: '/DR/Replicas', powerState: 'poweredOff', cpus: 4, memoryMiB: 8 * GB, provisionedMiB: 100 * GB, inUseMiB: 52 * GB, guestOs: 'Rocky Linux (64-bit)', ip: '', tools: 'toolsNotInstalled', network: 'DR-VLAN-200', replica: true },
  { name: 'DB-01_replica', cluster: 'DR-CLUSTER', host: hostNames.dr2, datacenter: 'DR', folder: '/DR/Replicas', powerState: 'poweredOff', cpus: 8, memoryMiB: 64 * GB, provisionedMiB: 900 * GB, inUseMiB: 710 * GB, guestOs: 'Microsoft Windows Server 2022 (64-bit)', ip: '', tools: 'toolsNotInstalled', network: 'DR-VLAN-200', replica: true },
  { name: 'SQL-01_replica', cluster: 'DR-CLUSTER', host: hostNames.dr2, datacenter: 'DR', folder: '/DR/Replicas', powerState: 'poweredOff', cpus: 8, memoryMiB: 96 * GB, provisionedMiB: 1_200 * GB, inUseMiB: 850 * GB, guestOs: 'Microsoft Windows Server 2022 (64-bit)', ip: '', tools: 'toolsNotInstalled', network: 'DR-VLAN-200', replica: true },
  { name: 'W2022-TEMPLATE', cluster: 'PROD-CLUSTER', host: hostNames.prod1, datacenter: 'PROD', folder: '/PROD/Templates', powerState: 'poweredOff', template: true, cpus: 2, memoryMiB: 8 * GB, provisionedMiB: 60 * GB, inUseMiB: 28 * GB, guestOs: 'Microsoft Windows Server 2022 (64-bit)', ip: '', tools: 'toolsNotInstalled', network: '', replica: false },
];

const vms: RvVm[] = vmInputs.map((input, index) => {
  const snapshots = input.snapshots ?? 0;
  return {
    id: `demo-vm-${index + 1}`,
    name: input.name,
    powerState: input.powerState,
    template: input.template ?? false,
    dnsName: input.ip ? `${input.name.toLowerCase()}.lab.example` : '',
    primaryIp: input.ip,
    guestState: input.powerState === 'poweredOn' ? 'running' : 'notRunning',
    heartbeat: input.powerState === 'poweredOn' && input.tools === 'toolsOk' ? 'green' : 'gray',
    connectionState: 'connected',
    consolidationNeeded: false,
    cpus: input.cpus,
    memoryMiB: input.memoryMiB,
    provisionedMiB: input.provisionedMiB,
    inUseMiB: input.inUseMiB,
    unsharedMiB: Math.round(input.inUseMiB * 0.85),
    diskCount: 1,
    nicCount: input.network ? 1 : 0,
    folder: input.folder,
    datacenter: input.datacenter,
    cluster: input.cluster,
    host: input.host,
    guestOs: input.guestOs,
    toolsOs: input.guestOs,
    toolsStatus: input.tools,
    toolsVersion: input.tools === 'toolsOk' ? '12325' : input.tools === 'toolsOld' ? '11265' : '0',
    toolsUpgradeable: input.tools === 'toolsOld' ? 'Yes' : 'No',
    creationDate: isoDaysAgo(200 + index * 3),
    hwVersion: '20',
    firmware: 'efi',
    uuid: `DEMO-UUID-${String(index + 1).padStart(4, '0')}`,
    smbiosUuid: `DEMO-SMBIOS-${String(index + 1).padStart(4, '0')}`,
    vmId: `vm-${1000 + index}`,
    annotation: '',
    tags: input.tags ?? [],
    networks: input.network ? [input.network] : [],
    ips: input.ip ? [input.ip] : [],
    macs: input.network ? [`00:50:56:00:${String(index + 1).padStart(2, '0')}:01`] : [],
    snapshotCount: snapshots,
    snapshotSizeMiB: input.snapshotSizeMiB ?? 0,
    latestSnapshotAt: snapshots > 0 ? isoDaysAgo(4) : null,
    healthCount: input.tools === 'toolsOld' ? 1 : 0,
  };
});

const datastores: RvDatastore[] = [
  { id: 'demo-ds-prod-01', name: 'PROD-VOL01', type: 'VMFS', accessible: true, vmCount: 8, vmTotalCount: 9, capacityMiB: 8 * GB * GB, provisionedMiB: 9 * GB * GB, inUseMiB: 6.2 * GB * GB, freeMiB: 1.8 * GB * GB, freePct: 23, hosts: [hostNames.prod1, hostNames.prod2], clusterNames: ['PROD-CLUSTER'], version: '6.82', siocEnabled: false, url: 'ds:///vmfs/volumes/demo-prod-01' },
  { id: 'demo-ds-prod-02', name: 'PROD-VOL02', type: 'VMFS', accessible: true, vmCount: 7, vmTotalCount: 8, capacityMiB: 6 * GB * GB, provisionedMiB: 6.5 * GB * GB, inUseMiB: 5.4 * GB * GB, freeMiB: 0.6 * GB * GB, freePct: 10, hosts: [hostNames.prod1, hostNames.prod2], clusterNames: ['PROD-CLUSTER'], version: '6.82', siocEnabled: true, url: 'ds:///vmfs/volumes/demo-prod-02' },
  { id: 'demo-ds-prod-03', name: 'PROD-VOL03', type: 'VMFS', accessible: true, vmCount: 3, vmTotalCount: 3, capacityMiB: 10 * GB * GB, provisionedMiB: 4.1 * GB * GB, inUseMiB: 3.2 * GB * GB, freeMiB: 6.8 * GB * GB, freePct: 68, hosts: [hostNames.prod1, hostNames.prod2], clusterNames: ['PROD-CLUSTER'], version: '6.82', siocEnabled: false, url: 'ds:///vmfs/volumes/demo-prod-03' },
  { id: 'demo-ds-dr-01', name: 'DR-VOL01', type: 'VMFS', accessible: true, vmCount: 9, vmTotalCount: 12, capacityMiB: 10 * GB * GB, provisionedMiB: 8.2 * GB * GB, inUseMiB: 5.8 * GB * GB, freeMiB: 4.2 * GB * GB, freePct: 42, hosts: [hostNames.dr1, hostNames.dr2], clusterNames: ['DR-CLUSTER'], version: '6.82', siocEnabled: false, url: 'ds:///vmfs/volumes/demo-dr-01' },
  { id: 'demo-ds-dr-02', name: 'DR-VOL02', type: 'VMFS', accessible: true, vmCount: 6, vmTotalCount: 8, capacityMiB: 8 * GB * GB, provisionedMiB: 7.1 * GB * GB, inUseMiB: 5.0 * GB * GB, freeMiB: 3.0 * GB * GB, freePct: 37, hosts: [hostNames.dr1, hostNames.dr2], clusterNames: ['DR-CLUSTER'], version: '6.82', siocEnabled: false, url: 'ds:///vmfs/volumes/demo-dr-02' },
];

const portGroups: RvPortGroup[] = [
  { id: 'demo-pg-app', name: 'APP-VLAN-100', vlans: ['100'], switches: ['vSwitch0'], hosts: [hostNames.prod1, hostNames.prod2], vmCount: 7, promiscuous: false, macChanges: false, forgedTransmits: false, mtu: 9000 },
  { id: 'demo-pg-web', name: 'WEB-VLAN-110', vlans: ['110'], switches: ['vSwitch0'], hosts: [hostNames.prod1, hostNames.prod2], vmCount: 2, promiscuous: false, macChanges: false, forgedTransmits: false, mtu: 1500 },
  { id: 'demo-pg-db', name: 'DB-VLAN-120', vlans: ['120'], switches: ['vSwitch0'], hosts: [hostNames.prod1, hostNames.prod2], vmCount: 5, promiscuous: false, macChanges: false, forgedTransmits: false, mtu: 9000 },
  { id: 'demo-pg-dr', name: 'DR-VLAN-200', vlans: ['200'], switches: ['vSwitch0'], hosts: [hostNames.dr1, hostNames.dr2], vmCount: 8, promiscuous: false, macChanges: false, forgedTransmits: false, mtu: 1500 },
  { id: 'demo-pg-mgmt', name: 'MGMT-VLAN-10', vlans: ['10'], switches: ['vSwitch0'], hosts: [hostNames.prod1, hostNames.prod2, hostNames.dr1, hostNames.dr2], vmCount: 0, promiscuous: false, macChanges: true, forgedTransmits: true, mtu: 1500 },
];

const vmkAdapters: RvVmkAdapter[] = [
  { id: 'demo-vmk-1', host: hostNames.prod1, cluster: 'PROD-CLUSTER', portGroup: 'MGMT-VLAN-10', device: 'vmk0', ip: '192.0.2.101', subnetMask: '255.255.255.0', gateway: '192.0.2.1', mtu: 1500, mac: '00:50:56:00:01:01' },
  { id: 'demo-vmk-2', host: hostNames.prod1, cluster: 'PROD-CLUSTER', portGroup: 'vMotion', device: 'vmk1', ip: '192.0.2.102', subnetMask: '255.255.255.0', gateway: '192.0.2.1', mtu: 9000, mac: '00:50:56:00:01:02' },
  { id: 'demo-vmk-3', host: hostNames.prod2, cluster: 'PROD-CLUSTER', portGroup: 'MGMT-VLAN-10', device: 'vmk0', ip: '192.0.2.103', subnetMask: '255.255.255.0', gateway: '192.0.2.1', mtu: 1500, mac: '00:50:56:00:02:01' },
  { id: 'demo-vmk-4', host: hostNames.dr1, cluster: 'DR-CLUSTER', portGroup: 'MGMT-VLAN-10', device: 'vmk0', ip: '192.0.2.111', subnetMask: '255.255.255.0', gateway: '192.0.2.1', mtu: 1500, mac: '00:50:56:00:03:01' },
];

const hostSwitches: RvSwitch[] = [hostNames.prod1, hostNames.prod2, hostNames.dr1, hostNames.dr2].map(
  (host, index) => ({
    id: `demo-vswitch-${index + 1}`,
    host,
    cluster: index < 2 ? 'PROD-CLUSTER' : 'DR-CLUSTER',
    name: 'vSwitch0',
    ports: 1536,
    freePorts: 1510,
    mtu: 9000,
    promiscuous: false,
    macChanges: true,
    forgedTransmits: true,
  }),
);

const hostNics: RvHostNic[] = hostNames.prod1
  ? [hostNames.prod1, hostNames.prod2, hostNames.dr1, hostNames.dr2].flatMap((host, hostIndex) =>
      [0, 1].map((nicIndex) => ({
        id: `demo-nic-${hostIndex + 1}-${nicIndex + 1}`,
        host,
        cluster: hostIndex < 2 ? 'PROD-CLUSTER' : 'DR-CLUSTER',
        device: `vmnic${nicIndex}`,
        driver: 'bnxtnet',
        speedMbps: 25_000,
        duplex: 'Full',
        mac: `6c:83:75:00:0${hostIndex + 1}:0${nicIndex + 1}`,
        switchName: 'vSwitch0',
        pci: `0000:84:00.${nicIndex}`,
      })),
    )
  : [];

const hbas: RvHba[] = [hostNames.prod1, hostNames.prod2, hostNames.dr1, hostNames.dr2].flatMap(
  (host, index) => [
    {
      id: `demo-hba-${index + 1}-1`,
      host,
      cluster: index < 2 ? 'PROD-CLUSTER' : 'DR-CLUSTER',
      device: 'vmhba1',
      type: 'Fibre Channel',
      status: 'online',
      driver: 'lpfc',
      model: 'Emulex LPe37000',
      wwn: `20:00:00:25:B5:00:0${index + 1}:A`,
    },
    {
      id: `demo-hba-${index + 1}-2`,
      host,
      cluster: index < 2 ? 'PROD-CLUSTER' : 'DR-CLUSTER',
      device: 'vmhba2',
      type: 'Fibre Channel',
      status: 'online',
      driver: 'lpfc',
      model: 'Emulex LPe37000',
      wwn: `20:00:00:25:B5:00:0${index + 1}:B`,
    },
  ],
);

const snapshots: RvSnapshot[] = vms
  .filter((vm) => vm.snapshotCount > 0)
  .flatMap((vm, vmIndex) =>
    Array.from({ length: vm.snapshotCount }, (_, snapshotIndex) => ({
      id: `demo-snap-${vmIndex + 1}-${snapshotIndex + 1}`,
      vm: vm.name,
      vmId: vm.vmId,
      name: snapshotIndex === 0 ? 'Before quarterly update' : `Veeam restore point ${snapshotIndex}`,
      createdAt: isoDaysAgo(4 + snapshotIndex * 7),
      sizeMiB: Math.round(vm.snapshotSizeMiB / Math.max(1, vm.snapshotCount)),
      totalSizeMiB: vm.snapshotSizeMiB,
      state: 'poweredOff',
      quiesced: true,
      cluster: vm.cluster,
      host: vm.host,
      folder: vm.folder,
    })),
  );

const health: RvHealthFinding[] = [
  { id: 'demo-health-1', name: 'APP-03', message: 'VMware tools are out of date, not running or not installed.', type: 'VM Tools', severity: 'warning' },
  { id: 'demo-health-2', name: 'APP-03', message: 'VM has an active snapshot! Before quarterly update', type: 'Snapshot', severity: 'warning' },
  { id: 'demo-health-3', name: 'SQL-01', message: 'VM has an active snapshot! Veeam restore point 1', type: 'Snapshot', severity: 'warning' },
  { id: 'demo-health-4', name: 'SQL-01', message: 'CPU ready is high on this VM.', type: 'CPU', severity: 'warning' },
  { id: 'demo-health-5', name: hostNames.prod1, message: 'SSH service is running!', type: 'Security', severity: 'critical' },
  { id: 'demo-health-6', name: 'PROD-VOL02', message: 'Datastore free space is below 15%.', type: 'Storage', severity: 'warning' },
  { id: 'demo-health-7', name: 'PROD-CLUSTER', message: 'DRS is disabled on this cluster.', type: 'Performance tip', severity: 'info' },
  { id: 'demo-health-8', name: 'APP-05', message: 'VMware tools are not installed.', type: 'VM Tools', severity: 'warning' },
];

const licenses: RvLicense[] = [
  { id: 'demo-license-1', name: 'vSphere 8 Standard (Subscription)', costUnit: 'cpuCore:16core', total: 128, used: 64, expiration: isoDaysAgo(-280), features: ['vSphere HA', 'vMotion', 'DRS'] },
  { id: 'demo-license-2', name: 'vCenter Server 8 Standard', costUnit: 'server', total: 1, used: 1, expiration: isoDaysAgo(-280), features: ['vCenter HA', 'Backup and Restore'] },
];

const resourcePools: RvResourcePool[] = [
  { id: 'demo-rp-prod', name: 'Resources', path: '/PROD/PROD-CLUSTER/Resources', status: 'green', vmTotalCount: 11, vmCount: 11, vcpuCount: 58, cpuUsageMhz: 42_000, memoryConfiguredMiB: 336 * GB, memoryUsageMib: 188 * GB },
  { id: 'demo-rp-dr', name: 'Resources', path: '/DR/DR-CLUSTER/Resources', status: 'green', vmTotalCount: 9, vmCount: 9, vcpuCount: 42, cpuUsageMhz: 6_000, memoryConfiguredMiB: 260 * GB, memoryUsageMib: 30 * GB },
];

export const demoDataset: Dataset = {
  schemaVersion: APP_SCHEMA_VERSION,
  source: {
    fileName: 'rvtools-demo-lab.xlsx',
    fileSizeBytes: 124_000,
    importedAt: new Date().toISOString(),
    rvtoolsMajor: '4',
    rvtoolsVersion: '4.7.1.4',
    exportDate: new Date().toISOString(),
    vCenterName: 'vcenter.lab.example',
    vCenterVersion: '8.0.3',
    vCenterBuild: '24022510',
    vCenterFullName: 'VMware vCenter Server 8.0.3 build-24022510',
    vCenterApiVersion: '8.0.3.0',
    vCenterUuid: 'DEMO-VCENTER-UUID',
    isDemo: true,
  },
  datacenters: ['PROD', 'DR'],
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
  warnings: [
    'Synthetic demo data. All names, addresses and findings are fictional.',
    'License keys and host assigned-license values are intentionally not imported.',
  ],
};

export function createDemoWorkspace(): WorkspaceSnapshot {
  const settings = defaultSettings();
  settings.customerName = 'Northwind Components AB';
  settings.title = 'vSphere Environment Report';
  settings.subtitle = 'Production and disaster recovery platform — operations review';
  settings.preparedBy = 'Cloud Infrastructure Services';
  settings.preparedFor = 'Northwind IT Operations';
  settings.reportDate = todayIso();
  settings.version = '1.0';
  settings.classification = 'Confidential — Customer';
  settings.narrative.executiveSummary =
    'This review documents the production and disaster recovery vSphere platform. The environment is healthy overall, with capacity headroom on production compute. The main attention points are datastore free space, long-running snapshots and Veeam job coverage for selected application VMs.';
  settings.narrative.recommendations =
    'Reduce snapshot retention on APP-03 and SQL-01, validate datastore headroom before the next growth cycle, upgrade VMware Tools on the affected VMs and extend Veeam coverage to every production VM in scope.';
  settings.narrative.nextSteps =
    'Agree on a snapshot remediation window, review Veeam job membership with the backup owner and schedule the next capacity review after the upcoming project go-live.';
  settings.narrative.closing =
    'Thank you for the opportunity to review the environment. The documented observations are intended to support planning, not to replace operational monitoring.';
  settings.logoImageId = null;
  settings.documentControl = [
    { id: 'status', label: 'Status', value: 'Final draft' },
    { id: 'distribution', label: 'Distribution', value: 'Customer and delivery team' },
    { id: 'reviewed', label: 'Reviewed by', value: 'Senior infrastructure consultant' },
  ];
  return {
    schemaVersion: APP_SCHEMA_VERSION,
    appVersion: APP_VERSION,
    savedAt: new Date().toISOString(),
    dataset: demoDataset,
    settings,
    datacenterNotes: {
      PROD: {
        include: true,
        summary:
          'Primary production datacenter hosting the production vSphere cluster, business applications and databases.',
        configuration:
          'Dual power feeds and redundant network and Fibre Channel fabrics. Production storage is provided from three VMFS datastores.',
        recommendations:
          'Review datastore headroom and confirm the documented site contacts and maintenance window annually.',
        customFields: [
          { id: 'demo-dc-prod-1', label: 'Site / location', value: 'Production site A' },
          { id: 'demo-dc-prod-2', label: 'Site contact', value: 'Infrastructure Operations' },
        ],
      },
      DR: {
        include: true,
        summary:
          'Disaster recovery datacenter hosting the DR cluster and Veeam replica targets for selected production workloads.',
        configuration:
          'Independent power, network and storage infrastructure. Replica VMs are kept powered off outside test or failover exercises.',
        recommendations:
          'Validate failover runbooks and restore verification at least annually and keep replica job membership current.',
        customFields: [
          { id: 'demo-dc-dr-1', label: 'Site / location', value: 'Disaster recovery site B' },
          { id: 'demo-dc-dr-2', label: 'Failover runbook', value: 'DR-RB-001' },
        ],
      },
    },
    clusterNotes: {
      'PROD-CLUSTER': {
        include: true,
        summary:
          'Production cluster hosting business applications, web services and databases on two Dell PowerEdge R660 hosts.',
        configuration:
          'vSphere HA and DRS are enabled. Production storage is provided from three VMFS datastores on the Fibre Channel fabric. Management and vMotion traffic are separated on dedicated VMkernel adapters.',
        recommendations:
          'Monitor PROD-VOL02 free space and validate the DRS automation level after the next maintenance window.',
        customFields: [
          { id: 'demo-cf-1', label: 'Maintenance window', value: 'Sundays 02:00–05:00 CET' },
          { id: 'demo-cf-2', label: 'Backup owner', value: 'Infrastructure Operations' },
        ],
      },
      'DR-CLUSTER': {
        include: true,
        summary:
          'Disaster recovery cluster receiving Veeam replicas for selected production workloads. Most replicas are powered off outside test or failover exercises.',
        configuration:
          'vSphere HA is enabled; DRS is intentionally disabled because the cluster is a controlled failover target. Replica VMs are stored on DR-VOL01 and DR-VOL02.',
        recommendations:
          'Add the remaining production VMs to a Veeam replication job and schedule a restore/failover test before the next DR exercise.',
        customFields: [
          { id: 'demo-cf-3', label: 'Failover runbook', value: 'DR-RB-001' },
        ],
      },
    },
    hostNotes: {
      [hostNames.prod1]: {
        include: true,
        summary: 'Primary production host with approximately half of the production VM estate.',
        configuration: 'Dual 25 GbE uplinks, two Fibre Channel HBAs and redundant power feeds.',
        recommendations: 'Review the SSH service finding and confirm whether it is required by operations.',
        customFields: [],
      },
      [hostNames.prod2]: {
        include: true,
        summary: 'Second production host with database and web workloads.',
        configuration: 'Dual 25 GbE uplinks, two Fibre Channel HBAs and redundant power feeds.',
        recommendations: 'Keep enough headroom for N+1 host maintenance.',
        customFields: [],
      },
    },
    sectionNotes: {
      storage:
        'Shared VMFS storage is presented over Fibre Channel. PROD-VOL02 is monitored closely because free capacity is below the 15% operational threshold.',
      network:
        'Standard vSwitches are used for management, application, database, web and replication traffic. The management port group allows MAC changes and forged transmits and should be reviewed.',
      veeam:
        'Veeam protects selected production workloads with replication to the DR cluster. Backup copy jobs are documented separately for database workloads.',
      health:
        'The findings below should be validated with the customer before remediation.',
    },
    veeam: {
      intro:
        'Veeam replicates selected production VMs to the DR cluster and maintains backup copies for database workloads.',
      notes:
        'Confirm job membership with the backup owner before publishing.',
      jobs: [
        newVeeamJob({
          id: 'demo-veeam-app',
          name: 'PROD-APP to DR replication',
          type: 'replication',
          sourceSite: 'PROD',
          sourcePlatform: 'VMware vSphere 8',
          sourceFolder: '/PROD/Applications',
          sourceCluster: 'PROD-CLUSTER',
          sourceDatastore: 'PROD-VOL01',
          destinationSite: 'DR',
          destinationPlatform: 'VMware vSphere 8',
          destinationFolder: '/DR/Replicas',
          destinationCluster: 'DR-CLUSTER',
          destinationDatastore: 'DR-VOL01',
          schedule: 'Every 4 hours, 24×7',
          retention: '7 restore points',
          rpoMinutes: 240,
          lastRun: isoDaysAgo(0.2),
          lastResult: 'success',
          lastDuration: '18 min',
          restoreVerified: 'yes',
          vmNames: ['APP-01', 'APP-02', 'APP-03', 'APP-04', 'APP-05'],
          vmPatterns: '',
          notes: 'Application tier replica job. Failover plan DR-FO-APP is tested quarterly.',
        }),
        newVeeamJob({
          id: 'demo-veeam-db',
          name: 'PROD-SQL backup copy',
          type: 'backupCopy',
          sourceSite: 'PROD',
          sourcePlatform: 'Veeam backup repository',
          sourceFolder: '/PROD/Databases',
          sourceCluster: 'PROD-CLUSTER',
          sourceDatastore: 'PROD-VOL02',
          destinationSite: 'DR',
          destinationPlatform: 'Veeam backup repository',
          destinationFolder: 'DR-REPO-01',
          destinationCluster: 'DR-CLUSTER',
          destinationDatastore: 'DR-VOL02',
          schedule: 'Daily 01:00',
          retention: '14 daily, 8 weekly, 12 monthly',
          rpoMinutes: 1440,
          lastRun: isoDaysAgo(1),
          lastResult: 'warning',
          lastDuration: '42 min',
          restoreVerified: 'no',
          vmNames: ['DB-01', 'SQL-01', 'SQL-02'],
          vmPatterns: '',
          notes: 'Last run completed with a warning. Restore verification is scheduled for next month.',
        }),
      ],
      customFolders: [],
      targets: [
        { id: 'demo-target-apps', site: 'DR', folder: '/DR/Replicas', cluster: 'DR-CLUSTER', datastore: 'DR-VOL01' },
        { id: 'demo-target-repo', site: 'DR', folder: 'DR-REPO-01', cluster: 'DR-CLUSTER', datastore: 'DR-VOL02' },
      ],
    },
    runbooks: [
      {
        id: 'demo-runbook-1',
        include: true,
        title: 'Example: verify ESXi NTP and SSH state',
        language: 'powershell',
        description:
          'Synthetic example showing how longer commands can be documented with full formatting.',
        code: `# Connect to the demo vCenter
$cred = Get-Credential
Connect-VIServer -Server "vcenter.lab.example" -Credential $cred

# Show NTP and SSH status on every host
Get-VMHost | ForEach-Object {
    $hostServices = Get-VMHostService -VMHost $_
    $hostServices | Where-Object { $_.Key -in @('ntpd', 'TSM-SSH') } |
        Select-Object VMHost, Key, Policy, Running
}`,
      },
    ],
    attachments: [],
  };
}