import type {
  ClusterStats,
  DatacenterStats,
  Dataset,
  EnvironmentStats,
  HostStats,
  RvVm,
  ScopeFilters,
  VeeamCoverage,
  VeeamJob,
} from './types';
import { matchesPatterns, parsePatterns, safeDivide, sum, uniqueStrings } from '../lib/format';

export function isReplicaName(name: string): boolean {
  return /(?:^|[\s._-])replica(?:$|[\s._-])/i.test(name) || /_replica$/i.test(name);
}

export function scopeDataset(dataset: Dataset, filters: ScopeFilters): Dataset {
  const datacenterSet = new Set(filters.datacenters.map((value) => value.toLowerCase()));
  const clusterSet = new Set(filters.clusters.map((value) => value.toLowerCase()));
  const powerStateSet = new Set(filters.powerStates.map((value) => value.toLowerCase()));
  const patterns = parsePatterns(filters.excludePatterns);

  const clusters = dataset.clusters.filter((cluster) => {
    if (datacenterSet.size > 0 && !datacenterSet.has(cluster.datacenter.toLowerCase())) return false;
    if (clusterSet.size > 0 && !clusterSet.has(cluster.name.toLowerCase())) return false;
    return true;
  });
  const allowedClusterNames = new Set(clusters.map((cluster) => cluster.name.toLowerCase()));

  const hosts = dataset.hosts.filter((host) => {
    if (datacenterSet.size > 0 && !datacenterSet.has(host.datacenter.toLowerCase())) return false;
    if (allowedClusterNames.size > 0 && host.cluster && !allowedClusterNames.has(host.cluster.toLowerCase())) {
      return false;
    }
    return true;
  });
  const allowedHostNames = new Set(hosts.map((host) => host.name.toLowerCase()));

  const vms = dataset.vms.filter((vm) => {
    if (datacenterSet.size > 0 && !datacenterSet.has(vm.datacenter.toLowerCase())) return false;
    if (allowedClusterNames.size > 0) {
      if (!vm.cluster || !allowedClusterNames.has(vm.cluster.toLowerCase())) return false;
    }
    if (powerStateSet.size > 0 && !powerStateSet.has(vm.powerState.toLowerCase())) return false;
    if (!filters.includeTemplates && vm.template) return false;
    if (!filters.includeReplicas && isReplicaName(vm.name)) return false;
    if (patterns.length > 0 && matchesPatterns(vm.name, patterns)) return false;
    return true;
  });
  const allowedVmNames = new Set(vms.map((vm) => vm.name.toLowerCase()));

  const datastores = dataset.datastores.filter((datastore) => {
    if (allowedHostNames.size === 0 && allowedClusterNames.size === 0) return true;
    const hostMatch =
      allowedHostNames.size === 0 ||
      datastore.hosts.some((host) => allowedHostNames.has(host.toLowerCase()));
    const clusterMatch =
      allowedClusterNames.size === 0 ||
      datastore.clusterNames.some((cluster) => allowedClusterNames.has(cluster.toLowerCase()));
    return hostMatch || clusterMatch;
  });
  const allowedDatastoreNames = new Set(datastores.map((datastore) => datastore.name.toLowerCase()));

  const snapshots = dataset.snapshots.filter((snapshot) =>
    allowedVmNames.has(snapshot.vm.toLowerCase()),
  );

  const health = dataset.health.filter((finding) => {
    const name = finding.name.toLowerCase();
    return (
      allowedVmNames.has(name) ||
      allowedHostNames.has(name) ||
      allowedClusterNames.has(name) ||
      allowedDatastoreNames.has(name)
    );
  });

  const portGroups = dataset.portGroups
    .filter((portGroup) => {
      if (allowedHostNames.size === 0) return true;
      return portGroup.hosts.some((host) => allowedHostNames.has(host.toLowerCase()));
    })
    .map((portGroup) => {
      const vmCount = vms.filter((vm) =>
        vm.networks.some((network) => network.toLowerCase() === portGroup.name.toLowerCase()),
      ).length;
      return { ...portGroup, vmCount };
    });

  const vmkAdapters = dataset.vmkAdapters.filter(
    (adapter) => allowedHostNames.size === 0 || allowedHostNames.has(adapter.host.toLowerCase()),
  );
  const hostSwitches = dataset.hostSwitches.filter(
    (item) => allowedHostNames.size === 0 || allowedHostNames.has(item.host.toLowerCase()),
  );
  const hostNics = dataset.hostNics.filter(
    (item) => allowedHostNames.size === 0 || allowedHostNames.has(item.host.toLowerCase()),
  );
  const hbas = dataset.hbas.filter(
    (item) => allowedHostNames.size === 0 || allowedHostNames.has(item.host.toLowerCase()),
  );

  const datacenters = uniqueStrings([
    ...hosts.map((host) => host.datacenter),
    ...clusters.map((cluster) => cluster.datacenter),
    ...vms.map((vm) => vm.datacenter),
  ]);

  return {
    ...dataset,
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
    licenses: dataset.licenses,
    resourcePools: dataset.resourcePools,
  };
}

