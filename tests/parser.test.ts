import { describe, expect, it } from 'vitest';
import * as XLSX from '../src/vendor/sheetjs/xlsx.mjs';
import { parseRvtoolsWorkbook } from '../src/import/rvtools';

function buildWorkbook(): Uint8Array {
  const workbook = XLSX.utils.book_new();
  const sheets: Record<string, unknown[][]> = {
    vMetaData: [
      ['RVTools major version', 'RVTools version', 'xlsx creation datetime', 'Server'],
      ['4.7', '4.7.1.4', 46370.5612, 'vcenter.lab.example'],
    ],
    vSource: [
      ['Name', 'OS type', 'API type', 'API version', 'Version', 'Build', 'Fullname', 'VI SDK Server', 'VI SDK UUID'],
      ['VMware vCenter Server', 'linux-x64', 'VirtualCenter', '8.0.3.0', '8.0.3', '24022510', 'VMware vCenter Server 8.0.3', 'vcenter.lab.example', 'demo-vc-uuid'],
    ],
    vInfo: [
      ['VM', 'Powerstate', 'Template', 'DNS Name', 'CPUs', 'Memory', 'Provisioned MiB', 'In Use MiB', 'Folder', 'Datacenter', 'Cluster', 'Host', 'OS according to the configuration file', 'VM UUID', 'VM ID', 'Primary IP Address', 'Annotation', 'Disks', 'NICs', 'Tags'],
      ['APP-01', 'poweredOn', 'False', 'app-01.lab.example', 4, 16384, 180000, 98000, '/PROD/Applications', 'PROD', 'PROD-CLUSTER', 'esx-01.lab.example', 'Microsoft Windows Server 2022 (64-bit)', 'vm-uuid-1', 'vm-1', '192.0.2.10', '', 1, 1, 'daily, app'],
      ['DB-01', 'poweredOff', 'False', '', 8, 65536, 900000, 420000, '', 'PROD', 'PROD-CLUSTER', 'esx-01.lab.example', 'Microsoft Windows Server 2022 (64-bit)', 'vm-uuid-2', 'vm-2', '', '', 1, 0, ''],
    ],
    vHost: [
      ['Host', 'Datacenter', 'Cluster', 'CPU Model', 'Speed', 'Cores per CPU', '# CPU', '# Memory', 'CPU usage %', 'Memory usage %', '# VMs', '# VMs total', '# vCPUs', 'vRAM', 'ESX Version', 'Serial number', 'Assigned License(s)', 'Certificate Expiry Date', 'NTPD running', 'NTP Server(s)', 'Time Zone Name', 'Vendor', 'Model'],
      ['esx-01.lab.example', 'PROD', 'PROD-CLUSTER', 'Intel Xeon Gold', 3200, 16, 1, 523958, 42, 48, 2, 2, 12, 81920, 'VMware ESXi 8.0.3', 'DEMO-SERIAL', 'HOST-LICENSE-SECRET', 48167.54, 'True', '192.0.2.123', 'UTC', 'Dell Inc.', 'PowerEdge R660'],
    ],
    vCluster: [
      ['Name', 'Config status', 'OverallStatus', 'NumHosts', 'numEffectiveHosts', 'NumCpuCores', 'NumCpuThreads', 'TotalCpu', 'Effective Cpu', 'TotalMemory', 'Effective Memory', 'HA enabled', 'Failover Level', 'AdmissionControlEnabled', 'Host monitoring', 'Isolation Response', 'DRS enabled', 'DRS default VM behavior', 'DPM enabled', 'VM Monitoring', 'Num VMotions'],
      ['PROD-CLUSTER', 'green', 'green', 1, 1, 16, 32, 51200, 48000, 523958, 500000, 'True', 1, 'True', 'enabled', 'none', 'True', 'fullyAutomated', 'False', 'vmMonitoringDisabled', 2],
    ],
    vDatastore: [
      ['Name', 'Type', 'Accessible', '# VMs', '# VMs total', 'Capacity MiB', 'Provisioned MiB', 'In Use MiB', 'Free MiB', 'Free %', 'Hosts', 'Version', 'SIOC enabled'],
      ['PROD-VOL01', 'VMFS', 'True', 2, 2, 1048576, 1200000, 900000, 200000, 19, 'esx-01.lab.example', '6.82', 'True'],
    ],
    vNetwork: [
      ['VM', 'Network', 'Switch', 'IPv4 Address', 'Mac Address'],
      ['APP-01', 'APP-VLAN-100', 'vSwitch0', '192.0.2.10', '00:50:56:00:00:01'],
    ],
    vPartition: [
      ['VM', 'Folder'],
      ['DB-01', '/PROD/Databases'],
    ],
    vSnapshot: [
      ['VM', 'Name', 'Date / time', 'Size MiB (vmsn)', 'Size MiB (total)', 'State', 'Quiesced', 'VM ID', 'Cluster', 'Host', 'Folder'],
      ['APP-01', 'Before upgrade', 46370.5, 256, 2048, 'poweredOff', 'True', 'vm-1', 'PROD-CLUSTER', 'esx-01.lab.example', '/PROD/Applications'],
    ],
    vTools: [
      ['VM', 'Tools', 'Tools Version', 'Upgradeable'],
      ['APP-01', 'toolsOld', '11265', 'Yes'],
      ['DB-01', 'toolsNotInstalled', '0', 'No'],
    ],
    vHealth: [
      ['Name', 'Message', 'Message type'],
      ['esx-01.lab.example', 'SSH service is running!', 'Security'],
      ['APP-01', 'VM has an active snapshot!', 'Snapshot'],
    ],
    vLicense: [
      ['Name', 'Key', 'Cost Unit', 'Total', 'Used', 'Expiration Date', 'Features'],
      ['vSphere 8 Standard', 'SECRET-LICENSE-KEY', 'cpuCore:16core', 16, 8, 48167.54, 'vSphere HA, vMotion'],
    ],
    vHBA: [
      ['Host', 'Cluster', 'Device', 'Type', 'Status', 'Driver', 'Model', 'WWN'],
      ['esx-01.lab.example', 'PROD-CLUSTER', 'vmhba1', 'Fibre Channel', 'online', 'lpfc', 'Emulex', '20:00:00:00:00:00:00:01'],
    ],
    vNIC: [
      ['Host', 'Cluster', 'Network Device', 'Driver', 'Speed', 'Duplex', 'MAC', 'Switch'],
      ['esx-01.lab.example', 'PROD-CLUSTER', 'vmnic0', 'bnxtnet', 25000, 'True', '00:50:56:00:00:02', 'vSwitch0'],
    ],
    vSwitch: [
      ['Host', 'Cluster', 'Switch', 'MTU', 'Promiscuous Mode', 'Mac Changes', 'Forged Transmits'],
      ['esx-01.lab.example', 'PROD-CLUSTER', 'vSwitch0', 9000, 'False', 'True', 'True'],
    ],
    vPort: [
      ['Host', 'Cluster', 'Port Group', 'Switch', 'VLAN', 'Promiscuous Mode', 'Mac Changes', 'Forged Transmits'],
      ['esx-01.lab.example', 'PROD-CLUSTER', 'APP-VLAN-100', 'vSwitch0', '100', 'False', 'False', 'False'],
    ],
    vSC_VMK: [
      ['Host', 'Cluster', 'Port Group', 'Device', 'IP Address', 'Subnet mask', 'Gateway', 'MTU', 'Mac Address'],
      ['esx-01.lab.example', 'PROD-CLUSTER', 'APP-VLAN-100', 'vmk0', '192.0.2.101', '255.255.255.0', '192.0.2.1', 1500, '00:50:56:00:00:03'],
    ],
    vRP: [
      ['Resource Pool name', 'Resource Pool path', '# VMs total', '# VMs', '# vCPUs', 'CPU overallUsage', 'Mem Configured', 'Mem overallUsage'],
      ['Resources', '/PROD/PROD-CLUSTER/Resources', 2, 2, 12, 4000, 81920, 30000],
    ],
  };
  for (const [name, rows] of Object.entries(sheets)) {
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(rows), name);
  }
  const result = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' }) as
    | ArrayBuffer
    | Uint8Array;
  return result instanceof Uint8Array ? result : new Uint8Array(result);
}

