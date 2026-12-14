import type {
  Dataset,
  Language,
  ReportSettings,
  VeeamCoverage,
  VeeamJob,
} from '../domain/types';
import { t } from '../lib/i18n';
import {
  formatMiB,
  formatNumber,
  formatPct,
  slugify,
  sum,
} from '../lib/format';

export type DiagramKind =
  | 'vcenter'
  | 'datacenter'
  | 'cluster'
  | 'host'
  | 'datastore'
  | 'portgroup'
  | 'job'
  | 'source'
  | 'destination';

export interface DiagramNode {
  id: string;
  kind: DiagramKind;
  title: string;
  subtitle?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  container?: boolean;
  tone?: 'neutral' | 'good' | 'warning' | 'critical';
}

export interface DiagramEdge {
  id: string;
  from: string;
  to: string;
  label?: string;
  dashed?: boolean;
}

export interface DiagramModel {
  id: 'environment' | 'storage' | 'network' | 'veeam';
  title: string;
  subtitle: string;
  width: number;
  height: number;
  nodes: DiagramNode[];
  edges: DiagramEdge[];
}

interface Palette {
  fill: string;
  stroke: string;
  text: string;
  sub: string;
}

const PALETTES: Record<DiagramKind, Palette> = {
  vcenter: { fill: '#0f172a', stroke: '#0f172a', text: '#f8fafc', sub: '#cbd5e1' },
  datacenter: { fill: '#f0f9ff', stroke: '#7dd3fc', text: '#0c4a6e', sub: '#0369a1' },
  cluster: { fill: '#f0fdfa', stroke: '#5eead4', text: '#134e4a', sub: '#0f766e' },
  host: { fill: '#ffffff', stroke: '#cbd5e1', text: '#0f172a', sub: '#64748b' },
  datastore: { fill: '#fffbeb', stroke: '#fcd34d', text: '#78350f', sub: '#92400e' },
  portgroup: { fill: '#f5f3ff', stroke: '#c4b5fd', text: '#4c1d95', sub: '#6d28d9' },
  job: { fill: '#ecfeff', stroke: '#67e8f9', text: '#164e63', sub: '#0e7490' },
  source: { fill: '#f8fafc', stroke: '#cbd5e1', text: '#0f172a', sub: '#475569' },
  destination: { fill: '#f0fdf4', stroke: '#86efac', text: '#14532d', sub: '#15803d' },
};

const TONE_STROKE: Record<NonNullable<DiagramNode['tone']>, string> = {
  neutral: '',
  good: '#059669',
  warning: '#d97706',
  critical: '#dc2626',
};

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function wrap(value: string, maxChars: number, maxLines: number): string[] {
  const words = value.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    if (!current) {
      current = word;
    } else if (`${current} ${word}`.length <= maxChars) {
      current += ` ${word}`;
    } else {
      lines.push(current);
      current = word;
      if (lines.length >= maxLines) break;
    }
  }
  if (current && lines.length < maxLines) lines.push(current);
  if (lines.length === 0) return [''];
  const joined = lines.join(' ');
  if (joined.length < value.length && lines.length === maxLines) {
    lines[lines.length - 1] = `${lines[lines.length - 1].slice(0, Math.max(0, maxChars - 1))}…`;
  }
  return lines;
}

function hostClusterSet(dataset: Dataset, hostNames: string[]): Set<string> {
  const names = new Set(hostNames.map((name) => name.toLowerCase()));
  return new Set(
    dataset.hosts
      .filter((host) => names.has(host.name.toLowerCase()))
      .map((host) => host.cluster)
      .filter(Boolean),
  );
}

function paletteFor(node: DiagramNode): Palette {
  return PALETTES[node.kind];
}

function toneStroke(node: DiagramNode): string {
  if (!node.tone || node.tone === 'neutral') return paletteFor(node).stroke;
  return TONE_STROKE[node.tone];
}