export function environmentStats(dataset: Dataset): EnvironmentStats {
  const toolsOk = dataset.vms.filter((vm) => vm.toolsStatus === 'toolsOk').length;
  const toolsMissing = dataset.vms.filter((vm) => vm.toolsStatus === 'toolsNotInstalled').length;
  const toolsOutdated = dataset.vms.filter(
    (vm) => vm.toolsStatus === 'toolsOld' || vm.toolsUpgradeable.toLowerCase() === 'yes',
  ).length;
  return {
    datacenters: dataset.datacenters.length,
    clusters: dataset.clusters.length,
    hosts: dataset.hosts.length,
    vms: dataset.vms.length,
    poweredOn: dataset.vms.filter((vm) => vm.powerState === 'poweredOn').length,
    poweredOff: dataset.vms.filter((vm) => vm.powerState === 'poweredOff').length,
    templates: dataset.vms.filter((vm) => vm.template).length,
    vcpu: sum(dataset.vms.map((vm) => vm.cpus)),
    vramMiB: sum(dataset.vms.map((vm) => vm.memoryMiB)),
    provisionedMiB: sum(dataset.vms.map((vm) => vm.provisionedMiB)),
    inUseMiB: sum(dataset.vms.map((vm) => vm.inUseMiB)),
    storageCapacityMiB: sum(dataset.datastores.map((datastore) => datastore.capacityMiB)),
    storageProvisionedMiB: sum(dataset.datastores.map((datastore) => datastore.provisionedMiB)),
    storageFreeMiB: sum(dataset.datastores.map((datastore) => datastore.freeMiB)),
    snapshotCount: dataset.snapshots.length,
    snapshotVms: new Set(dataset.snapshots.map((snapshot) => snapshot.vm)).size,
    snapshotSizeMiB: sum(
      [...new Map(dataset.vms.map((vm) => [vm.name, vm.snapshotSizeMiB])).values()],
    ),
    healthCritical: dataset.health.filter((finding) => finding.severity === 'critical').length,
    healthWarning: dataset.health.filter((finding) => finding.severity === 'warning').length,
    healthInfo: dataset.health.filter((finding) => finding.severity === 'info').length,
    toolsOk,
    toolsOutdated,
    toolsMissing,
  };
}

function weightedAverage(values: Array<{ value: number; weight: number }>): number {
  const totalWeight = sum(values.map((item) => item.weight));
  if (totalWeight <= 0) return 0;
  return sum(values.map((item) => item.value * item.weight)) / totalWeight;
}

