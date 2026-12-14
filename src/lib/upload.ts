import type { AttachmentMeta, ReportSectionId } from '../domain/types';
import { processUploadedImage } from './images';
import { saveImageBlob } from './db';
import { newId } from './ids';

export interface UploadContext {
  section: ReportSectionId | 'branding';
  entityType?: AttachmentMeta['entityType'];
  entityId?: string;
  caption?: string;
  alt?: string;
  notes?: string;
  kind?: AttachmentMeta['kind'];
}

function defaultCaption(fileName: string): string {
  return fileName
    .replace(/\.[^.]+$/, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 300);
}

export async function uploadImageAttachment(
  file: File,
  context: UploadContext,
): Promise<AttachmentMeta> {
  const kind = context.kind ?? 'screenshot';
  const processed = await processUploadedImage(file, kind);
  const id = newId();
  await saveImageBlob(id, processed.blob);
  return {
    id,
    kind,
    section: context.section,
    entityType: context.entityType,
    entityId: context.entityId,
    caption: context.caption || defaultCaption(file.name) || 'Screenshot',
    alt: context.alt || context.caption || defaultCaption(file.name) || 'Screenshot',
    notes: context.notes ?? '',
    mime: processed.mime,
    width: processed.width,
    height: processed.height,
    bytes: processed.blob.size,
    createdAt: new Date().toISOString(),
  };
}