export function buildEnvironmentDiagram(
  dataset: Dataset,
  language: Language,
): DiagramModel {
  const nodes: DiagramNode[] = [];
  const edges: DiagramEdge[] = [];
  const datacenters =
    dataset.datacenters.length > 0
      ? dataset.datacenters
      : [...new Set(dataset.clusters.map((cluster) => cluster.datacenter))].filter(Boolean);
  const clusterWidth = 320;
  const maxClusters = Math.max(
    1,
    ...datacenters.map((datacenter) =>
      dataset.clusters.filter((cluster) => cluster.datacenter === datacenter).length,
    ),
  );
  const width = Math.max(980, 120 + maxClusters * clusterWidth);
  let y = 144;
  nodes.push({
    id: 'vcenter',
    kind: 'vcenter',
    title: dataset.source.vCenterName || 'vCenter',
    subtitle: `${dataset.source.vCenterFullName || dataset.source.vCenterVersion || 'VMware vSphere'}`,
    x: width / 2 - 220,
    y: 36,
    width: 440,
    height: 66,
  });
  for (const datacenter of datacenters) {
    const clusters = dataset.clusters.filter((cluster) => cluster.datacenter === datacenter);
    if (clusters.length === 0) continue;
    const clusterHeights = clusters.map((cluster) => {
      const hosts = dataset.hosts.filter((host) => host.cluster === cluster.name);
      return 46 + Math.max(1, hosts.length) * 58;
    });
    const height = 74 + Math.max(...clusterHeights);
    const dcId = `dc-${slugify(datacenter, 'datacenter')}`;
    nodes.push({
      id: dcId,
      kind: 'datacenter',
      title: `${t(language, 'drawio.node.datacenter')} · ${datacenter}`,
      x: 40,
      y,
      width: width - 80,
      height,
      container: true,
    });
    edges.push({
      id: `edge-vcenter-${dcId}`,
      from: 'vcenter',
      to: dcId,
      label: t(language, 'drawio.edge.contains'),
      dashed: true,
    });
    clusters.forEach((cluster, clusterIndex) => {
      const hosts = dataset.hosts.filter((host) => host.cluster === cluster.name);
      const vms = dataset.vms.filter((vm) => vm.cluster === cluster.name);
      const clusterHeight = 44 + Math.max(1, hosts.length) * 58;
      const clusterId = `cluster-${slugify(cluster.name, 'cluster')}`;
      const clusterX = 64 + clusterIndex * clusterWidth;
      nodes.push({
        id: clusterId,
        kind: 'cluster',
        title: `${t(language, 'drawio.node.cluster')} · ${cluster.name}`,
        subtitle: `${t(language, 'drawio.unit.hosts', { count: hosts.length })} · ${t(language, 'drawio.unit.vms', { count: vms.length })} · HA ${cluster.haEnabled ? t(language, 'drawio.toggle.on') : t(language, 'drawio.toggle.off')} · DRS ${cluster.drsEnabled ? t(language, 'drawio.toggle.on') : t(language, 'drawio.toggle.off')}`,
        x: clusterX,
        y: y + 36,
        width: clusterWidth - 28,
        height: clusterHeight,
        container: true,
      });
      hosts.forEach((host, hostIndex) => {
        const hostVms = dataset.vms.filter((vm) => vm.host === host.name);
        nodes.push({
          id: `host-${slugify(host.name, 'host')}`,
          kind: 'host',
          title: host.name,
          subtitle: `${t(language, 'drawio.unit.vms', { count: hostVms.length })} · ${t(language, 'drawio.unit.cores', { count: formatNumber(host.cpuCores, language) })} · ${formatMiB(host.memoryMiB, language)} RAM · CPU ${formatPct(host.cpuUsagePct, language)}`,
          x: clusterX + 14,
          y: y + 82 + hostIndex * 58,
          width: clusterWidth - 56,
          height: 50,
        });
      });
    });
    y += height + 30;
  }
  const height = Math.max(y + 24, 360);
  return {
    id: 'environment',
    title: t(language, 'drawio.environment.title'),
    subtitle: `${t(language, 'drawio.unit.clusters', { count: dataset.clusters.length })} · ${t(language, 'drawio.unit.hosts', { count: dataset.hosts.length })} · ${t(language, 'drawio.unit.vms', { count: dataset.vms.length })}`,
    width,
    height,
    nodes,
    edges,
  };
}