export function clusterStats(dataset: Dataset, clusterName: string): ClusterStats {
  const hosts = dataset.hosts.filter((host) => host.cluster === clusterName);
  const vms = dataset.vms.filter((vm) => vm.cluster === clusterName);
  const datastores = dataset.datastores.filter((datastore) =>
    datastore.clusterNames.includes(clusterName),
  );
  const hostNames = new Set(hosts.map((host) => host.name.toLowerCase()));
  const vmNames = new Set(vms.map((vm) => vm.name.toLowerCase()));
  const relevantHealth = dataset.health.filter(
    (finding) =>
      finding.name.toLowerCase() === clusterName.toLowerCase() ||
      hostNames.has(finding.name.toLowerCase()) ||
      vmNames.has(finding.name.toLowerCase()),
  );
  const cpuCores = sum(hosts.map((host) => host.cpuCores));
  const cluster = dataset.clusters.find((item) => item.name === clusterName);
  return {
    hostCount: hosts.length,
    vmCount: vms.length,
    poweredOn: vms.filter((vm) => vm.powerState === 'poweredOn').length,
    vcpu: sum(vms.map((vm) => vm.cpus)),
    vcpuPerCore: safeDivide(sum(vms.map((vm) => vm.cpus)), cpuCores),
    vramMiB: sum(vms.map((vm) => vm.memoryMiB)),
    memoryUtilizationPct: weightedAverage(
      hosts.map((host) => ({ value: host.memoryUsagePct, weight: host.memoryMiB })),
    ),
    cpuCores,
    cpuMhz:
      (cluster?.cpuMhz ?? 0) ||
      sum(hosts.map((host) => host.cpuCores * host.cpuSpeedMhz)),
    memoryMiB: sum(hosts.map((host) => host.memoryMiB)),
    cpuUsagePct: weightedAverage(
      hosts.map((host) => ({ value: host.cpuUsagePct, weight: host.cpuCores })),
    ),
    provisionedMiB: sum(vms.map((vm) => vm.provisionedMiB)),
    inUseMiB: sum(vms.map((vm) => vm.inUseMiB)),
    storageCapacityMiB: sum(datastores.map((datastore) => datastore.capacityMiB)),
    storageFreeMiB: sum(datastores.map((datastore) => datastore.freeMiB)),
    datastoreCount: datastores.length,
    snapshotCount: sum(vms.map((vm) => vm.snapshotCount)),
    healthCritical: relevantHealth.filter((finding) => finding.severity === 'critical').length,
    healthWarning: relevantHealth.filter((finding) => finding.severity === 'warning').length,
  };
}

export function datacenterStats(dataset: Dataset, datacenter: string): DatacenterStats {
  const clusters = dataset.clusters.filter((cluster) => cluster.datacenter === datacenter);
  const clusterNames = new Set(clusters.map((cluster) => cluster.name.toLowerCase()));
  const hosts = dataset.hosts.filter(
    (host) =>
      host.datacenter === datacenter ||
      (host.cluster && clusterNames.has(host.cluster.toLowerCase())),
  );
  const hostNames = new Set(hosts.map((host) => host.name.toLowerCase()));
  const vms = dataset.vms.filter(
    (vm) =>
      vm.datacenter === datacenter ||
      (vm.cluster && clusterNames.has(vm.cluster.toLowerCase())),
  );
  const datastores = dataset.datastores.filter(
    (datastore) =>
      datastore.hosts.some((host) => hostNames.has(host.toLowerCase())) ||
      datastore.clusterNames.some((cluster) => clusterNames.has(cluster.toLowerCase())),
  );
  const cpuCores = sum(hosts.map((host) => host.cpuCores));
  return {
    clusters: clusters.length,
    hosts: hosts.length,
    vms: vms.length,
    poweredOn: vms.filter((vm) => vm.powerState === 'poweredOn').length,
    poweredOff: vms.filter((vm) => vm.powerState === 'poweredOff').length,
    cpuCores,
    memoryMiB: sum(hosts.map((host) => host.memoryMiB)),
    cpuUsagePct: weightedAverage(
      hosts.map((host) => ({ value: host.cpuUsagePct, weight: host.cpuCores })),
    ),
    memoryUtilizationPct: weightedAverage(
      hosts.map((host) => ({ value: host.memoryUsagePct, weight: host.memoryMiB })),
    ),
    vcpu: sum(vms.map((vm) => vm.cpus)),
    vramMiB: sum(vms.map((vm) => vm.memoryMiB)),
    provisionedMiB: sum(vms.map((vm) => vm.provisionedMiB)),
    inUseMiB: sum(vms.map((vm) => vm.inUseMiB)),
    storageCapacityMiB: sum(datastores.map((datastore) => datastore.capacityMiB)),
    storageFreeMiB: sum(datastores.map((datastore) => datastore.freeMiB)),
    datastoreCount: datastores.length,
    snapshotCount: sum(vms.map((vm) => vm.snapshotCount)),
  };
}

