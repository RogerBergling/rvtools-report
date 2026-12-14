import JSZip from 'jszip';
import type { Dataset, ReportSettings, VeeamCoverage, VeeamJob } from '../domain/types';
import {
  buildDiagramSet,
  diagramFilename,
  diagramToDrawio,
  diagramToSvg,
  type DiagramModel,
} from '../diagrams';
import { downloadBlob } from '../lib/download';
import { sanitizeFilename } from '../lib/format';

export function availableDiagrams(
  dataset: Dataset,
  settings: ReportSettings,
  coverage: VeeamCoverage,
  jobs: VeeamJob[],
): DiagramModel[] {
  const set = buildDiagramSet(dataset, settings, coverage, jobs);
  const diagrams: DiagramModel[] = [];
  if (set.environment.nodes.length > 0) diagrams.push(set.environment);
  if (set.storage.nodes.length > 0) diagrams.push(set.storage);
  if (set.network.nodes.length > 0) diagrams.push(set.network);
  if (set.veeam) diagrams.push(set.veeam);
  return diagrams;
}

export async function buildDiagramArchive(
  datasets: DiagramModel[],
  reportName: string,
): Promise<{ blob: Blob; filename: string }> {
  const zip = new JSZip();
  const folder = zip.folder('diagrams');
  for (const diagram of datasets) {
    const base = diagramFilename(diagram);
    folder?.file(`${base}.drawio`, diagramToDrawio(diagram));
    folder?.file(`${base}.svg`, diagramToSvg(diagram));
  }
  zip.file(
    'README.txt',
    [
      'RVTools Report — editable diagrams',
      '',
      'Open the .drawio files with diagrams.net (app.diagrams.net), draw.io Desktop or the',
      'draw.io integration in your editor. The XML is uncompressed and editable.',
      '',
      'The SVG files are previews rendered by RVTools Report and can be inserted into',
      'documents. They are generated from the RVTools export and the manually entered',
      'Veeam job data.',
      '',
      'These diagrams may contain internal hostnames, IP addresses and topology.',
      'Handle them according to the report classification.',
    ].join('\n'),
  );
  const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
  return {
    blob,
    filename: `${sanitizeFilename(reportName)}-diagrams.zip`,
  };
}

export async function exportDiagramArchive(
  diagrams: DiagramModel[],
  reportName: string,
): Promise<void> {
  const archive = await buildDiagramArchive(diagrams, reportName);
  downloadBlob(archive.blob, archive.filename);
}