export function buildStorageDiagram(dataset: Dataset, language: Language): DiagramModel {
  const clusters = dataset.clusters;
  const datastores = dataset.datastores;
  const rowHeight = 96;
  const height = Math.max(360, 100 + Math.max(clusters.length, datastores.length) * rowHeight);
  const width = 1_000;
  const nodes: DiagramNode[] = [];
  const edges: DiagramEdge[] = [];
  clusters.forEach((cluster, index) => {
    nodes.push({
      id: `cluster-${slugify(cluster.name, 'cluster')}`,
      kind: 'cluster',
      title: `${t(language, 'drawio.node.cluster')} · ${cluster.name}`,
      subtitle: t(language, 'drawio.unit.hosts', { count: dataset.hosts.filter((host) => host.cluster === cluster.name).length }),
      x: 40,
      y: 52 + index * rowHeight,
      width: 300,
      height: 64,
    });
  });
  datastores.forEach((datastore, index) => {
    const tone: DiagramNode['tone'] =
      !datastore.accessible
        ? 'critical'
        : datastore.freePct < 15
          ? 'critical'
          : datastore.freePct < 25
            ? 'warning'
            : 'good';
    nodes.push({
      id: `datastore-${slugify(datastore.name, 'datastore')}`,
      kind: 'datastore',
      title: `${datastore.name} · ${datastore.type}`,
      subtitle: `${formatMiB(datastore.capacityMiB, language)} · ${formatPct(datastore.freePct, language)} ${t(language, 'drawio.meta.free')} · ${t(language, 'drawio.unit.vms', { count: datastore.vmTotalCount })}`,
      x: 450,
      y: 44 + index * rowHeight,
      width: 520,
      height: 76,
      tone,
    });
  });
  for (const cluster of clusters) {
    for (const datastore of datastores) {
      if (!datastore.clusterNames.includes(cluster.name)) continue;
      edges.push({
        id: `edge-${slugify(cluster.name, 'cluster')}-${slugify(datastore.name, 'datastore')}`,
        from: `cluster-${slugify(cluster.name, 'cluster')}`,
        to: `datastore-${slugify(datastore.name, 'datastore')}`,
        label: t(language, 'drawio.edge.mounts'),
        dashed: datastore.clusterNames.length > 1,
      });
    }
  }
  return {
    id: 'storage',
    title: t(language, 'drawio.storage.title'),
    subtitle: `${t(language, 'drawio.unit.datastores', { count: datastores.length })} · ${formatMiB(sum(datastores.map((item) => item.capacityMiB)), language)} ${t(language, 'drawio.meta.capacity')}`,
    width,
    height,
    nodes,
    edges,
  };
}

export function buildNetworkDiagram(dataset: Dataset, language: Language): DiagramModel {
  const clusters = dataset.clusters;
  const portGroups = dataset.portGroups;
  const rowHeight = 86;
  const height = Math.max(360, 100 + Math.max(clusters.length, portGroups.length) * rowHeight);
  const width = 1_020;
  const nodes: DiagramNode[] = [];
  const edges: DiagramEdge[] = [];
  clusters.forEach((cluster, index) => {
    nodes.push({
      id: `cluster-${slugify(cluster.name, 'cluster')}`,
      kind: 'cluster',
      title: `${t(language, 'drawio.node.cluster')} · ${cluster.name}`,
      subtitle: t(language, 'drawio.unit.hosts', { count: dataset.hosts.filter((host) => host.cluster === cluster.name).length }),
      x: 40,
      y: 52 + index * rowHeight,
      width: 280,
      height: 64,
    });
  });
  portGroups.forEach((portGroup, index) => {
    const risky = portGroup.promiscuous || portGroup.macChanges || portGroup.forgedTransmits;
    const vlan = portGroup.vlans.join(', ') || '—';
    nodes.push({
      id: `pg-${slugify(portGroup.name, 'portgroup')}-${index}`,
      kind: 'portgroup',
      title: portGroup.name,
      subtitle: `VLAN ${vlan} · ${t(language, 'drawio.unit.vms', { count: portGroup.vmCount })} · ${t(language, 'drawio.unit.hosts', { count: portGroup.hosts.length })}${risky ? ` · ${t(language, 'drawio.meta.policyReview')}` : ''}`,
      x: 440,
      y: 42 + index * rowHeight,
      width: 540,
      height: 72,
      tone: risky ? 'warning' : 'good',
    });
  });
  const clusterNodes = new Map(
    clusters.map((cluster) => [cluster.name, `cluster-${slugify(cluster.name, 'cluster')}`]),
  );
  portGroups.forEach((portGroup, index) => {
    const clustersUsed = hostClusterSet(dataset, portGroup.hosts);
    for (const clusterName of clustersUsed) {
      const clusterId = clusterNodes.get(clusterName);
      if (!clusterId) continue;
      edges.push({
        id: `edge-${clusterId}-pg-${index}`,
        from: clusterId,
        to: `pg-${slugify(portGroup.name, 'portgroup')}-${index}`,
        label: t(language, 'drawio.edge.uses'),
      });
    }
  });
  return {
    id: 'network',
    title: t(language, 'drawio.network.title'),
    subtitle: `${t(language, 'drawio.unit.portgroups', { count: portGroups.length })} · ${t(language, 'drawio.unit.vlans', { count: new Set(portGroups.flatMap((item) => item.vlans)).size })}`,
    width,
    height,
    nodes,
    edges,
  };
}