export function hostStats(dataset: Dataset, hostName: string): HostStats {
  const host = dataset.hosts.find((item) => item.name === hostName);
  const vms = dataset.vms.filter((vm) => vm.host === hostName);
  return {
    vmCount: vms.length,
    poweredOn: vms.filter((vm) => vm.powerState === 'poweredOn').length,
    vcpu: sum(vms.map((vm) => vm.cpus)),
    vcpuPerCore: safeDivide(sum(vms.map((vm) => vm.cpus)), host?.cpuCores ?? 0),
    vramMiB: sum(vms.map((vm) => vm.memoryMiB)),
    cpuCores: host?.cpuCores ?? 0,
    memoryMiB: host?.memoryMiB ?? 0,
    cpuUsagePct: host?.cpuUsagePct ?? 0,
    memoryUsagePct: host?.memoryUsagePct ?? 0,
  };
}

export function jobMatchesVm(job: VeeamJob, vm: RvVm): boolean {
  const vmName = vm.name.toLowerCase();
  const explicitNames = job.vmNames.map((name) => name.toLowerCase());
  const patterns = parsePatterns(job.vmPatterns);
  const explicitMatch =
    explicitNames.includes(vmName) || (patterns.length > 0 && matchesPatterns(vm.name, patterns));
  const normalizedSourceFolder = job.sourceFolder.trim().replace(/\/+$/, '').toLowerCase();
  const normalizedVmFolder = vm.folder.trim().replace(/\/+$/, '').toLowerCase();
  const folderMatch =
    normalizedSourceFolder.length > 0 &&
    normalizedVmFolder.length > 0 &&
    (normalizedVmFolder === normalizedSourceFolder ||
      normalizedVmFolder.startsWith(`${normalizedSourceFolder}/`));
  const sourceTags = job.sourceTags ?? [];
  const tagMatch =
    sourceTags.length > 0 &&
    vm.tags.some((tag) => matchesPatterns(tag, sourceTags));
  const clusterMatch =
    !job.sourceCluster || vm.cluster.toLowerCase() === job.sourceCluster.toLowerCase();
  const hasSelector =
    explicitNames.length > 0 ||
    patterns.length > 0 ||
    normalizedSourceFolder.length > 0 ||
    sourceTags.length > 0;
  const selectorMatch =
    explicitMatch ||
    folderMatch ||
    tagMatch ||
    (!hasSelector && Boolean(job.sourceCluster) && clusterMatch);
  if (!selectorMatch) return false;
  return clusterMatch;
}