describe('RVTools parser', () => {
  const dataset = parseRvtoolsWorkbook({
    fileName: 'synthetic.xlsx',
    fileSizeBytes: 1000,
    source: buildWorkbook(),
  });

  it('normalises the inventory and merges per-VM sheets', () => {
    expect(dataset.source.vCenterName).toBe('vcenter.lab.example');
    expect(dataset.vms).toHaveLength(2);
    expect(dataset.hosts).toHaveLength(1);
    expect(dataset.clusters).toHaveLength(1);
    expect(dataset.datastores).toHaveLength(1);
    const app = dataset.vms.find((vm) => vm.name === 'APP-01');
    const db = dataset.vms.find((vm) => vm.name === 'DB-01');
    expect(app?.toolsStatus).toBe('toolsOld');
    expect(app?.snapshotCount).toBe(1);
    expect(app?.snapshotSizeMiB).toBe(2048);
    expect(app?.networks).toContain('APP-VLAN-100');
    expect(app?.ips).toContain('192.0.2.10');
    expect(app?.tags).toEqual(['daily', 'app']);
    expect(db?.tags).toEqual([]);
    expect(db?.folder).toBe('/PROD/Databases');
    expect(dataset.health.find((finding) => finding.name === 'esx-01.lab.example')?.severity).toBe(
      'critical',
    );
    expect(dataset.licenses[0]?.name).toBe('vSphere 8 Standard');
  });

  it('never imports license keys or assigned host license values', () => {
    const serialized = JSON.stringify(dataset);
    expect(serialized).not.toContain('SECRET-LICENSE-KEY');
    expect(serialized).not.toContain('HOST-LICENSE-SECRET');
    expect(dataset.warnings.join(' ')).toContain('License keys');
  });

  it('localises import warnings when Swedish is requested', () => {
    const swedish = parseRvtoolsWorkbook({
      fileName: 'synthetic.xlsx',
      fileSizeBytes: 1000,
      source: buildWorkbook(),
      language: 'sv',
    });
    expect(swedish.warnings.join(' ')).toContain('Licensnycklar');
  });

  it('parses the RVTools export date', () => {
    expect(dataset.source.exportDate?.startsWith('2026-12-14')).toBe(true);
  });
});