// The Veeam diagram is built from the jobs held in the workspace, not the dataset.
export function buildVeeamDiagramFromJobs(
  jobs: VeeamJob[],
  coverage: VeeamCoverage,
  language: Language,
): DiagramModel | null {
  const activeJobs = jobs.filter((job) => job.include);
  if (activeJobs.length === 0) return null;
  const rowHeight = 190;
  const width = 1_100;
  const height = 90 + activeJobs.length * rowHeight;
  const nodes: DiagramNode[] = [];
  const edges: DiagramEdge[] = [];
  activeJobs.forEach((job, index) => {
    const y = 44 + index * rowHeight;
    const sourceId = `job-${job.id}-source`;
    const jobId = `job-${job.id}`;
    const destinationId = `job-${job.id}-destination`;
    const matched = coverage.matchedByJob[job.id]?.length ?? 0;
    nodes.push({
      id: sourceId,
      kind: 'source',
      title: `${t(language, 'drawio.node.source')} · ${job.sourceSite || '—'}`,
      subtitle: `${job.sourceTags?.length ? job.sourceTags.map((tag) => `#${tag}`).join(' ') : job.sourceFolder || job.sourceCluster || job.sourceDatastore || t(language, 'app.unknown')} · ${job.sourcePlatform || 'VMware vSphere'}`,
      x: 24,
      y,
      width: 320,
      height: 96,
    });
    nodes.push({
      id: jobId,
      kind: 'job',
      title: job.name,
      subtitle: `${job.type === 'replication' ? t(language, 'report.jobType.replication') : t(language, 'report.jobType.backupCopy')} · ${t(language, 'drawio.unit.vms', { count: matched })}${job.schedule ? ` · ${job.schedule}` : ''}`,
      x: 390,
      y: y - 10,
      width: 320,
      height: 116,
      tone:
        job.lastResult === 'failed'
          ? 'critical'
          : job.lastResult === 'warning'
            ? 'warning'
            : job.lastResult === 'success'
              ? 'good'
              : 'neutral',
    });
    nodes.push({
      id: destinationId,
      kind: 'destination',
      title: `${t(language, 'drawio.node.destination')} · ${job.destinationSite || '—'}`,
      subtitle: `${job.destinationFolder || job.destinationCluster || job.destinationDatastore || t(language, 'app.unknown')} · ${job.destinationPlatform || 'VMware vSphere'}`,
      x: 756,
      y,
      width: 320,
      height: 96,
    });
    edges.push({
      id: `edge-${job.id}-source`,
      from: sourceId,
      to: jobId,
      label: job.type === 'replication' ? t(language, 'veeam.type.replication') : t(language, 'veeam.type.backupCopy'),
    });
    edges.push({
      id: `edge-${job.id}-destination`,
      from: jobId,
      to: destinationId,
      label: t(language, 'drawio.edge.replicates'),
    });
  });
  return {
    id: 'veeam',
    title: t(language, 'drawio.veeam.title'),
    subtitle: `${t(language, 'drawio.unit.jobs', { count: activeJobs.length })} · ${t(language, 'drawio.unit.referenced', { protected: coverage.protectedCount, total: coverage.totalVms })}`,
    width,
    height,
    nodes,
    edges,
  };
}

export interface DiagramSet {
  environment: DiagramModel;
  storage: DiagramModel;
  network: DiagramModel;
  veeam: DiagramModel | null;
}

export function buildDiagramSet(
  dataset: Dataset,
  settings: ReportSettings,
  coverage: VeeamCoverage,
  jobs: VeeamJob[],
): DiagramSet {
  const language = settings.language;
  return {
    environment: buildEnvironmentDiagram(dataset, language),
    storage: buildStorageDiagram(dataset, language),
    network: buildNetworkDiagram(dataset, language),
    veeam: buildVeeamDiagramFromJobs(jobs, coverage, language),
  };
}

function svgTextLines(
  lines: string[],
  x: number,
  y: number,
  lineHeight: number,
  className: string,
): string {
  return lines
    .map(
      (line, index) =>
        `<text x="${x}" y="${y + index * lineHeight}" class="${className}">${escapeXml(line)}</text>`,
    )
    .join('');
}