export function veeamCoverage(dataset: Dataset, jobs: VeeamJob[]): VeeamCoverage {
  const activeJobs = jobs.filter((job) => job.include);
  // Replica VMs are the target copies created by Veeam. They should not count as
  // source workloads that need their own protection job.
  const eligibleVms = dataset.vms.filter((vm) => !vm.template && !isReplicaName(vm.name));
  const matchedByJob: Record<string, string[]> = {};
  const protectedNames = new Set<string>();
  for (const job of activeJobs) {
    const matches = eligibleVms.filter((vm) => jobMatchesVm(job, vm)).map((vm) => vm.name);
    matchedByJob[job.id] = matches;
    for (const name of matches) protectedNames.add(name);
  }
  const totalVms = eligibleVms.length;
  return {
    matchedByJob,
    protectedVmNames: [...protectedNames].sort(),
    unprotectedVmNames: eligibleVms
      .filter((vm) => !protectedNames.has(vm.name))
      .map((vm) => vm.name)
      .sort(),
    totalVms,
    protectedCount: protectedNames.size,
    coveragePct: safeDivide(protectedNames.size, totalVms) * 100,
  };
}

export interface Observation {
  key: string;
  vars: Record<string, string | number>;
}

export function buildObservations(dataset: Dataset, coverage: VeeamCoverage): Observation[] {
  const observations: Observation[] = [];
  for (const datastore of dataset.datastores) {
    if (datastore.capacityMiB > 0 && datastore.freePct < 15) {
      observations.push({
        key: 'report.obs.storage',
        vars: {
          name: datastore.name,
          freePct: Math.round(datastore.freePct * 10) / 10,
        },
      });
    }
  }
  const snapshotVms = [...dataset.vms]
    .filter((vm) => vm.snapshotCount > 0)
    .sort((a, b) => b.snapshotSizeMiB - a.snapshotSizeMiB)
    .slice(0, 3);
  for (const vm of snapshotVms) {
    observations.push({
      key: 'report.obs.snapshot',
      vars: {
        vm: vm.name,
        count: vm.snapshotCount,
        size: `${Math.round(vm.snapshotSizeMiB / 1024)} GiB`,
      },
    });
  }
  const outdatedTools = dataset.vms.filter(
    (vm) => vm.toolsStatus === 'toolsOld' || vm.toolsStatus === 'toolsNotInstalled',
  ).length;
  if (outdatedTools > 0) {
    observations.push({ key: 'report.obs.tools', vars: { count: outdatedTools } });
  }
  const security = dataset.health.filter((finding) => finding.severity === 'critical').length;
  if (security > 0) {
    observations.push({ key: 'report.obs.security', vars: { count: security } });
  }
  for (const cluster of dataset.clusters) {
    if (!cluster.haEnabled) {
      observations.push({ key: 'report.obs.ha', vars: { cluster: cluster.name } });
    }
    if (!cluster.drsEnabled) {
      observations.push({ key: 'report.obs.drs', vars: { cluster: cluster.name } });
    }
  }
  if (coverage.totalVms > 0 && coverage.unprotectedVmNames.length > 0) {
    observations.push({
      key: 'report.obs.veeam',
      vars: { count: coverage.unprotectedVmNames.length },
    });
  }
  if (observations.length === 0) {
    observations.push({ key: 'report.obs.none', vars: {} });
  }
  return observations;
}

export function filterSummary(filters: ScopeFilters, language: 'en' | 'sv'): string[] {
  const parts: string[] = [];
  if (!filters.includeTemplates) {
    parts.push(language === 'sv' ? 'mallar exkluderade' : 'templates excluded');
  }
  if (filters.powerStates.length === 1) {
    const state = filters.powerStates[0];
    const label =
      state === 'poweredOn'
        ? language === 'sv'
          ? 'endast påslagna VM:er'
          : 'powered-on VMs only'
        : state;
    parts.push(label);
  }
  if (filters.excludePatterns.trim()) {
    parts.push(
      language === 'sv'
        ? `exkluderar ${filters.excludePatterns.trim()}`
        : `excluding ${filters.excludePatterns.trim()}`,
    );
  }
  if (!filters.includeReplicas) {
    parts.push(language === 'sv' ? 'repliker exkluderade' : 'replicas excluded');
  }
  return parts;
}
