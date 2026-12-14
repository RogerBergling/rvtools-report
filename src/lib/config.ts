import JSZip from 'jszip';
import type { AttachmentMeta, WorkspaceSnapshot } from '../domain/types';
import { APP_SCHEMA_VERSION } from '../domain/types';
import { APP_VERSION } from '../domain/defaults';
import { sanitizeFilename, slugify } from './format';
import { downloadBlob } from './download';
import { loadImageBlob } from './db';
import { validateWorkspaceSnapshot } from './validation';

const CONFIG_MANIFEST_FORMAT = 'rvtools-report-config';
const MAX_CONFIG_BYTES = 200 * 1024 * 1024;
const MAX_CONFIG_JSON_BYTES = 50 * 1024 * 1024;
const MAX_CONFIG_IMAGES = 2_000;
const MAX_CONFIG_IMAGE_BYTES = 25 * 1024 * 1024;
const MAX_ZIP_FILES = 10_000;

function extensionForMime(mime: string): string {
  if (mime === 'image/png') return 'png';
  if (mime === 'image/jpeg') return 'jpg';
  if (mime === 'image/webp') return 'webp';
  return 'bin';
}

export interface ExportConfigResult {
  blob: Blob;
  filename: string;
  missingImages: string[];
}

export async function buildConfigArchive(
  snapshot: WorkspaceSnapshot,
): Promise<ExportConfigResult> {
  const zip = new JSZip();
  const imagesFolder = zip.folder('images');
  const missingImages: string[] = [];
  const serializedSettings = {
    ...snapshot.settings,
    attachmentIds: snapshot.attachments
      .filter((attachment) => attachment.kind === 'screenshot')
      .map((attachment) => attachment.id),
  };
  const exportedSnapshot: WorkspaceSnapshot = {
    ...snapshot,
    appVersion: APP_VERSION,
    savedAt: new Date().toISOString(),
    settings: serializedSettings,
  };
  zip.file('workspace.json', JSON.stringify(exportedSnapshot, null, 2));
  zip.file(
    'manifest.json',
    JSON.stringify(
      {
        format: CONFIG_MANIFEST_FORMAT,
        schemaVersion: APP_SCHEMA_VERSION,
        appVersion: APP_VERSION,
        exportedAt: new Date().toISOString(),
        hasDataset: Boolean(snapshot.dataset),
        attachments: snapshot.attachments.length,
        warning: 'This archive contains sensitive infrastructure data and screenshots. Store it securely.',
      },
      null,
      2,
    ),
  );
  zip.file(
    'README.txt',
    [
      'RVTools Report configuration archive',
      '',
      'This file lets you resume a report in the RVTools Report web app.',
      'It contains the parsed RVTools inventory, report settings, notes and screenshots.',
      'It can contain internal hostnames, IP addresses and other sensitive information.',
      'The archive is not encrypted. Store and transfer it securely.',
      '',
      'Import it with "Import config" in the app. No data is uploaded by the app.',
    ].join('\n'),
  );
  for (const attachment of snapshot.attachments) {
    const blob = await loadImageBlob(attachment.id);
    if (!blob) {
      missingImages.push(attachment.id);
      continue;
    }
    imagesFolder?.file(`${attachment.id}.${extensionForMime(attachment.mime)}`, blob);
  }
  const blob = await zip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
    mimeType: 'application/zip',
  });
  const customer = slugify(snapshot.settings.customerName || snapshot.settings.title);
  const date = new Date().toISOString().slice(0, 10);
  return {
    blob,
    filename: `rvtools-report-config-${customer}-${date}.rvtconfig`,
    missingImages,
  };
}

export async function exportConfigArchive(snapshot: WorkspaceSnapshot): Promise<ExportConfigResult> {
  const result = await buildConfigArchive(snapshot);
  downloadBlob(result.blob, result.filename);
  return result;
}

export interface ImportedConfig {
  snapshot: WorkspaceSnapshot;
  images: Map<string, Blob>;
  warnings: string[];
}

function zipEntrySize(entry: JSZip.JSZipObject): number {
  const data = (entry as unknown as { _data?: { uncompressedSize?: number } })._data;
  return data?.uncompressedSize ?? 0;
}