export function diagramToSvg(diagram: DiagramModel): string {
  const parts: string[] = [];
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${diagram.width}" height="${diagram.height}" viewBox="0 0 ${diagram.width} ${diagram.height}" role="img" aria-labelledby="title desc">`,
  );
  parts.push(
    `<title id="title">${escapeXml(diagram.title)}</title><desc id="desc">${escapeXml(diagram.subtitle)}</desc>`,
  );
  parts.push(
    `<defs><pattern id="grid" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M 24 0 L 0 0 0 24" fill="none" stroke="#e2e8f0" stroke-width="0.7"/></pattern><marker id="arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto" markerUnits="strokeWidth"><path d="M0,0 L8,4 L0,8 z" fill="#64748b"/></marker><style><![CDATA[text{font-family:Inter,'Segoe UI',Roboto,Helvetica,Arial,sans-serif}.title{font-size:15px;font-weight:650;fill:#0f172a}.sub{font-size:12px;fill:#475569}.container-title{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase}.edge-label{font-size:9.5px;fill:#64748b;paint-order:stroke;stroke:#ffffff;stroke-width:4px;stroke-linejoin:round}.footer{font-size:9.5px;fill:#94a3b8;font-family:ui-monospace,SFMono-Regular,Menlo,monospace}]]></style></defs>`,
  );
  parts.push(`<rect x="0" y="0" width="${diagram.width}" height="${diagram.height}" fill="#ffffff"/>`);
  parts.push(
    `<rect x="0" y="0" width="${diagram.width}" height="${diagram.height}" fill="url(#grid)" opacity="0.55"/>`,
  );
  const nodeById = new Map(diagram.nodes.map((node) => [node.id, node]));
  for (const edge of diagram.edges) {
    const from = nodeById.get(edge.from);
    const to = nodeById.get(edge.to);
    if (!from || !to) continue;
    const horizontal = to.x >= from.x + from.width || from.x >= to.x + to.width;
    let path: string;
    if (horizontal) {
      const forward = to.x > from.x;
      const x1 = forward ? from.x + from.width : from.x;
      const y1 = from.y + from.height / 2;
      const x2 = forward ? to.x : to.x + to.width;
      const y2 = to.y + to.height / 2;
      const delta = Math.max(40, Math.abs(x2 - x1) / 2);
      path = `M ${x1} ${y1} C ${forward ? x1 + delta : x1 - delta} ${y1}, ${forward ? x2 - delta : x2 + delta} ${y2}, ${x2} ${y2}`;
    } else {
      const x1 = from.x + from.width / 2;
      const y1 = to.y > from.y ? from.y + from.height : from.y;
      const x2 = to.x + to.width / 2;
      const y2 = to.y > from.y ? to.y : to.y + to.height;
      const delta = Math.max(24, Math.abs(y2 - y1) / 2);
      path = `M ${x1} ${y1} C ${x1} ${y1 + delta}, ${x2} ${y2 - delta}, ${x2} ${y2}`;
    }
    parts.push(
      `<path d="${path}" fill="none" stroke="#94a3b8" stroke-width="1.4"${edge.dashed ? ' stroke-dasharray="5 4"' : ''} marker-end="url(#arrow)"/>`,
    );
    if (edge.label) {
      const midX = horizontal
        ? (from.x + from.width + to.x) / 2
        : (from.x + from.width / 2 + to.x + to.width / 2) / 2;
      const midY = horizontal
        ? (from.y + from.height / 2 + to.y + to.height / 2) / 2
        : (from.y + from.height + to.y) / 2;
      parts.push(
        `<text x="${midX}" y="${midY - 5}" text-anchor="middle" class="edge-label">${escapeXml(edge.label)}</text>`,
      );
    }
  }
  const ordered = [...diagram.nodes].sort((a, b) => Number(Boolean(b.container)) - Number(Boolean(a.container)));
  for (const node of ordered) {
    const palette = paletteFor(node);
    const stroke = toneStroke(node);
    const isContainer = Boolean(node.container);
    parts.push(
      `<rect x="${node.x}" y="${node.y}" width="${node.width}" height="${node.height}" rx="${isContainer ? 12 : 9}" fill="${palette.fill}" stroke="${stroke}" stroke-width="${isContainer ? 1.4 : 1}"${isContainer ? ' stroke-dasharray="6 5"' : ''}/>`,
    );
    if (!isContainer) {
      parts.push(
        `<rect x="${node.x}" y="${node.y}" width="4" height="${node.height}" rx="2" fill="${stroke}" opacity="0.9"/>`,
      );
    }
    const titleLines = wrap(node.title, isContainer ? 48 : Math.max(18, Math.floor(node.width / 8)), isContainer ? 1 : 2);
    const subtitleLines = node.subtitle
      ? wrap(node.subtitle, isContainer ? 68 : Math.max(20, Math.floor(node.width / 6.2)), isContainer ? 2 : 3)
      : [];
    if (isContainer) {
      parts.push(
        svgTextLines(
          titleLines,
          node.x + 14,
          node.y + 24,
          13,
          'container-title',
        ).replaceAll('class="container-title"', `class="container-title" style="fill:${palette.sub}"`),
      );
      if (subtitleLines.length > 0) {
        parts.push(
          svgTextLines(subtitleLines, node.x + 14, node.y + 40, 13, 'sub'),
        );
      }
    } else {
      const totalLines = titleLines.length + subtitleLines.length;
      const startY = node.y + node.height / 2 - ((totalLines - 1) * 14) / 2 + 4;
      parts.push(
        svgTextLines(
          titleLines,
          node.x + 14,
          startY,
          14,
          'title',
        ).replaceAll(
          'class="title"',
          `class="title" style="fill:${palette.text}"`,
        ),
      );
      if (subtitleLines.length > 0) {
        parts.push(
          svgTextLines(
            subtitleLines,
            node.x + 14,
            startY + titleLines.length * 14,
            12.5,
            'sub',
          ).replaceAll('class="sub"', `class="sub" style="fill:${palette.sub}"`),
        );
      }
    }
  }
  parts.push(
    `<text x="24" y="${diagram.height - 16}" class="footer">${escapeXml(diagram.subtitle)}</text>`,
  );
  parts.push('</svg>');
  return parts.join('');
}

