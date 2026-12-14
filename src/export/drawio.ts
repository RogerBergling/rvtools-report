import JSZip from 'jszip';
import type { Dataset, Language, ReportSettings, VeeamCoverage, VeeamJob } from '../domain/types';
import {
  buildDiagramSet,
  diagramFilename,
  diagramToDrawio,
  diagramToSvg,
  type DiagramModel,
} from '../diagrams';
import { downloadBlob } from '../lib/download';
import { sanitizeFilename } from '../lib/format';
import { t } from '../lib/i18n';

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
  language: Language = 'en',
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
    [t(language, 'drawio.readmeTitle'), '', t(language, 'drawio.readmeBody')].join('\n'),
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
  language: Language = 'en',
): Promise<void> {
  const archive = await buildDiagramArchive(diagrams, reportName, language);
  downloadBlob(archive.blob, archive.filename);
}
