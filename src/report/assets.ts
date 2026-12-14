import type { AttachmentMeta } from '../domain/types';
import type { DiagramModel } from '../diagrams';
import { diagramToSvg } from '../diagrams';
import { loadImageBlob } from '../lib/db';
import { imageBlobToPngDataUrl, svgToPngDataUrl } from '../lib/images';
import type { ReportDocument } from './types';

export interface ImageAsset {
  dataUrl: string;
  width: number;
  height: number;
}

export interface ReportAssets {
  images: Map<string, ImageAsset>;
  diagrams: Map<string, ImageAsset>;
}

export async function collectReportAssets(
  report: ReportDocument,
  attachments: AttachmentMeta[],
): Promise<ReportAssets> {
  const imageAssets = new Map<string, ImageAsset>();
  const diagramAssets = new Map<string, ImageAsset>();
  const neededIds = new Set<string>(report.attachmentIds);
  if (report.meta.logoAttachmentId) neededIds.add(report.meta.logoAttachmentId);
  for (const section of report.sections) {
    for (const block of section.blocks) {
      if (block.type === 'images') {
        for (const item of block.items) neededIds.add(item.attachmentId);
      }
    }
  }
  for (const attachment of attachments) {
    if (!neededIds.has(attachment.id)) continue;
    const blob = await loadImageBlob(attachment.id);
    if (!blob) continue;
    try {
      const prepared = await imageBlobToPngDataUrl(blob, {
        maxWidth: attachment.kind === 'logo' ? 640 : 1_100,
        background: attachment.kind === 'screenshot' ? '#ffffff' : null,
      });
      imageAssets.set(attachment.id, prepared);
    } catch {
      // A missing or unreadable attachment is handled by the exporter as a placeholder.
    }
  }
  const usedDiagrams = new Map<string, DiagramModel>();
  for (const section of report.sections) {
    for (const block of section.blocks) {
      if (block.type === 'diagram') usedDiagrams.set(block.diagram.id, block.diagram);
    }
  }
  for (const [id, diagram] of usedDiagrams) {
    try {
      const prepared = await svgToPngDataUrl(
        diagramToSvg(diagram),
        diagram.width,
        diagram.height,
        2,
      );
      diagramAssets.set(id, prepared);
    } catch {
      // Diagram rendering is best effort; the report still exports without the image.
    }
  }
  return { images: imageAssets, diagrams: diagramAssets };
}