export function diagramToDrawio(diagram: DiagramModel): string {
  const cells: string[] = ['<mxCell id="0"/>', '<mxCell id="1" parent="0"/>'];
  for (const node of diagram.nodes) {
    const palette = paletteFor(node);
    const stroke = toneStroke(node);
    const rawLabel = `${node.title}${node.subtitle ? `<br><span style="font-size:10px;color:${palette.sub}">${node.subtitle}</span>` : ''}`;
    const label = escapeXml(rawLabel);
    const containerStyle = node.container
      ? 'rounded=1;whiteSpace=wrap;html=1;verticalAlign=top;align=left;spacingLeft=12;spacingTop=8;dashed=1;'
      : 'rounded=1;whiteSpace=wrap;html=1;verticalAlign=middle;align=left;spacingLeft=14;';
    const style = `${containerStyle}fillColor=${palette.fill};strokeColor=${stroke};fontColor=${palette.text};fontSize=12;arcSize=8;shadow=0;`;
    cells.push(
      `<mxCell id="${escapeXml(node.id)}" value="${label}" style="${style}" vertex="1" parent="1"><mxGeometry x="${node.x}" y="${node.y}" width="${node.width}" height="${node.height}" as="geometry"/></mxCell>`,
    );
  }
  for (const edge of diagram.edges) {
    const label = edge.label ? escapeXml(edge.label) : '';
    const style = `edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;strokeColor=#94a3b8;fontColor=#64748b;fontSize=9;labelBackgroundColor=#ffffff;${edge.dashed ? 'dashed=1;' : ''}endArrow=block;endFill=1;`;
    cells.push(
      `<mxCell id="${escapeXml(edge.id)}" value="${label}" style="${style}" edge="1" parent="1" source="${escapeXml(edge.from)}" target="${escapeXml(edge.to)}"><mxGeometry relative="1" as="geometry"/></mxCell>`,
    );
  }
  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<mxfile host="rvtools-report" modified="${new Date().toISOString()}" agent="rvtools-report" version="24.0.0">`,
    `  <diagram id="${diagram.id}" name="${escapeXml(diagram.title)}">`,
    `    <mxGraphModel dx="${diagram.width}" dy="${diagram.height}" grid="0" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" pageWidth="${diagram.width}" pageHeight="${diagram.height}" math="0" shadow="0">`,
    '      <root>',
    ...cells.map((cell) => `        ${cell}`),
    '      </root>',
    '    </mxGraphModel>',
    '  </diagram>',
    '</mxfile>',
  ].join('\n');
  return xml;
}

export function diagramFilename(diagram: DiagramModel): string {
  return `rvtools-${diagram.id}-diagram`;
}

export function diagramCategoryLabel(diagram: DiagramModel): string {
  return diagram.title;
}