async function importZipConfig(file: File): Promise<ImportedConfig> {
  if (file.size > MAX_CONFIG_BYTES) {
    throw new Error('config-too-large');
  }
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(file);
  } catch {
    throw new Error('invalid-zip');
  }
  const files = Object.values(zip.files).filter((entry) => !entry.dir);
  if (files.length > MAX_ZIP_FILES) throw new Error('config-too-large');
  const totalUncompressed = files.reduce((total, entry) => total + zipEntrySize(entry), 0);
  if (totalUncompressed > MAX_CONFIG_BYTES) throw new Error('config-too-large');
  const workspaceEntry = zip.file('workspace.json');
  if (!workspaceEntry) throw new Error('invalid-config');
  if (zipEntrySize(workspaceEntry) > MAX_CONFIG_JSON_BYTES) throw new Error('config-too-large');
  const json = await workspaceEntry.async('string');
  if (json.length > MAX_CONFIG_JSON_BYTES) throw new Error('config-too-large');
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    throw new Error('invalid-config');
  }
  const { snapshot, warnings } = validateWorkspaceSnapshot(raw);
  const images = new Map<string, Blob>();
  const keptAttachments: AttachmentMeta[] = [];
  for (const attachment of snapshot.attachments) {
    if (images.size >= MAX_CONFIG_IMAGES) {
      warnings.push('The image limit was reached; additional images were skipped.');
      break;
    }
    const path = `images/${attachment.id}.${extensionForMime(attachment.mime)}`;
    const entry = zip.file(path);
    if (!entry) {
      warnings.push(`Screenshot ${attachment.id} was missing from the archive.`);
      continue;
    }
    if (zipEntrySize(entry) > MAX_CONFIG_IMAGE_BYTES) {
      warnings.push(`Screenshot ${attachment.id} exceeded the size limit and was skipped.`);
      continue;
    }
    const blob = await entry.async('blob');
    if (blob.size > MAX_CONFIG_IMAGE_BYTES) {
      warnings.push(`Screenshot ${attachment.id} exceeded the size limit and was skipped.`);
      continue;
    }
    images.set(attachment.id, new Blob([blob], { type: attachment.mime }));
    keptAttachments.push(attachment);
  }
  const attachmentIds = new Set(keptAttachments.map((attachment) => attachment.id));
  const settings = {
    ...snapshot.settings,
    logoImageId:
      snapshot.settings.logoImageId && attachmentIds.has(snapshot.settings.logoImageId)
        ? snapshot.settings.logoImageId
        : null,
    attachmentIds: snapshot.settings.attachmentIds.filter((idValue) => attachmentIds.has(idValue)),
  };
  return {
    snapshot: { ...snapshot, settings, attachments: keptAttachments },
    images,
    warnings,
  };
}

async function importJsonConfig(file: File): Promise<ImportedConfig> {
  if (file.size > MAX_CONFIG_JSON_BYTES) throw new Error('config-too-large');
  let raw: unknown;
  try {
    raw = JSON.parse(await file.text());
  } catch {
    throw new Error('invalid-config');
  }
  const { snapshot, warnings } = validateWorkspaceSnapshot(raw);
  return {
    snapshot: {
      ...snapshot,
      attachments: [],
      settings: { ...snapshot.settings, logoImageId: null, attachmentIds: [] },
    },
    images: new Map(),
    warnings: [
      ...warnings,
      'A JSON config was imported without screenshots. Use the .rvtconfig archive to include images.',
    ],
  };
}

export async function importConfigFile(file: File): Promise<ImportedConfig> {
  if (file.size === 0) throw new Error('invalid-config');
  const lowerName = file.name.toLocaleLowerCase('en-GB');
  if (lowerName.endsWith('.json')) return importJsonConfig(file);
  return importZipConfig(file);
}

export function configDownloadName(snapshot: WorkspaceSnapshot): string {
  const customer = sanitizeFilename(
    snapshot.settings.customerName || snapshot.settings.title,
    'rvtools-report',
  );
  return `${customer}-${snapshot.settings.reportDate || new Date().toISOString().slice(0, 10)}.rvtconfig`;
}
